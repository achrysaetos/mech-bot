// One leap: it crouches while the engines swing down, they burn, and it comes down where its pilot steers it. A second
// press in the air cuts the engines and drops it at once. How hard it lands is how fast it falls.
import {Vector3} from 'three'
import {turned} from '../../../mech/drive.js'
import {nearest} from '../../../combat/shapes.js'
import {escape} from '../../../combat/contact.js'
import {hasty} from '../../../mech/jets.js'

const vector=(...v)=>new Vector3(...v),{min,max,hypot,sqrt,exp}=Math,round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
export const LEAP={
  crouch:.34,        // seconds before it lifts off, for a mech of mass 1
  hop:8,burn:.45,    // m/s that the legs give it, and seconds that the engines burn
  lift:12.8,         // m/s² of the engines, on top of its weight
  speed:14,steer:8,  // m/s over the ground, and m/s² with which it can still turn aside
  dive:30,fastest:30,// m/s² downwards after the second press, and the most it falls with
  heat:40,           // and nothing cools while it is up
  rest:.9,           // seconds after the landing in which it only gets up
  height:13.5,length:46// metres, at full speed on flat ground
}
const FALL=17.5      // m/s of a landing that hits as hard as the item says
const HEAVY=45       // tonnes of a mech that lands as hard as the item says
const CLEAR=.5       // metres from a roof in which it comes down
const DODGE=60       // m/s² with which the engines throw it off a roof

