// What Broadside's body does with its guns. It fires all the time, so its recoil is not a blow but a wind that
// it leans into: it hunches while the barrels spin up, is pushed back on its heels, and digs forward again.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const both=(name,x,y=0,z=0)=>({[name+'.L']:[x,y,z],[name+'.R']:[x,-y,-z]})
const guard={base:{move:[0,-.36,-.02],turn:[.03,0,0]},chest:[.08,0,0],neck:[-.03,0,0],...both('shoulder',0,0,.14),...both('elbow',-.22,0,0)}
// Leaning into the fire like a man against a storm: hips low and ahead of the feet, the chest tipped so
// far that the pods lead, elbows locked against the ribs, the head up between the shoulders.
const press={base:{move:[0,-.95,.5],turn:[.24,0,0]},waist:[.08,0,0],chest:[.16,0,0],neck:[-.36,0,0],...both('shoulder',.22,0,-.05),...both('elbow',-.3,0,0)}
const spin=(side,s)=>({wind:clip({keys:[
  {t:0},
  {t:.6,base:{move:[0,-.1,.05]},chest:[.03,-s*.02,0]},
  {t:1,ease:'in',base:{move:[0,-.16,.1]},chest:[.05,-s*.03,0]}
]}),
// The barrels go up, and it pounds the breech down on its hip with all its weight until the round falls out.
jam:clip({keys:[
  {t:0},{t:.07,ease:'out',['elbow.'+side]:{kick:[.12,0,0]},chest:[.03,s*.05,0],neck:[.12,s*.3,0]},
  {t:.38,ease:'soft',['shoulder.'+side]:{kick:[-.26,0,s*.04]},['elbow.'+side]:{kick:[-1.1,0,0]},base:{move:[0,.08,-.04]},chest:[-.07,s*.06,s*.05],neck:[.1,s*.4,0]},
  {t:.52,ease:'hit',['shoulder.'+side]:{kick:[.12,0,-s*.34]},['elbow.'+side]:{kick:[-1.16,0,0]},base:{move:[s*.14,-.44,.04]},chest:[.1,s*.04,-s*.1],neck:[.14,s*.3,0]},
  {t:.61,ease:'out',['shoulder.'+side]:{kick:[-.06,0,-s*.12]},['elbow.'+side]:{kick:[-1.04,0,0]},base:{move:[s*.05,-.14,0]},chest:[.01,s*.05,-s*.02],neck:[.12,s*.35,0]},
  {t:.95,ease:'soft',['elbow.'+side]:{kick:[.05,0,0]},chest:[.02,0,0]},{t:1}
]})})
export const handling={
  // It never stops shaking as long as the barrels turn, and it answers slowly. The arms keep the stream on
  // its line while the body gives.
  kick:{arm:[4.4,.5,.6,.024],chest:[1.5,.4,1.8],hips:[.95,.5,2.4,.6],hold:.85},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{
    rotary:spin('R',-1)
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
