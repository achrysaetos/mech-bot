// What the body does with guns that any mech can hold. The clips are written once, for the right arm, and scale
// with the mech. For a gun in the left hand they are played in a mirror. Their fields are those of `guns` in HANDLING.md,
// and `climb`, how many radians the muzzle goes up in place of the number that the arm has for its own gun,
// and their times follow `after` in src/arsenal/numbers.js.
import {clip} from './clip.js'

const both=keys=>clip({keys})
// The arm drops the gun, heaves it up and throws it down against the end of its own reach.
const thrown=both([
  {t:0},{t:.07,ease:'out','elbow.R':{kick:[.1,0,0]},chest:[.03,-.05,0],neck:[.15,-.3,0]},
  {t:.32,ease:'soft','shoulder.R':{kick:[-.2,0,-.1]},'elbow.R':{kick:[-.3,0,-.2]},base:{move:[.05,.02,-.1]},chest:[-.08,-.05,.05],neck:[.15,-.4,0]},
  {t:.46,ease:'hit','shoulder.R':{kick:[.15,0,0]},'elbow.R':{kick:[.4,0,.1]},base:{move:[-.08,-.36,.08]},chest:[.12,-.03,-.06],neck:[.15,-.3,0]},
  {t:.56,ease:'out','shoulder.R':{kick:[.05,0,0]},'elbow.R':{kick:[.24,0,0]},base:{move:[-.03,-.14,0]},chest:[.03,-.04,0],neck:[.15,-.35,0]},
  {t:.92,ease:'soft','elbow.R':{kick:[-.04,0,0]}},{t:1}
])
export const CARRIED={
  // A break-action gun as long as a bus: the barrels fall open and pull the arm down, two shells go in with
  // a shove, and a flick of the whole arm snaps it shut.
  breach:{
    climb:.16,
    reload:both([
      {t:0},{t:.13},
      {t:.27,ease:'hit','elbow.R':{kick:[.11,0,.1]},'shoulder.R':{kick:[.02,0,0]},base:{move:[-.05,-.2,.04]},chest:[.06,-.07,-.05],neck:[.12,-.34,-.05],'shoulder.L':[.06,0,.1]},
      {t:.33,'elbow.R':{kick:[.07,0,.08]},base:{move:[-.04,-.12,.02]},chest:[.04,-.07,-.04],neck:[.12,-.38,-.05],'shoulder.L':[.06,0,.1]},
      {t:.47,'elbow.R':{kick:[.06,0,.08]},base:{move:[-.03,-.1,-.05]},chest:[.01,-.06,-.03],neck:[.1,-.3,-.04],'shoulder.L':[.02,0,.12]},
      {t:.62,ease:'in','elbow.R':{kick:[.12,0,.08]},'shoulder.R':{kick:[.04,0,0]},base:{move:[-.02,-.22,.14]},chest:[.09,-.04,-.04],neck:[.07,-.2,-.02],'shoulder.L':[.1,0,.08]},
      {t:.67,'elbow.R':{kick:[.14,0,.06]},'shoulder.R':{kick:[.05,0,0]},base:{move:[-.02,-.24,.06]},chest:[.07,-.03,-.04],neck:[.04,-.12,0],'shoulder.L':[.12,0,.06]},
      {t:.765,ease:'in','elbow.R':{kick:[-.26,0,-.06]},'shoulder.R':{kick:[-.12,0,0]},base:{move:[.04,.06,-.08]},chest:[-.08,.05,.05],neck:[.03,0,.02],'shoulder.L':[-.12,0,.14]},
      {t:.87,ease:'soft','elbow.R':{kick:[.05,0,0]},'shoulder.R':{kick:[.02,0,0]},base:{move:[0,-.06,0]},chest:[.02,0,0]},
      {t:1}
    ]),
    // It breaks the gun open, turns it over so that the bad shells fall out, and snaps it shut.
    cycle:{open:[[.14,0],[.28,1],[.72,1],[.84,0]]},
    jam:both([
      {t:0},{t:.14,ease:'out','elbow.R':{kick:[-.06,0,0]},chest:[-.02,-.05,0],neck:[.12,-.3,0]},
      {t:.28,ease:'hit','elbow.R':{kick:[.11,0,.1]},base:{move:[-.05,-.22,.04]},chest:[.07,-.07,-.05],neck:[.15,-.34,-.05]},
      {t:.48,ease:'soft','elbow.R':{kick:[-.2,0,-.75]},'shoulder.R':{kick:[-.1,0,-.1]},base:{move:[.04,-.05,-.06]},chest:[-.06,-.06,.04],neck:[.15,-.4,0]},
      {t:.55,ease:'hit','elbow.R':{kick:[-.06,0,-.8]},'shoulder.R':{kick:[0,0,-.1]},base:{move:[.02,-.2,0]},chest:[.05,-.06,0],neck:[.15,-.4,0]},
      {t:.72,ease:'soft','elbow.R':{kick:[.1,0,-.1]},base:{move:[-.02,-.22,.06]},chest:[.07,-.03,-.04],neck:[.05,-.15,0]},
      {t:.84,ease:'in','elbow.R':{kick:[-.24,0,-.06]},'shoulder.R':{kick:[-.1,0,0]},base:{move:[.04,.06,-.08]},chest:[-.08,.05,.05]},{t:1}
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
    shake:.016,jam:thrown,cycle:{open:[[.36,0],[.44,1],[.6,1],[.8,0]]}
  },
  // One rocket. The shoulder goes under the tube and the eye to its sight. The rocket pushes nothing but its
  // own weight is gone, so the arm comes up, and then it lets the smoking tube sink and looks what it did. All of
  // it has to end by .233, when the empty tube is thrown away. `wind` is still on its way out at the shot, so
  // the first keys only say what is new.
  siege:{
    wind:both([
      {t:0},
      {t:.2,ease:'out',base:{move:[.06,-.2,-.12],turn:[-.02,.05,.02]},chest:[-.05,.08,.04],'shoulder.L':[-.1,0,.12],'elbow.L':[-.3,0,0]},
      {t:.55,ease:'soft',base:{move:[-.12,-.85,.15],turn:[.08,-.1,-.03]},chest:[.08,-.05,-.05],neck:[.04,-.16,-.16],'shoulder.L':[-.35,0,.3],'elbow.L':[-.85,0,0]},
      {t:1,base:{move:[-.12,-1.05,.24],turn:[.1,-.12,-.03]},chest:[.11,-.05,-.06],neck:[.02,-.18,-.2],'shoulder.L':[-.42,0,.34],'elbow.L':[-1,0,0]}
    ]),
    reload:both([
      {t:0},
      {t:.035,ease:'out',base:{move:[.02,-.3,-.25],turn:[-.09,0,.01]},chest:[-.14,0,.02],neck:[.08,.04,.04],'shoulder.R':{kick:[-.1,0,0]},'elbow.R':{kick:[-.12,0,0]},'shoulder.L':[.12,0,.15]},
      {t:.09,ease:'soft',base:{move:[0,-.2,-.1],turn:[-.02,-.04,0]},chest:[-.06,0,0],neck:[.04,-.04,-.04],'shoulder.R':{kick:[-.16,0,0]},'elbow.R':{kick:[-.1,0,0]},'shoulder.L':[-.2,0,.3],'elbow.L':[-.5,0,0]},
      {t:.17,ease:'soft',base:{move:[-.05,-.32,0]},chest:[.05,-.03,-.03],'shoulder.R':{kick:[.1,0,0]},'elbow.R':{kick:[.2,0,0]}},
      {t:.23,ease:'soft'},{t:1}
    ]),
    jam:thrown
  }
}
// The same clips for the other side of the body.
const turned=clip=>({keys:clip.keys,pose:(rig,t,how)=>clip.pose(rig,t,{...how,mirror:!how?.mirror})})
const across=row=>Object.fromEntries(Object.entries(row).map(([name,v])=>[name,v?.pose?turned(v):name==='full'?across(v):v]))
const rows=new WeakMap()
// The row for one weapon. What this mech does with the gun goes before what the item brings along, field by field, and
// both go before what everybody does with it. A gun in a hand that says nothing about jams is worked free the way that
// any gun is.
export function rowOf(mech,id){
  const w=mech.weapons[id],own=mech.handling?.guns??{}
  if(!w?.item)return own[id]??null
  if(!rows.has(mech))rows.set(mech,{})
  const made=rows.get(mech)
  if(id in made)return made[id]
  const side=row=>row&&w.hand==='L'?across(row):row,common=w.handling??CARRIED[w.item],mine=own[id]??side(own[w.item])
  return made[id]=common||mine||w.hand?{...w.hand&&side({jam:thrown}),...side(common),...mine}:null
}
