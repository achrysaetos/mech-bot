// What Kestrel's body does with its guns. It fights from behind its left arm: hips bladed, the shield half
// up, the pike held close. Clip times for `wind` and `reload` run from 0 to 1.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const guard={
  base:{move:[.06,-.34,-.1],turn:[.02,-.24,0]},chest:[.07,0,0],neck:[.05,0,0],
  'shoulder.L':[-.55,-.22,0],'elbow.L':[-.78,0,0],'wrist.L':[.99,-.73,-.62],'elbow.R':[-.3,0,0]
}
// Behind the shield: weight on the back foot, chin under the rim.
const cover={base:{move:[.1,-.98,-.34],turn:[.1,-.34,0]},chest:[.16,.04,0],neck:[.06,.12,0],'elbow.R':[-.35,0,0]}
// Turns the forearm about its own length, muzzle still on the target.
const cant=k=>({kick:[-.11*k,.86*k,-.49*k]})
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
    ]})},
    // The cassettes come forward one after the other, and it shrugs them home.
    rack:{reload:clip({keys:[
      {t:0},{t:.06,ease:'out',base:{move:[-.05,-.16,-.05]},chest:[-.06,.03,-.04]},{t:.16},
      {t:.74},{t:.8,ease:'out',chest:[.03,-.04,.06],'pauldron.L':[0,0,.08]},{t:.84,ease:'hit',chest:[-.03,.03,-.05],'pauldron.L':[0,0,-.05]},{t:.92},{t:1}
    ]})}
  },
  thump:.07,
  brace:{
    in:clip({keys:[
      {t:0},
      {t:.3,ease:'out',base:{move:[-.08,-.3,.14],turn:[.04,-.1,0]},chest:[.02,.08,0]},
      {t:.82,ease:'in',...cover,base:{move:[.1,-1.12,-.4],turn:[.13,-.36,0]}},
      {t:1,...cover}
    ]}),
    // It pushes the shield away in front of it and rises behind it.
    out:clip({keys:[
      {t:0,...cover},
      {t:.28,ease:'out',base:{move:[.08,-1.08,-.2],turn:[.12,-.2,0]},chest:[.18,0,0],'elbow.R':[-.3,0,0]},
      {t:.62,ease:'in',base:{move:[0,-.3,.28],turn:[.05,-.05,0]},chest:[.05,0,0],'shoulder.L':[-.3,.1,0]},
      {t:1}
    ]})
  },
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.38,.05]},chest:[.2,0,0],neck:[.16,0,0],'shoulder.L':[-.1,0,.1],'elbow.L':[-.5,0,0]}]})
}
