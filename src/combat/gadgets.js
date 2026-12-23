// The three support systems that only the armory hands out. The boxes themselves are in support.js.
//   flush     dumps a third of the coolant at once, for guns that ran hot at the wrong moment
//   mines     drops a mine behind the mech, for whoever comes after it
//   sounder   hears where the others are through walls and smoke for a few seconds
import {Vector3} from 'three'

export const FLUSH={heat:45,rest:3}
export const MINE={id:'mines',name:'Mine',kind:'mine',family:'explosive',damage:85,splash:7,trigger:4.5,radius:.3,shove:1.2,push:.5,slow:null,stun:0,leaves:null,heat:0,left:75,arm:1.2,rest:1.5}
export const SOUNDER={time:7,rest:1.5}
const PRESS={flush:'flush',mines:'mine',sounder:'sound'}

export const gadgets=battle=>{
  const held=battle.fighters.map(()=>({})),heard=battle.fighters.map(()=>-Infinity)
  // Whether another team hears where this mech is.
  battle.heard=f=>battle.time<heard[f.id]
  const use={
    flush(f){
      const saved=Math.min(f.heat,FLUSH.heat)
      f.heat-=saved
      return {heat:Math.round(f.heat),saved:Math.round(saved)}
    },
    mines(f){
      const at=f.mech.mounts.mines?f.drive.muzzle('mines').at:f.middle
      battle.lay(f,MINE,'mine',at,{radius:MINE.trigger,left:MINE.left,arm:MINE.arm})
      return {}
    },
    sounder(f){
      for(const e of battle.fighters)if(e.team!==f.team&&e.alive)heard[e.id]=battle.time+SOUNDER.time
      return {time:SOUNDER.time}
    }
  },rest={flush:FLUSH.rest,mines:MINE.rest,sounder:SOUNDER.rest}
  return {
    sees:(yes,from,e)=>yes||battle.heard(e),
    before(){
      for(const f of battle.fighters)for(const id in use){
        const now=!!f.input[PRESS[id]],press=now&&!held[f.id][id]
        held[f.id][id]=now
        if(!press||!f.alive)continue
        const s=f.system(id)
        if(!s||s.lost||!s.left||s.clock||id==='flush'&&f.heat<15)continue
        s.rounds--;s.clock=rest[id]
        const {x,y,z}=f.mech.mounts[id]?f.drive.muzzle(id).at:f.middle.add(new Vector3(0,f.mech.height/2,0))
        battle.emit('gadget',{who:f.id,system:id,at:[x,y,z].map(n=>Math.round(n*1e3)/1e3),left:s.left,...use[id](f)})
        if(!s.left)battle.emit('empty',{who:f.id,system:id})
      }
    }
  }
}
