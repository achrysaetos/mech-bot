// The rules of a fight, without a browser. Interface reference: src/combat/README.md
import {Vector3, MathUtils} from 'three'
import {TIMESTEP, LIMIT, SKID, loft} from '../mech/drive.js'
import {cast, first, nearest, solid} from './shapes.js'
import {settle} from './contact.js'
import {Fighter} from './fighter.js'
import {systems as standard} from './systems.js'

const vector=(...v)=>new Vector3(...v),{clamp}=MathUtils,DOWN=vector(0,-1,0)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
const HOT=100,COOLED=40,WRECK=.5,DEEP=6,PULSE=.25,CLEAR={t:Infinity,who:null,zone:null}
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

export class Battle{
  // `toughness` multiplies the health of the core, `parts` that of everything else. `systems` are the extra rules in systems.js. An empty list gives the bare battle.
  constructor({fighters,arena={},seed=1,toughness=1,parts=toughness,systems=standard}){
    this.arena={radius:arena.radius||LIMIT,solids:arena.solids||[],wall:arena.wall||null}
    this.solids=this.arena.solids.map(solid)
    Object.assign(this,{toughness,parts,seed:seed>>>0,time:0,tick:0,ended:false,shots:[],fields:[],events:[],blows:[],count:0})
    this.fighters=fighters.map((entry,id)=>new Fighter(entry,id,toughness,parts))
    this.systems=systems.flatMap(make=>make(this))
  }
  // Other scenery from now on: the cover of the next round.
  restage(solids){const before=this.solids;this.arena.solids=solids;this.solids=solids.map(solid);this.tell('restage',solids,before);this.emit('restage',{solids:solids.map(s=>s.id)})}
  // Call a hook on every system that has it.
  tell(hook,...args){for(const s of this.systems)s[hook]?.(...args)}
  // Let every system that has this hook change a value, one after the other.
  ask(hook,value,...args){
    for(const s of this.systems)if(s[hook])value=s[hook](value,...args)
    return value
  }
  random(){
    this.seed=this.seed+0x6D2B79F5>>>0
    let t=Math.imul(this.seed^this.seed>>>15,this.seed|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
  // Everyone reads the events at the end of the tick. The mech that an event is about hears it at once.
  emit(type,detail){
    const e={type,time:Math.round(this.time*1e4)/1e4,...detail}
    this.events.push(e);this.fighters?.[detail.who]?.drive.hear(e)
  }
  // Advance one tick. inputs[i] drives fighters[i]. Returns what happened, oldest first.
  step(inputs=[]){
    const dt=TIMESTEP
    this.events=[];this.time+=dt;this.tick++
    for(const f of this.fighters){f.obey(this.ask('input',inputs[f.id]??{},f));this.move(f,dt)}
    settle(this)
    for(const f of this.fighters){f.drive.pose();f.touch()}
    this.tell('before',dt)
    for(const f of this.fighters){
      if(f.alive)this.cool(f,dt)
      for(const w of Object.values(f.weapons))this.operate(f,w,dt)
    }
    for(const s of this.shots)if(!s.spent)s.back?this.comeback(s,dt):this.fly(s,dt)
    for(const p of this.fields)this.linger(p,dt)
    // Everything that strikes in one tick lands together, so the order of the fighters decides nothing.
    for(const blow of this.blows.splice(0))this.land(...blow)
    this.tell('after',dt)
    this.shots=this.shots.filter(s=>!s.spent);this.fields=this.fields.filter(p=>!p.spent)
    const standing=new Set(this.fighters.filter(f=>f.alive).map(f=>f.team))
    if(!this.ended&&standing.size<=1&&new Set(this.fighters.map(f=>f.team)).size>1){
      this.ended=true;this.emit('end',{team:[...standing][0]??null})
    }
    return this.events
  }
  move(f,dt){
    const {drive}=f,who=f.id
    f.stun=tock(f.stun,dt)
    drive.limit=this.arena.radius-f.mech.chassis.radius
    const pace=this.ask('pace',1,f)
    Object.assign(drive.limp,f.wounds,{speed:f.wounds.speed*(f.slow?.factor??1)*pace,turn:f.wounds.turn*pace,fallen:!f.alive})
    f.slows=f.slows.filter(s=>(s.left=tock(s.left,dt))>0)
    const high=drive.altitude,vy=drive.vy
    drive.step(f.input,dt)
    for(const {id,at} of drive.landed)this.emit('step',{who,leg:id,at:round(at)})
    for(const m of drive.marks.splice(0))this.emit('motion',{who,...m})
    if(drive.vy>0&&vy<=0&&high<=0)this.emit('jump',{who,at:round(f.middle)})
    if(high>0&&drive.altitude===0)this.emit('land',{who,at:round(f.middle)})
  }
  cool(f,dt){
    f.heat=Math.max(0,f.heat-this.ask('cooling',f.mech.cooling,f)*dt)
    if(f.overheated&&f.heat<=COOLED){f.overheated=false;this.emit('cooled',{who:f.id})}
  }
  // Everything that heats a mech goes through here.
  warm(f,amount){
    f.heat+=this.ask('warmth',amount,f)
    if(f.heat>=HOT&&!f.overheated){f.overheated=true;this.emit('overheat',{who:f.id})}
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
    if(spec.kind==='ram'||spec.kind==='gear')return
    if(w.disabled||!f.alive||f.stun>0){
      for(const cue of [strike,raise])cues[cue]=lower(cues[cue],dt)
      if(['firing','active','recover'].includes(w.phase))w.clock=spec.cooldown
      if(w.phase!=='away')w.phase='ready'
      return
    }
    const swings=spec.kind==='melee'||spec.kind==='slam'
    if(w.phase==='ready'&&f.input[spec.slot]&&!f.overheated&&!w.clock&&(spec.kind!=='slam'||f.drive.footing)&&this.ask('ready',true,f,w)){
      this.warm(f,spec.heat*this.part(spec)*f.given('heat'))
      if(swings){w.phase='windup';w.clock=spec.windup;w.struck=new Set();w.last={};this.emit('swing',{who:f.id,weapon:id})}
      else if(spec.windup){w.phase='windup';w.clock=spec.windup;this.emit('charge',{who:f.id,weapon:id,windup:spec.windup})}
      else{w.phase='firing';w.left=spec.burst}
    }
    if(!swings&&w.phase==='windup'){
      cues[raise]=1-w.clock/spec.windup
      if(!w.clock){w.phase='firing';w.left=spec.burst}
    }else if(!swings&&cues[raise])cues[raise]=Math.max(0,cues[raise]-dt/spec.recover)
    if(w.phase==='firing'&&!w.clock){
      const sent=spec.burst-w.left,next=spec.row&&sent&&sent%spec.row===0
      // A salvo in rows goes on if the trigger is still held when the next row is due. A short one is cheaper and is loaded sooner.
      if(next&&!f.input[spec.slot]){w.phase='ready';w.left=0;w.clock=spec.cooldown*sent/spec.burst-spec.gap;this.emit('short',{who:f.id,weapon:id});return}
      if(next)this.warm(f,spec.heat*this.part(spec)*f.given('heat'))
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
  // The share of its heat that one pull of the trigger costs at once.
  part({row,burst}){return row?row/burst:1}
  // Mounts take turns, or the one that points closest to the aim point fires.
  barrel(f,w){
    const {mounts,pick}=w.spec,{aim}=f.input
    if(pick!=='aimed'||!aim)return mounts[w.turn++%mounts.length]
    const off=m=>{const {at,dir}=f.drive.bore(m);return dir.angleTo(vector(...aim).sub(at))}
    return mounts.map(m=>[off(m),m]).sort((a,b)=>a[0]-b[0])[0][1]
  }
  // The way a shot from `at` would leave this mount now, before any scatter.
  line(f,spec,at,dir,mount=spec.mounts[0]){
    const {aim}=f.input
    if(!aim)return dir
    const want=vector(...aim).sub(at)
    if(spec.drop)loft(want,spec)
    return steer(dir,want.normalize(),spec.gimbal*f.grasp(mount))
  }
  scatter(f,spec,line,mount){return this.stray(line,this.ask('spread',spec.spread,f,spec,mount))}
  // A line within `spread` radians of another.
  stray(line,spread){
    const dir=line.clone()
    if(spread){
      const side=vector(dir.z,0,-dir.x).normalize(),up=vector().crossVectors(dir,side)
      const a=this.random()*Math.PI*2,r=Math.sqrt(this.random())*Math.tan(spread)
      dir.addScaledVector(side,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r).normalize()
    }
    return dir
  }
  fire(f,w){
    const {spec}=w,who=f.id,weapon=w.id,mount=this.barrel(f,w),{at,dir:barrel}=f.drive.bore(mount)
    if(!this.ask('fires',true,f,w,mount)){this.emit('misfire',{who,weapon,mount,at:round(at),dir:round(barrel)});return}
    // A canister sends several balls down one barrel, each on its own line.
    const {pellets}=spec,line=this.ask('line',this.line(f,spec,at,barrel,mount),f,spec,mount),dirs=Array.from({length:pellets||1},()=>this.scatter(f,spec,line,mount)),dir=pellets?line:dirs[0]
    const ids=['shell','missile'].includes(spec.kind)?dirs.map(()=>++this.count):[null],[shot]=ids
    f.drive.cues['recoil.'+weapon]=1
    this.emit('fire',{who,weapon,mount,shot,at:round(at),dir:round(dir),...pellets&&{pellets,shots:ids}})
    this.tell('fired',f,w,at,dir)
    if(spec.kind==='mine'){this.lay(f,spec,'mine',at,{radius:spec.trigger,left:spec.life,arm:spec.arm});return}
    // A barrel may already reach through a wall or an enemy. The shot then starts where it entered.
    const root=f.drive.pos.clone().setY(at.y),reach=at.clone().sub(root),block=this.trace(root,reach,spec.radius,f)
    if(block.t<=1)at.copy(root).addScaledVector(reach,block.t+1e-4)
    if(spec.kind==='beam'){
      const step=dir.clone().multiplyScalar(spec.range),hit=this.trace(at,step,spec.radius,f)
      const end=at.clone().addScaledVector(step,Math.min(1,hit.t))
      const heat=spec.cut?this.dwell(w,hit,dir):0
      this.emit('beam',{who,weapon,from:round(at),to:round(end),...spec.cut&&{heat:Math.round(heat*100)/100}})
      this.strike(f,heat?{...spec,damage:spec.damage*(1+(spec.cut-1)*heat)}:spec,hit,end,dir)
      return
    }
    if(spec.throws){f.away.add(spec.throws);f.touch()}
    const target=spec.kind==='missile'?this.lock(f,at,dir):null
    dirs.forEach((dir,i)=>this.shots.push({id:ids[i],who,weapon,spec,kind:spec.kind,mount,at:at.clone(),vel:dir.multiplyScalar(spec.speed),left:spec.range,seek:Math.min(1.3,f.strain.sight),target,back:false,spent:false}))
  }
  // How deep a cutting beam has got, from 0 to 1. The plate on that side has to go first. It starts again on
  // another part, and never gets through a core, not by way of a stump either.
  dwell(w,{who,zone},dir){
    const e=this.fighters[who],z=e?.zones[zone],spot=!z||z.vital||z.lost||z.plate?.[e.facing(zone,dir)]>0?null:who+zone
    w.depth=spot&&w.spot===spot&&w.left<w.spec.burst?Math.min(1,w.depth+1/(w.spec.burst-1)):0
    w.spot=spot
    return w.depth
  }
  // The enemy named in the input, or else the one closest to the line of fire.
  lock(f,at,dir){
    const foes=this.fighters.filter(e=>e.alive&&e.team!==f.team&&this.sees(f.drive.pos,e))
    const named=foes.find(e=>e.id===f.input.target)
    if(named)return named.id
    const rank=foes.map(e=>[e.centre.sub(at).angleTo(dir),e.id]).sort((a,b)=>a[0]-b[0])
    return rank.length&&rank[0][0]<.9*Math.min(1,f.strain.sight)?rank[0][1]:null
  }
  // Can `e` be made out from a point? Scenery does not count here, only what hides a mech, such as smoke.
  sees(from,e){return this.ask('sees',true,from,e)}
  fly(s,dt){
    const {spec}=s,owner=this.fighters[s.who]
    const foe=s.target===null?null:this.fighters[s.target],goal=foe?.alive&&this.sees(s.at,foe)?this.ask('seek',foe.centre,s):null
    if(goal){
      const speed=s.vel.length(),dir=s.vel.clone().divideScalar(speed)
      s.vel.copy(steer(dir,goal.sub(s.at).normalize(),spec.homing*s.seek*dt)).multiplyScalar(speed)
    }
    if(spec.drop)s.vel.y-=spec.drop*dt
    // An item can move its own shot, or burst it early. It then hands back null.
    const step=s.vel.clone().multiplyScalar(dt),hit=this.ask('flight',this.trace(s.at,step,spec.radius,owner),s,step,dt)
    if(!hit)return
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
        this.damage(owner,e,zone,spec.leaves.dps*PULSE,spec.id,at,vector(0,1,0),source,spec)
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
      if(t<hit.t)hit={...CLEAR,t,material:s.material}
    }
    const length=step.length()||1
    for(const f of this.fighters){
      if(!f.alive||f.team===owner.team)continue
      const {volumes}=f,to=f.middle.sub(from),along=clamp(to.dot(step)/length,0,length)
      if(to.addScaledVector(step,-along/length).length()>f.reach+r)continue
      const struck=first(from,step,volumes,r,hit.t)
      if(struck)hit={...struck,who:f.id}
    }
    return this.ask('trace',hit,from,step,r,owner)
  }
  slash(f,w,mount){
    const {spec}=w,{at,dir}=f.drive.bore(mount),step=dir.multiplyScalar(spec.reach)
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
    if(source.shot||source.field||spec.splash||hit.who===null)this.emit('impact',{who:f.id,weapon:spec.id,...source,at:round(at),splash:spec.splash,struck:hit.who,...hit.material&&{material:hit.material}})
    this.tell('landed',f,spec,hit,at,dir,source)
    if(hit.who!==null){
      const e=this.fighters[hit.who],own=!e.aloft.has(hit.zone)
      if(spec.shove&&own)this.shove(e,dir,spec.shove)
      this.damage(f,e,hit.zone,spec.damage,spec.id,at,dir,source,spec);if(own)this.hinder(f,e,spec,source)
    }
    if(spec.splash)for(const e of this.fighters)if(e.alive&&e.team!==f.team)for(const body of e.bodies){
      const own=!e.aloft.has(body[0].zone)
      if(e.id===hit.who&&(own?!e.aloft.has(hit.zone):body[0].zone===hit.zone))continue
      const spot=nearest(at,body),share=1-spot.near/spec.splash
      if(share<=0)continue
      if(spec.shove&&own)this.shove(e,e.drive.pos.clone().sub(at),spec.shove*share)
      this.damage(f,e,spot.zone,spec.damage*share,spec.id,spot.at,(own?e.centre:spot.at.clone()).sub(at).normalize(),source,spec);if(own)this.hinder(f,e,spec,source)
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
  // `spill` is what is left of a blow that has hit a plate before, and pushed the mech with all it had.
  damage(f,e,struck,amount,weapon,at,dir,source={},spec=null,spill=false){
    if(!e.alive)return
    const zone=this.ask('zone',struck,{who:e,spec,amount})
    let z=e.zones[zone]
    const flying=e.aloft.get(zone)
    if(flying&&z.lost)return
    const {armor,bolted}=e.mech.zones[zone],side=e.facing(zone,dir)
    const bare=amount*armor[side]
    amount=this.ask('blow',bare,{by:f,who:e,zone:z,struck,spec,weapon,side,at,dir,source,spill})
    if(!amount)return
    if(z.lost){amount*=WRECK;z=Object.values(e.zones).find(z=>z.vital)}
    const over=bolted&&!z.lost?Math.max(0,amount-z.hp):0,rest=over/amount*bare/armor[side]
    amount-=over;z.hp=Math.max(0,z.hp-amount)
    this.emit('hit',{who:e.id,by:f.id,weapon,...source,struck,zone:z.name,side,damage:Math.round(amount*10)/10,hp:Math.round(z.hp*10)/10,at:round(at),dir:round(dir),...flying&&{aloft:true}})
    if(z.hp>0||z.lost)return
    z.lost=true;e.touch()
    const {weapons,sheds}=e.mech.zones[z.name]
    for(const id of weapons)e.weapons[id].disabled=true
    e.assess()
    this.emit('zone',{who:e.id,by:f.id,...source,zone:z.name,sheds,at:round(at),...flying&&{vel:round(flying.vel)}})
    if(over)this.beyond(f,e,rest,weapon,at,dir,source,spec)
    if(z.vital){e.alive=false;this.emit('down',{who:e.id,by:f.id,...source,at:round(e.middle)})}
  }
  // What a plate that is bolted on could not stop goes on to whatever is behind it.
  beyond(f,e,amount,weapon,at,dir,source,spec){
    const way=dir.clone().normalize(),step=way.clone().multiplyScalar(DEEP),from=at.clone().addScaledVector(way,-.2),hit=first(from,step,e.volumes,spec?.radius??0,1)
    if(hit)this.damage(f,e,hit.zone,amount,weapon,from.addScaledVector(step,hit.t),dir,source,spec,true)
  }
  // Take everything out of the air and off the floor.
  clear(){
    for(const s of this.shots)this.emit('fade',{shot:s.id,at:round(s.at)})
    for(const p of this.fields)this.emit('fade',{field:p.id,at:round(p.at)})
    this.shots=[];this.fields=[];this.tell('clear')
  }
  // Plain data for a scoreboard or a log.
  snapshot(){
    return {time:this.time,tick:this.tick,ended:this.ended,
      fighters:this.fighters.map(f=>({id:f.id,team:f.team,mech:f.mech.id,name:f.name,alive:f.alive,health:f.health,stun:f.stun,open:f.open,brace:f.braceState,slow:f.slow?.factor??1,heat:f.heat,overheated:f.overheated,away:[...f.away],
        support:f.support.map(({id,left,full,lost,on})=>({id,left,full,lost,on})),
        pos:round(f.drive.pos),yaw:f.drive.yaw,altitude:f.drive.altitude,speed:f.drive.vel.length(),status:f.drive.status,
        zones:Object.fromEntries(Object.values(f.zones).map(z=>[z.name,{hp:z.hp,max:z.max,lost:z.lost,...z.plate&&{plate:{...z.plate}}}])),
        works:Object.fromEntries(Object.values(f.works).map(w=>[w.id,{wear:w.wear,stage:w.stage}])),
        weapons:Object.fromEntries(Object.values(f.weapons).map(w=>[w.id,{slot:w.spec.slot,phase:w.phase,wait:w.clock,disabled:w.disabled,...w.gun!==undefined&&{held:w.held,shots:w.shots}}]))})),
      shots:this.shots.map(s=>({id:s.id,who:s.who,weapon:s.weapon,kind:s.kind,at:round(s.at),vel:round(s.vel)})),
      fields:this.fields.map(p=>({id:p.id,kind:p.kind,who:p.who,weapon:p.weapon,at:round(p.at),radius:p.radius,left:p.left,arm:p.arm})),
      clouds:(this.clouds||[]).map(c=>({id:c.id,who:c.who,at:round(c.at),radius:c.radius,left:c.left}))}
  }
}
