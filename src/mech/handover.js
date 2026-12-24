// What the body does while an arm changes guns. One clip for each phase, from 0 to 1 of its time, written for the right arm.
// The arm itself points where the rack holds the new gun out, and the hips bring it there.
import {clip} from './clip.js'

const hang={base:{move:[.12,-.18,0],turn:[0,.03,0]},chest:[.02,.05,.05],'shoulder.L':[-.18,0,.16],'elbow.L':[-.45,0,0]}
const reach={base:{move:[-.2,-.42,.1],turn:[.05,-.12,-.05]},chest:[.1,-.14,-.07],'shoulder.L':[.28,0,.3],'elbow.L':[-.6,0,0]}
const press={base:{move:[-.3,-.5,.12],turn:[.06,-.16,-.06]},chest:[.12,-.2,-.09],'shoulder.L':[.32,0,.34],'elbow.L':[-.7,0,0]}
const both=(keys)=>clip({keys})
export const SWAPS={
  // The claws open, the arm throws the old gun off and the body springs up without its weight.
  drop:both([
    {t:0},
    {t:.5,ease:'soft',base:{move:[.05,-.22,-.05],turn:[0,.04,.02]},chest:[.04,.08,.03],'shoulder.L':[-.1,0,.1],'elbow.L':[-.3,0,0]},
    {t:1,...hang}
  ]),
  // Hips and shoulder go out to the rack, the other arm swings back against them.
  reach:both([
    {t:0,...hang},
    {t:.25,base:{move:[.16,-.3,-.06],turn:[0,.04,.02]},chest:[0,.07,.05],'shoulder.L':[-.05,0,.2],'elbow.L':[-.5,0,0]},
    {t:.85,ease:'soft',...reach},
    {t:1,...reach}
  ]),
  // It leans its weight into the lock until the claws slam shut, and is knocked back by them.
  lock:both([
    {t:0,...reach},
    {t:.62,ease:'in',...press},
    {t:.84,ease:'soft',base:{move:[-.14,-.42,0],turn:[0,-.08,0]},chest:[-.02,-.07,.01],'shoulder.L':[.08,0,.32],'elbow.L':[-.5,0,0]},
    {t:1,base:{move:[-.12,-.5,.05],turn:[.04,-.08,-.03]},chest:[.06,-.08,-.04],'shoulder.L':[.12,0,.26],'elbow.L':[-.55,0,0]}
  ]),
  // The new gun comes off the rack: the body drops under it, heaves it up past level and lets it settle.
  wake:both([
    {t:0,base:{move:[-.12,-.5,.05],turn:[.04,-.08,-.03]},chest:[.06,-.08,-.04],'shoulder.L':[.12,0,.26],'elbow.L':[-.55,0,0]},
    {t:.2,ease:'in',base:{move:[-.2,-.72,.1],turn:[.06,-.04,-.05]},chest:[.1,-.04,-.08],'shoulder.R':{kick:[.24,0,0]},'shoulder.L':[-.1,0,.2],'elbow.L':[-.6,0,0]},
    {t:.52,ease:'out',base:{move:[.1,-.08,-.12],turn:[-.05,-.04,.03]},chest:[-.07,-.04,.06],'shoulder.R':{kick:[-.1,0,-.04]},'elbow.R':{kick:[-.04,0,0]},'shoulder.L':[-.2,0,.12],'elbow.L':[-.4,0,0]},
    {t:.78,base:{move:[0,-.26,0]},chest:[.03,0,0],'shoulder.R':{kick:[.06,0,0]}},
    {t:1}
  ])
}
export const swaps=own=>({...SWAPS,...own})
