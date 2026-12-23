import {Euler, Vector3} from 'three'
import {biped, aim} from '../../mech/biped.js'
import {handling} from './handling.js'
import {both, offset} from '../../mech/blueprint.js'
import {mix} from '../../mech/forge.js'
import {tailor, bone} from '../../mech/tailor.js'
import {head} from './head.js'
import {chest, back, waist, skirt} from './torso.js'
import {pauldron, forearm, hand} from './arms.js'
import {thigh, knee, shin, foot, PINS} from './legs.js'
import {cannon, barrels, pod, cradle, tubes, PIVOT} from './guns.js'
import {thruster} from './trim.js'
import {manner, gait} from './manner.js'

const frame={hip:[1.42,6.15,-.18],knee:[1.9,3.9,1],ankle:[2.3,.92,-.2],waist:[0,6.15,-.18],chest:[0,7.05,0],neck:[0,9.3,.35],
  shoulder:[3.12,9,-.05],elbow:[3.62,7.1,-.45],wrist:[3.7,5.55,1.5]}
const O=[0,0,0],SOLE=1.06,TOE={L:.17,R:.3}
// The cannon lies beside the forearm, outboard of it and on the same slope.
const GUN=[1.46,0,.04]
// The top of the launcher foot on the shoulder deck, and how far the pods lean back at rest.
const FOOT=[1.8,9.72,-1.6],TILT=.2,LUG=[0,-.62,.92]

// A point of a turned frame in model coordinates.
const place=({at,turn=O},p,s)=>offset(at,new Vector3(...p).applyEuler(new Euler(...turn)).toArray()).map((n,i)=>i?n:s*n)
// Rams that work: the barrel hangs from one joint, the rod from another, and each looks at the other's
// end. [barrel, parent, end], [rod, parent, end], radius. A ram that shortens a lot has its rod cut by
// `tail`, so that it does not come out behind the barrel.
function rams(side,s){
  const {hip,knee,ankle}=frame,thigh=bone(knee,hip),shin=bone(ankle,knee),span=Math.hypot(...ankle.map((n,i)=>n-knee[i]))
  const sole={at:[ankle[0],0,ankle[2]],turn:[0,TOE[side],0]},pivot={at:offset(FOOT,PIVOT),turn:[-TILT,0,0]}
  return [
    [['lift','chest',place({at:FOOT},[0,.3,.34],s)],['rod','pods.'+side,place(pivot,LUG,s)],.09,{zone:'pods'}],
    [['ham','hip.'+side,place(thigh,PINS.ham,s)],['calf','knee.'+side,place(shin,PINS.calf(span),s)],.125,{tail:.25}],
    [['tendon','knee.'+side,place(shin,PINS.tendon,s)],['heel','ankle.'+side,place(sole,PINS.heel.map(n=>n*SOLE),s)],.125]
  ].map(([[a,from,p],[b,to,q],r,{zone,tail=0}={}])=>({a:a+'.'+side,b:b+'.'+side,from,to,p,q,r,tail,gear:zone&&{zone}}))
}
const PODS=tubes.flatMap((_,i)=>['podL'+i,'podR'+(tubes.length-1-i)])

