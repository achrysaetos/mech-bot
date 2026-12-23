// What Stiletto's body does with its guns. It is light: both guns snap up at once, a burst rattles its
// shoulders loose, and it is never still.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'
import {skate} from './skate.js'

const both=(name,x,y=0,z=0)=>({[name+'.L']:[x,y,z],[name+'.R']:[x,-y,-z]})
// A dueller's stance: one hip ahead, both guns out in front of it, elbows bent.
const guard={base:{move:[0,-.34,.05],turn:[.03,.26,0]},chest:[.06,0,0],neck:[.02,0,0],'shoulder.L':[0,0,.12],'shoulder.R':[0,0,-.2],...both('elbow',-.42)}
// It bows, and what is on its back fires over its head.
const bow=k=>clip({keys:[
  {t:0,base:{move:[0,-.3*k,-.05]},chest:[.16*k,0,0],neck:[-.14*k,0,0]},
  {t:.05,ease:'out',base:{move:[0,-.5*k,-.1]},chest:[.24*k,0,0],neck:[-.22*k,0,0]},
  {t:.16,ease:'soft'},{t:1}
]})
export const handling={
  body:skate,
  kick:{arm:[4.4,.36,.75,.16],chest:[2.3,.36,2.4],hips:[1.6,.42,2.2,.35],head:.45,hold:.7},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{micro:{reload:bow(1)},swarm:{reload:bow(1.5)}},
  // Guns crossed in front of the chest, muzzles up, while the heat goes out of its back.
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.42,0]},chest:[.12,0,0],neck:[.05,0,0],
    'shoulder.L':{kick:[.25,-.5,0]},'shoulder.R':{kick:[.25,.5,0]},'elbow.L':{kick:[-1.15,-.3,0]},'elbow.R':{kick:[-1.15,.3,0]}}]})
}
