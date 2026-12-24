// A plain, sound pilot for a mech that has no book of its own.
import {off} from './answers.js'
import {drills} from './drills.js'

export const anyone=mech=>{
  const [near,far]=mech.pilot?.range||[20,60]
  return {
    side:1,near,
    plans:{
      ...drills({near}),off,
      press:{hold:[2.5,5],say:'Engaging.',want:()=>.5,
        begin:(s,p)=>{p.side=p.random()<.5?1:-1},
        orders:(s,p)=>({band:[near,far],pace:'run',side:.25*p.side})},
      strike:{hold:[1.5,3.5],say:'Now.',want:s=>s.open&&s.seen?1.1:0,done:s=>!s.open,
        orders:(s,p)=>({band:[near*.7,(near+far)/2],pace:'run',side:.1*p.side,care:.1,close:true,all:true,heat:97})},
      last:{own:true,hold:[4,9],say:'I am not finished.',want:s=>s.health<.25?.75:0,
        orders:(s,p)=>({band:[near,(near+far)/2],pace:'run',side:.3*p.side,care:.2,heat:95})}
    }
  }
}