const ID='leapjets',falling=(h,vy,g)=>(vy+sqrt(vy*vy+2*g*max(0,h)))/g
export const rules=battle=>{
  const acts=new Map()
  // It does not come down on a roof. As soon as the pilot could no longer steer clear of one, the engines do it.
  function clear(f,v,dt,sink){
    const {drive,mech}=f,{altitude,vy}=drive,r=mech.chassis.radius+CLEAR
    for(const s of battle.solids){
      if(altitude<=s.height)continue
      const left=max(.05,falling(altitude-s.height,vy,sink)),out=escape(s,drive.pos.clone().addScaledVector(v,left),r)
      if(!out)continue
      const need=2*out.length()/left**2
      if(need>LEAP.steer)v.addScaledVector(out.normalize(),min(need,DODGE)*dt)
    }
  }
  function land(f,act){
    const {drive}=f,{spec}=f.weapons[ID],hard=min(1.6,act.fall/FALL),mass=min(1.5,max(.7,drive.stand.tonnes/HEAVY)),at=drive.pos.clone().setY(.3),power=hard*mass
    battle.emit('touchdown',{who:f.id,at:round(at),power:Math.round(power*100)/100})
    // The ground carries the blow to whoever stands near, and to the cover.
    battle.tell('landed',f,{...spec,damage:spec.damage*power},{t:0,who:null,zone:null},at,vector(0,-1,0),{})
    for(const e of battle.fighters){
      if(!e.alive||e.team===f.team||e.drive.altitude>2)continue
      const spot=nearest(at,e.volumes),share=1-spot.near/spec.splash
      if(share>0)battle.strike(f,{...spec,splash:0,damage:spec.damage*power*share,push:spec.push*mass},{t:0,who:e.id,zone:spot.zone},spot.at.clone(),e.drive.pos.clone().sub(drive.pos).setY(0).normalize())
    }
    f.recoil&&(f.recoil.left=max(f.recoil.left,LEAP.rest*drive.tempo*.7))
    Object.assign(act,{phase:'rest',t:0})
  }
  function step(f,s,dt){
    const {drive}=f,{tempo}=drive,{gravity}=f.mech.chassis,fit=f.alive&&!s.lost&&!drive.fallen&&!drive.staggered&&!f.swap
    let act=acts.get(f.id)
    // A new round puts it down somewhere else.
    if(act&&drive.tick<act.tick){acts.delete(f.id);act=null}
    if(!act&&s.pressed&&fit&&!f.overheated&&!f.venting&&drive.footing&&f.stun<=0){
      act={phase:'wait',t:0,vel:vector(),fall:0};acts.set(f.id,act)
    }
    if(!act)return
    act.tick=drive.tick;act.t+=dt
    if(!fit&&act.phase!=='rest'){if(act.phase!=='wait'&&act.phase!=='crouch')battle.emit('cut',{who:f.id});acts.delete(f.id);return}
    // Its feet have to be out of the stance first.
    if(act.phase==='wait'&&drive.stand.phase==='up'&&drive.impact<.35){act.phase='crouch';act.t=0;battle.emit('unfold',{who:f.id})}
    if(act.phase==='crouch'&&act.t>=LEAP.crouch*tempo){
      const {forward=0,side=0}=act.want??{},way=turned(vector(side,0,forward),drive.yaw)
      Object.assign(act,{phase:'burn',t:0,vel:way.lengthSq()>.01?way.setLength(LEAP.speed):drive.vel.clone().multiplyScalar(.35)})
      drive.vy=LEAP.hop;battle.warm(f,LEAP.heat)
      battle.emit('leap',{who:f.id,at:round(f.middle),dir:round(act.vel.clone().divideScalar(LEAP.speed))})
    }
    if(act.phase==='burn'||act.phase==='air'||act.phase==='dive'){
      if(drive.altitude<=0&&act.t>.1)return land(f,act)
      if(act.phase==='burn'){drive.vy+=(LEAP.lift+gravity)*dt;if(act.t>=LEAP.burn)act.phase='air'}
      if(act.phase!=='dive'&&act.t>.12&&s.pressed){act.phase='dive';battle.emit('cut',{who:f.id})}
      if(act.phase==='dive')drive.vy=max(-LEAP.fastest,min(drive.vy,2)-LEAP.dive*dt)
      act.fall=max(0,-drive.vy)
      // The legs do nothing up here, so whatever they did to the speed is taken back. A wall is not.
      const {vel}=act,{forward=0,side=0}=act.want??{},want=turned(vector(side,0,forward),drive.yaw)
      if(act.sent&&hypot(drive.vel.x-act.sent.x,drive.vel.z-act.sent.z)>.4)vel.copy(drive.vel)
      // A harpoon's cable still pulls, whichever end this mech is on. Nothing up here holds against it.
      for(const l of battle.cables??[])if(l.phase==='haul'&&(l.who===f.id||l.target===f.id))vel.addScaledVector(l.way.clone().setY(0),(l.who===f.id?1:-1)*l.force/drive.stand.tonnes*dt)
      if(want.lengthSq()>.01)vel.add(want.setLength(LEAP.speed).sub(vel).clampLength(0,LEAP.steer*dt))
      if(act.phase!=='burn')clear(f,vel,dt,act.phase==='dive'?LEAP.dive+gravity:gravity)
      drive.vel.copy(vel);act.sent=vel.clone()
    }
    if(act.phase==='rest'&&act.t>=LEAP.rest*tempo)acts.delete(f.id)
  }
  const up=f=>['burn','air','dive'].includes(acts.get(f.id)?.phase)
  return {
    cooling:(rate,f)=>up(f)?0:rate,
    input(input,f){
      const act=acts.get(f.id)
      if(!act)return input
      act.want={forward:input.forward,side:input.side}
      const still={...input,boost:false,jump:false,brace:false}
      if(act.phase==='rest'){const k=.15;return {...still,forward:(input.forward||0)*k,side:(input.side||0)*k}}
      return still
    },
    before(dt){
      for(const f of battle.fighters){
        const s=f.system(ID)
        if(!s)continue
        step(f,s,dt)
        const act=acts.get(f.id),{cues,tempo}=f.drive,phase=act?.phase
        const down=phase==='crouch'||phase==='burn'||phase==='air'
        s.burn=phase==='burn'?1:phase==='air'?max(0,s.burn-dt/.25):max(0,s.burn-dt/.06)||0
        cues['burn.'+ID]=s.burn
        cues['glow.'+ID]=hasty(cues['glow.'+ID],s.burn>.3?1:0,dt,.35,3.5)
        cues['swing.'+ID]=hasty(cues['swing.'+ID],down?1:0,dt,.8*LEAP.crouch*tempo,.9)
        cues['dip.'+ID]=phase==='crouch'?min(1,act.t/(LEAP.crouch*tempo)):0
        cues['leap.'+ID]=up(f)?1:0
      }
    }
  }
}
