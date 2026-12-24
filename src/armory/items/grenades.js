// The grenade launcher. Its model is in grenades/model.js, and how a grenade flies in grenades/bounce.js.
import {clip} from '../../mech/clip.js'
import {launcher, action} from './grenades/model.js'
import {bounces, foresee} from './grenades/bounce.js'

// The short barrel jumps back, and the mech uses the swing: a turn of the wrist throws the drum round and the empty case out, and
// the arm takes the blow of the rammer. The times are those of STEPS in grenades/model.js.
const handling={
  climb:.17,
  reload:clip({keys:[
    {t:0},
    {t:.1,ease:'out','elbow.R':{kick:[-.03,0,.05]},base:{move:[0,-.05,-.05]},neck:[.03,-.05,0]},
    {t:.27,ease:'hit','elbow.R':{kick:[.03,0,-.2]},'shoulder.R':{kick:[.01,0,-.02]},base:{move:[-.02,-.13,0]},chest:[.02,-.03,-.02],neck:[.05,-.12,0]},
    {t:.36,ease:'soft','elbow.R':{kick:[-.02,0,-.14]},base:{move:[-.01,-.05,0]},chest:[0,-.02,-.01],neck:[.05,-.12,0]},
    {t:.52,ease:'hit','elbow.R':{kick:[.05,0,-.06]},'shoulder.R':{kick:[.02,0,0]},base:{move:[-.01,-.1,.04]},chest:[.02,-.01,0],neck:[.03,-.06,0]},
    {t:.7,ease:'soft','elbow.R':{kick:[-.01,0,0]},base:{move:[0,-.02,0]}},{t:1}
  ]}),dug:.6,
  // The drum is stuck. The arm shakes it, and slams the barrel back until the drum lets go.
  cycle:{recoil:[[.42,0],[.5,1],[.56,.2],[.66,1],[.74,0]]},
  jam:clip({keys:[
    {t:0},{t:.14,ease:'out','elbow.R':{kick:[-.12,0,-.3]},chest:[-.02,-.06,0],neck:[.13,-.34,0]},
    {t:.3,ease:'soft','elbow.R':{kick:[-.2,0,-.62]},'shoulder.R':{kick:[-.08,0,-.05]},base:{move:[.02,-.06,-.05]},chest:[-.04,-.07,.03],neck:[.16,-.4,0]},
    {t:.5,ease:'hit','elbow.R':{kick:[.12,0,-.5]},'shoulder.R':{kick:[.06,0,0]},base:{move:[-.03,-.24,.06]},chest:[.07,-.05,-.03],neck:[.15,-.36,0]},
    {t:.58,ease:'out','elbow.R':{kick:[-.1,0,-.45]},base:{move:[0,-.1,0]},chest:[0,-.05,0],neck:[.15,-.36,0]},
    {t:.66,ease:'hit','elbow.R':{kick:[.16,0,-.3]},'shoulder.R':{kick:[.06,0,0]},base:{move:[-.03,-.26,.06]},chest:[.08,-.04,-.03],neck:[.12,-.28,0]},
    {t:.85,ease:'soft','elbow.R':{kick:[-.05,0,-.05]},base:{move:[0,-.05,0]}},{t:1}
  ]})
}

export default {
  ...launcher({id:'grenades',name:'Grenade launcher',text:'A shell that bounces before it bursts. Send it over the wall, or round the corner.',good:'whoever sits in cover',cost:'open ground, runners',
    family:'explosive',mass:4,kick:6,hp:140,
    weapon:{kind:'shell',damage:34,cooldown:1.5,speed:48,drop:24,range:90,splash:6,heat:12,spread:.01,radius:.25,kick:.3,round:'grenade'},
    after:{case:[[.44,0],[.52,1],[1.3,1],[1.31,0]]}}),
  slot:'hand',shots:null,handling,foresee,
  rules:battle=>[action(battle),bounces(battle)].reduce((a,b)=>({...a,...b}))
}
