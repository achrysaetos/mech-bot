// What Stiletto's body does with its guns. It is light: both guns snap up at once, a burst rattles its
// shoulders loose, and it is never still.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'
import {skate} from './skate.js'

const both=(name,x,y=0,z=0)=>({[name+'.L']:[x,y,z],[name+'.R']:[x,-y,-z]})
// A dueller's stance: one hip ahead, both guns out in front of it, elbows bent.
const guard={base:{move:[0,-.34,.05],turn:[.03,.26,0]},chest:[.06,0,0],neck:[.02,0,0],'shoulder.L':[0,0,.12],'shoulder.R':[0,0,-.2],...both('elbow',-.42)}
// It bows, and what is on its back fires over its head.
const bow=k=>{
  const low={base:{move:[0,-.5*k,-.1]},chest:[.24*k,0,0],neck:[-.22*k,0,0]}
  return {salvo:clip({keys:[{t:0},{t:.5,ease:'soft',...low},{t:1,...low}]}),reload:clip({keys:[{t:0,...low},{t:.1,ease:'soft'},{t:1}]})}
}
// It smacks the magazine against its own thigh, and a flick of the arm throws the empty case out.
const smack=(side,s)=>({jam:clip({keys:[
  {t:0},{t:.06,ease:'out',['elbow.'+side]:{kick:[-.12,0,0]},neck:[.1,s*.3,0]},
  {t:.2,ease:'soft',['shoulder.'+side]:{kick:[-.06,0,s*.2]},['elbow.'+side]:{kick:[.3,0,0]},chest:[-.02,s*.05,-s*.04],neck:[.22,s*.45,0]},
  {t:.42,ease:'hit',['shoulder.'+side]:{kick:[.3,0,-s*.22]},['elbow.'+side]:{kick:[.72,-s*.25,0]},base:{move:[s*.08,-.24,0]},chest:[.1,s*.05,s*.06],neck:[.22,s*.4,0]},
  {t:.51,ease:'out',['shoulder.'+side]:{kick:[.14,0,-s*.08]},['elbow.'+side]:{kick:[.5,-s*.1,0]},base:{move:[s*.02,-.08,0]},chest:[.03,s*.05,0],neck:[.2,s*.4,0]},
  {t:.78,ease:'soft',['shoulder.'+side]:{kick:[-.06,0,0]},['elbow.'+side]:{kick:[-.3,s*.1,s*.4]},chest:[-.06,s*.02,0],neck:[.05,s*.25,0]},
  {t:1}
]})})
export const handling={
  body:skate,
  kick:{arm:[4.4,.36,.75,.16],chest:[2.3,.36,2.4],hips:[1.6,.42,2.2,.35],head:.45,hold:.7},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{smgL:smack('L',1),smgR:smack('R',-1),micro:bow(1),swarm:bow(1.5)},
  // Guns crossed in front of the chest, muzzles up, while the heat goes out of its back.
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.42,0]},chest:[.12,0,0],neck:[.05,0,0],
    'shoulder.L':{kick:[.25,-.5,0]},'shoulder.R':{kick:[.25,.5,0]},'elbow.L':{kick:[-1.15,-.3,0]},'elbow.R':{kick:[-1.15,.3,0]}}]})
}
