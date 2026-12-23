// What Longreach's body does with its guns. Everything serves one shot: it goes quiet before it, takes it
// with the whole body, and works the bolt with its eyes still on the target.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const guard={base:{move:[.05,-.26,-.06],turn:[.02,-.34,0]},chest:[.05,0,-.02],neck:[.05,-.06,-.08],'shoulder.L':[-.34,-.1,.08],'elbow.L':[-.62,0,0]}
// The head comes over to the sight and the body sinks as if it held its breath.
const still=clip({keys:[
  {t:0},
  {t:.55,ease:'soft',base:{move:[-.05,-.3,.12]},chest:[.06,-.03,-.03],neck:[.08,-.05,-.12],'shoulder.L':[-.12,0,0]},
  {t:1,base:{move:[-.05,-.34,.14]},chest:[.07,-.03,-.03],neck:[.09,-.05,-.13],'shoulder.L':[-.13,0,0]}
]})
// The rifle tips up out of the shoulder, the bolt goes back and forward, and it drops into the aim again.
const bolt=clip({keys:[
  {t:0},{t:.26},
  {t:.4,ease:'soft','elbow.R':{kick:[-.1,.05,0]},chest:[-.02,.08,.03],neck:[.04,0,.04]},
  {t:.47,ease:'hit','elbow.R':{kick:[-.15,.05,0]},chest:[-.05,.11,.04],neck:[.04,0,.04]},
  {t:.56,'elbow.R':{kick:[-.12,.05,0]},chest:[-.02,.09,.03],neck:[.04,0,.04]},
  {t:.62,ease:'hit','elbow.R':{kick:[-.07,.04,0]},chest:[.04,.05,.01],neck:[.03,0,.02]},
  {t:.8,ease:'soft'},{t:1}
]})
// On its knee: the left forearm lies along the raised thigh with the hand over the knee.
const ON_KNEE={L:{at:[1.75,5.1,1.95],turn:[-.45,-1.4,0],space:'hip.L',elbow:[1,-.25,-.2]}}
const knelt={base:{move:[0,-.6,.1],turn:[.03,-.06,0]},chest:[.07,-.03,0],neck:[-.02,0,0],hand:ON_KNEE}
// The weight goes over to the right foot, the left one steps out, and then the whole frame drops onto the
// right knee. Nothing slows the fall: the floor does.
const kneel=clip({keys:[
  {t:0},
  {t:.2,ease:'soft',base:{move:[-.24,.04,-.16],turn:[-.03,0,-.03]},chest:[-.05,.05,.03],neck:[.02,0,0]},
  {t:.46,ease:'soft',base:{move:[.2,.12,.3],turn:[.06,0,.03]},chest:[.02,-.02,-.02],neck:[-.05,0,0]},
  {t:.6,base:{move:[.12,.05,.3],turn:[.07,0,.02]},chest:[-.02,-.03,0],neck:[-.04,0,0]},
  {t:.93,ease:'in',base:{move:[0,-1,.12],turn:[.03,-.06,0]},chest:[-.05,-.03,0],neck:[.02,0,0]},
  {t:1,...knelt}
]})
// It leans over the front foot, pushes itself off the knee with its hand, and the hips come up last.
const stand=clip({keys:[
  {t:0,...knelt},
  {t:.2,ease:'soft',base:{move:[.12,-.6,.5],turn:[.12,-.06,.02]},chest:[.2,-.02,.02],neck:[-.2,0,0],hand:ON_KNEE},
  {t:.45,base:{move:[.2,-.45,.62],turn:[.14,-.03,.03]},chest:[.22,0,.03],neck:[-.22,0,0],'shoulder.R':[-.1,0,0],hand:ON_KNEE},
  {t:.78,ease:'soft',base:{move:[.1,.1,.22],turn:[0,0,.01]},chest:[-.03,0,0],neck:[.02,0,0]},
  {t:1}
]})
// The breath held for the charged shot: only the head and the shoulders close in on the sight.
const charge=clip({keys:[
  {t:0},
  {t:.4,ease:'soft',chest:[.05,-.03,-.03],neck:[.07,-.05,-.12],waist:[.03,0,0]},
  {t:.8,chest:[.07,-.04,-.04],neck:[.1,-.05,-.16],waist:[.04,0,0]},
  {t:1,chest:[.08,-.04,-.04],neck:[.1,-.05,-.17],waist:[.05,0,0]}
]})
// 1.6 of the 14 seconds to the next charge it sits in its own steam: thrown back, sagging forward, one slow
// breath, before it can stand.
const cool=clip({keys:[
  {t:0},{t:.012,ease:'out',base:{move:[0,0,-.2]},waist:[-.06,0,0],chest:[-.2,0,0],neck:[.12,0,0]},
  {t:.052,ease:'soft',chest:[.2,.02,.02],waist:[.08,0,0],neck:[.14,0,.05]},
  {t:.08,ease:'soft',chest:[.07,.02,.02],waist:[.02,0,0],neck:[.02,0,.03]},
  {t:.108,ease:'soft',chest:[.13,0,0],waist:[.05,0,0],neck:[.02,0,0]},
  {t:.15,ease:'soft'},{t:1}
]})
export const handling={
  kick:{arm:[2.4,.5,.7,.18],chest:[1.55,.38,1.5],hips:[1.1,.4,1.5,.5]},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{rail:{wind:still,reload:bolt},overcharge:{wind:charge,reload:cool}},
  // The shoe of the knee lock comes down on the floor, or the bare knee once the lock is shot off.
  knee:['lock','knee.R'],brace:{in:kneel,out:stand},thump:.38,
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.35,0]},chest:[.14,0,.05],neck:[.12,0,0],'elbow.R':{kick:[.35,0,0]},'elbow.L':[-.3,0,0]}]})
}
