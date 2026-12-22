// The rules of a fight, without a browser. Interface reference: src/combat/README.md
import {Vector3, Quaternion} from 'three'
import {Drive, TIMESTEP, LIMIT, forward} from '../mech/drive.js'
import {cast, gap} from './shapes.js'

const vector=(...v)=>new Vector3(...v),clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
const HOT=100,COOLED=40,WRECK=.5
export const IDLE=Object.freeze({forward:0,side:0,steer:0,boost:false,jump:false,aim:null,target:null,primary:false,secondary:false,special:false})

function solid(s){
  const height=s.size?s.size[1]:s.height
  if(s.size)return {...s,height,shape:'box',at:vector(s.at[0],height/2,s.at[1]),turn:new Quaternion().setFromAxisAngle(vector(0,1,0),s.yaw||0),half:s.size.map(n=>n/2),x:s.at[0],z:s.at[1],yaw:s.yaw||0}
  return {...s,height,shape:'capsule',a:vector(s.at[0],0,s.at[1]),b:vector(s.at[0],height-s.r,s.at[1]),x:s.at[0],z:s.at[1]}
}

class Fighter{
  constructor(entry,id,limit){
    const {mech}=entry
    Object.assign(this,{id,team:entry.team??id,mech,name:entry.name||mech.name,alive:true,heat:0,overheated:false,start:{at:entry.at||[0,0],yaw:entry.yaw||0},stun:0,slow:null,wounds:{speed:1,turn:1,jump:true}})
    this.drive=new Drive(mech,{limit:limit-mech.chassis.radius})
    this.drive.reset(this.start)
    this.zones=Object.fromEntries(Object.values(mech.zones).map(z=>[z.name,{name:z.name,hp:z.hp,max:z.hp,vital:z.vital,lost:false}]))
    this.weapons=Object.fromEntries(Object.values(mech.weapons).map(w=>[w.id,{id:w.id,spec:w,phase:'ready',clock:0,left:0,barrel:0,disabled:false,struck:null}]))
    this.reach=Math.max(1,...mech.hit.flatMap(v=>v.shape==='box'?[Math.hypot(...v.at)+Math.hypot(...v.half)]:[Math.hypot(...v.a)+v.r,Math.hypot(...v.b)+v.r]))+1
    this.stamp=-1
  }
  // Remaining health of the vital zones, from 1 to 0.
  get health(){
    const vital=Object.values(this.zones).filter(z=>z.vital)
    return this.alive?Math.min(...vital.map(z=>z.hp/z.max)):0
  }
  // Hit volumes in world space at this tick. Zones that broke off are left out.
  get volumes(){
    const {drive,mech}=this
    if(this.stamp===drive.tick)return this.cache
    this.stamp=drive.tick
    const heading=new Quaternion().setFromAxisAngle(vector(0,1,0),drive.yaw)
    return this.cache=mech.hit.filter(v=>!(this.zones[v.zone].lost&&mech.zones[v.zone].sheds)).map(v=>v.shape==='box'
      ?{shape:'box',zone:v.zone,at:drive.locate(v.joint,v.at),half:v.half,turn:heading.clone().multiply(drive.joints[v.joint].q).multiply(new Quaternion(...v.turn))}
      :{shape:'capsule',zone:v.zone,a:drive.locate(v.joint,v.a),b:drive.locate(v.joint,v.b),r:v.r})
  }
  // The point that missiles and simple pilots aim for.
  get centre(){
    const v=this.volumes.find(v=>this.zones[v.zone].vital)
    return v?v.shape==='box'?v.at.clone():v.a.clone().lerp(v.b,.5):this.drive.pos.clone().setY(this.mech.height/2)
  }
}

