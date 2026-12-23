// What Thunderhead's body does with its guns. It is a gun carriage on legs: it never hurries, it sinks into
// its shots, and it feels every shell that is rammed home behind its head.
// How to read and write these: src/mech/HANDLING.md
import {clip} from '../../mech/clip.js'

const guard={
  base:{move:[0,-.3,-.04],turn:[.02,-.1,0]},chest:[.05,0,0],neck:[.03,0,0],
  'shoulder.L':[-.32,-.06,.05],'elbow.L':[-.5,0,0],'elbow.R':[-.16,0,0]
}
// Dug in: legs wide, belly low between them, arms hanging clear.
const dug={base:{move:[0,-1.02,.12],turn:[.06,0,0]},chest:[.08,0,0],neck:[-.1,0,0],'shoulder.L':[-.1,0,.16],'elbow.L':[-.3,0,0],'shoulder.R':[0,0,-.1]}
// The two howitzers share a crew: the left one is loaded while the body leans a little to its side.
const howitzer=(side,s)=>({
  wind:clip({keys:[{t:0},{t:.7,base:{move:[0,-.16,.12]},chest:[.05,0,0]},{t:1,base:{move:[0,-.24,.16]},chest:[.07,0,0]}]}),
  open:[[.36,0],[.42,1],[.84,1],[.88,0]],load:[[.44,0],[.6,1],[.72,1],[.82,0]],
  ram:{at:.66,kick:.05,from:[s*1.74,9.5,-1.3],thump:.03},dug:.4,
  reload:clip({keys:[
    {t:0},{t:.24},
    {t:.4,ease:'soft',['gun.'+side]:{kick:[-.36,0,0]},chest:[-.03,0,s*.025],neck:[0,s*.2,0]},
    {t:.66,['gun.'+side]:{kick:[-.36,0,0]},chest:[-.03,0,s*.025],neck:[.02,s*.55,0]},
    {t:.69,ease:'hit',['gun.'+side]:{kick:[-.3,0,0]},chest:[.05,0,s*.03],neck:[.06,s*.5,0]},
    {t:.8,['gun.'+side]:{kick:[-.35,0,0]},chest:[.01,0,s*.01],neck:[0,s*.2,0]},
    {t:.95,ease:'soft'},{t:1}
  ]}),
  // The breech drops open, the barrel stands up until the bad shell slides out behind, and it all falls shut.
  cycle:{open:[[.12,0],[.24,1],[.74,1],[.8,0]]},
  jam:clip({keys:[
    {t:0},{t:.08,ease:'out',['gun.'+side]:{kick:[.14,0,0]},chest:[.03,0,0],neck:[0,s*.4,0]},
    {t:.42,ease:'soft',['gun.'+side]:{kick:[-.5,0,0]},base:{move:[0,-.12,-.1]},chest:[-.04,s*.03,s*.04],neck:[-.05,s*.6,0]},
    {t:.62,['gun.'+side]:{kick:[-.54,0,0]},base:{move:[0,-.14,-.1]},chest:[-.05,s*.03,s*.04],neck:[-.05,s*.6,0]},
    {t:.86,ease:'hit',['gun.'+side]:{kick:[.1,0,0]},base:{move:[0,-.24,.06]},chest:[.07,0,0],neck:[.04,s*.1,0]},{t:1}
  ]})
})
export const handling={
  kick:{gear:[2.6,.45,.9,.06],chest:[1.4,.4,2.1],hips:[.95,.4,1.7,.75],head:.7},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{
    howitzerL:howitzer('L',1),howitzerR:howitzer('R',-1),
    // It swings the whole gun out and slams the drum against its own hip.
    autocannon:{jam:clip({keys:[
      {t:0},{t:.07,ease:'out','elbow.R':{kick:[.14,0,0]},chest:[.03,-.04,0],neck:[.15,-.35,0]},
      {t:.3,ease:'soft','shoulder.R':{kick:[0,0,-.26]},'elbow.R':{kick:[.5,-.12,0]},base:{move:[.1,-.05,0]},chest:[.02,-.06,.07],neck:[.22,-.45,0]},
      {t:.5,ease:'hit','shoulder.R':{kick:[0,0,.52]},'elbow.R':{kick:[.6,.16,0]},base:{move:[-.24,-.24,.02]},chest:[.07,-.02,-.1],neck:[.2,-.35,0]},
      {t:.6,ease:'out','shoulder.R':{kick:[0,0,.16]},'elbow.R':{kick:[.5,0,0]},base:{move:[-.08,-.1,0]},chest:[.02,-.03,-.03],neck:[.2,-.4,0]},
      {t:.92,ease:'soft','elbow.R':{kick:[-.05,0,0]}},{t:1}
    ]})},
    hullgun:{jam:clip({keys:[
      {t:0},{t:.14,ease:'in',hullgun:{kick:[.55,0,0]}},{t:.3,hullgun:{kick:[.5,.1,0]},neck:[.2,-.1,0]},
      {t:.42,ease:'hit',hullgun:{kick:[.2,-.3,0]},chest:[-.05,.03,0],neck:[.2,-.1,0]},{t:.56,ease:'hit',hullgun:{kick:[.45,.3,0]},chest:[.06,-.03,0],neck:[.2,-.1,0]},
      {t:.7,hullgun:{kick:[.4,.2,0]}},{t:.92,ease:'soft',hullgun:{kick:[-.06,0,0]}},{t:1}
    ]})},
    // The left arm swings up and holds the box over its head like a mortar crew.
    grenadesL:{reload:clip({keys:[
      {t:0},{t:.03,ease:'out',base:{move:[0,-.22,-.05]},chest:[-.05,0,.03]},{t:.1},{t:1}
    ]}),
    // It holds the box out, tips the mouths to the floor and shakes the bomb out.
    jam:clip({keys:[
      {t:0},{t:.3,ease:'soft','shoulder.L':{kick:[-.62,0,.2]},'elbow.L':{kick:[.1,0,0]},'wrist.L':{kick:[1.25,0,0]},chest:[.05,.06,-.03],neck:[.18,.4,0]},
      {t:.44,ease:'hit','shoulder.L':{kick:[-.44,0,.16]},'elbow.L':{kick:[.18,0,0]},'wrist.L':{kick:[1.34,0,0]},base:{move:[.06,-.2,.06]},chest:[.1,.06,.03],neck:[.18,.4,0]},
      {t:.55,ease:'soft','shoulder.L':{kick:[-.6,0,.2]},'elbow.L':{kick:[.08,0,0]},'wrist.L':{kick:[1.28,0,0]},chest:[.03,.06,-.03],neck:[.18,.4,0]},
      {t:.68,ease:'hit','shoulder.L':{kick:[-.44,0,.16]},'elbow.L':{kick:[.18,0,0]},'wrist.L':{kick:[1.34,0,0]},base:{move:[.06,-.2,.06]},chest:[.1,.06,.03],neck:[.18,.4,0]},
      {t:1}
    ]})}
  },
  thump:.3,
  brace:{
    in:clip({keys:[
      {t:0},
      {t:.22,ease:'out',base:{move:[0,.1,-.12],turn:[-.04,0,0]},chest:[-.09,0,0],'shoulder.L':[.1,0,.2],'shoulder.R':[0,0,-.2]},
      {t:.7,ease:'soft',base:{move:[0,-.6,.05],turn:[.03,0,0]},chest:[.04,0,0],'shoulder.L':[-.05,0,.32],'elbow.L':[-.4,0,0],'shoulder.R':[0,0,-.24]},
      {t:1,ease:'soft',base:{move:[0,-.45,-.04],turn:[-.02,0,0]},chest:[-.03,0,0],'shoulder.L':[0,0,.36],'elbow.L':[-.5,0,0],'shoulder.R':[0,0,-.26]},
      {t:2,ease:'in',...dug}
    ]}),
    // First it rocks forward to loosen the spades, then heaves back and tears them out, then gets up.
    out:clip({keys:[
      {t:0,...dug},
      {t:.45,ease:'soft',base:{move:[0,-1.12,.3],turn:[.09,0,0]},chest:[.12,0,0],'shoulder.L':[-.2,0,.1],'elbow.L':[-.4,0,0]},
      {t:1.2,ease:'soft',base:{move:[0,-.62,-.24],turn:[-.02,0,0]},chest:[-.03,0,0],'shoulder.L':[.12,0,.24],'elbow.L':[-.5,0,0],'shoulder.R':[0,0,-.18]},
      {t:1.4,base:{move:[0,-.78,-.05],turn:[.02,0,0]},chest:[.03,0,0],'shoulder.L':[0,0,.16],'elbow.L':[-.4,0,0],'shoulder.R':[0,0,-.1]},
      {t:1.7,base:{move:[0,-.36,.1],turn:[.04,0,0]},chest:[.05,0,0]},
      {t:2}
    ]})
  },
  vent:clip({keys:[{t:0},{t:1,base:{move:[0,-.45,.06]},chest:[.16,0,0],neck:[.12,0,0],'shoulder.L':[.05,0,.14],'elbow.L':[-.3,0,0]}]})
}
