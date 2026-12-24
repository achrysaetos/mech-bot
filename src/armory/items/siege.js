// The bazooka in the hand of a mech. Its model and the way it loads are in src/arsenal/siege.js, because the crane brings the same gun.
import {siege as numbers} from '../../arsenal/numbers.js'
import {bazooka} from '../../arsenal/siege.js'
import {clip} from '../../mech/clip.js'
import {CARRIED} from '../../mech/carried.js'

// The rocket pushes nobody, but half a tonne of tube is thrown forward and pulls the muzzle down. Then the mech turns the
// gun over to see the drum come round, holds against the rammer, and takes the blow when the tube slams home. The times
// are those of STEPS in src/arsenal/siege.js.
const reload=clip({keys:[
  {t:0},
  {t:.03,ease:'out',base:{move:[.02,-.12,-.3],turn:[-.07,0,.01]},chest:[-.12,0,.02],neck:[.06,.04,.04],'shoulder.R':{kick:[-.06,0,0]},'elbow.R':{kick:[-.1,0,0]},'shoulder.L':[.1,0,.12]},
  {t:.085,ease:'soft',base:{move:[0,-.26,.1],turn:[.03,-.02,0]},chest:[.06,-.02,-.02],neck:[.05,-.06,0],'shoulder.R':{kick:[.04,0,0]},'elbow.R':{kick:[.17,0,0]},'shoulder.L':[-.1,0,.16]},
  {t:.17,ease:'soft',base:{move:[-.02,-.12,0]},chest:[0,-.05,-.03],neck:[.13,-.34,0],'shoulder.R':{kick:[-.04,0,0]},'elbow.R':{kick:[-.05,0,-.3]},'shoulder.L':[-.05,0,.14]},
  {t:.33,ease:'hit',base:{move:[-.03,-.16,0]},chest:[.02,-.05,-.03],neck:[.13,-.36,0],'shoulder.R':{kick:[-.03,0,0]},'elbow.R':{kick:[.02,0,-.36]},'shoulder.L':[-.05,0,.14]},
  {t:.4,ease:'soft',base:{move:[-.03,-.12,-.04]},chest:[-.01,-.05,-.03],neck:[.13,-.36,0],'shoulder.R':{kick:[-.05,0,0]},'elbow.R':{kick:[-.06,0,-.3]},'shoulder.L':[-.05,0,.14]},
  {t:.6,ease:'in',base:{move:[-.02,-.2,.1]},chest:[.06,-.04,-.03],neck:[.1,-.24,0],'shoulder.R':{kick:[.03,0,0]},'elbow.R':{kick:[.1,0,-.2]},'shoulder.L':[.04,0,.12]},
  {t:.72,ease:'soft',base:{move:[0,-.08,.06]},chest:[.04,-.02,0],neck:[.05,-.1,0],'shoulder.R':{kick:[.02,0,0]},'elbow.R':{kick:[.06,0,-.04]},'shoulder.L':[0,0,.08]},
  {t:.84,ease:'hit',base:{move:[-.02,-.2,-.16]},chest:[-.06,-.02,.02],neck:[.04,0,0],'shoulder.R':{kick:[-.05,0,0]},'elbow.R':{kick:[-.11,0,.02]},'shoulder.L':[.05,0,.08]},
  {t:.93,ease:'soft',base:{move:[0,-.05,.02]},'elbow.R':{kick:[.02,0,0]}},{t:1}
]})
export default {...bazooka(numbers),slot:'hand',mass:6,shots:null,name:'Bazooka',text:'One rocket you can see coming. Hit the wall beside them and the blast does the rest. Hard enough to break walls.',good:'someone next to a wall, or landing',cost:'open ground, flak',
  weapon:{...numbers.weapon,damage:120,splash:8,windup:.5,cooldown:4.5,heat:18,stun:0,armoured:false,blast:{length:12,angle:.46,damage:30}},
  handling:{...CARRIED.siege,reload,dug:.5}}