export class Battle{
  constructor({fighters,arena={},seed=1}){
    this.arena={radius:arena.radius||LIMIT,solids:arena.solids||[]}
    this.solids=this.arena.solids.map(solid)
    this.seed=seed>>>0;this.time=0;this.tick=0;this.ended=false
    this.shots=[];this.fields=[];this.events=[];this.count=0
    this.fighters=fighters.map((entry,id)=>new Fighter(entry,id,this.arena.radius))
  }
  random(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    return this.seed/4294967296
  }
  emit(type,detail){this.events.push({type,time:Math.round(this.time*1e4)/1e4,...detail})}
  // Advance one tick. inputs[i] drives fighters[i]. Returns what happened, oldest first.
  step(inputs=[],dt=TIMESTEP){
    this.events=[];this.time+=dt;this.tick++
    for(const f of this.fighters){
      const {drive}=f,input=f.alive&&f.stun<=0?{...IDLE,...inputs[f.id]}:IDLE
      f.stun=Math.max(0,f.stun-dt)
      if(f.slow&&(f.slow.left-=dt)<=0)f.slow=null
      Object.assign(drive.limp,f.wounds,{speed:f.wounds.speed*(f.slow?.factor??1),fallen:!f.alive})
      const steps=drive.steps,high=drive.altitude,vy=drive.vy
      drive.step(input,dt)
      if(drive.steps>steps)this.emit('step',{who:f.id,at:round(drive.pos)})
      if(drive.vy>0&&vy<=0)this.emit('jump',{who:f.id,at:round(drive.pos)})
      if(high>0&&drive.altitude===0)this.emit('land',{who:f.id,at:round(drive.pos)})
      f.input=input
    }
    this.separate()
    for(const f of this.fighters)f.drive.pose()
    for(const f of this.fighters)if(f.alive){this.cool(f,dt);for(const w of Object.values(f.weapons))this.operate(f,w,dt)}
    for(const s of this.shots)this.fly(s,dt)
    this.shots=this.shots.filter(s=>!s.spent)
    for(const p of this.fields)this.linger(p,dt)
    this.fields=this.fields.filter(p=>!p.spent)
    const standing=new Set(this.fighters.filter(f=>f.alive).map(f=>f.team))
    if(!this.ended&&standing.size<=1&&new Set(this.fighters.map(f=>f.team)).size>1){
      this.ended=true;this.emit('end',{team:[...standing][0]??null})
    }
    return this.events
  }
  // Keep mechs out of each other and out of the scenery.
  separate(){
    const live=this.fighters.filter(f=>f.alive)
    for(const f of live)for(const s of this.solids){
      const {pos,altitude}=f.drive,r=f.mech.chassis.radius
      if(altitude>=s.height)continue
      const local=forward(vector(pos.x-s.x,0,pos.z-s.z),-(s.yaw||0))
      const near=s.shape==='box'?vector(clamp(local.x,-s.half[0],s.half[0]),0,clamp(local.z,-s.half[2],s.half[2])):vector()
      const away=local.clone().sub(near),d=away.length(),min=s.shape==='box'?r:r+s.r
      if(d>=min)continue
      if(d<1e-6){
        const x=s.half[0]-Math.abs(local.x),z=s.half[2]-Math.abs(local.z)
        x<z?local.x=Math.sign(local.x||1)*(s.half[0]+r):local.z=Math.sign(local.z||1)*(s.half[2]+r)
      }else local.copy(near).addScaledVector(away,min/d)
      forward(local,s.yaw||0);pos.x=s.x+local.x;pos.z=s.z+local.z
    }
    for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
      const a=live[i],b=live[j],min=a.mech.chassis.radius+b.mech.chassis.radius
      if(Math.abs(a.drive.altitude-b.drive.altitude)>Math.min(a.mech.height,b.mech.height)*.7)continue
      const push=b.drive.pos.clone().sub(a.drive.pos).setY(0),d=push.length()
      if(d>=min)continue
      if(d<1e-6)push.set(1,0,0);else push.divideScalar(d)
      this.collide(a,b,push);this.collide(b,a,push.clone().negate())
      const ma=a.mech.chassis.mass,mb=b.mech.chassis.mass
      a.drive.pos.addScaledVector(push,-(min-d)*mb/(ma+mb));b.drive.pos.addScaledVector(push,(min-d)*ma/(ma+mb))
    }
  }
  // A mech with a ram weapon hurts what it runs into, by how fast the gap was closing.
  collide(f,e,dir){
    if(f.team===e.team)return
    const speed=f.drive.vel.clone().sub(e.drive.vel).dot(dir)
    for(const w of Object.values(f.weapons)){
      const {spec}=w
      if(spec.kind!=='ram'||w.disabled||w.clock>0||f.stun>0||speed<spec.min||forward(vector(0,0,1),f.drive.yaw).dot(dir)<.5)continue
      w.clock=spec.cooldown
      const at=f.drive.pos.clone();at.y+=f.drive.altitude+Math.min(f.mech.height,e.mech.height)*.4
      const step=dir.clone().multiplyScalar(f.mech.chassis.radius+e.mech.chassis.radius+e.reach)
      let hit={t:Infinity}
      for(const v of e.volumes){const t=cast(at,step,v,.5,hit.t);if(t<hit.t)hit={t,who:e.id,zone:v.zone}}
      if(hit.t<=1)this.strike(f,{...spec,damage:spec.damage*(speed-spec.min)},hit,at.addScaledVector(step,hit.t),dir)
    }
  }
  cool(f,dt){
    f.heat=Math.max(0,f.heat-f.mech.cooling*dt)
    if(f.overheated&&f.heat<=COOLED){f.overheated=false;this.emit('cooled',{who:f.id})}
  }
  // Weapon phases: ready -> firing (a burst) or windup -> active (melee) -> cooling -> ready
  operate(f,w,dt){
    const {spec,id}=w,{cues}=f.drive
    w.clock=Math.max(0,w.clock-dt)
    if(cues['recoil.'+id])cues['recoil.'+id]=Math.max(0,cues['recoil.'+id]-dt/spec.kick)
    if(spec.kind==='ram')return
    if(w.disabled){cues['strike.'+id]=0;w.phase='ready';return}
    if(w.phase==='ready'&&f.input[spec.slot]&&!f.overheated&&w.clock===0){
      f.heat+=spec.heat
      if(f.heat>=HOT){f.overheated=true;this.emit('overheat',{who:f.id})}
      if(spec.kind==='melee'){w.phase='windup';w.clock=spec.windup;w.struck=new Set();this.emit('swing',{who:f.id,weapon:id})}
      else{w.phase='firing';w.left=spec.burst}
    }
    if(w.phase==='firing'&&w.clock===0){
      this.fire(f,w);w.left--
      w.clock=w.left?spec.gap:spec.cooldown
      if(!w.left)w.phase='ready'
    }
    if(spec.kind!=='melee')return
    if(w.phase==='windup'){
      cues['strike.'+id]=-1+w.clock/spec.windup
      if(w.clock===0){w.phase='active';w.clock=spec.active}
    }else if(w.phase==='active'){
      cues['strike.'+id]=1-2*w.clock/spec.active
      this.slash(f,w)
      if(w.clock===0){w.phase='recover';w.clock=spec.recover}
    }else if(w.phase==='recover'){
      cues['strike.'+id]=w.clock/spec.recover
      if(w.clock===0){w.phase='ready';w.clock=spec.cooldown}
    }
  }
  aimFrom(f,w,at,dir){
    const {spec}=w,{aim}=f.input
    if(aim){
      const want=vector(...aim).sub(at)
      if(spec.drop){
        // Raise the barrel for the flatter of the two arcs that reach the aim point.
        const flat=Math.hypot(want.x,want.z),v2=spec.speed**2,g=spec.drop
        const root=v2*v2-g*(g*flat*flat+2*want.y*v2)
        want.y=flat*(root>0?(v2-Math.sqrt(root))/(g*flat):1)
      }
      want.normalize()
      const off=dir.angleTo(want)
      dir=off<=spec.gimbal?want:dir.lerp(want,spec.gimbal/off).normalize()
    }
    if(spec.spread){
      const side=vector(dir.z,0,-dir.x).normalize(),up=vector().crossVectors(dir,side)
      const a=this.random()*Math.PI*2,r=Math.sqrt(this.random())*Math.tan(spec.spread)
      dir=dir.clone().addScaledVector(side,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r).normalize()
    }
    return dir
  }
  fire(f,w){
    const {spec}=w,mount=spec.mounts[w.barrel++%spec.mounts.length],{at,dir:barrel}=f.drive.muzzle(mount)
    const dir=this.aimFrom(f,w,at,barrel)
    f.drive.cues['recoil.'+w.id]=1
    if(spec.shove)f.drive.vel.addScaledVector(dir.clone().setY(0),-spec.shove*.5/f.mech.chassis.mass)
    this.emit('fire',{who:f.id,weapon:w.id,mount,at:round(at),dir:round(dir)})
    if(spec.kind==='beam'){
      const step=dir.clone().multiplyScalar(spec.range),hit=this.trace(at,step,spec.radius,f)
      const end=at.clone().addScaledVector(step,Math.min(1,hit.t))
      this.emit('beam',{who:f.id,weapon:w.id,from:round(at),to:round(end)})
      this.strike(f,spec,hit,end,dir)
      return
    }
    if(spec.kind==='mine'){this.lay(f,spec,'mine',at.setY(0),{radius:spec.trigger,left:spec.life,arm:spec.arm});return}
    const target=spec.kind==='missile'?this.lock(f,at,dir):null
    this.shots.push({id:++this.count,who:f.id,weapon:w.id,spec,kind:spec.kind,at,vel:dir.multiplyScalar(spec.speed),left:spec.range,target,spent:false})
  }
  // The enemy named in the input, or else the one closest to the line of fire.
  lock(f,at,dir){
    const foes=this.fighters.filter(e=>e.alive&&e.team!==f.team)
    const named=foes.find(e=>e.id===f.input.target)
    if(named)return named.id
    const rank=foes.map(e=>[e.centre.sub(at).angleTo(dir),e.id]).sort((a,b)=>a[0]-b[0])
    return rank.length&&rank[0][0]<.9?rank[0][1]:null
  }
  fly(s,dt){
    const {spec}=s,owner=this.fighters[s.who]
    if(s.target!==null&&this.fighters[s.target].alive){
      const want=this.fighters[s.target].centre.sub(s.at).normalize(),speed=s.vel.length(),dir=s.vel.clone().divideScalar(speed)
      const off=dir.angleTo(want),turn=spec.homing*dt
      if(off>1e-4)s.vel.copy(dir.lerp(want,Math.min(1,turn/off)).normalize().multiplyScalar(speed))
    }
    if(spec.drop)s.vel.y-=spec.drop*dt
    const step=s.vel.clone().multiplyScalar(dt),hit=this.trace(s.at,step,spec.radius,owner)
    s.at.addScaledVector(step,Math.min(1,hit.t));s.left-=step.length()
    if(hit.t<=1){s.spent=true;this.strike(owner,spec,hit,s.at,s.vel.clone().normalize(),s.id)}
    else if(s.left<=0){s.spent=true;this.emit('fade',{shot:s.id,at:round(s.at)})}
  }
  lay(f,spec,kind,at,{radius,left,arm=0}){
    const field={id:++this.count,kind,who:f.id,team:f.team,weapon:spec.id,spec,at,radius,left,arm,pulse:0,spent:false}
    this.fields.push(field)
    this.emit('field',{field:field.id,kind,who:f.id,weapon:spec.id,at:round(at),radius,life:left})
  }
  // Mines wait for an enemy. Pools burn every enemy that stands in them, four times a second.
  linger(p,dt){
    const {spec}=p,owner=this.fighters[p.who]
    p.left-=dt;p.arm-=dt;p.pulse-=dt
    const inside=this.fighters.filter(e=>e.alive&&e.team!==p.team&&e.drive.altitude<1&&Math.hypot(e.drive.pos.x-p.at.x,e.drive.pos.z-p.at.z)<p.radius+e.mech.chassis.radius*.6)
    if(p.kind==='mine'&&p.arm<=0&&inside.length){
      p.spent=true
      this.strike(owner,{...spec,splash:Math.max(spec.splash,p.radius+3)},{t:0,who:null,zone:null},p.at,vector(0,1,0),p.id)
    }
    if(p.kind==='pool'&&p.pulse<=0){
      p.pulse+=.25
      for(const e of inside){
        this.damage(owner,e,this.nearest(p.at,e).zone,spec.leaves.dps*.25,spec.id,p.at,vector(0,1,0),p.id)
        if(spec.leaves.slow)this.hinder(owner,e,{slow:{factor:spec.leaves.slow,time:.4}})
      }
    }
    if(p.left<=0&&!p.spent){p.spent=true;this.emit('fade',{shot:p.id,at:round(p.at)})}
  }
  nearest(at,e){
    let best={near:Infinity,zone:null}
    for(const v of e.volumes){const near=gap(at,v);if(near<best.near)best={near,zone:v.zone}}
    return best
  }
  hinder(f,e,{stun=0,slow=null}){
    if(!e.alive||!stun&&!slow)return
    const fresh=stun>e.stun||slow&&!e.slow
    e.stun=Math.max(e.stun,stun)
    if(slow)e.slow={factor:Math.min(slow.factor,e.slow?.factor??1),left:Math.max(slow.time,e.slow?.left??0)}
    if(fresh)this.emit('hinder',{who:e.id,by:f.id,stun,slow:slow?slow.factor:1})
  }
  // First thing a moving ball meets: an enemy, the scenery or the floor.
  trace(from,step,r,owner){
    let hit={t:Infinity,who:null,zone:null}
    if(step.y<0&&from.y+step.y<0)hit={t:Math.max(0,from.y/-step.y),who:null,zone:null}
    for(const s of this.solids){
      const t=cast(from,step,s,r,hit.t)
      if(t<hit.t)hit={t,who:null,zone:null}
    }
    const length=step.length()||1
    for(const f of this.fighters){
      if(!f.alive||f.team===owner.team)continue
      const to=f.drive.pos.clone().sub(from);to.y+=f.drive.altitude
      const along=clamp(to.dot(step)/length,0,length)
      if(to.addScaledVector(step,-along/length).length()>f.reach+r)continue
      for(const v of f.volumes){
        const t=cast(from,step,v,r,hit.t)
        if(t<hit.t)hit={t,who:f.id,zone:v.zone}
      }
    }
    return hit
  }
  slash(f,w){
    const {spec}=w,{at,dir}=f.drive.muzzle(spec.mounts[0]),step=dir.multiplyScalar(spec.reach)
    for(const e of this.fighters){
      if(!e.alive||e.team===f.team||w.struck.has(e.id))continue
      let hit={t:Infinity}
      for(const v of e.volumes){const t=cast(at,step,v,spec.radius,hit.t);if(t<hit.t)hit={t,who:e.id,zone:v.zone}}
      if(hit.t>1)continue
      w.struck.add(e.id)
      this.strike(f,spec,hit,at.clone().addScaledVector(step,hit.t),e.drive.pos.clone().sub(f.drive.pos).setY(0).normalize())
    }
  }
  strike(f,spec,hit,at,dir,shot=null){
    if(hit.t>1)return
    if(hit.who===null||spec.splash)this.emit('impact',{who:f.id,weapon:spec.id,shot,at:round(at),splash:spec.splash})
    if(hit.who!==null){
      const e=this.fighters[hit.who]
      if(spec.shove)e.drive.vel.addScaledVector(dir.clone().setY(0),spec.shove/e.mech.chassis.mass)
      this.damage(f,e,hit.zone,spec.damage,spec.id,at,dir,shot);this.hinder(f,e,spec)
    }
    if(spec.splash)for(const e of this.fighters){
      if(!e.alive||e.team===f.team||e.id===hit.who)continue
      const {near,zone}=this.nearest(at,e)
      if(near>=spec.splash)continue
      this.damage(f,e,zone,spec.damage*(1-near/spec.splash),spec.id,at,e.centre.sub(at).normalize(),shot);this.hinder(f,e,spec)
    }
    const pool=spec.leaves
    if(pool)this.lay(f,spec,'pool',at.clone().setY(0),{radius:pool.radius,left:pool.time})
  }
  damage(f,e,zone,amount,weapon,at,dir,shot=null){
    if(!e.alive)return
    let z=e.zones[zone]
    const {armor}=e.mech.zones[zone],facing=-dir.dot(forward(vector(0,0,1),e.drive.yaw))
    const side=dir.y<-.7?'top':facing>.5?'front':facing<-.5?'rear':'side'
    amount*=armor[side]
    if(z.lost){amount*=WRECK;z=Object.values(e.zones).find(z=>z.vital)}
    z.hp=Math.max(0,z.hp-amount)
    this.emit('hit',{who:e.id,by:f.id,weapon,shot,zone:z.name,side,damage:Math.round(amount*10)/10,hp:Math.round(z.hp*10)/10,at:round(at)})
    if(z.hp>0||z.lost)return
    z.lost=true;e.stamp=-1
    const {lost,weapons,sheds}=e.mech.zones[z.name],limp=e.wounds
    for(const id of weapons)e.weapons[id].disabled=true
    limp.speed*=lost.speed??1;limp.turn*=lost.turn??1;limp.jump&&=lost.jump??true
    this.emit('zone',{who:e.id,by:f.id,zone:z.name,sheds,at:round(at)})
    if(z.vital){e.alive=false;this.emit('down',{who:e.id,by:f.id,at:round(e.drive.pos)})}
  }
  // Plain data for a scoreboard, a log or another machine.
  snapshot(){
    return {time:this.time,tick:this.tick,ended:this.ended,
      fighters:this.fighters.map(f=>({id:f.id,team:f.team,mech:f.mech.id,name:f.name,alive:f.alive,health:f.health,stun:f.stun,slow:f.slow?.factor??1,heat:f.heat,overheated:f.overheated,
        pos:round(f.drive.pos),yaw:f.drive.yaw,altitude:f.drive.altitude,speed:f.drive.vel.length(),status:f.drive.status,
        zones:Object.fromEntries(Object.values(f.zones).map(z=>[z.name,{hp:z.hp,max:z.max,lost:z.lost}])),
        weapons:Object.fromEntries(Object.values(f.weapons).map(w=>[w.id,{slot:w.spec.slot,phase:w.phase,wait:w.clock,disabled:w.disabled}]))})),
      shots:this.shots.map(s=>({id:s.id,who:s.who,weapon:s.weapon,kind:s.kind,at:round(s.at),vel:round(s.vel)})),
      fields:this.fields.map(p=>({id:p.id,kind:p.kind,who:p.who,weapon:p.weapon,at:round(p.at),radius:p.radius,left:p.left,armed:p.arm<=0}))}
  }
}
