// How each mech hangs in its berth, in which order it wakes up, and what it tries out first. Only
// numbers and key poses. life.js plays them as a layer of the animation system (src/mech/ANIMATION.md).
import {clip} from '../mech/clip.js'

// A share of the way per row: [amount, from, to] in shares of the time, soft at both ends. A row with a
// fourth value falls: it gains speed until it is stopped.
const HEAVES=[[-.05,0,.14],[.55,.1,.42],[-.09,.42,.56],[.59,.52,1]],ROLL=[[-.07,0,.2],[.5,.1,.64],[.57,.36,1]],RAISE=[[-.04,0,.16],[1.04,.08,1]],LIFT=[[1,0,1]]
const SINK=[[.3,0,.3],[.12,.3,.55],[.58,.5,1,1]],DROP=[[1,0,1,1]]
const soft=u=>u*u*u*(u*(u*6-15)+10)
export const progress=(rows,u)=>rows.reduce((sum,[amount,a,b,falls])=>{const t=Math.min(1,Math.max(0,(u-a)/(b-a)));return sum+amount*(falls?t*t:soft(t))},0)

// limp    dead weight: `low` moves the hips in metres, joints turn in radians from the rest pose
// arms    how far a dead arm hangs from the plumb line, forward and outward: [upper, upper, fore, fore, wrist x, y, z]
// knees   how far each knee falls outward, radians
// rise    seconds in which a joint takes up its weight again: [from, to, rows]. fall is the way back
// tests   what it tries out once it stands, and habits what it does now and then after that
// scan    how it looks around: [seconds between glances, how far to the side, how fast]
// gather  seconds that the weight takes to come over the standing foot before the first step out
const USUAL={
  limp:{low:[.06,-.6,.08],base:[.06,.03,.03],chest:[.26,.03,-.02],neck:[.36,-.06,.04]},
  arms:{L:[.02,.3,.22,.1,.1,0,0],R:[.02,.3,.22,.1,.1,0,0]},knees:[-.12,-.08],
  rise:{base:[.25,2.3,HEAVES],chest:[.95,2.7,ROLL],neck:[2.1,3.3,ROLL],'pauldron.L':[1.1,2.4],'pauldron.R':[1.2,2.5],
    'shoulder.L':[1.3,2.75,ROLL],'elbow.L':[1.46,2.9,ROLL],'wrist.L':[1.72,3.05,ROLL],'shoulder.R':[1.62,3.05,ROLL],'elbow.R':[1.8,3.2,ROLL],'wrist.R':[2.02,3.35,ROLL],gear:[1.2,2.9,ROLL]},
  fall:{neck:[.06,.85,DROP],'shoulder.R':[.2,1.15,DROP],'elbow.R':[.26,1.3,DROP],'wrist.R':[.3,1.2,DROP],'shoulder.L':[.34,1.3,DROP],'elbow.L':[.42,1.42,DROP],'wrist.L':[.5,1.4,DROP],
    chest:[.32,1.65,DROP],'pauldron.L':[.5,1.4,DROP],'pauldron.R':[.4,1.3,DROP],base:[.45,2.25,SINK],gear:[.28,1.5,DROP]},
  tests:null,habits:[],scan:[3.4,.62,1],look:[1,.42],gather:.55,wide:8.5
}
const CAST={
  // Sleeps like a guard at his post: nearly straight, a little to one side.
  kestrel:{
    limp:{low:[.1,-1,.06],base:[.1,.05,.045],chest:[.34,.05,-.03],neck:[.44,-.12,.06],'guns:boom':[.72,0,0],'pauldron.L':[.04,0,-.07],'pauldron.R':[.05,0,.08]},
    arms:{L:[.1,.36,.8,.14,.5,0,.05],R:[-.04,.36,.62,.14,-.05,-.05,0]},knees:[-.16,-.06],
    // Rolls the rifle in its grip and lifts it, then lifts the shield, while the weight changes feet.
    tests:clip({mode:'add',keys:[{t:0},
      {t:.7,'wrist.R':[-.06,.1,.12],'elbow.R':[-.14,0,0],base:{move:[.05,-.04,.01]}},{t:1.1,'guns:boom':[-.16,0,0]},{t:1.5,'wrist.R':[.03,-.12,-.14],'elbow.R':[-.2,0,0]},{t:1.9,base:{move:[-.42,.02,.02]},waist:[0,-.04,-.07],'guns:boom':[.16,0,0],'elbow.L':[-.04,0,0]},
      {t:2.4,'wrist.R':[0,0,0],'elbow.R':[.02,0,0],'guns:boom':[.03,0,0]},{t:3,'elbow.L':[-.26,0,0],'shoulder.L':[-.13,0,.06],base:{move:[-.4,-.03,.02]},waist:[0,-.04,-.075]},{t:3.7,'elbow.L':[-.22,0,0],'shoulder.L':[-.1,0,.05]},
      {t:4.6,base:{move:[.36,.03,0]},waist:[0,.04,.065],'elbow.L':[0,0,0],'shoulder.L':[.02,0,0]},{t:6.2}],
      marks:[[.02,'wrist.R'],[.8,'base'],[2.45,'shoulder.L'],[3.1,'base']]}),
    // Turns the rifle in its grip and looks along it.
    habits:[clip({mode:'add',keys:[{t:0},{t:.7,'wrist.R':[-.05,.08,.16],'elbow.R':[-.1,0,0],neck:[.08,-.12,0]},{t:1.5,'wrist.R':[-.02,-.06,-.12],'elbow.R':[-.12,0,0],neck:[.1,-.16,0]},{t:2.3,'wrist.R':[.02,0,0]},{t:3}],marks:[[.02,'wrist.R']]})]
  },
  // Sixty tons. The knees give way outward, the howitzers sag, and it needs two tries to get up.
  thunderhead:{
    limp:{low:[-.05,-1.02,-.04],base:[.12,-.02,-.02],chest:[.22,-.03,.03],neck:[.34,.05,-.03],'gun.L':[.4,0,0],'gun.R':[.52,0,0],'mortars:box':[.5,0,0],hullgun:[.3,.12,0],'pauldron.L':[.04,0,-.06],'pauldron.R':[.04,0,.08]},
    arms:{L:[.1,.52,.42,.24,.1,0,0],R:[-.06,.5,.42,.2,.1,0,0]},knees:[.2,.24],
    rise:{base:[.45,3.9,[[-.05,0,.08],[.42,.06,.24],[-.31,.23,.36],[.6,.36,.6],[-.1,.6,.7],[.44,.67,1]]],chest:[1.7,4.1,ROLL],neck:[3.5,4.9,ROLL],
      'shoulder.L':[2.2,4,ROLL],'elbow.L':[2.4,4.2,ROLL],'wrist.L':[2.7,4.4,ROLL],'shoulder.R':[2.6,4.4,ROLL],'elbow.R':[2.85,4.6,ROLL],'wrist.R':[3.1,4.75,ROLL],
      'gun.R':[3,4.7,ROLL],'gun.L':[3.3,5,ROLL],gear:[2.4,4.3,ROLL]},
    tests:clip({mode:'add',keys:[{t:0},
      {t:.5,'trail.L':[-.2,0,.04],'trail.R':[0,0,0],magazine:[0,0,.2]},{t:.8,'trail.L':[-.22,0,.04],'trail.R':[-.2,0,-.04],magazine:[0,0,.785]},{t:1.05,'trail.L':[.02,0,0],'trail.R':[-.22,0,-.04]},{t:1.35,'trail.L':[0,0,0],'trail.R':[.02,0,0]},
      {t:1.5,'gun.L':[-.14,0,0],'mortars:box':[-.3,0,0],magazine:[0,0,.785]},{t:1.8,'gun.R':[-.12,0,0],'gun.L':[-.1,0,0],'mortars:box':[-.3,.2,0]},{t:2.6,base:{move:[.44,-.05,.03]},waist:[0,.03,.075],'gun.L':[.05,0,0],'mortars:box':[.1,.2,0]},
      {t:4.2,base:{move:[-.46,-.03,0]},waist:[0,-.04,-.08],'gun.R':[.04,0,0]},{t:5.8}],
      marks:[[.02,'trail.L'],[1.03,'clank:trail.L'],[1.33,'clank:trail.R'],[1.4,'gun.L'],[1.75,'base'],[2.7,'base']]}),
    // The tubes go up and down once, one after the other.
    habits:[clip({mode:'add',keys:[{t:0},{t:.7,'gun.L':[-.1,0,0]},{t:1.1,'gun.R':[-.13,0,0],'mortars:box':[-.16,0,0]},{t:1.7,'gun.L':[.02,0,0]},{t:2.2,'gun.R':[.03,0,0],'mortars:box':[.05,0,0]},{t:3}],marks:[[.02,'gun.L']]})],
    scan:[5,.4,.62],look:[.6,.3],gather:.7,wide:8
  },
  // Folded up like a heron: long legs, the head deep on the chest, the muzzle down by the floor.
  longreach:{
    limp:{low:[-.1,-1.2,.04],base:[.12,-.05,-.04],chest:[.32,-.08,.03],neck:[.62,.16,-.08],...Object.fromEntries([.1,.05,.13,.04,.08,.12,.06].map((x,i)=>['vane'+i,[x,0,(3-i)*.03]])),'pauldron.L':[.03,0,-.05],'pauldron.R':[.02,0,.04]},
    arms:{L:[.02,.2,.16,.06,.1,0,0],R:[-.02,.56,.56,.02,.42,-.04,0]},knees:[-.12,-.2],
    rise:{base:[.3,2.9,[[-.03,0,.12],[.62,.06,.56],[-.05,.52,.64],[.46,.58,1]]],chest:[1.2,3.4,ROLL],neck:[2.7,4.3,ROLL],'shoulder.L':[1.5,3.3,ROLL],'elbow.L':[1.7,3.5,ROLL],'wrist.L':[2,3.6,ROLL],
      'shoulder.R':[1.9,4.5,RAISE],'elbow.R':[2.2,5,RAISE],'wrist.R':[2.7,5.4,RAISE],gear:[1.6,3.2,LIFT]},
    // The cloak opens from the middle outward and folds up again.
    tests:clip({mode:'add',keys:[{t:0},
      ...[3,2,4,1,5,0,6].flatMap((v,i)=>{const s=Math.sign(v-3),a=Math.abs(v-3),t=.15+.1103*i;return [{t,['vane'+v]:[0,0,0]},{t:t+.7,['vane'+v]:[[.05,.34,.4,.42][3-a],s*[.0,.05,.1,.14][a],s*[0,.22,.46,.7][a]]},{t:t+1.25,['vane'+v]:[[.05,.3,.36,.38][3-a],s*[.0,.05,.1,.14][a],s*[0,.2,.42,.66][a]]},{t:t+2.1,['vane'+v]:[0,0,0]}]}),
      {t:1.603,base:{move:[-.36,.02,0]},waist:[0,-.03,-.07],'wrist.L':[0,.5,0]},{t:2.303,'wrist.L':[0,-.3,0],'elbow.L':[-.24,0,0]},{t:3.403,base:{move:[.34,.02,0]},waist:[0,.03,.07]},{t:5}].sort((a,b)=>a.t-b.t),
      marks:[[.1,'vane3'],[1.9,'base']]}),
    // A ripple runs through the cloak.
    habits:[clip({mode:'add',keys:[0,1,2,3,4,5,6].flatMap(v=>[{t:.16*v,['vane'+v]:[0,0,0]},{t:.16*v+.55,['vane'+v]:[.16,(v-3)*.03,(v-3)*.05]},{t:.16*v+1.4,['vane'+v]:[0,0,0]}]).sort((a,b)=>a.t-b.t),marks:[[.05,'vane0']]})],
    scan:[6.2,.5,.5],look:[1.15,.5],gather:.6,wide:9.5
  },
  // A brute: hunched over, both cannons straight down in front of the knees. The shoulders come first.
  broadside:{
    limp:{low:[.04,-1.08,.06],base:[.14,.04,.02],chest:[.36,.06,-.03],neck:[.28,-.1,.05],'rockets.L:pods':[.26,0,0],'rockets.R:pods':[.3,0,0],'pauldron.L':[.05,0,-.08],'pauldron.R':[.05,0,.06]},
    arms:{L:[.06,.27,.2,.09,.08,0,0],R:[0,.33,.26,.16,.08,0,0]},knees:[.14,.02],
    rise:{chest:[.35,2.5,[[-.08,0,.14],[.5,.1,.5],[-.06,.48,.6],[.64,.55,1]]],base:[.8,3.3,HEAVES],'shoulder.L':[1.2,2.9,ROLL],'elbow.L':[1.4,3.1,ROLL],'wrist.L':[1.7,3.3,ROLL],'shoulder.R':[1.5,3.3,ROLL],'elbow.R':[1.75,3.5,ROLL],'wrist.R':[2,3.6,ROLL],
      'pauldron.L':[.5,2],'pauldron.R':[.62,2.1],neck:[3,4.3,ROLL],gear:[2,3.6,ROLL]},
    tests:clip({mode:'add',keys:[{t:0},
      {t:.45,'pauldron.L':[-.05,0,.1],'shoulder.L':[-.16,0,.14],'elbow.L':[-.2,0,0]},{t:.8,'pauldron.R':[-.05,0,-.1],'shoulder.R':[-.18,0,-.14],'elbow.R':[-.22,0,0],'rockets.L:pods':[-.2,0,0]},{t:1.15,'shoulder.L':[.05,0,0],'elbow.L':[.04,0,0],'pauldron.L':[0,0,0],'rockets.R:pods':[-.2,0,0]},
      {t:1.5,'shoulder.R':[.05,0,0],'elbow.R':[.04,0,0],'pauldron.R':[0,0,0],'rockets.L:pods':[.12,0,0]},{t:1.9,'rockets.R:pods':[.1,0,0]},{t:2.3,base:{move:[.48,-.06,.03]},waist:[0,.04,.08]},{t:3.9,base:{move:[-.46,-.04,.02]},waist:[0,-.05,-.08]},{t:5.6}],
      marks:[[.02,'shoulder.L'],[.7,'rockets.L:pods'],[1.35,'base'],[2.5,'base']]}),
    // Rolls its shoulders.
    habits:[clip({mode:'add',keys:[{t:0},{t:.6,'pauldron.L':[-.05,0,.09],'shoulder.L':[-.08,0,.05],chest:[-.02,.04,-.03]},{t:1.1,'pauldron.R':[-.05,0,-.09],'shoulder.R':[-.08,0,-.05],chest:[-.02,-.05,.03]},{t:1.5,'pauldron.L':[.02,0,0],'shoulder.L':[.03,0,0]},{t:2,'pauldron.R':[.02,0,0],'shoulder.R':[.03,0,0],chest:[.03,0,0]},{t:2.8}],marks:[[.02,'shoulder.L']]})],
    scan:[4.4,.5,.8],look:[.7,.34],gather:.62,spins:true
  },
  // A dropped puppet: one side lower than the other. It wakes with a start and cannot keep still.
  stiletto:{
    limp:{low:[.2,-1.25,-.02],base:[.1,.1,.1],chest:[.42,.1,-.02],neck:[.66,-.28,.16],'pod.L':[.2,-.1,.12],'pod.R':[.3,.12,-.2],'pauldron.L':[.03,0,-.05],'pauldron.R':[.05,0,.08]},
    arms:{L:[.02,.22,.3,.06,.2,0,0],R:[-.04,.3,.16,.1,.14,0,.06]},knees:[-.24,-.3],
    rise:{base:[.12,1.35,HEAVES],chest:[.5,1.7,ROLL],neck:[1.2,2.05,ROLL],'shoulder.L':[.7,1.75,ROLL],'elbow.L':[.8,1.85,ROLL],'wrist.L':[.95,1.95,ROLL],'shoulder.R':[.85,1.95,ROLL],'elbow.R':[.98,2.05,ROLL],'wrist.R':[1.1,2.12,ROLL],
      'pauldron.L':[.6,1.5],'pauldron.R':[.7,1.6],gear:[.65,1.6,ROLL]},
    tests:clip({mode:'add',keys:[{t:0},
      {t:.28,'pod.L':[.12,-.1,-.28],'pod.R':[.03,0,.08]},{t:.46,'pod.R':[.12,.1,.28],neck:[.02,.3,0]},{t:.64,'pod.L':[-.03,0,.04]},{t:.78,neck:[0,-.34,.04]},{t:.86,'pod.R':[-.03,0,-.05]},{t:.95,'pod.L':[0,0,0],'wrist.L':[-.3,.1,0],neck:[0,-.05,0]},
      {t:1.05,'pod.R':[0,0,0],'wrist.R':[-.34,-.1,0],'elbow.R':[-.2,0,0]},{t:1.35,'wrist.L':[.12,0,0]},{t:1.75,base:{move:[.34,-.03,0]},waist:[0,.05,.08],'wrist.R':[.1,0,0],'elbow.R':[0,0,0]},{t:2.7,base:{move:[-.3,-.02,.04]},waist:[0,-.05,-.07]},{t:3.9}],
      marks:[[.02,'pod.L'],[.22,'pod.R'],[1.1,'base']]}),
    // A flick of the wings, and a hand that opens and closes.
    habits:[clip({mode:'add',keys:[{t:0},{t:.25,'pod.R':[.1,.06,.2]},{t:.4,'pod.L':[.08,-.05,-.18],neck:[0,.1,-.03]},{t:.7,'pod.R':[-.02,0,-.03]},{t:.9,'pod.L':[-.02,0,.03],neck:[0,0,0]},{t:1.4}],marks:[[.02,'pod.R']]}),
      clip({mode:'add',keys:[{t:0},{t:.4,'elbow.L':[-.16,0,0],'wrist.L':[-.2,.08,0]},{t:.8,'wrist.L':[.08,-.05,0]},{t:1.2,'elbow.L':[-.12,0,0],'wrist.L':[-.12,0,0]},{t:1.9}],marks:[[.02,'wrist.L']]})],
    scan:[1.7,.75,1.9],look:[1.1,.45],gather:.36
  }
}

