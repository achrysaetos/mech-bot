// The rules of a fight, without a browser. Interface reference: src/combat/README.md
import {Vector3, MathUtils} from 'three'
import {TIMESTEP, LIMIT, SKID, turned, loft} from '../mech/drive.js'
import {cast, first, nearest, solid} from './shapes.js'
import {settle} from './contact.js'
import {Fighter} from './fighter.js'

const vector=(...v)=>new Vector3(...v),{clamp}=MathUtils,DOWN=vector(0,-1,0)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
const HOT=100,COOLED=40,WRECK=.5,PULSE=.25,CLEAR={t:Infinity,who:null,zone:null}
// Count down without leaving a rounding residue that would cost an extra tick.
const tock=(clock,dt)=>clock-dt>1e-6?clock-dt:0
// Lower an arm from where it is. It gets there, where damp alone only comes closer.
const lower=(cue,dt)=>Math.abs(cue)<1e-3?0:MathUtils.damp(cue,0,9,dt)

// Turn a direction towards another by at most `most` radians.
function steer(dir,want,most){
  const axis=vector().crossVectors(dir,want)
  if(axis.lengthSq()<1e-12)axis.set(0,1,0)
  return dir.applyAxisAngle(axis.normalize(),Math.min(most,dir.angleTo(want))).normalize()
}

