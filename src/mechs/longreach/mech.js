import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import {head} from './head.js'
import {chest, waist} from './torso.js'
import {back, vane, FOLDS} from './back.js'
import {plateL, plateR, forearm, hand, wristguns} from './arms.js'
import {gunarm, fist, pocket, SEAT, FACE, FIST} from './gunarm.js'
import {thigh, knee, shin, foot, toes, lock} from './legs.js'
import rail from './rifle.js'
import {carry} from './standin.js'
import {kneeling, HEEL} from './kneel.js'

// The joints, in metres. The armour is drawn to these, not in the standard size.
const frame={hip:[1.08,6.9,-.18],knee:[1.36,4.25,1.1],ankle:[1.56,.86,-.2],waist:[0,6.9,-.18],chest:[0,8,0],neck:[0,10.28,.3],shoulder:[2.3,9.65,-.05],
  elbow:{L:[2.78,7.9,-.35],R:[3.02,7.7,-.75]},wrist:{L:[2.92,6.4,.85],R:[3.02,7.8,1.3]}}
// Where a gun locks on: outside the right forearm, which lies along the line of fire. Its feed comes from the elbow.
const coupling={joint:'elbow.R',at:[-3.02-FACE-.16,7.7+.049*SEAT,-.75+SEAT],turn:[-.049,0,0],feed:[.2,.1,.12-SEAT],grip:[FACE+.16-FIST[0],0,2.05-FIST[1]-SEAT]}
// The feet turn out by this much. The toes hinge at the ball of the foot.
const TOE=.2,BALL=[frame.ankle[0]+.66*Math.sin(TOE),.3,frame.ankle[2]+.66*Math.cos(TOE)]
// The hinge of the shoulder pocket, and the middle of the sole of the knee lock while the leg is straight.
const POCKET=[-3.82,9.85,-.6],LOCK=[-1.42,frame.knee[1]-.9,frame.knee[2]+.87]
const gun=carry({...rail,slot:'primary'},coupling)

