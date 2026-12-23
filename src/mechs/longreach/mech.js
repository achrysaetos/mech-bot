import {biped, aim} from '../../mech/biped.js'
import {handling} from './handling.js'
import {both, frameOf, place, direct} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import {head} from './head.js'
import {chest, waist} from './torso.js'
import {back, vane, FOLDS} from './back.js'
import {plateL, plateR, upperarm, forearm, hand, wristguns, front, FRONT} from './arms.js'
import {gunarm, fist, pocket, SEAT, FACE, FIST} from './gunarm.js'
import {thigh, knee, shin, spade, foot, toes, lock, HINGE} from './legs.js'
import rail from './rifle.js'
import {kneeling, HEEL, FEET, RUN} from './kneel.js'
import {PAINT} from './paint.js'
import {manner, gait} from './manner.js'

// The joints, in metres. The armour is drawn to these, not in the standard size.
const frame={hip:[1.08,6.9,-.18],knee:[1.36,4.25,1.1],ankle:[1.56,.86,-.2],waist:[0,6.9,-.18],chest:[0,8,0],neck:[0,10.28,.3],shoulder:[2.3,9.65,-.05],
  elbow:{L:[2.78,7.9,-.35],R:[3.02,7.7,-.75]},wrist:{L:[2.92,6.4,.85],R:[3.02,7.8,1.3]}}
// The feet turn out by this much. The toes hinge at the ball of the foot.
const TOE=.2,BALL=[frame.ankle[0]+.66*Math.sin(TOE),.3,frame.ankle[2]+.66*Math.cos(TOE)]
// How far the ground spade of the left leg swings out behind the heel on its way down.
const SWING=.24
// The hinge of the shoulder pocket, and the middle of the sole of the knee lock while the leg is straight.
const POCKET=[-3.82,9.85,-.6],LOCK=[-1.42,frame.knee[1]-.9,frame.knee[2]+.87]

// The upper arm is drawn along its bone, like the other limbs.
const along=(side,draw)=>{const {at,turn}=bone(frame.shoulder,frame.elbow[side],{down:true});return (f,...more)=>draw(f.at(at,turn),...more)}
const WRIST=bone(frame.elbow.L,frame.wrist.L,{down:true})

