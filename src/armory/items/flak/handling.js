// Nobody can reach the flak gun when it jams. It looks up, all four barrels are drawn back one after the other, and it
// is thrown level again.
import {clip} from '../../../mech/clip.js'

const GUNS='flak:guns',drawn=t=>[[t,0],[t+.09,1],[t+.15,1],[t+.19,0]]
export const handling={
  cycle:Object.fromEntries([.2,.32,.44,.56].map((t,i)=>['shot'+i,drawn(t)])),
  jam:clip({keys:[
    {t:0},{t:.06,ease:'out',[GUNS]:{kick:[.06,0,0]},neck:[-.05,-.15,0]},
    {t:.2,ease:'soft',[GUNS]:{kick:[-.45,0,0]},chest:[-.03,-.03,0],neck:[-.14,-.3,0]},
    {t:.74,[GUNS]:{kick:[-.5,0,0]},chest:[-.05,-.03,0],neck:[-.14,-.3,0]},
    {t:.86,ease:'hit',[GUNS]:{kick:[.07,0,0]},base:{move:[0,-.09,.05]},chest:[.06,0,0],neck:[-.04,-.1,0]},{t:1}
  ]})
}
