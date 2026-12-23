import {biped, aim} from '../../mech/biped.js'
import {handling} from './handling.js'
import {tailor, bone} from '../../mech/tailor.js'
import {head} from './head.js'
import {chest, waist} from './torso.js'
import {back, vane, FOLDS} from './back.js'
import {plateL, plateR, forearm, hand, wristguns} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'
import {rifle} from './rifle.js'
import {manner, gait} from './manner.js'

// The joints, in metres. The armour is drawn to these, not in the standard size.
const frame={hip:[1.08,6.9,-.18],knee:[1.36,4.25,1.1],ankle:[1.56,.86,-.2],waist:[0,6.9,-.18],chest:[0,8,0],neck:[0,10.28,.3],shoulder:[2.3,9.65,-.05],
  elbow:{L:[2.78,7.9,-.35],R:[3.63,8.05,-.45]},wrist:{L:[2.92,6.4,.85],R:[3.62,6.55,.96]}}

export default biped({
  id:'longreach',name:'Longreach 44',mark:'44',blurb:'Tall sniper with a thirteen metre rail rifle and a cloak of radiator vanes that opens as it charges.',height:12.38,
  glow:0x38d8ff,
  finishes:{light:[0x24405e,.36,.45],armor:[0x0f1822,.45,.42],white:[0xb9c6ce,.22,.48],graphite:[0x34363c,.5,.46],black:[0x17171a,.2,.5],mid:[0x50555a,.5,.46],frame:[0x3a3e45,.62,.42],
    glow:[0xe2fbff,.1,.2,0x38d8ff,4.2],amber:[0xd8a040,.2,.35]},
  frame,girth:{legs:.86,arms:.84,foot:.95},
  bones:{chest:null,back:null,head:null,waist:null,forearm:null,hand:null,thigh:null,knee:null,shin:null,foot:null},
  armour:tailor(frame,{chest,back,head,waist,pauldron:{L:plateL,R:plateR},forearm,hand,thigh,knee,shin,foot},{shoulder:[0,0,-.06],foot:1}),
  hit:{pauldron:{L:[{box:[[.62,-.15,-.05],[1.45,3.3,1.9]]}],R:[{box:[[.35,.3,-.3],[1.6,1.1,3.4]]}]}},

  // The cloak: each vane swings on its own hinge. It opens part way for the rail shot, all the way for the
  // overcharge, and lifts clear of the thrusters while boosting.
  joints:{
    base:{move:{y:{'raise.rail':-.22,'raise.overcharge':-.4}}},
    ...Object.fromEntries(FOLDS.map(({at,open:[x,y,z]},i)=>['vane'+i,{parent:'chest',at,turn:{
      x:{'raise.rail':.4*x,'raise.overcharge':x,'recoil.rail':.2,'recoil.overcharge':.25,boost:.5,fly:.4,idle:.012},
      y:{'raise.rail':.4*y,'raise.overcharge':y},z:{'raise.rail':.4*z,'raise.overcharge':z,'recoil.overcharge':.1*z,boost:.05*z}}}]))
  },
  parts:{
    ...Object.fromEntries(FOLDS.map(({turn},i)=>['vane'+i,{joint:'vane'+i,turn,draw:f=>vane(f,i)}])),
    rifle:{joint:'wrist.R',zone:'rifle',at:[-2.8,7,1.4],turn:[-.34,-.2,0],draw:rifle,
      hit:[{box:[[0,.52,-1.05],[.8,.95,2.7]]},{box:[[-.07,.43,1.7],[1.26,1.45,2.8]]},{box:[[0,.2,-2.95],[.3,1.25,1.3]]},
        {capsule:[[0,.5,3.4],[0,.5,9.75]],r:.44},{capsule:[[0,1.5,.45],[0,1.5,2.8]],r:.25}]},
    wristguns:{joint:'elbow.L',...bone(frame.elbow.L,frame.wrist.L,{down:true}),draw:wristguns,hit:[{box:[[.72,-.9,.05],[.5,2.2,.9]]}]}
  },
  handling,
  arms:{L:aim('wrist',{kick:.03}),R:aim('rail',{kick:.16,yaw:[-.15,.65],pitch:[-1.7,1]})},
  mounts:{rail:{part:'rifle',at:[0,.5,10.2]},wrist:{part:'wristguns',at:[.72,-3.06,.05],dir:[0,-1,0]}},
  manner,
  chassis:{gait,walk:5.3,boost:21,mass:.85},
  // The rifle has its own armour, so a lost arm is not needed to lose the gun, nor the other way round.
  zones:{rifle:{hp:260,sheds:true},core:{hp:370},head:{hp:90},armL:{hp:150},armR:{hp:150},legL:{hp:170},legR:{hp:170}},
  // Under the cloak, blowing down behind the legs. In the coordinates of the back region.
  jets:[-1,1].map(s=>({part:'back',at:[.476*s,6.692,-.974],dir:[0,-.992,-.404],radius:.22,length:3.4})),
  pilot:{range:[45,85]},lamp:{at:[0,10.76,1.36],color:0x38d8ff,power:.11},
  weapons:{
    rail:{name:'Rail rifle',kind:'shell',slot:'primary',mount:'rail',damage:145,cooldown:2.6,windup:.6,speed:320,range:200,heat:26,spread:.001,shove:.6,radius:.3,slow:{factor:.6,time:1.4},kick:.55},
    wrist:{name:'Wrist guns',kind:'shell',slot:'secondary',mount:'wrist',damage:3.9,burst:6,gap:.07,cooldown:.9,speed:160,range:60,spread:.02,heat:6,kick:.12},
    overcharge:{name:'Overcharge',kind:'shell',slot:'special',mount:'rail',damage:194,cooldown:14,windup:1.4,speed:420,range:220,heat:60,shove:.8,radius:.3,kick:.8}
  }
})
