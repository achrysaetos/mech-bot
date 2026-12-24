// One kick to the side: the gills on the far side snap open, the chamber empties through them, and the nozzle on the
// near side stops the mech again. The way is set when the button goes down.
import {Vector3} from 'three'
import {turned} from '../../../mech/drive.js'
import {hasty} from '../../../mech/jets.js'

const vector=(...v)=>new Vector3(...v),{min,max,exp,abs,sign}=Math,round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
export const KICK={
  open:.05,rise:.05,burn:.21,  // seconds until the gills are open, until it has its full speed, and that it burns
  speed:28,brake:12,           // m/s for a mech of 45 t, and how eagerly it stops, per second
  heat:30,wait:1,              // the heat of a kick, and seconds from one to the next
  patience:1.6                 // seconds that a press waits for the mech to get out of its stance
}
const ID='sidejets',WALL=.5    // m/s in one tick that only a wall can take

export const rules=battle=>{
  const acts=new Map(),last=new Map()
  function step(f,s,dt){
    const {drive}=f,fit=f.alive&&!s.lost&&!drive.fallen&&!drive.staggered&&!f.swap
    let act=acts.get(f.id)
    if(act&&(drive.tick<act.tick||!fit)){acts.delete(f.id);act=null}
    if(abs(f.input.side||0)>.2)last.set(f.id,sign(f.input.side))
    if(!act&&s.pressed&&!s.clock&&fit&&!f.overheated&&!f.venting&&f.stun<=0){act={phase:'wait',t:0,way:sign(f.input.side||0)||last.get(f.id)||1};acts.set(f.id,act)}
    if(!act)return
    act.tick=drive.tick;act.t+=dt
    if(act.phase==='wait'){
      const {stand}=drive
      if(stand.locked||stand.rooted){if(act.t>KICK.patience)acts.delete(f.id);return}
      Object.assign(act,{phase:'open',t:0});s.clock=KICK.wait
    }
    if(act.phase==='open'&&act.t>=KICK.open){
      const axis=turned(vector(act.way,0,0),drive.yaw)
      Object.assign(act,{phase:'burn',t:0,axis,from:drive.vel.dot(axis),speed:KICK.speed*(45/drive.stand.tonnes)**.25})
      battle.warm(f,KICK.heat);battle.emit('kick',{who:f.id,at:round(f.middle),dir:round(axis),way:act.way})
    }
    if(!act.axis)return
    const {vel}=drive,now=vel.dot(act.axis),hit=act.sent!==undefined&&act.sent-now>WALL
    let to
    if(act.phase==='burn'){
      to=act.from+(act.speed-act.from)*min(1,act.t/KICK.rise)
      if(act.t>=KICK.burn||hit){act.phase='brake';act.t=0;if(!hit)battle.emit('kick',{who:f.id,at:round(f.middle),dir:round(act.axis.clone().negate()),way:-act.way,brake:true})}
    }else to=act.sent*exp(-KICK.brake*dt)
    if(hit)to=min(to,now)
    vel.addScaledVector(act.axis,to-now);act.sent=to
    if(act.phase==='brake'&&to<.8*f.mech.chassis.walk)acts.delete(f.id)
  }
  return {
    input(input,f){return acts.has(f.id)?{...input,boost:false,jump:false,brace:false}:input},
    before(dt){
      for(const f of battle.fighters){
        const s=f.system(ID)
        if(!s)continue
        step(f,s,dt)
        const {cues}=f.drive,act=acts.get(f.id),{phase,way=0}=act??{},burn=phase==='burn',brake=phase==='brake'&&act.t<.13
        // It leaves on the side that it kicks away from, and the other side brakes.
        const fire={left:burn&&way<0||brake&&way>0,right:burn&&way>0||brake&&way<0},gills={left:fire.left||phase==='open'&&way<0,right:fire.right||phase==='open'&&way>0}
        s.burn=max(0,burn?1:brake?.55:(s.burn||0)-dt/.05)
        for(const side of ['left','right']){
          cues[side+'.'+ID]=hasty(cues[side+'.'+ID],gills[side]?1:0,dt,KICK.open,.4)
          cues[side+'Burn.'+ID]=fire[side]?s.burn:max(0,(cues[side+'Burn.'+ID]||0)-dt/.05)
          cues[side+'Glow.'+ID]=hasty(cues[side+'Glow.'+ID],fire[side]?1:0,dt,.12,2.6)
        }
        // The engine slams over on its rails, and creeps back while the chamber fills.
        cues['shift.'+ID]=burn?hasty(cues['shift.'+ID],way,dt,.06,.06):hasty(cues['shift.'+ID],0,dt,.7,.7)
        cues['kick.'+ID]=burn?way:0
      }
    }
  }
}
