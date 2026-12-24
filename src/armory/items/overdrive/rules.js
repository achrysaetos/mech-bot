// Overdrive runs from one press until the mech cooks. Its legs and the clocks of its guns go faster, nothing cools it,
// and at 100 it overheats like any mech. Opening the vents drops the rods early.
import {hasty} from '../../../mech/jets.js'

const {max,min,PI}=Math
export const WILD={
  legs:1.35,guns:1.55,   // times as fast. From 1.6 the feet would glide
  heat:8.5,              // a second, on top of what the guns and the thrusters make
  start:.45              // seconds until all of it is there
}
const ID='overdrive',SPIN=21,BUSY=['firing','windup','ready']

export const rules=battle=>{
  const wild=f=>f.system(ID)?.wild||0
  function stop(f,s){s.on=false;s.rounds=0;battle.emit('overdrive',{who:f.id,on:false});battle.emit('empty',{who:f.id,system:ID})}
  // Time that the guns get on top.
  function hurry(f,extra){
    for(const w of Object.values(f.weapons)){
      if(w.clock&&BUSY.includes(w.phase))w.clock=max(1e-5,w.clock-extra)
      if(w.at!==undefined)w.at-=extra
    }
    const {reload={}}=f.recoil??{}
    for(const id in reload)reload[id]=max(0,reload[id]-extra)
  }
  return {
    // At the end of a round, before the crew counts what it can refill.
    clear(){for(const f of battle.fighters){const s=f.system(ID);if(s?.on)stop(f,s)}},
    pace:(factor,f)=>factor*(1+(WILD.legs-1)*wild(f)),
    cooling:(rate,f)=>f.system(ID)?.on&&!f.venting?0:rate,
    before(dt){
      for(const f of battle.fighters){
        const s=f.system(ID)
        if(!s)continue
        const {cues,tick}=f.drive
        // A new round puts it down somewhere else, with the core shut.
        if(tick<s.tick){if(s.on)stop(f,s);s.wild=0}
        s.tick=tick
        if(s.pressed&&s.left&&!s.on&&!f.overheated&&!f.venting&&!f.drive.fallen){s.on=true;battle.emit('overdrive',{who:f.id,on:true})}
        if(s.on){
          battle.warm(f,WILD.heat*dt)
          if(f.overheated||f.venting||s.lost||!f.alive)stop(f,s)
        }
        s.wild=hasty(s.wild,s.on?1:0,dt,WILD.start,.6)
        if(s.wild)hurry(f,(WILD.guns-1)*s.wild*dt)
        cues['wild.'+ID]=s.wild
        cues['rods.'+ID]=hasty(cues['rods.'+ID],s.on?1:0,dt,.12,.09)
        cues['open.'+ID]=hasty(cues['open.'+ID],s.on?1:0,dt,.3,1.6)
        cues['glow.'+ID]=hasty(cues['glow.'+ID],s.on?1:0,dt,WILD.start,5)
        s.turning=(s.turning||0)+((s.on?SPIN:0)-(s.turning||0))*min(1,dt/(s.on?.5:1.3))
        cues['spin.'+ID]=((cues['spin.'+ID]||0)+s.turning*dt)%(2*PI)
      }
    }
  }
}