// ---- support systems sketch ----
export const family=s=>s.kind==='missile'||s.splash>0?'explosive':s.damage>=30?'big':'stream'
const APS={reach:16,beat:.2},CLOUD={r:14,life:9,form:.4},BRICK=40,GLOW=55
export class Battle{
  constructor({fighters,arena={},seed=1,toughness=1}){
    this.arena={radius:arena.radius||LIMIT,solids:arena.solids||[]}
    this.solids=this.arena.solids.map(solid)
    Object.assign(this,{seed:seed>>>0,time:0,tick:0,ended:false,shots:[],fields:[],events:[],blows:[],count:0})
    this.clouds=[]
    this.fighters=fighters.map((entry,id)=>new Fighter(entry,id,toughness))
  }
  random(){
    this.seed=this.seed+0x6D2B79F5>>>0
    let t=Math.imul(this.seed^this.seed>>>15,this.seed|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
  emit(type,detail){this.events.push({type,time:Math.round(this.time*1e4)/1e4,...detail})}
  // Advance one tick. inputs[i] drives fighters[i]. Returns what happened, oldest first.
  step(inputs=[]){
    const dt=TIMESTEP
    this.events=[];this.time+=dt;this.tick++
    for(const f of this.fighters){f.obey(inputs[f.id]);this.support(f,dt);this.move(f,dt)}
    for(const c of this.clouds)c.age+=dt
    this.clouds=this.clouds.filter(c=>c.age<CLOUD.life)
    settle(this)
    for(const f of this.fighters){f.drive.pose();f.touch()}
    for(const f of this.fighters){
      if(f.alive)this.cool(f,dt)
      for(const w of Object.values(f.weapons))this.operate(f,w,dt)
    }
    for(const s of this.shots)s.back?this.comeback(s,dt):this.fly(s,dt)
    for(const p of this.fields)this.linger(p,dt)
    // Everything that strikes in one tick lands together, so the order of the fighters decides nothing.
    for(const blow of this.blows.splice(0))this.land(...blow)
    this.shots=this.shots.filter(s=>!s.spent);this.fields=this.fields.filter(p=>!p.spent)
    const standing=new Set(this.fighters.filter(f=>f.alive).map(f=>f.team))
    if(!this.ended&&standing.size<=1&&new Set(this.fighters.map(f=>f.team)).size>1){
      this.ended=true;this.emit('end',{team:[...standing][0]??null})
    }
    return this.events
  }
  // Is there smoke between two points that hides `who`? Smoke hides a cool machine only.
  veiled(from,who){
    if(!this.clouds.length||who.heat>GLOW||who.overheated||who.venting||this.time-(who.flash??-9)<.5)return false
    const to=who.middle.setY(from.y),d=to.clone().sub(from).setY(0),L=d.lengthSq()||1e-6
    return this.clouds.some(c=>{
      if(c.age<CLOUD.form)return false
      const u=clamp(c.at.clone().sub(from).setY(0).dot(d)/L,0,1)
      return from.clone().addScaledVector(d,u).setY(0).distanceTo(c.at)<CLOUD.r*.85
    })
  }
  support(f,dt){
    const k=f.kit??={},i=f.input
    f.used??={smoke:0,aps:0,plates:0,vents:0,repair:0,ventTime:0}
    if(!f.alive){f.venting=false;return}
    k.wait=tock(k.wait||0,dt);k.apsWait=tock(k.apsWait||0,dt)
    if(i.smoke&&k.smoke>0&&!k.wait){k.smoke--;k.wait=1;f.used.smoke++;this.clouds.push({at:f.drive.pos.clone().setY(0),age:0,who:f.id});this.emit('smoke',{who:f.id})}
    const busy=Object.values(f.weapons).some(w=>w.phase==='windup'||w.phase==='firing')
    if(f.venting){
      f.ventLeft=tock(f.ventLeft,dt);f.used.ventTime+=dt
      f.heat=Math.max(0,f.heat-(globalThis.SKETCH?.dump||30)*dt)
      if(f.heat<=0||f.overheated||!f.ventLeft&&!i.vent)f.venting=false
    }else if(i.vent&&!busy&&!f.overheated&&f.heat>15){f.venting=true;f.ventLeft=.6;f.used.vents++;this.emit('vent',{who:f.id})}
    if(f.mending>0){f.mending=tock(f.mending,dt);if(!f.mending){const z=Object.values(f.zones).find(z=>z.vital);z.hp=Math.min(z.max,z.hp+z.max*.18);f.used.repair++}}
    else if(i.mend&&k.repair>0&&!busy){k.repair--;f.mending=1.2}
    if(f.venting||f.mending>0)f.input={...i,boost:false,jump:false,primary:false,secondary:false,special:false}
    // The interceptor picks the nearest explosive that is coming in.
    if(i.guard&&k.aps>0&&!k.apsWait&&!(f.stun>0)){
      const mid=f.centre
      const inbound=this.shots.filter(s=>!s.spent&&this.fighters[s.who].team!==f.team&&family(s.spec)==='explosive'&&s.at.distanceTo(mid)<APS.reach&&s.vel.dot(mid.clone().sub(s.at))>0&&(i.guard===true||s.spec.damage>=i.guard)).sort((a,b)=>a.at.distanceTo(mid)-b.at.distanceTo(mid))[0]
      if(inbound){inbound.spent=true;k.aps--;k.apsWait=APS.beat;f.used.aps++;f.used.saved=(f.used.saved||0)+inbound.spec.damage;this.emit('intercept',{who:f.id,shot:inbound.id,at:round(inbound.at)})}
    }
  }
  move(f,dt){
    const {drive}=f,who=f.id
    f.stun=tock(f.stun,dt)
    const K=globalThis.SKETCH
    if(K?.footing){f.staggered=tock(f.staggered||0,dt);f.calm=tock(f.calm||0,dt);f.rest=tock(f.rest||0,dt);if(!f.rest)f.strain=Math.max(0,(f.strain||0)-K.footing.ease*dt);drive.slump=f.staggered>.25?.62:0}
    if(K?.boostHeat&&f.alive&&f.input.boost)f.heat+=K.boostHeat*dt
    if(K?.boostHeat&&f.overheated&&f.input.boost)f.input={...f.input,boost:false}
    // Sketch: boosting comes in short bursts that take time to refill.
    if(K?.burst&&f.alive){
      f.dash=tock(f.dash||0,dt);if(f.dash<=0)f.fuel=Math.min(1,(f.fuel??1)+dt/K.burst.refill)
      if(f.input.boost&&!f.dash&&f.fuel>=1&&!f.overheated){f.dash=K.burst.time;f.fuel=0;f.heat+=K.burst.heat}
      f.input={...f.input,boost:f.dash>0}
    }
    if(K?.stances&&f.alive){f.stances??={air:0,glide:0,step:0,planted:0,down:0};f.stances[f.staggered>0?'down':this.footing(f)]+=dt}
    drive.limit=this.arena.radius-f.mech.chassis.radius
    Object.assign(drive.limp,f.wounds,{speed:f.wounds.speed*(f.slow?.factor??1),fallen:!f.alive})
    f.slows=f.slows.filter(s=>(s.left=tock(s.left,dt))>0)
    const high=drive.altitude,vy=drive.vy
    drive.step(f.input,dt)
    for(const {id,at} of drive.landed)this.emit('step',{who,leg:id,at:round(at)})
    if(drive.vy>0&&vy<=0&&high<=0)this.emit('jump',{who,at:round(f.middle)})
    if(high>0&&drive.altitude===0)this.emit('land',{who,at:round(f.middle)})
  }
  cool(f,dt){
    f.heat=Math.max(0,f.heat-f.mech.cooling*dt)
    if(f.overheated&&f.heat<=COOLED){f.overheated=false;this.emit('cooled',{who:f.id})}
  }

  // Weapon phases: ready -> (windup ->) firing (a burst) -> ready, or windup -> active -> recover ->
  // ready for melee and slam. A thrown weapon that comes back is away between firing and ready.
  operate(f,w,dt){
    const {spec,id}=w,{cues}=f.drive,recoil='recoil.'+id,strike='strike.'+id,raise='raise.'+id,spun='spun.'+id
    w.clock=tock(w.clock,dt)
    const live=cues[raise]>0||cues[recoil]>0
    w.pace=MathUtils.damp(w.pace||0,live?1:0,live?10:1.5,dt)
    if(w.pace>1e-3)cues[spun]=(cues[spun]||0)+w.pace*dt
    if(cues[recoil])cues[recoil]=Math.max(0,cues[recoil]-dt/spec.kick)
    if(spec.kind==='ram')return
    if(w.disabled||!f.alive||f.stun>0){
      for(const cue of [strike,raise])cues[cue]=lower(cues[cue],dt)
      if(['firing','active','recover'].includes(w.phase))w.clock=spec.cooldown
      if(w.phase!=='away')w.phase='ready'
      return
    }
    const swings=spec.kind==='melee'||spec.kind==='slam'
    if(w.phase==='ready'&&f.input[spec.slot]&&!f.overheated&&!w.clock&&(spec.kind!=='slam'||f.drive.footing)){
      f.heat+=spec.heat*(globalThis.SKETCH?.heat||1)
      if(f.heat>=HOT){f.overheated=true;this.emit('overheat',{who:f.id})}
      if(swings){w.phase='windup';w.clock=spec.windup;w.struck=new Set();w.last={};this.emit('swing',{who:f.id,weapon:id})}
      else if(spec.windup){w.phase='windup';w.clock=spec.windup;this.emit('charge',{who:f.id,weapon:id,windup:spec.windup})}
      else{w.phase='firing';w.left=spec.burst}
    }
    if(!swings&&w.phase==='windup'){
      cues[raise]=1-w.clock/spec.windup
      if(!w.clock){w.phase='firing';w.left=spec.burst}
    }else if(!swings&&cues[raise])cues[raise]=Math.max(0,cues[raise]-dt/spec.recover)
    if(w.phase==='firing'&&!w.clock){
      this.fire(f,w);w.left--
      w.clock=w.left?spec.gap:spec.cooldown
      if(!w.left)w.phase=spec.returns?'away':'ready'
    }
    if(!swings)return
    if(w.phase==='ready')cues[strike]=cues[raise]=lower(cues[raise],dt)
    else if(w.phase==='windup'){
      cues[strike]=-1+w.clock/spec.windup;cues[raise]=-cues[strike]
      if(w.clock)return
      w.phase='active'
      if(spec.kind==='melee')w.clock=spec.active
      else{f.drive.vy=spec.leap;w.clock=2*spec.leap/f.mech.chassis.gravity;this.emit('jump',{who:f.id,at:round(f.middle)})}
    }else if(w.phase==='active'){
      if(spec.kind==='melee'){
        cues[strike]=1-2*w.clock/spec.active
        for(const m of spec.mounts)this.slash(f,w,m)
        if(w.clock)return
      }else{
        // The blow falls when and where the mech does.
        cues[strike]=1-w.clock*f.mech.chassis.gravity/(2*spec.leap)
        if(f.drive.altitude>0||f.drive.vy>0)return
        this.strike(f,spec,{...CLEAR,t:0},f.middle,DOWN)
      }
      w.phase='recover';w.clock=spec.recover
    }else if(w.phase==='recover'){
      cues[strike]=cues[raise]=spec.recover?w.clock/spec.recover:0
      if(!w.clock){w.phase='ready';w.clock=spec.cooldown}
    }
  }
  // Mounts take turns, or the one that points closest to the aim point fires.
  barrel(f,w){
    const {mounts,pick}=w.spec,{aim}=f.input
    if(pick!=='aimed'||!aim)return mounts[w.turn++%mounts.length]
    const off=m=>{const {at,dir}=f.drive.muzzle(m);return dir.angleTo(vector(...aim).sub(at))}
    return mounts.map(m=>[off(m),m]).sort((a,b)=>a[0]-b[0])[0][1]
  }
  line(f,spec,at,dir){
    const {aim}=f.input
    if(aim){
      const want=vector(...aim).sub(at)
      if(spec.drop)loft(want,spec)
      dir=steer(dir,want.normalize(),spec.gimbal)
    }
    if(spec.spread){
      const side=vector(dir.z,0,-dir.x).normalize(),up=vector().crossVectors(dir,side)
      const a=this.random()*Math.PI*2,r=Math.sqrt(this.random())*Math.tan(spec.spread)
      dir.addScaledVector(side,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r).normalize()
    }
    return dir
  }
  fire(f,w){
    const {spec}=w,who=f.id,weapon=w.id,mount=this.barrel(f,w),{at,dir:barrel}=f.drive.muzzle(mount)
    const dir=this.line(f,spec,at,barrel),shot=['shell','missile'].includes(spec.kind)?++this.count:null
    f.drive.cues['recoil.'+weapon]=1;f.flash=this.time
    if(spec.shove>0)this.shove(f,dir,-spec.shove*.5)
    this.emit('fire',{who,weapon,mount,shot,at:round(at),dir:round(dir)})
    if(spec.kind==='mine'){this.lay(f,spec,'mine',at,{radius:spec.trigger,left:spec.life,arm:spec.arm});return}
    // A barrel may already reach through a wall or an enemy. The shot then starts where it entered.
    const root=f.drive.pos.clone().setY(at.y),reach=at.clone().sub(root),block=this.trace(root,reach,spec.radius,f)
    if(block.t<=1)at.copy(root).addScaledVector(reach,block.t+1e-4)
    if(spec.kind==='beam'){
      const step=dir.clone().multiplyScalar(spec.range),hit=this.trace(at,step,spec.radius,f)
      const end=at.clone().addScaledVector(step,Math.min(1,hit.t))
      this.emit('beam',{who,weapon,from:round(at),to:round(end)})
      this.strike(f,spec,hit,end,dir)
      return
    }
    if(spec.throws){f.away.add(spec.throws);f.touch()}
    const target=spec.kind==='missile'?this.lock(f,at,dir):null
    this.shots.push({id:shot,who,weapon,spec,kind:spec.kind,mount,at,vel:dir.multiplyScalar(spec.speed),left:spec.range,target,back:false,spent:false})
  }
  // The enemy named in the input, or else the one closest to the line of fire.
  lock(f,at,dir){
    const foes=this.fighters.filter(e=>e.alive&&e.team!==f.team&&!this.veiled(f.drive.pos,e))
    const named=foes.find(e=>e.id===f.input.target)
    if(named)return named.id
    const rank=foes.map(e=>[e.centre.sub(at).angleTo(dir),e.id]).sort((a,b)=>a[0]-b[0])
    return rank.length&&rank[0][0]<.9?rank[0][1]:null
  }
  fly(s,dt){
    const {spec}=s,owner=this.fighters[s.who]
    if(s.spent)return
    if(s.target!==null&&this.fighters[s.target].alive&&!this.veiled(s.at,this.fighters[s.target])){
      const speed=s.vel.length(),dir=s.vel.clone().divideScalar(speed),want=this.fighters[s.target].centre.sub(s.at).normalize()
      s.vel.copy(steer(dir,want,spec.homing*dt)).multiplyScalar(speed)
    }
    if(spec.drop)s.vel.y-=spec.drop*dt
    const step=s.vel.clone().multiplyScalar(dt),hit=this.trace(s.at,step,spec.radius,owner)
    s.at.addScaledVector(step,Math.min(1,hit.t));s.left-=step.length()
    if(hit.t>1&&s.left>0)return
    if(hit.t<=1)this.strike(owner,spec,hit,s.at.clone(),s.vel.clone().normalize(),{shot:s.id})
    if(spec.returns)s.back=true
    else{s.spent=true;if(hit.t>1)this.emit('fade',{shot:s.id,at:round(s.at)})}
  }
  // A thrown weapon on its way home. Nothing stops it.
  comeback(s,dt){
    const owner=this.fighters[s.who],w=owner.weapons[s.weapon],home=owner.drive.muzzle(s.mount).at,step=s.spec.speed*dt,lost=!owner.alive||w.disabled
    if(!lost&&s.at.distanceTo(home)>step){
      s.vel.copy(home).sub(s.at).setLength(s.spec.speed);s.at.addScaledVector(s.vel,dt)
      return
    }
    s.spent=true
    if(lost){this.emit('fade',{shot:s.id,at:round(s.at)});return}
    w.phase='ready';w.clock=s.spec.cooldown;owner.away.delete(s.spec.throws);owner.touch()
    this.emit('catch',{who:s.who,weapon:s.weapon,shot:s.id,at:round(home)})
  }
  lay(f,spec,kind,at,{radius,left,arm=0},source={}){
    const field={id:++this.count,kind,who:f.id,team:f.team,weapon:spec.id,spec,at:at.clone().setY(0),radius,left,arm,pulse:0,spent:false}
    this.fields.push(field)
    this.emit('field',{...source,field:field.id,kind,who:f.id,weapon:spec.id,at:round(field.at),radius,life:left})
  }
  // Mines wait for an enemy. Pools burn every enemy that stands in them, four times a second.
  linger(p,dt){
    const {spec}=p,owner=this.fighters[p.who],source={field:p.id}
    const near=e=>e.drive.pos.distanceTo(p.at)
    const inside=this.fighters.filter(e=>e.alive&&e.team!==p.team&&e.drive.altitude<1&&near(e)<p.radius+e.mech.chassis.radius*.6)
    p.arm=tock(p.arm,dt);p.pulse=tock(p.pulse,dt)
    if(p.kind==='mine'&&!p.arm&&inside.length){
      const e=inside.reduce((a,b)=>near(b)<near(a)?b:a)
      p.spent=true
      this.strike(owner,spec,{t:0,who:e.id,zone:nearest(p.at,e.volumes).zone},p.at,e.drive.pos.clone().sub(p.at).normalize(),source)
    }
    if(p.kind==='pool'&&!p.pulse){
      p.pulse=PULSE
      for(const e of inside){
        const {zone,at}=nearest(p.at,e.volumes)
        this.damage(owner,e,zone,spec.leaves.dps*PULSE,spec.id,at,vector(0,1,0),source)
        if(spec.leaves.slow)this.hinder(owner,e,{slow:{factor:spec.leaves.slow,time:.4}},source)
      }
    }
    p.left=tock(p.left,dt)
    if(!p.left&&!p.spent){p.spent=true;this.emit('fade',{...source,at:round(p.at)})}
  }
  // First thing a moving ball meets: an enemy of `owner`, the scenery or the floor (who: null).
  // t is a fraction of `step`, and more than 1 when nothing is in the way.
  trace(from,step,r,owner){
    let hit=CLEAR
    if(step.y<0&&from.y+step.y<0)hit={...CLEAR,t:Math.max(0,from.y/-step.y)}
    for(const s of this.solids){
      const t=cast(from,step,s,r,hit.t)
      if(t<hit.t)hit={...CLEAR,t}
    }
    const length=step.length()||1
    for(const f of this.fighters){
      if(!f.alive||f.team===owner.team)continue
      const {volumes}=f,to=f.middle.sub(from),along=clamp(to.dot(step)/length,0,length)
      if(to.addScaledVector(step,-along/length).length()>f.reach+r)continue
      const struck=first(from,step,volumes,r,hit.t)
      if(struck)hit={...struck,who:f.id}
    }
    return hit
  }
  slash(f,w,mount){
    const {spec}=w,{at,dir}=f.drive.muzzle(mount),step=dir.multiplyScalar(spec.reach)
    // A fast blade moves metres per tick. Fill in the strokes between the last tick and this one.
    const last=w.last[mount]||{at,step},tip=at.clone().add(step).distanceTo(last.at.clone().add(last.step)),strokes=Math.max(1,Math.ceil(tip/(spec.radius*2)))
    w.last[mount]={at,step}
    const root=f.drive.pos.clone().setY(at.y),wall=(from,by)=>Math.min(Infinity,...this.solids.map(s=>cast(from,by,s)))
    if(wall(root,at.clone().sub(root))<=1)return
    for(let k=1;k<=strokes;k++){
      const from=last.at.clone().lerp(at,k/strokes),by=last.step.clone().lerp(step,k/strokes),cover=wall(from,by)
      for(const e of this.fighters){
        if(!e.alive||e.team===f.team||w.struck.has(e.id))continue
        const hit=first(from,by,e.volumes,spec.radius,Math.min(1,cover))
        if(!hit)continue
        w.struck.add(e.id)
        this.strike(f,spec,{...hit,who:e.id},from.clone().addScaledVector(by,hit.t),e.drive.pos.clone().sub(f.drive.pos).setY(0).normalize())
      }
    }
  }

  // `source` is {shot} or {field} for a blow that did not come straight from the mech.
  strike(f,spec,hit,at,dir,source={}){if(hit.t<=1)this.blows.push([f,spec,hit,at,dir,source])}
  land(f,spec,hit,at,dir,source){
    if(source.shot||source.field||spec.splash||hit.who===null)this.emit('impact',{who:f.id,weapon:spec.id,...source,at:round(at),splash:spec.splash,struck:hit.who})
    if(hit.who!==null){
      const e=this.fighters[hit.who]
      if(spec.shove)this.shove(e,dir,spec.shove)
      this.damage(f,e,hit.zone,spec.damage,spec.id,at,dir,source);this.hinder(f,e,spec,source)
    }
    if(spec.splash)for(const e of this.fighters){
      if(!e.alive||e.team===f.team||e.id===hit.who)continue
      const spot=nearest(at,e.volumes),share=1-spot.near/spec.splash
      if(share<=0)continue
      if(spec.shove)this.shove(e,e.drive.pos.clone().sub(at),spec.shove*share)
      this.damage(f,e,spot.zone,spec.damage*share,spec.id,spot.at,e.centre.sub(at).normalize(),source);this.hinder(f,e,spec,source)
    }
    const left=spec.leaves
    if(!left||this.random()>=(left.chance??1))return
    if(left.mine)this.lay(f,{...spec,...left,leaves:null},'mine',at,{radius:left.trigger,left:left.life,arm:left.arm},source)
    else this.lay(f,spec,'pool',at,{radius:left.radius,left:left.time},source)
  }
  // Push a mech along the ground. One of mass 1 slides `metres`, a heavier one less.
  shove(f,dir,metres){f.drive.push.addScaledVector(dir.clone().setY(0).normalize(),metres*SKID/f.mech.chassis.mass)}
  hinder(f,e,{stun=0,slow=null},source={}){
    if(!e.alive||!stun&&!slow)return
    const fresh=stun>e.stun||slow&&!e.slow
    e.stun=Math.max(e.stun,stun)
    if(slow){
      e.slows=e.slows.filter(s=>s.factor!==slow.factor||s.left>slow.time)
      e.slows.push({factor:slow.factor,left:slow.time})
    }
    if(fresh)this.emit('hinder',{who:e.id,by:f.id,...source,stun,slow:slow?slow.factor:1})
  }
  footing(e){
    const {drive}=e,c=e.mech.chassis
    if(drive.altitude>.1)return 'air'
    if(drive.boost>.3||drive.walker?.gliding)return 'glide'
    return drive.walker?.active&&drive.vel.length()>.35*c.walk?'step':'planted'
  }
  jar(f,e,amount,spec){
    const K=globalThis.SKETCH?.footing
    if(!K||f===e||e.staggered>0)return
    if(e.calm>0)return
    if(K.trigger){
      // Everything wears balance down. Only a heavy hit, at the right moment, puts a worn mech on the ground.
      const limit=K.limit*Math.sqrt(e.mech.chassis.mass),foot=this.footing(e)
      const big=spec&&(spec.damage>=25||spec.kind==='missile'&&spec.damage>=14||spec.burst*spec.damage>=90&&spec.gap<=.02)
      if(big&&e.strain>=limit){f.tries=(f.tries||0)+1;if(K.trigger==='any'||foot!=='planted'){e.strain=0;e.staggered=K.time;e.stun=Math.max(e.stun,K.time);e.calm=K.time+K.calm;this.emit('stagger',{who:e.id,by:f.id,footing:foot});return}}
      e.strain=Math.min(limit*1.25,(e.strain||0)+amount);e.rest=K.rest
      return
    }
    e.strain=(e.strain||0)+(amount<K.light?amount*K.lightShare:amount)*K[this.footing(e)];e.rest=K.rest
    if(e.strain<K.limit*Math.sqrt(e.mech.chassis.mass))return
    e.strain=0;e.staggered=K.time;e.stun=Math.max(e.stun,K.time);e.calm=K.time+K.calm
    this.emit('stagger',{who:e.id,by:f.id,footing:this.footing(e)})
  }
  damage(f,e,struck,amount,weapon,at,dir,source={}){
    if(!e.alive)return
    if(source.field===undefined)this.jar(f,e,amount,f.weapons[weapon]?.spec)
    if((e.overheated||e.venting||e.mending>0)&&globalThis.SKETCH?.vent)amount*=globalThis.SKETCH.vent
    if(e.staggered>0&&f!==e){const K=globalThis.SKETCH.footing;amount*=e.zones[struck].vital?K.open:K.limb}
    let z=e.zones[struck]
    const {armor}=e.mech.zones[struck],facing=-dir.dot(turned(vector(0,0,1),e.drive.yaw))
    const side=dir.y<-.7?'top':facing>.5?'front':facing<-.5?'rear':'side'
    amount*=armor[side]
    const wsp=f.weapons[weapon]?.spec
    if(e.kit?.plates>0&&z.vital&&!z.lost&&side!=='rear'&&wsp){
      if(wsp.damage>=30&&amount>=20){amount*=.2;e.kit.plates--;e.kit.wear=0;e.used.plates++;this.emit('brick',{who:e.id,by:f.id,stopped:true})}
      else{e.kit.wear=(e.kit.wear||0)+amount;if(e.kit.wear>=BRICK){e.kit.wear=0;e.kit.plates--;this.emit('brick',{who:e.id,by:f.id,stopped:false})}}
    }
    if(z.lost){amount*=WRECK;z=Object.values(e.zones).find(z=>z.vital)}
    z.hp=Math.max(0,z.hp-amount)
    this.emit('hit',{who:e.id,by:f.id,weapon,...source,struck,zone:z.name,side,damage:Math.round(amount*10)/10,hp:Math.round(z.hp*10)/10,at:round(at)})
    if(z.hp>0||z.lost)return
    z.lost=true;e.touch()
    const {lost,weapons,sheds}=e.mech.zones[z.name],limp=e.wounds
    for(const id of weapons)e.weapons[id].disabled=true
    limp.speed*=lost.speed??1;limp.turn*=lost.turn??1;limp.jump&&=lost.jump??true
    this.emit('zone',{who:e.id,by:f.id,...source,zone:z.name,sheds,at:round(at)})
    if(z.vital){e.alive=false;this.emit('down',{who:e.id,by:f.id,...source,at:round(e.middle)})}
  }
  // Plain data for a scoreboard or a log.
  snapshot(){
    return {time:this.time,tick:this.tick,ended:this.ended,
      fighters:this.fighters.map(f=>({id:f.id,team:f.team,mech:f.mech.id,name:f.name,alive:f.alive,health:f.health,stun:f.stun,slow:f.slow?.factor??1,heat:f.heat,overheated:f.overheated,away:[...f.away],
        pos:round(f.drive.pos),yaw:f.drive.yaw,altitude:f.drive.altitude,speed:f.drive.vel.length(),status:f.drive.status,
        zones:Object.fromEntries(Object.values(f.zones).map(z=>[z.name,{hp:z.hp,max:z.max,lost:z.lost}])),
        weapons:Object.fromEntries(Object.values(f.weapons).map(w=>[w.id,{slot:w.spec.slot,phase:w.phase,wait:w.clock,disabled:w.disabled}]))})),
      shots:this.shots.map(s=>({id:s.id,who:s.who,weapon:s.weapon,kind:s.kind,at:round(s.at),vel:round(s.vel)})),
      fields:this.fields.map(p=>({id:p.id,kind:p.kind,who:p.who,weapon:p.weapon,at:round(p.at),radius:p.radius,left:p.left,arm:p.arm}))}
  }
}