export default biped({
  id:'broadside',name:'Broadside 12',mark:'12',blurb:'Heavy gunner with a rotary cannon on each arm and two rocket pods.',height:12.1,
  glow:0xffa040,
  finishes:{light:[0x5b2013,.4,.5],armor:[0x38140f,.42,.52],white:[0xa8a190,.22,.5],warhead:[0x8f6a24,.4,.42],graphite:[0x34353b,.5,.48],mid:[0x55524f,.5,.46],frame:[0x3b3c42,.62,.42],
    glow:[0xfff0d0,.1,.2,0xffa040,4.2],amber:[0xff8a1c,.1,.3,0xff6a00,1.6]},
  frame,stance:{toe:TOE},girth:{legs:1.1,arms:1.15,upperarm:.95},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null,thigh:null,knee:null,shin:null,foot:null},
  armour:tailor(frame,{head,chest,back,waist,pauldron,forearm,hand,thigh,knee,shin,foot},{toe:TOE,foot:SOLE}),
  joints:both((side,s)=>({
    ['spindle.'+side]:{part:'cannon.'+side,at:GUN,spin:{axis:[0,1,0],by:{['spun.rotary'+side]:30}}},
    ['pods.'+side]:{at:place({at:FOOT},PIVOT,s),parent:'chest',aim:{mount:'pod'+side+4,pitch:[-.3,.3],rate:1.6}},
    ...Object.fromEntries(rams(side,s).flatMap(({a,b,from,to,p,q})=>[[a,{at:p,parent:from,look:b}],[b,{at:q,parent:to,look:a}]]))
  })),
  parts:both((side,s)=>{
    const gun=bone(frame.elbow,frame.wrist,{down:true,s})
    return {
      ['cannon.'+side]:{joint:'elbow.'+side,...gun,draw:f=>cannon(f.at(GUN)),hit:[{box:[offset(GUN,[0,-.2,0]),[1.3,2.2,1.4]]},{box:[offset(GUN,[0,1.5,-.16]),[1,1.7,1.7]]}]},
      ['barrels.'+side]:{joint:'spindle.'+side,...gun,draw:f=>barrels(f.at(GUN)),hit:[{capsule:[offset(GUN,[0,-1.6,0]),offset(GUN,[0,-4.7,0])],r:.5}]},
      ['cradle.'+side]:{joint:'chest',at:place({at:FOOT},O,s),mirror:s<0,zone:'pods',draw:cradle,hit:[{box:[[0,.45,0],[2.1,1,.8]]}]},
      ['pod.'+side]:{joint:'pods.'+side,turn:[-TILT,0,0],mirror:s<0,zone:'pods',draw:pod,hit:[{box:[[0,.24,.42],[1.65,1.65,2.5]]}]},
      ...Object.fromEntries(rams(side,s).flatMap(({a,b,r,tail,gear})=>[
        [a,{joint:a,...gear,draw:f=>f.barrel(O,f.joint(b),r)}],[b,{joint:b,...gear,draw:f=>f.rod(mix(f.joint(a),O,tail),O,r)}]])),
      ['skirt.'+side]:{joint:'hip.'+side,at:[s*1.22,6.3,.86],mirror:s<0,draw:skirt},
      ['jet.'+side]:{joint:'chest',at:[s*.86,7.42,-1.92],turn:[Math.PI-.75,0,0],mirror:s<0,draw:thruster}
    }
  }),
  handling,
  arms:{L:aim('gunL',{kick:.02}),R:aim('gunR',{kick:.02})},
  mounts:{
    ...both(side=>({['gun'+side]:{part:'barrels.'+side,at:offset(GUN,[0,-5.1,0]),dir:[0,-1,0]}})),
    ...Object.fromEntries(['L','R'].flatMap(side=>tubes.map((p,i)=>['pod'+side+i,{part:'pod.'+side,at:p}])))
  },
  zones:{core:{hp:520},head:{hp:130},...both(side=>({['arm'+side]:{hp:230},['leg'+side]:{hp:250}})),pods:{hp:190,sheds:true}},
  // Closer than the usual volumes, so that a shot at a pod is not caught by the back or the shoulder below it.
  hit:{
    back:[{box:[[0,7.74,-1.74],[3.68,2.35,1.55]]},{box:[[0,9.1,-1.1],[1.6,.5,.75]]}],waist:[{box:[[0,5.47,-.12],[2.4,2.5,2.4]]}],
    pauldron:[{box:[[.31,-.27,-.02],[1.81,1.82,2.56]],turn:[-.08,.09,-.2]}]
  },
  manner,
  chassis:{gait,walk:4.2,boost:14,mass:1.35},
  jets:['L','R'].map(side=>({part:'jet.'+side,at:[0,0,.42],dir:[0,0,1],radius:.4,length:5})),
  pilot:{range:[18,45]},
  weapons:{
    ...both((side,s)=>({['rotary'+side]:{name:(s>0?'Left':'Right')+' rotary cannon',kind:'shell',slot:'primary',mount:'gun'+side,damage:4.1,burst:10,gap:.06,cooldown:.6,windup:.3,speed:170,range:46,spread:.026,heat:13,kick:.12}})),
    rockets:{name:'Rocket pods',kind:'missile',slot:'secondary',mount:PODS,damage:14,burst:8,gap:.09,cooldown:4.5,speed:55,range:100,homing:.5,splash:2,spread:.05,heat:16},
    ripple:{name:'Full ripple',kind:'missile',slot:'special',mount:PODS,damage:14,burst:18,gap:.06,cooldown:14,speed:48,range:90,homing:.3,splash:2.4,spread:.12,heat:45,windup:.5}
  }
})
