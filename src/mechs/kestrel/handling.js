// What Kestrel's body does with its guns. It fights from behind its left arm: hips bladed, the shield half
// up, the pike held close. Clip times for `wind` and `reload` run from 0 to 1.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'
import {CARRIED} from '../../mech/carried.js'

// A little more than half way to the stance. The shield turns on the forearm as the arm comes up, so it hangs
// upright in front of the left side.
const guard={
  base:{move:[.06,-.34,-.1],turn:[.02,-.24,0]},chest:[.07,0,0],neck:[.05,0,0],
  'pauldron.L':[-.19,0,0],'shoulder.L':[-.51,-.49,.09],'elbow.L':[.24,-.08,-.21],bearing:[.19,.05,.2],'elbow.R':[-.3,0,0]
}
// The forearm lies across the body and the shield stands on the floor in front of it. These are exact: the
// shield rides on the arm, and the fist just clears its back.
const across={'shoulder.L':[-.924,-.883,.158],'elbow.L':[.429,-.152,-.389],bearing:[0,0,0]}
// Behind the shield: weight on the back foot, chin under the rim. The joints of the shield and `plant` in
// mech.js sink the body. More than three degrees forward, and the chest touches the shield.
const cover={...across,base:{move:[.08,-.12,-.26],turn:[0,-.1,0]},chest:[-.03,.04,0],neck:[.1,.12,0],'elbow.R':[-.35,0,0]}
// Turns the forearm about the line of the barrel, as the upper arm sees it: the muzzle stays on the target.
const cant=k=>({kick:[0,.15*k,-.99*k]})
export const handling={
  kick:{chest:[1.6,.42,1.4],hips:[1.1,.42,2,.5],head:.6},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{
    // The spent slug goes out over the back of the forearm, and a flick of the wrist seats the next one.
    pike:{reload:clip({keys:[
      {t:0},{t:.3},
      {t:.5,ease:'out','elbow.R':cant(.4),chest:[0,-.03,-.02]},
      {t:.62,'elbow.R':cant(.44),chest:[0,-.03,-.02]},
      {t:.78,ease:'in','elbow.R':cant(-.1),chest:[.02,.02,0]},
      {t:1}
    ]}),
    // It knocks the barrel against the rim of the shield, and the flick of the wrist throws the bad round out.
    jam:clip({keys:[
      {t:0},{t:.12,ease:'soft','shoulder.R':{kick:[0,-.05,0]},'elbow.R':{kick:[.14,-.08,0]},chest:[.03,-.08,0],neck:[.18,-.3,0],'shoulder.L':[-.2,-.1,0]},
      {t:.5,ease:'hit','shoulder.R':{kick:[0,.42,0]},'elbow.R':{kick:[.04,.92,0]},base:{move:[.1,-.16,.08]},chest:[.05,-.12,.03],neck:[.2,.12,0],'shoulder.L':[-.56,-.82,.05],'elbow.L':[-.1,-.3,0]},
      {t:.59,ease:'out','shoulder.R':{kick:[0,.32,0]},'elbow.R':{kick:[-.02,.68,-.1]},base:{move:[0,-.06,-.02]},chest:[-.02,-.1,0],neck:[.18,0,0],'shoulder.L':[-.42,-.5,0],'elbow.L':[0,-.15,0]},
      {t:.84,ease:'soft','elbow.R':cant(.4),chest:[0,-.05,-.03],neck:[.14,-.28,0]},
      {t:.93,ease:'hit','elbow.R':cant(-.06),chest:[.02,.02,0]},
      {t:1}
    ]})},
    // Nobody can reach them. They tip up, the barrels are drawn back once, and all of it is thrown forward.
    guns:{cycle:{recoil:[[.3,0],[.58,1],[.66,1],[.72,0]]},jam:clip({keys:[
      {t:0},{t:.07,ease:'out',guns:{kick:[.07,0,0]},neck:[-.05,-.15,0]},
      {t:.34,ease:'soft',guns:{kick:[-.5,0,.1]},chest:[-.04,-.04,0],neck:[-.16,-.3,0]},{t:.64,guns:{kick:[-.54,0,.1]},chest:[-.06,-.04,0],neck:[-.16,-.3,0]},
      {t:.84,ease:'hit',guns:{kick:[.08,0,0]},base:{move:[0,-.1,.06]},chest:[.08,0,0],neck:[-.04,-.1,0]},{t:1}
    ]})},
    // Behind the shield the arm works alone. A chest that rocked along would lift the shield off the floor.
    breach:{...CARRIED.breach,dug:.25},
    // The cassettes come forward one after the other, and it shrugs them home.
    rack:{reload:clip({keys:[
      {t:0},{t:.06,ease:'out',base:{move:[-.05,-.16,-.05]},chest:[-.06,.03,-.04]},{t:.16},
      {t:.74},{t:.8,ease:'out',chest:[.03,-.04,.06],'pauldron.L':[0,0,.08]},{t:.84,ease:'hit',chest:[-.03,.03,-.05],'pauldron.L':[0,0,-.05]},{t:.92},{t:1}
    ]})}
  },
  // The arm hangs straight, and the shield plumb from its bearing: beside the leg, where it covers nothing.
  limp:{L:{'shoulder.L':[.1,0,.06],'elbow.L':[.5,0,-.05],bearing:[-.62,0,0]}},
  thump:.07,
  brace:{
    // The shield stands on the floor.
    ready:0,firm:['shoulder.L','elbow.L'],
    in:clip({keys:[
      {t:0},
      {t:.3,base:{move:[-.08,-.16,.14],turn:[.02,-.06,0]},chest:[.01,.02,0],'shoulder.L':[-.5,-.2,.05],'elbow.L':[.15,0,0],bearing:[.3,0,0]},
      {t:.82,ease:'in',...cover,base:{move:[.1,-.24,-.38],turn:[.01,-.06,0]}},
      {t:1,...cover}
    ]}),
    // It pushes the shield away in front of it and rises behind it.
    out:clip({keys:[
      {t:0,...cover},
      {t:.3,...cover,base:{move:[.08,-.16,-.2],turn:[.02,-.08,0]},chest:[0,.04,0],'elbow.R':[-.3,0,0]},
      {t:.68,ease:'soft',base:{move:[0,-.1,.28],turn:[.05,.06,0]},chest:[.05,0,0],'shoulder.L':[-.5,-.1,.1],'elbow.L':[.15,0,0],bearing:[.25,0,0]},
      {t:1}
    ]})
  },
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.38,.05]},chest:[.2,0,0],neck:[.16,0,0],'shoulder.L':[-.1,0,.1],'elbow.L':[-.5,0,0]}]})
}
