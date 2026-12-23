import {biped, aim} from '../../mech/biped.js'
import {both, offset} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import {fist} from '../../mech/fist.js'
import {chest, back, magazine, waist, skirt} from './torso.js'
import {head} from './head.js'
import {pauldron, forearm, hand} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'
import {trailJoints, trailParts} from './trail.js'
import {cradle, tube, MUZZLE} from './howitzer.js'
import {cannon, CANNON, mortars, TUBES, hullgun, MOUTH} from './arsenal.js'

// The right forearm is held up to level the autocannon.
const elbow={L:[3.86,6.42,-.3],R:[3.95,6.4,-.68]},wrist={L:[3.95,4.95,1.08],R:[3.98,5.55,1.14]}
const frame={hip:[1.6,5.3,-.25],knee:[2.25,3.32,.86],ankle:[2.66,.95,-.25],waist:[0,5.3,-.25],chest:[0,6.35,0],neck:[0,8.42,.72],shoulder:[3.12,8.2,-.1],elbow,wrist}
const {PI,sin,cos}=Math,RISE=.46,SLIDE=.62
const trunnion=s=>[s*1.74,9.55,-1.3]
const box=[5.08,5.72,.34],ball=[-.86,7.925,1.962]

import autocannon from './autocannon.js'
import {pointing} from '../../arsenal/carry.js'
import {manner, gait} from './manner.js'
// The plate sits on the outer side of the right forearm, three quarters of the way to the hand.
function hold(a,b){
  const at=a.map((n,i)=>(n+(b[i]-n)*.72)*(i?1:-1)),out=[-a[0],a[1],a[2]],end=[-b[0],b[1],b[2]]
  return {at:[at[0]-.62,at[1],at[2]],turn:pointing(out,end)}
}
export default biped({
  id:'thunderhead',
  name:'Thunderhead 60',
  mark:'60',
  blurb:'Low, wide artillery mech with two howitzers on its back, a mortar box and an autocannon.',
  height:12.9,
  glow:0xc8f030,
  finishes:{
    light:[0x72664d,.3,.5],armor:[0x494032,.34,.5],ivory:[0xb9ae92,.16,.5],
    mid:[0x55514a,.5,.46],frame:[0x3f3d3c,.62,.42],graphite:[0x35342f,.5,.46],dark:[0x292724,.53,.44],
    brass:[0xa87f3c,.82,.33],warhead:[0x6b2614,.3,.42],amber:[0xc8842c,.2,.4],bore:[0x040405,.1,.95]
  },
  frame,girth:{legs:1.15,arms:1.16,upperarm:1.02,waist:1.2,hand:1.42},stance:{toe:.2,hand:{L:[-.62,0,.04],R:[-.95,0,.04]}},
  bones:{chest:null,back:null,head:null,forearm:null,foot:null,hand:fist},
  armour:{hand,...tailor(frame,{chest,back,head,waist,pauldron,forearm,thigh,knee,shin,foot},{shoulder:[0,0,-.1]})},
  coupling:{joint:'elbow.R',...hold(elbow.R,wrist.R),feed:[.12,0,-1.2],grip:[.62,0,.75]},gun:{...autocannon,slot:'secondary'},
  joints:{
    // Dug in, the hips drop and the body leans into the guns, which come down level.
    base:{move:{y:{brace:-.72},z:{brace:.12}}},
    chest:{turn:{x:{brace:.05}}},
    ...both((side,s)=>({
      ['gun.'+side]:{parent:'chest',at:trunnion(s),turn:{x:{brace:RISE-.09}},aim:{mount:'howitzer'+side,pitch:[-.62,.6],yaw:[-.08,.08],rate:1.1}},
      // The tube runs back along its own axis.
      ['tube.'+side]:{parent:'gun.'+side,at:trunnion(s),move:{y:{['recoil.howitzer'+side]:-SLIDE*sin(RISE)},z:{['recoil.howitzer'+side]:-SLIDE*cos(RISE)}}},
      ['skirt.'+side]:{parent:'waist',at:[s*1.12,5.6,.86],follow:{joint:'hip.'+side,by:.6}},
      ...trailJoints(side,s,frame.ankle)
    })),
    magazine:{parent:'chest',at:[0,7.86,-2.16],turn:{z:{'recoil.howitzerL':PI/4,'recoil.howitzerR':PI/4}}},
    mortars:{parent:'elbow.L',at:box,aim:{mount:'mortars',pitch:[-1.7,.5],yaw:[-.3,.3],rate:2.4}},
    hullgun:{parent:'chest',at:ball,aim:{mount:'hullgun',pitch:[-.3,.4],yaw:[-.45,.45],rate:4}}
  },
  parts:{
    ...both((side,s)=>({
      ['cradle.'+side]:{joint:'gun.'+side,turn:[-RISE,0,0],mirror:s<0,zone:'gun'+side,draw:cradle,hit:[{box:[[0,0,-.2],[1.1,1.7,2.8]]}]},
      ['tube.'+side]:{joint:'tube.'+side,turn:[-RISE,0,0],mirror:s<0,zone:'gun'+side,draw:tube,hit:[{capsule:[[0,0,1.2],[0,0,6.2]],r:.42}]},
      ['skirt.'+side]:{joint:'skirt.'+side,turn:[-.5,.24,.06],mirror:s<0,draw:skirt},
      ...trailParts(side,s)
    })),
    magazine:{joint:'magazine',draw:magazine},
    mortars:{joint:'mortars',turn:[-1.75,0,0],draw:mortars,hit:[{box:[[0,-.1,0],[1.05,2.3,1.3]]}]},
    hullgun:{joint:'hullgun',draw:hullgun,hit:[{capsule:[[0,0,0],[0,0,1]],r:.12}]}
  },
  mounts:{
    ...both(side=>({['howitzer'+side]:{part:'tube.'+side,at:[0,0,MUZZLE]}})),
    mortars:{part:'mortars',at:[0,-TUBES,0],dir:[0,-1,0]},
    hullgun:{part:'hullgun',at:[0,0,MOUTH]}
  },
  zones:{core:{hp:480,armor:{front:.6,side:.85,rear:1.3}},head:{hp:120},...both(side=>({['arm'+side]:{hp:200},['leg'+side]:{hp:250},['gun'+side]:{hp:130,sheds:true},['spade'+side]:{hp:90,sheds:true}}))},
  manner,
  chassis:{gait,walk:3.8,boost:12.5,mass:1.5},
  jets:[-1,1].map(s=>({part:'back',at:[.78*s,6.2,-1.74],dir:[0,-sin(.5),-cos(.5)],radius:.33,length:4.2})),
  pilot:{range:[50,100]},
  signals:{brace:(s,d)=>d.cues.brace??0,bite:(s,d)=>d.cues.bite??0},
  shots:{
    main:[34,10,13.9,[0,6.2,.4],12.6],
    front:[0,5,14.3,[0,6.5,0],12.4],
    back:[180,9,14.3,[0,6.5,0],12.4],
    upper:[28,15,7.2,[0,8.9,.6],9.4],
    head:[26,15,4.2,[0,8.8,1.2],4.2],
    legs:[32,14,7.2,[0,3.1,.3],8.2]
  },
  weapons:{
    ...both((side,s)=>({['howitzer'+side]:{name:'Howitzer '+(s>0?'left':'right'),kind:'shell',slot:'primary',mount:'howitzer'+side,damage:79,cooldown:3.4,windup:s>0?.25:.6,speed:140,drop:14,range:190,splash:7,heat:28,spread:.006,shove:.3,kick:.9}})),
    hullgun:{name:'Hull machine gun',kind:'shell',slot:'secondary',mount:'hullgun',damage:3,cooldown:1.1,burst:8,gap:.07,speed:170,range:50,heat:3,spread:.02,radius:.1,kick:.08},
    mortars:{name:'Mortar box',kind:'shell',slot:'special',mount:'mortars',damage:22,cooldown:9,burst:6,gap:.16,lob:true,speed:80,drop:85,range:100,splash:7,heat:28,spread:.05,gimbal:.3,kick:.3}
  }
})
