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
import {cannon, barrels, reel, pod, cradle, tubes, PIVOT, MUZZLE, WAIST, DRUM as WHEEL} from './guns.js'
import {pointing} from '../../arsenal/carry.js'
import {drum, reel as spool, belt, route, DRUM, FEED} from './belt.js'
import {SEAT} from './arms.js'
import rotary from './rotary.js'
import {thruster} from './trim.js'
import {manner, gait} from './manner.js'

const frame={hip:[1.42,6.15,-.18],knee:[1.9,3.9,1],ankle:[2.3,.92,-.2],waist:[0,6.15,-.18],chest:[0,7.05,0],neck:[0,9.3,.35],
  shoulder:[3.12,9,-.05],elbow:[3.62,7.1,-.45],wrist:[3.7,5.55,1.5]}
// A point of a turned frame in model coordinates.
const place=({at,turn=O},p,s)=>offset(at,new Vector3(...p).applyEuler(new Euler(...turn)).toArray()).map((n,i)=>i?n:s*n)
const O=[0,0,0],SOLE=1.06,TOE={L:.17,R:.3}
// The right fist lies in line with its forearm and holds the handle of the gun.
const down=bone(frame.elbow,frame.wrist,{down:true}),HAND={L:[-1,0,.04],R:down.turn}
// The locking plate, outboard of the right forearm.
const [WIDE,ALONG]=SEAT,plate=place(down,[WIDE,-ALONG*Math.hypot(...frame.wrist.map((n,i)=>n-frame.elbow[i])),0],-1)
const right=([x,y,z])=>[-x,y,z]
// The left cannon lies beside the forearm, outboard of it and on the same slope.
const GUN=[1.46,0,.04]
// The top of the launcher foot on the shoulder deck, and how far the pods lean back at rest.
const FOOT=[1.8,9.72,-1.6],TILT=.2,LUG=[0,-.62,.92]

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
  weather:{parts:Object.fromEntries(['L','R'].flatMap(s=>[['foot.'+s,{dust:.55}],['shin.'+s,{dust:.8}]]))},
  finishes:{light:[0x5b2013,.4,.5],armor:[0x38140f,.42,.52],white:[0xa8a190,.22,.5],warhead:[0x8f6a24,.4,.42],graphite:[0x34353b,.5,.48],mid:[0x55524f,.5,.46],frame:[0x3b3c42,.62,.42],
    glow:[0xfff0d0,.1,.2,0xffa040,4.2],amber:[0xb06a1e,.2,.46]},
  frame,stance:{toe:TOE},girth:{legs:1.1,arms:1.15,upperarm:.95},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null,thigh:null,knee:null,shin:null,foot:null},
  armour:tailor(frame,{head,chest,back,waist,pauldron,forearm,hand,thigh,knee,shin,foot},{toe:TOE,foot:SOLE,hand:HAND}),
  coupling:{joint:'elbow.R',at:plate,turn:pointing(right(frame.elbow),right(frame.wrist)),feed:[.16,.1,-1.34],grip:[WIDE+.1,0,1.62]},
  gun:{...rotary,slot:'primary'},
  // How far the right gun has turned. With another gun in the hand nothing pulls at the belt.
  signals:{fed:s=>s['spun.rotaryR']??0},
  chains:{belt:belt(route({at:frame.shoulder,turn:[0,0,-.14]},down))},
  joints:{
    'spindle.L':{part:'cannon.L',at:offset(GUN,[0,-WAIST,0]),spin:{axis:[0,1,0],by:{'spun.rotaryL':30}}},
    // The drums turn as fast as the rounds leave them.
    'reel.L':{part:'cannon.L',at:offset(GUN,WHEEL),spin:{axis:[1,0,0],by:{'spun.rotaryL':FEED/.7}}},
    spool:{part:'drum',at:O,spin:{axis:[0,0,-1],by:{fed:FEED/.93}}},...both((side,s)=>({
    ['pods.'+side]:{at:place({at:FOOT},PIVOT,s),parent:'chest',aim:{mount:'pod'+side+4,pitch:[-.3,.3],rate:1.6}},
    ...Object.fromEntries(rams(side,s).flatMap(({a,b,from,to,p,q})=>[[a,{at:p,parent:from,look:b}],[b,{at:q,parent:to,look:a}]]))
  }))},
  parts:{
    drum:{joint:'chest',at:DRUM,turn:[0,Math.PI,0],draw:drum,hit:[{box:[[0,0,0],[2.1,2.1,1.3]]}]},
    spool:{joint:'spool',at:DRUM,turn:[0,Math.PI,0],draw:spool},
    'reel.L':{joint:'reel.L',...down,draw:f=>reel(f.at(offset(GUN,WHEEL)))},
    'cannon.L':{joint:'elbow.L',...down,draw:f=>cannon(f.at(GUN)),hit:[{box:[offset(GUN,[0,-.2,0]),[1.3,2.2,1.4]]},{box:[offset(GUN,[0,1.5,-.16]),[1,1.7,1.7]]}]},
    'barrels.L':{joint:'spindle.L',...down,draw:f=>barrels(f.at(GUN)),hit:[{capsule:[offset(GUN,[0,-1.6,0]),offset(GUN,[0,-4.7,0])],r:.5}]},
    ...both((side,s)=>({
      ['cradle.'+side]:{joint:'chest',at:place({at:FOOT},O,s),mirror:s<0,zone:'pods',draw:cradle,hit:[{box:[[0,.45,0],[2.1,1,.8]]}]},
      ['pod.'+side]:{joint:'pods.'+side,turn:[-TILT,0,0],mirror:s<0,zone:'pods',draw:pod,hit:[{box:[[0,.24,.42],[1.65,1.65,2.5]]}]},
      ...Object.fromEntries(rams(side,s).flatMap(({a,b,r,tail,gear})=>[
        [a,{joint:a,...gear,draw:f=>f.barrel(O,f.joint(b),r)}],[b,{joint:b,...gear,draw:f=>f.rod(mix(f.joint(a),O,tail),O,r)}]])),
      ['skirt.'+side]:{joint:'hip.'+side,at:[s*1.22,6.3,.86],mirror:s<0,draw:skirt},
      ['jet.'+side]:{joint:'chest',at:[s*1.44,7.42,-1.92],turn:[Math.PI-.75,0,0],mirror:s<0,draw:thruster}
    }))
  },
  // Its own name on the breast like a ship's, its emblem on the big gun, and what the crew has to fear.
  marks:{emblem:null,seed:5,place:[
    {mark:'emblem-broadside',part:'cannon.L',at:[5.72,7.09,-.4],facing:[1,0,0],size:.8},
    {mark:'broadside',part:'chest',at:[.95,9.14,1.76],facing:[0,.5,1],size:.72},
    {mark:'danger-ammo',part:'drum',at:[0,7.8,-3.62],facing:[0,0,-1],size:.38}
  ]},
  handling,
  arms:{L:aim('gunL',{kick:.02})},
  mounts:{
    gunL:{part:'barrels.L',at:offset(GUN,[0,-MUZZLE,0]),dir:[0,-1,0]},
    ...Object.fromEntries(['L','R'].flatMap(side=>tubes.map((p,i)=>['pod'+side+i,{part:'pod.'+side,at:p}])))
  },
  zones:{core:{hp:400},head:{hp:130},...both(side=>({['arm'+side]:{hp:230},['leg'+side]:{hp:250}})),pods:{hp:190,sheds:true},belt:{hp:110,sheds:true,lost:{feed:{rotaryR:1.8}}}},
  // Closer than the usual volumes, so that a shot at a pod is not caught by the back or the shoulder below it.
  hit:{
    back:[{box:[[0,7.74,-1.74],[3.68,2.35,1.55]]},{box:[[0,9.1,-1.1],[1.6,.5,.75]]}],waist:[{box:[[0,5.47,-.12],[2.4,2.5,2.4]]}],
    pauldron:[{box:[[.31,-.27,-.02],[1.81,1.82,2.56]],turn:[-.08,.09,-.2]}]
  },
  manner,
  chassis:{gait,walk:4.2,boost:14,mass:1.35},
  // It tips its weight into its own fire and walks on.
  brace:{name:'Lean in',kind:'lean',start:'fire',in:1,out:1,speed:.45,turn:.45,stop:.35,limit:1.8,gives:{cooldown:.6},carried:{belt:{off:.6,limit:.5}}},
  support:{
    carry:['bricks','interceptor'],
    smoke:{joint:'waist',at:[-1.74,5.72,-1.76],turn:[0,-Math.PI/2,0],mirror:true,side:Math.PI,scale:.85},
    interceptor:{joint:'waist',at:[1.74,5.72,-1.76],side:Math.PI/2,scale:.85},
    bricks:[-1,1].flatMap(k=>[[.98,8.6,1.96,.08],[1.98,8.72,1.57,.4]].map(([x,y,z,out])=>({joint:'chest',at:[k*x,y,z],turn:[-.16,k*out,0]}))),
    vents:[-1,1].map(k=>({joint:'chest',at:[k*1.5,8.45,-2.36],turn:[0,Math.PI,0]}))
  },
  jets:['L','R'].map(side=>({part:'jet.'+side,at:[0,0,.42],dir:[0,0,1],radius:.4,length:5})),
  pilot:{range:[18,45]},
  weapons:{
    rotaryL:{name:'Left rotary cannon',kind:'shell',slot:'primary',mount:'gunL',damage:3.5,burst:10,gap:.06,cooldown:.6,windup:.3,speed:170,range:46,spread:.026,heat:13,kick:.12},
    rockets:{name:'Rocket pods',kind:'missile',slot:'secondary',mount:PODS,damage:11.9,burst:8,gap:.09,cooldown:4.5,speed:55,range:100,homing:.5,splash:2,spread:.05,heat:16},
    ripple:{name:'Full ripple',kind:'missile',slot:'special',mount:PODS,damage:11.9,burst:18,gap:.06,cooldown:14,speed:48,range:90,homing:.3,splash:2.4,spread:.12,heat:45,windup:.5}
  }
})
