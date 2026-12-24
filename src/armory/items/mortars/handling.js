// How the body works the mortar. It squats under the salvo. Then the block tips level, so that its breeches meet the
// magazine, takes six bombs, and rises again as the pipes come up one by one.
import {clip} from '../../../mech/clip.js'
import {curve} from '../../../mech/handling.js'
import {TILT} from './model.js'

export const BLOCK='mortars:battery'
// Shares of the reload: the block is level from the second to the third, the bombs go in, the pipes come up.
const DOWN=[.06,.17],UP=[.42,.62],RAM=[.21,.3],RISE=[.5,.93]
const level=[[DOWN[0],0],[DOWN[1],1],[UP[0],1],[UP[1],0]]
const squat={base:{move:[0,-.4,-.06]},chest:[-.06,0,.02],neck:[.06,0,0]}
const body=clip({keys:[
  {t:0,...squat},{t:DOWN[0],ease:'soft',base:{move:[0,-.12,0]},chest:[.02,0,0],neck:[0,0,0]},
  // The weight of the block comes forward, and stops dead on the magazine.
  {t:DOWN[1],ease:'hit',base:{move:[0,-.16,.05]},chest:[.05,0,.02],neck:[-.03,0,0]},{t:DOWN[1]+.025,ease:'out',base:{move:[0,-.02,.02]},chest:[-.01,0,0],neck:[.02,0,0]},
  {t:RAM[0],base:{move:[0,0,0]},chest:[0,0,0],neck:[0,0,0]},
  {t:RAM[1],ease:'hit',base:{move:[0,-.05,.1]},chest:[.045,0,0],neck:[-.02,0,0]},{t:UP[0]},{t:UP[1],ease:'soft',base:{move:[0,-.06,-.04]},chest:[-.03,0,0]},{t:1}
]})
const reload={
  pose(rig,t,options){
    body.pose(rig,t,options)
    const k=curve(level,t)*(options.w??1),turned=rig.drive.offsets[BLOCK]?.pitch
    if(k>0&&turned!==undefined&&rig.has(BLOCK))rig.kick(BLOCK,(TILT-turned)*k)
  }
}
export const handling={
  reload,salvo:clip({keys:[{t:0},{t:.25,ease:'soft',...squat},{t:1,...squat}]}),
  // `load` runs from 0 to 1 while the bombs go in, and from 1 to 2 while the pipes come up.
  load:[[RAM[0],0],[RAM[1],1],[RISE[0],1.0001],[RISE[1],2]],
  // Nobody can reach it when a bomb hangs in its pipe. It shakes the block until the bomb drops.
  jam:clip({keys:[
    {t:0},{t:.12,ease:'out',[BLOCK]:{kick:[.2,0,0]},chest:[.04,0,0]},{t:.24,ease:'hit',[BLOCK]:{kick:[-.1,0,0]},base:{move:[0,-.14,0]},chest:[-.04,0,0]},
    {t:.45,ease:'soft',[BLOCK]:{kick:[.34,0,0]},neck:[-.1,-.3,0]},{t:.58,ease:'hit',[BLOCK]:{kick:[-.12,0,0]},base:{move:[0,-.2,0]},chest:[-.06,0,0],neck:[-.1,-.3,0]},
    {t:.8,[BLOCK]:{kick:[0,0,0]},base:{move:[0,-.04,0]}},{t:1}
  ]})
}
