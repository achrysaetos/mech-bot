// One heat budget for guns, thrusters and jumps, and the vent that empties it.
import {FRAMES} from '../armory/stock.js'

export const HEAT={
  boost:7,jump:8,     // what lighting the thrusters and jumping cost. A mech on thrusters does not cool
  crack:15,           // the vents stay shut below this
  vent:55,            // heat that open vents dump per second
  least:.6,           // seconds that they stay open at least
  bare:1.5            // damage is multiplied by this while they are open
}
const BUSY=['windup','firing','active']
const exposed=f=>f.venting||f.overheated
// Thrusters burn on for a moment after the key is up.
const LIT=.5,burning=f=>f.input.boost||f.drive.boost>=LIT

export const heat=battle=>{
  for(const f of battle.fighters){
    Object.assign(f,{venting:false,ventLeft:0,vented:0,lit:false})
    Object.assign(f.drive,{vent:0,heat:0})
  }
  function hatch(f,open){f.venting=open;f.vented=0;battle.emit('vent',{who:f.id,open})}
  return {
    input(input,f){
      const busy=Object.values(f.weapons).some(w=>BUSY.includes(w.phase))
      if(f.venting){if(!f.alive||!f.heat||!input.vent&&f.vented>=HEAT.least)hatch(f,false)}
      else if(input.vent&&f.alive&&!f.stun&&!f.overheated&&!busy&&f.heat>=HEAT.crack)hatch(f,true)
      return exposed(f)?{...input,boost:false,jump:false}:input
    },
    before(dt){
      for(const f of battle.fighters){
        const {boost}=f.input
        // Letting go for a moment does not put the thrusters out.
        if(boost&&!f.lit&&f.drive.boost<LIT)battle.warm(f,HEAT.boost+(f.zones.machine?.lost?0:FRAMES[f.mech.fit?.frame]?.light??0))
        f.lit=boost
        if(battle.events.some(e=>e.type==='jump'&&e.who===f.id))battle.warm(f,HEAT.jump)
      }
    },
    cooling:(rate,f)=>f.venting?HEAT.vent:burning(f)?0:rate,
    ready:(yes,f)=>yes&&!f.venting,
    blow:(amount,{by,who})=>by!==who&&exposed(who)?amount*HEAT.bare:amount,
    after(dt){
      for(const f of battle.fighters){
        const {drive}=f,to=f.alive&&exposed(f)?1:0
        if(f.venting)f.vented+=dt
        f.ventLeft=f.venting?Math.max(f.heat/HEAT.vent,HEAT.least-f.vented):0
        drive.vent+=Math.max(-dt*4,Math.min(dt*4,to-drive.vent))
        drive.heat=Math.min(1,f.heat/100)
      }
    }
  }
}
