// What Broadside's body does with its guns. It fires all the time, so its recoil is not a blow but a wind that
// it leans into: it hunches while the barrels spin up, is pushed back on its heels, and digs forward again.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const both=(name,x,y=0,z=0)=>({[name+'.L']:[x,y,z],[name+'.R']:[x,-y,-z]})
const guard={base:{move:[0,-.36,-.02],turn:[.03,0,0]},chest:[.08,0,0],neck:[-.03,0,0],...both('shoulder',0,0,.14),...both('elbow',-.22,0,0)}
// Leaning into the fire: hips ahead, elbows locked against the ribs, head up between the pods.
const press={base:{move:[0,-.62,.42],turn:[.15,0,0]},chest:[.12,0,0],neck:[-.2,0,0],...both('shoulder',.1,0,-.06),...both('elbow',-.3,0,0)}
const spin=s=>({wind:clip({keys:[
  {t:0},
  {t:.6,base:{move:[0,-.1,.05]},chest:[.03,-s*.02,0]},
  {t:1,ease:'in',base:{move:[0,-.16,.1]},chest:[.05,-s*.03,0]}
]})})
// The pods tip back on their feet, the next load drops in, and they come down with a bang.
const pods=(k,late=0)=>clip({keys:[
  {t:0},{t:.05,ease:'out',base:{move:[0,-.2*k,-.08]},chest:[-.06*k,0,0]},{t:.14},
  {t:.4+late},
  {t:.52+late,ease:'soft','pods.L':{kick:[-.62,0,0]},'pods.R':{kick:[-.62,0,0]},chest:[.05,0,0],neck:[.05,0,0]},
  {t:.74+late,'pods.L':{kick:[-.62,0,0]},'pods.R':{kick:[-.62,0,0]},chest:[.05,0,0],neck:[.05,0,0]},
  {t:.8+late,ease:'hit','pods.L':{kick:[.04,0,0]},'pods.R':{kick:[-.55,0,0]},chest:[-.03,0,.03],base:{move:[0,-.08,0]}},
  {t:.86+late,ease:'hit','pods.R':{kick:[.04,0,0]},chest:[-.03,0,-.03],base:{move:[0,-.1,0]}},
  {t:.96+late*.5},{t:1}
]})
export const handling={
  // It never stops shaking as long as the barrels turn, and it answers slowly.
  kick:{arm:[3.4,.42,.7,.06],chest:[1.5,.4,1.8],hips:[.95,.5,2.4,.6]},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{
    rotaryL:spin(1),rotaryR:spin(-1),
    rockets:{reload:pods(1)},
    ripple:{
      wind:clip({keys:[{t:0},{t:1,ease:'soft',base:{move:[0,-.6,-.1]},chest:[-.1,0,0],neck:[.12,0,0],...both('elbow',-.3)}]}),
      reload:pods(1.6,.06)
    }
  },
  brace:{
    in:clip({keys:[
      {t:0},
      {t:.3,ease:'out',base:{move:[0,-.2,-.14],turn:[-.04,0,0]},chest:[-.04,0,0],...both('elbow',-.15)},
      {t:.85,ease:'in',...press,base:{move:[0,-.7,.52],turn:[.18,0,0]}},
      {t:1,...press}
    ]}),
    // The push is gone before the lean is: it falls a little forward and catches itself.
    out:clip({keys:[
      {t:0,...press},
      {t:.35,base:{move:[0,-.66,.6],turn:[.17,0,0]},chest:[.1,0,0],neck:[-.14,0,0],...both('elbow',-.2)},
      {t:.75,ease:'out',base:{move:[0,-.2,-.1],turn:[-.03,0,0]},chest:[-.05,0,0]},
      {t:1}
    ]})
  },
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.5,0]},chest:[.18,0,0],neck:[.14,0,0],...both('shoulder',.15,0,.3),...both('elbow',-.2)}]})
}
