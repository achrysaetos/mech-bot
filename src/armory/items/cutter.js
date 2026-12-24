import {laser} from '../../arsenal/cutter.js'
import {clip} from '../../mech/clip.js'

// It has no kick. The body sinks in behind the gun, holds it still and leans on while the beam bites, then lets the
// muzzle rise and the heat out. A jam: it shakes the gun, and the petals snap open and shut.
const handling={
  wind:clip({keys:[
    {t:0},
    {t:.35,ease:'out',base:{move:[.04,-.12,-.16],turn:[-.03,.05,0]},chest:[-.05,.07,0],'elbow.R':{kick:[-.05,0,0]},'shoulder.L':[-.1,0,.08]},
    {t:1,ease:'soft',base:{move:[.05,-.5,.2],turn:[.07,-.07,-.01]},chest:[.07,-.08,-.03],neck:[-.1,-.05,-.03],'shoulder.L':[.18,0,.2],'elbow.L':[-.35,0,0]}
  ]}),
  burn:clip({keys:[{t:0,base:{move:[0,-.16,.16],turn:[.035,0,0]},chest:[.035,0,0],neck:[-.05,0,0],'shoulder.L':[.05,0,.06]}]}),
  shake:.009,
  reload:clip({keys:[
    {t:0},{t:.12,ease:'out','elbow.R':{kick:[-.13,0,0]},'shoulder.R':{kick:[-.04,0,0]},chest:[-.05,-.03,0],base:{move:[0,.05,-.08]},neck:[.05,0,0]},
    {t:.45,ease:'soft','elbow.R':{kick:[-.09,0,.05]},chest:[-.03,-.02,0],neck:[.03,-.08,0]},{t:.85,ease:'soft','elbow.R':{kick:[.02,0,0]}},{t:1}
  ]}),
  jam:clip({keys:[
    {t:0},{t:.08,ease:'out','elbow.R':{kick:[.08,0,0]},neck:[.12,-.28,0]},
    {t:.3,ease:'soft','elbow.R':{kick:[-.3,0,-.2]},'shoulder.R':{kick:[-.12,0,0]},chest:[-.05,-.05,0],neck:[.15,-.36,0]},
    {t:.4,ease:'hit','elbow.R':{kick:[.16,0,.1]},base:{move:[-.03,-.16,.03]},chest:[.06,-.04,0],neck:[.15,-.32,0]},
    {t:.6,ease:'soft','elbow.R':{kick:[-.18,0,-.16]},chest:[-.03,-.04,0],neck:[.14,-.3,0]},
    {t:.7,ease:'hit','elbow.R':{kick:[.12,0,.05]},base:{move:[-.02,-.12,.02]},chest:[.04,-.03,0],neck:[.1,-.2,0]},{t:1}
  ]}),
  cycle:{open:[[.38,0],[.42,1],[.56,1],[.6,0],[.68,0],[.72,1],[.86,1],[.95,0]]}
}

export default laser({
  id:'cutter',slot:'hand',name:'Laser',
  text:'Hits what you point at, at once. Hold it on a part without plate: it cuts deeper and deeper until the part comes off.',
  good:'bare parts, fast mechs',cost:'smoke, whole plate, your own heat',
  family:'stream',shots:null,mass:4.5,kick:0,hp:130,handling,
  weapon:{kind:'beam',damage:3.6,burst:30,row:2,gap:1/12,cut:5,range:90,windup:.35,cooldown:1.3,heat:100,radius:.1,kick:.12,breach:2,round:'cutter'}
})