export default biped({
  id:'longreach',name:'Longreach 44',mark:'44',blurb:'Tall sniper with a thirteen metre rail rifle and a cloak of radiator vanes that opens as it charges.',height:12.38,
  glow:0x38d8ff,
  finishes:{...PAINT,glow:[0xe2fbff,.1,.2,0x38d8ff,4.2],lamp:[0xfff0d2,.05,.2,0xffdca8,7]},
  frame,girth:{legs:.86,arms:.84,foot:.95},
  bones:{chest:null,back:null,head:null,waist:null,upperarm:null,forearm:null,hand:null,thigh:null,knee:null,shin:null,foot:null},
  armour:tailor(frame,{upperarm:{L:along('L',upperarm),R:along('R',upperarm)},chest,back,head,waist,pauldron:{L:plateL,R:plateR},forearm:{L:forearm,R:gunarm},hand:{L:hand,R:fist},thigh,knee,shin,foot},{shoulder:[0,0,-.06],hand:{L:[-1,0,.04],R:[-1.62,0,0]},foot:1,toe:TOE}),
  hit:{pauldron:{L:[{box:[[.62,-.15,-.05],[1.45,3.3,1.9]]}],R:[{box:[[.35,.3,-.3],[1.6,1.1,3.4]]}]}},

  // The cloak: each vane swings on its own hinge, and lifts clear of the thrusters while boosting.
  joints:{
    // The arm that brings the butt of the rifle up to the shoulder, level with the line of fire.
    'shoulder.R':{turn:{x:{port:-1.41},y:{port:.244},z:{port:-.006}}},'elbow.R':{turn:{x:{port:1.297},y:{port:-1.193},z:{port:-1.201}}},
    base:{turn:{x:{tiltX:1},z:{tiltZ:1}},move:{x:{stillX:1},y:{ready:-.22,sink:-2.755,still:1},z:{stillZ:1}}},
    // The left forearm lies along the raised knee, and the head leans to the sight.
    'elbow.L':{turn:{x:{port:-.85}}},neck:{turn:{x:{port:.07},y:{port:-.06},z:{port:.13}}},
    pocket:{parent:'pauldron.R',at:POCKET,turn:{x:{pocket:-1.7}}},
    'wristguns:front':{parent:'elbow.L',at:place(frameOf(WRIST),FRONT)},
    lock:{parent:'kneecap.R',at:LOCK,move:{y:{lock:-.09},z:{lock:.075}}},
    ...both((side,s)=>{
      const shin=frameOf(bone(frame.ankle,frame.knee,{s})),[x,y,z]=direct(shin,[0,-1,0]).map(n=>n*RUN)
      return {['spade.'+side]:{parent:'knee.'+side,at:place(shin,HINGE),...s>0&&{move:{x:{dig:x},y:{dig:y},z:{dig:z}},turn:{x:{dig:SWING}}}}}
    }),
    ...both((side,s)=>({['toe.'+side]:{parent:'ankle.'+side,at:[s*BALL[0],BALL[1],BALL[2]],turn:{x:{['toe'+side]:-1}}}})),
    ...Object.fromEntries(FOLDS.map(({at,open:[x,y,z]},i)=>['vane'+i,{parent:'chest',at,turn:{
      x:{cloak:x,jolt:.3,boost:.5,fly:.4,idle:.012},y:{cloak:y},z:{cloak:z,jolt:.1*z,boost:.05*z}}}]))
  },
  parts:{
    pocket:{joint:'pocket',turn:[1.7,0,0],draw:pocket},
    lock:{joint:'lock',at:LOCK,turn:[-.649,.084,.024],draw:lock,zone:'lock',hit:[{box:[[0,.35,.04],[1,.8,1.15]]}]},
    ...both((side,s)=>({['spade.'+side]:{joint:'spade.'+side,...bone(frame.ankle,frame.knee,{s}),draw:spade}})),
    ...both((side,s)=>({['toes.'+side]:{joint:'toe.'+side,at:[s*frame.ankle[0],0,frame.ankle[2]],turn:[0,TOE,0],mirror:s<0,draw:toes,hit:[{box:[[0,.3,1.4],[1,.6,1.8]]}]}})),
    ...Object.fromEntries(FOLDS.map(({turn},i)=>['vane'+i,{joint:'vane'+i,turn,draw:f=>vane(f,i)}])),
    wristguns:{joint:'elbow.L',...WRIST,draw:wristguns,hit:[{box:[[.72,-.9,.05],[.5,2.2,.9]]}]},
    'wristguns:front':{joint:'wristguns:front',...WRIST,draw:front}
  },
  handling,
  arms:{L:aim('wrist',{kick:.03})},
  // A gun locks on outside the right forearm, which lies along the line of fire. Its feed comes from the elbow.
  coupling:{joint:'elbow.R',at:[-3.02-FACE-.16,7.7+.049*SEAT,-.75+SEAT],turn:[-.049,0,0],feed:[.188,.1,.12-SEAT],grip:[FACE+.16-FIST[0],0,2.05-FIST[1]-SEAT]},
  gun:{...rail,slot:'primary',aim:{yaw:[-.15,.65],pitch:[-1.7,1]}},
  mounts:{wrist:{part:'wristguns:front',at:[.72,-3.06,.05],dir:[0,-1,0]}},
  manner,
  signals:kneeling,
  heats:{'rail:barrel':'rails',...Object.fromEntries(FOLDS.map((_,i)=>['vane'+i,'radiators']))},
  // The knee that it kneels on, and the shin behind it, carry the ground they were pressed into.
  weather:{grime:1.15,parts:{lock:{dust:2,chips:2},'kneecap.R':{dust:1.8},'shin.R':{dust:1.7}}},
  chassis:{gait,walk:5.3,boost:21,mass:.85,
    trail:{R:{tilt:{rear:HEEL}}}},
  // It kneels to fire the charged shot and cannot move until it stands. Without the lock or the leg the knee holds little.
  brace:{name:'Kneel',kind:'kneel',in:1.3,out:1,speed:0,turn:0,feet:FEET,limit:1.8,gives:{spread:.4},carried:{lock:{in:1.4,out:1.6,limit:.3},legR:{in:1.6,out:1.6,limit:.3}}},
  // Smoke behind the left hip, the interceptor behind the left shoulder plate, bricks in a row across the chest.
  support:{
    carry:['smoke','bricks'],
    smoke:{joint:'waist',at:[1.9,6.4,-.86],turn:[0,Math.PI,0],mirror:true,side:true},
    interceptor:{joint:'chest',at:[2.12,10.15,-1.2],side:true},
    bricks:[[.6,9.3,1.16,.42],[1.2,9.42,.9,.61]].flatMap(([x,y,z,out])=>[-1,1].map(k=>({joint:'chest',at:[x*k,y,z],turn:[.13,out*k,0]})))
  },
  // The rifle has its own armour, so a lost arm is not needed to lose the gun, nor the other way round.
  zones:{lock:{hp:120,sheds:true},core:{hp:410},head:{hp:90},armL:{hp:150},armR:{hp:150},legL:{hp:170},legR:{hp:170}},
  // Under the cloak, blowing down behind the legs. In the coordinates of the back region.
  jets:[-1,1].map(s=>({part:'back',at:[.476*s,6.692,-.974],dir:[0,-.992,-.404],radius:.22,length:3.4})),
  // The heat of the shot rises off the five middle vanes of the cloak, whose outer faces look up when it is open.
  vents:FOLDS.slice(1,-1).map(({long},i)=>({part:'vane'+(i+1),at:[0,-.5*long,.2],dir:[0,-.25,.97]})),
  pilot:{range:[45,85]},lamp:{at:[0,10.76,1.36],color:0x38d8ff,power:.11},
  weapons:{
    wrist:{name:'Wrist guns',kind:'shell',slot:'secondary',mount:'wrist',damage:5,burst:6,gap:.07,cooldown:.9,speed:160,range:60,spread:.02,heat:6,kick:.12},
    // It costs two shots of the rifle and 3.4 s without a step, so it has to hurt more than those two.
    overcharge:{name:'Overcharge',kind:'shell',slot:'special',mount:'gun',damage:440,cooldown:14,windup:1.5,brace:1.6,impulse:52,speed:420,range:220,heat:60,shove:.8,radius:.3,kick:2.6}
  }
})
