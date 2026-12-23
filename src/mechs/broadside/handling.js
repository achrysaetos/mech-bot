// What Broadside's body does with its guns. It fires all the time, so its recoil is not a blow but a wind that
// it leans into: it hunches while the barrels spin up, is pushed back on its heels, and digs forward again.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const both=(name,x,y=0,z=0)=>({[name+'.L']:[x,y,z],[name+'.R']:[x,-y,-z]})
const guard={base:{move:[0,-.36,-.02],turn:[.03,0,0]},chest:[.08,0,0],neck:[-.03,0,0],...both('shoulder',0,0,.14),...both('elbow',-.22,0,0)}
// Leaning into the fire like a man against a storm: hips low and ahead of the feet, the chest tipped so
// far that the pods lead, elbows locked against the ribs, the head up between the shoulders.
const press={base:{move:[0,-.95,.5],turn:[.24,0,0]},waist:[.08,0,0],chest:[.16,0,0],neck:[-.36,0,0],...both('shoulder',.22,0,-.05),...both('elbow',-.3,0,0)}
const spin=s=>({wind:clip({keys:[
  {t:0},
  {t:.6,base:{move:[0,-.1,.05]},chest:[.03,-s*.02,0]},
  {t:1,ease:'in',base:{move:[0,-.16,.1]},chest:[.05,-s*.03,0]}
]})})
// The pods tip back on their feet, the next load drops in, and they come down with a bang.
const pods=(k,late=0,from={})=>clip({keys:[
  {t:0,...from},{t:.05,ease:'out',base:{move:[0,-.2*k,-.08]},chest:[-.06*k,0,0]},{t:.14},
  {t:.4+late},
  {t:.52+late,ease:'soft','pods.L':{kick:[-.62,0,0]},'pods.R':{kick:[-.62,0,0]},chest:[.05,0,0],neck:[.05,0,0]},
  {t:.74+late,'pods.L':{kick:[-.62,0,0]},'pods.R':{kick:[-.62,0,0]},chest:[.05,0,0],neck:[.05,0,0]},
  {t:.8+late,ease:'hit','pods.L':{kick:[.04,0,0]},'pods.R':{kick:[-.55,0,0]},chest:[-.03,0,.03],base:{move:[0,-.08,0]}},
  {t:.86+late,ease:'hit','pods.R':{kick:[.04,0,0]},chest:[-.03,0,-.03],base:{move:[0,-.1,0]}},
  {t:.96+late*.5},{t:1}
]})
// Eighteen rockets push it down and back, and it stays down until the last one is out.
const hunch={base:{move:[0,-.62,-.14]},chest:[-.05,0,0],neck:[.08,0,0],...both('elbow',-.3)}
export const handling={
  // It never stops shaking as long as the barrels turn, and it answers slowly. The arms keep the stream on
  // its line while the body gives.
  kick:{arm:[4.4,.5,.6,.024],chest:[1.5,.4,1.8],hips:[.95,.5,2.4,.6],hold:.85},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{
    rotaryL:spin(1),rotaryR:spin(-1),
    rockets:{reload:pods(1)},
    ripple:{
      wind:clip({keys:[{t:0},{t:1,ease:'soft',base:{move:[0,-.6,-.1]},chest:[-.1,0,0],neck:[.12,0,0],...both('elbow',-.3)}]}),
      salvo:clip({keys:[{t:0},{t:.3,ease:'soft',...hunch},{t:1,...hunch}]}),
      reload:pods(1.6,.06,hunch)
    }
  },
  brace:{
    in:clip({keys:[
      {t:0},
      {t:.28,ease:'out',base:{move:[0,-.25,-.24],turn:[-.05,0,0]},chest:[-.07,0,0],neck:[.05,0,0],...both('elbow',-.15)},
      {t:.84,ease:'soft',...press,base:{move:[0,-.92,.6],turn:[.27,0,0]}},
      {t:1,...press}
    ]}),
    // The push is gone before the lean is: it falls a little forward and catches itself.
    out:clip({keys:[
      {t:0,...press},
      {t:.25,...press,base:{move:[0,-1.05,.62],turn:[.28,0,0]},chest:[.14,0,0],neck:[-.28,0,0]},
      {t:.85,ease:'soft',base:{move:[0,-.25,-.08],turn:[-.02,0,0]},chest:[-.02,0,0],neck:[.02,0,0]},
      {t:1}
    ]})
  },
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.5,0]},chest:[.18,0,0],neck:[.14,0,0],...both('shoulder',.15,0,.3),...both('elbow',-.2)}]})
}
