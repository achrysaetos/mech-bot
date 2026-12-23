// What the body does with the guns that come from the crane. Any mech can hold them, so the clips are
// written once, for the right arm, and scale with the mech. Their fields are those of `guns` in HANDLING.md,
// and their times follow `after` in src/arsenal/numbers.js.
import {clip} from './clip.js'

const both=keys=>clip({keys})
export const CARRIED={
  // A break-action gun as long as a bus: the barrels fall open and pull the arm down, two shells go in with
  // a shove, and a flick of the whole arm snaps it shut.
  breach:{
    reload:both([
      {t:0},{t:.13},
      {t:.27,ease:'hit','elbow.R':{kick:[.2,0,.1]},'shoulder.R':{kick:[.06,0,0]},base:{move:[-.05,-.2,.04]},chest:[.07,-.07,-.05],neck:[.12,-.34,-.05],'shoulder.L':[.06,0,.1]},
      {t:.33,'elbow.R':{kick:[.14,0,.08]},'shoulder.R':{kick:[.04,0,0]},base:{move:[-.04,-.12,.02]},chest:[.05,-.07,-.04],neck:[.12,-.38,-.05],'shoulder.L':[.06,0,.1]},
      {t:.55,'elbow.R':{kick:[.12,0,.08]},'shoulder.R':{kick:[.03,0,0]},base:{move:[-.03,-.1,-.05]},chest:[.02,-.06,-.03],neck:[.1,-.3,-.04],'shoulder.L':[.02,0,.12]},
      {t:.62,ease:'hit','elbow.R':{kick:[.2,0,.08]},'shoulder.R':{kick:[.08,0,0]},base:{move:[-.02,-.2,.12]},chest:[.09,-.04,-.04],neck:[.07,-.2,-.02],'shoulder.L':[.1,0,.08]},
      {t:.67,'elbow.R':{kick:[.22,0,.06]},'shoulder.R':{kick:[.1,0,0]},base:{move:[-.02,-.24,.06]},chest:[.08,-.03,-.04],neck:[.04,-.12,0],'shoulder.L':[.12,0,.06]},
      {t:.765,ease:'in','elbow.R':{kick:[-.26,0,-.06]},'shoulder.R':{kick:[-.12,0,0]},base:{move:[.04,.06,-.08]},chest:[-.08,.05,.05],neck:[.03,0,.02],'shoulder.L':[-.12,0,.14]},
      {t:.87,ease:'soft','elbow.R':{kick:[.05,0,0]},'shoulder.R':{kick:[.02,0,0]},base:{move:[0,-.06,0]},chest:[.02,0,0]},
      {t:1}
    ])
  },
  // The beam pushes without a pause. It sets its feet, leans against it, and everything trembles until it ends.
  cutter:{
    wind:both([
      {t:0},
      {t:.4,ease:'out',base:{move:[.06,-.3,-.35],turn:[-.05,.06,0]},chest:[-.08,.08,0],'shoulder.L':[-.2,0,.14],'elbow.L':[-.3,0,0]},
      {t:1,ease:'soft',base:{move:[.08,-.95,.45],turn:[.13,-.1,-.02]},chest:[.13,.1,-.04],neck:[-.18,0,0],'shoulder.L':[.35,0,.34],'elbow.L':[-.6,0,0]}
    ]),
    burn:both([{t:0,base:{move:[0,-.2,.17],turn:[.04,0,0]},chest:[.03,0,0],neck:[-.06,0,0],'shoulder.L':[.07,0,.08]}]),
    shake:.016
  },
  // One rocket. The shoulder goes under the tube and the eye to its sight. The rocket pushes nothing but its
  // own weight is gone, so the arm comes up, and then it lets the smoking tube sink and looks what it did.
  siege:{
    wind:both([
      {t:0},
      {t:.2,ease:'out',base:{move:[.06,-.2,-.12],turn:[-.02,.05,.02]},chest:[-.05,.08,.04],'shoulder.L':[-.1,0,.12],'elbow.L':[-.3,0,0]},
      {t:.55,ease:'soft',base:{move:[-.12,-.85,.15],turn:[.08,-.1,-.03]},chest:[.08,-.05,-.05],neck:[.04,-.16,-.16],'shoulder.L':[-.35,0,.3],'elbow.L':[-.85,0,0]},
      {t:1,base:{move:[-.12,-1.05,.24],turn:[.1,-.12,-.03]},chest:[.11,-.05,-.06],neck:[.02,-.18,-.2],'shoulder.L':[-.42,0,.34],'elbow.L':[-1,0,0]}
    ]),
    reload:both([
      {t:0,base:{move:[-.12,-1.05,.24],turn:[.1,-.12,-.03]},chest:[.11,-.05,-.06],neck:[.02,-.18,-.2],'shoulder.L':[-.42,0,.34],'elbow.L':[-1,0,0]},
      {t:.035,ease:'out',base:{move:[-.1,-1.25,-.05],turn:[-.02,-.1,-.02]},chest:[-.08,-.04,-.04],neck:[.1,-.1,-.12],'shoulder.R':{kick:[-.1,0,0]},'elbow.R':{kick:[-.12,0,0]},'shoulder.L':[-.2,0,.5],'elbow.L':[-.8,0,0]},
      {t:.13,ease:'soft',base:{move:[0,-.2,-.1],turn:[-.02,-.04,0]},chest:[-.06,0,0],neck:[.04,-.04,-.04],'shoulder.R':{kick:[-.16,0,0]},'elbow.R':{kick:[-.1,0,0]},'shoulder.L':[-.2,0,.3],'elbow.L':[-.5,0,0]},
      {t:.3,ease:'soft',base:{move:[-.05,-.32,0]},chest:[.05,-.03,-.03],neck:[0,0,0],'shoulder.R':{kick:[.12,0,0]},'elbow.R':{kick:[.24,0,0]}},
      {t:.75,base:{move:[-.05,-.3,0]},chest:[.05,-.03,-.03],'shoulder.R':{kick:[.14,0,0]},'elbow.R':{kick:[.3,0,0]}},
      {t:1}
    ])
  }
}