export default biped({
  id:'longreach',name:'Longreach 44',mark:'44',blurb:'Tall sniper with a thirteen metre rail rifle and a cloak of radiator vanes that opens as it charges.',height:12.38,
  glow:0x38d8ff,
  finishes:{light:[0x2b3b4d,.36,.47],armor:[0x141a21,.45,.44],white:[0xa3a9a8,.22,.52],graphite:[0x34363c,.5,.46],black:[0x17171a,.2,.5],mid:[0x50555a,.5,.46],frame:[0x3a3e45,.62,.42],
    glow:[0xe2fbff,.1,.2,0x38d8ff,4.2],amber:[0xd8a040,.2,.35]},
  frame,girth:{legs:.86,arms:.84,foot:.95},
  bones:{chest:null,back:null,head:null,waist:null,forearm:null,hand:null,thigh:null,knee:null,shin:null,foot:null},
  armour:tailor(frame,{chest,back,head,waist,pauldron:{L:plateL,R:plateR},forearm:{L:forearm,R:gunarm},hand:{L:hand,R:fist},thigh,knee,shin,foot},{shoulder:[0,0,-.06],hand:{L:[-1,0,.04],R:[-1.62,0,0]},foot:1,toe:TOE}),
  hit:{pauldron:{L:[{box:[[.62,-.15,-.05],[1.45,3.3,1.9]]}],R:[{box:[[.35,.3,-.3],[1.6,1.1,3.4]]}]}},

  // The cloak: each vane swings on its own hinge, and lifts clear of the thrusters while boosting.
  joints:{
    ...gun.joints,
    // The arm that brings the butt of the rifle up to the shoulder, level with the line of fire.
    'shoulder.R':{turn:{x:{rise:-1.41,'recoil.rail':-.16,jolt:-.09},y:{rise:.244},z:{rise:-.006}}},'elbow.R':{turn:{x:{rise:1.297},y:{rise:-1.193},z:{rise:-1.201}}},
    base:{move:{y:{'raise.rail':-.22,sink:-2.77},z:{sink:0}}},
    // The left forearm lies along the raised knee, and the head leans to the sight.
    'elbow.L':{turn:{x:{rise:-.85}}},neck:{turn:{x:{rise:.07},y:{rise:-.06},z:{rise:.13}}},chest:{turn:{x:{jolt:-.07}}},waist:{turn:{x:{jolt:-.04}}},
    pocket:{parent:'pauldron.R',at:POCKET,turn:{x:{pocket:-1.7}}},
    lock:{parent:'kneecap.R',at:LOCK,move:{y:{lock:-.09},z:{lock:.075}}},
    ...both((side,s)=>({['toe.'+side]:{parent:'ankle.'+side,at:[s*BALL[0],BALL[1],BALL[2]],turn:{x:{['toe'+side]:-1}}}})),
    ...Object.fromEntries(FOLDS.map(({at,open:[x,y,z]},i)=>['vane'+i,{parent:'chest',at,turn:{
      x:{cloak:x,'recoil.rail':.2,jolt:.3,boost:.5,fly:.4,idle:.012},y:{cloak:y},z:{cloak:z,jolt:.1*z,boost:.05*z}}}]))
  },
  parts:{
    pocket:{joint:'pocket',turn:[1.7,0,0],draw:pocket},
    lock:{joint:'lock',at:LOCK,turn:[-.649,.084,.024],draw:lock,zone:'lock',hit:[{box:[[0,.35,.04],[1,.8,1.15]]}]},
    ...both((side,s)=>({['toes.'+side]:{joint:'toe.'+side,at:[s*frame.ankle[0],0,frame.ankle[2]],turn:[0,TOE,0],mirror:s<0,draw:toes,hit:[{box:[[0,.3,1.4],[1,.6,1.8]]}]}})),
    ...Object.fromEntries(FOLDS.map(({turn},i)=>['vane'+i,{joint:'vane'+i,turn,draw:f=>vane(f,i)}])),
    ...gun.parts,
    wristguns:{joint:'elbow.L',...bone(frame.elbow.L,frame.wrist.L,{down:true}),draw:wristguns,hit:[{box:[[.72,-.9,.05],[.5,2.2,.9]]}]}
  },
  arms:{L:aim('wrist',{kick:.03}),R:aim('rail',{kick:0,yaw:[-.15,.65]})},
  mounts:{...gun.mounts,wrist:{part:'wristguns',at:[.72,-3.06,.05],dir:[0,-1,0]}},
  signals:kneeling,
  heats:{'rail.barrel':'rails',...Object.fromEntries(FOLDS.map((_,i)=>['vane'+i,'radiators']))},
  chassis:{walk:5.3,boost:21,mass:.85,
    trail:{L:{x:{lead:.25},y:{leadLift:.5},z:{lead:2.6}},R:{x:{rear:-.1},y:{rear:.29,rearLift:.2},z:{rear:-2.9},tilt:{rear:HEEL}}}},
  // It kneels to fire the charged shot and cannot move until it stands. Without the lock or the leg the knee holds little.
  brace:{name:'Kneel',kind:'kneel',in:.9,out:1,speed:0,turn:0,limit:1.7,gives:{spread:.4},carried:{lock:{in:1.4,out:1.6,limit:.3},legR:{in:1.6,out:1.6,limit:.3}}},
  // Smoke behind the left hip, the interceptor behind the left shoulder plate, bricks in a row across the chest.
  support:{
    carry:['smoke','bricks'],
    smoke:{joint:'waist',at:[1.9,6.4,-.86],turn:[0,Math.PI,0],mirror:true,side:true},
    interceptor:{joint:'chest',at:[2.12,10.15,-1.2],side:true},
    bricks:[[.6,9.3,1.16,.42],[1.2,9.42,.9,.61]].flatMap(([x,y,z,out])=>[-1,1].map(k=>({joint:'chest',at:[x*k,y,z],turn:[.13,out*k,0]})))
  },
  // The rifle has its own armour, so a lost arm is not needed to lose the gun, nor the other way round.
  zones:{...gun.zones,lock:{hp:120,sheds:true},core:{hp:370},head:{hp:90},armL:{hp:150},armR:{hp:150},legL:{hp:170},legR:{hp:170}},
  // Under the cloak, blowing down behind the legs. In the coordinates of the back region.
  jets:[-1,1].map(s=>({part:'back',at:[.476*s,6.692,-.974],dir:[0,-.992,-.404],radius:.22,length:3.4})),
  pilot:{range:[45,85]},lamp:{at:[0,10.76,1.36],color:0x38d8ff,power:.11},
  weapons:{
    ...gun.weapons,
    wrist:{name:'Wrist guns',kind:'shell',slot:'secondary',mount:'wrist',damage:3.9,burst:6,gap:.07,cooldown:.9,speed:160,range:60,spread:.02,heat:6,kick:.12},
    overcharge:{name:'Overcharge',kind:'shell',slot:'special',mount:'rail',damage:194,cooldown:14,windup:1.5,brace:1.6,impulse:52,speed:420,range:220,heat:60,shove:.8,radius:.3,kick:2.6}
  }
})
