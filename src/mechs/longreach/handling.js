// What Longreach's body does with its guns. Everything serves one shot: it goes quiet before it, takes it
// with the whole body, and works the bolt with its eyes still on the target.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const guard={base:{move:[.05,-.26,-.06],turn:[.02,-.34,0]},chest:[.05,0,-.02],neck:[.05,-.06,-.08],'shoulder.L':[-.34,-.1,.08],'elbow.L':[-.62,0,0]}
// The head comes over to the sight and the body sinks as if it held its breath.
const still=k=>clip({keys:[
  {t:0},
  {t:.55,ease:'soft',base:{move:[-.05,-.3*k,.12]},chest:[.06*k,-.03,-.03],neck:[.08,-.05,-.12*k],'shoulder.L':[-.12,0,0]},
  {t:1,base:{move:[-.05,-.34*k,.14]},chest:[.07*k,-.03,-.03],neck:[.09,-.05,-.13*k],'shoulder.L':[-.13,0,0]}
]})
// The rifle tips up out of the shoulder, the bolt goes back and forward, and it drops into the aim again.
const bolt=clip({keys:[
  {t:0},{t:.26},
  {t:.4,ease:'soft','elbow.R':{kick:[-.3,.12,0]},chest:[-.02,.08,.03],neck:[.04,0,.04]},
  {t:.47,ease:'hit','elbow.R':{kick:[-.42,.12,0]},chest:[-.05,.11,.04],neck:[.04,0,.04]},
  {t:.56,'elbow.R':{kick:[-.36,.12,0]},chest:[-.02,.09,.03],neck:[.04,0,.04]},
  {t:.62,ease:'hit','elbow.R':{kick:[-.24,.1,0]},chest:[.04,.05,.01],neck:[.03,0,.02]},
  {t:.8,ease:'soft'},{t:1}
]})
export const handling={
  kick:{arm:[2.4,.5,.7,.1],chest:[1.55,.38,1.5],hips:[1.1,.4,1.5,.5]},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{rail:{wind:still(1),reload:bolt},overcharge:{wind:still(1.7)}},
  thump:.24,
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.35,0]},chest:[.14,0,.05],neck:[.12,0,0],'elbow.R':{kick:[.35,0,0]},'elbow.L':[-.3,0,0]}]})
}
