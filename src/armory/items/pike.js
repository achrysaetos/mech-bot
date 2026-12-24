import pike from '../../mechs/kestrel/pike.js'
import {clip} from '../../mech/clip.js'

// Clip times run from 0 at the shot to 1 when the next one can go, 1.9 s, and follow `after` in pike.js.
// Rolls the forearm about the line of the barrel, so that the open side of the gun looks up.
const roll=k=>({kick:[0,.15*k,-.99*k]})
const handling={
  climb:.07,
  reload:clip({keys:[
    {t:0},{t:.17},
    // The arm turns the port up for the case to fly clear of the body, and the pilot looks at it.
    {t:.29,ease:'soft','elbow.R':roll(.34),chest:[-.01,-.05,-.03],neck:[.12,-.22,0]},{t:.33,'elbow.R':roll(.32),chest:[-.01,-.05,-.03],neck:[.12,-.24,0]},
    // It turns back under the tower, and the round that drops pulls the gun down.
    {t:.45,ease:'soft','elbow.R':roll(-.05),chest:[0,-.03,0],neck:[.12,-.24,0]},
    {t:.57,ease:'hit','elbow.R':{kick:[.085,0,0]},'shoulder.R':{kick:[.02,0,0]},base:{move:[-.02,-.11,.02]},chest:[.035,-.03,-.03],neck:[.1,-.22,0]},
    {t:.66,ease:'out','elbow.R':{kick:[.03,0,0]},base:{move:[-.01,-.04,-.04]},chest:[-.02,-.04,-.01],neck:[.08,-.14,0]},
    // The bolt goes home and takes the whole gun with it.
    {t:.75,ease:'hit','elbow.R':{kick:[.05,.04,0]},'shoulder.R':{kick:[-.05,0,0]},base:{move:[.02,-.05,.12]},chest:[.05,.06,0],neck:[.02,-.04,0]},
    {t:.9,ease:'soft'},{t:1}
  ]}),
  // The round is stuck. It tears the bolt back, turns the gun over until the round falls out, and slams it shut.
  jam:clip({keys:[
    {t:0},{t:.14,ease:'soft','elbow.R':roll(.2),chest:[-.02,-.06,-.02],neck:[.15,-.3,0]},
    {t:.26,ease:'hit','elbow.R':{kick:[-.12,0,-.25]},'shoulder.R':{kick:[-.04,0,0]},base:{move:[-.02,-.06,-.14]},chest:[-.05,-.12,-.03],neck:[.16,-.3,0]},
    {t:.48,ease:'soft','elbow.R':{kick:[.06,-.1,.7]},'shoulder.R':{kick:[-.05,0,-.08]},base:{move:[.03,-.04,-.05]},chest:[-.03,-.04,.04],neck:[.16,-.36,0]},
    {t:.56,ease:'hit','elbow.R':{kick:[.17,-.1,.74]},'shoulder.R':{kick:[.02,0,-.08]},base:{move:[-.02,-.18,.03]},chest:[.05,-.05,0],neck:[.16,-.36,0]},
    {t:.7,ease:'soft','elbow.R':{kick:[0,0,.1]},base:{move:[0,-.05,-.04]},chest:[-.01,-.04,0],neck:[.1,-.2,0]},
    {t:.78,ease:'hit','elbow.R':{kick:[.05,.04,0]},'shoulder.R':{kick:[-.05,0,0]},base:{move:[.02,-.06,.12]},chest:[.05,.06,0],neck:[.02,0,0]},{t:1}
  ]}),
  cycle:{open:[[.18,0],[.26,1],[.72,1],[.78,0]]}
}
export default {...pike,handling,slot:'hand',mass:5,name:'Heavy cannon',text:'One big shell at a time. Two strip the armor off a joint, the next ones cripple it.',good:'slow mechs, worn parts',cost:'a sidestep, then a rush while it reloads'}