// How it turns a slot to you while you choose for it. Radians on top of how it stands: [x, y, z] of each joint. The back
// and the hip are written for something on its left side.
export const SHOW={
  right:{chest:[0,.12,0],'shoulder.R':[-.3,0,-.1],'elbow.R':[-.34,0,0]},
  left:{chest:[0,-.12,0],'shoulder.L':[-.3,0,.1],'elbow.L':[-.34,0,0]},
  shoulders:{chest:[.1,0,0]},
  back:{base:[0,-.38,0],chest:[.12,-1.04,0],neck:[0,.5,0]},
  hip:{base:[0,-.42,0],chest:[0,-.15,0],'shoulder.L':[-.65,0,.4],'elbow.L':[-1.6,0,0]},
  armor:{chest:[-.05,0,0],'shoulder.L':[.1,0,.12],'shoulder.R':[.1,0,-.12]}
}

const own=(a={},b={})=>({...a,...b})
// The numbers of one mech. One that is not in the list above gets the usual ones.
export function cast(mech){
  const me=CAST[mech.id]||{},who={...USUAL,...me,limp:own(USUAL.limp,me.limp),rise:own(USUAL.rise,me.rise),fall:own(USUAL.fall,me.fall),arms:own(USUAL.arms,me.arms)}
  const at=n=>mech.joints[n]?.at,{low,...limp}=who.limp
  // Turn the plumb angles into turns of the shoulder and the elbow, from where the rest pose has them.
  for(const [side,s] of [['L',1],['R',-1]]){
    const [S,E,W]=['shoulder.','elbow.','wrist.'].map(n=>at(n+side))
    if(!S||!E||!W)continue
    const bone=(a,b)=>[Math.atan2(b[2]-a[2],a[1]-b[1]),s*Math.atan2(b[0]-a[0],a[1]-b[1])],[up,uo]=bone(S,E),[fp,fo]=bone(E,W),[a,b,c,d,...wrist]=who.arms[side]
    limp['shoulder.'+side]=[up-a,0,s*(b-uo)];limp['elbow.'+side]=[fp-(up-a)-c,0,s*(d-fo-(b-uo))];limp['wrist.'+side]=wrist
  }
  who.low=low;who.limp=Object.fromEntries(Object.entries(limp).filter(([n])=>n in mech.joints))
  who.when=on=>n=>(on?who.rise:who.fall)[n]||(on?who.rise:who.fall).gear
  return who
}
