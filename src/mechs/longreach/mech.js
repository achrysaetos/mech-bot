import {biped, aim} from '../../mech/biped.js'
import {tailor, bone} from '../../mech/tailor.js'
import {kestrel} from '../kestrel/armour.js'
import {head} from './head.js'
import {chest, waist} from './torso.js'
import {back, vane, FOLDS} from './back.js'
import {plateL, plateR, forearm, hand, wristguns} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'
import {rifle} from './rifle.js'

// The joints, in metres. The armour is drawn to these, not in the standard size.
const frame={hip:[1.08,6.9,-.18],knee:[1.36,4.25,1.1],ankle:[1.56,.86,-.2],waist:[0,6.9,-.18],chest:[0,8,0],neck:[0,10.28,.3],shoulder:[2.3,9.65,-.05],
  elbow:{L:[2.78,7.9,-.35],R:[2.8,7.95,-.45]},wrist:{L:[2.92,6.4,.85],R:[2.9,7.05,1.15]}}

export default biped({
  id:'longreach',name:'Longreach 44',mark:'44',blurb:'Tall sniper with an eleven metre rail rifle and a cloak of radiator vanes that opens as it charges.',height:12.38,
  glow:0x38d8ff,
  finishes:{light:[0x24405e,.36,.45],armor:[0x1b2c3e,.4,.47],white:[0xa9b6bf,.22,.48],graphite:[0x34363c,.5,.46],black:[0x17171a,.2,.5],mid:[0x50555a,.5,.46],frame:[0x3a3e45,.62,.42],
    glow:[0xe2fbff,.1,.2,0x38d8ff,4.2],amber:[0xd8a040,.2,.35]},
  frame,girth:{legs:.86,arms:.84,foot:.95},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null},
  armour:{...kestrel,upperarm:null,...tailor(frame,{chest,back,head,waist,pauldron:{L:plateL,R:plateR},forearm,hand,shin},{shoulder:[0,0,-.06]})},

  // The cloak: each vane swings on its own hinge, wide open while the rifle charges.
  joints:{
    base:{move:{y:{'raise.rail':-.22,'raise.overcharge':-.4}}},
    ...Object.fromEntries(FOLDS.map(({at,fan},i)=>['vane'+i,{parent:'chest',at,
      turn:{x:{'raise.rail':.34,'recoil.rail':.2,'raise.overcharge':.62,'recoil.overcharge':.3,boost:.2,fly:.16,idle:.012},z:{'raise.rail':.16*fan,'raise.overcharge':.3*fan,'recoil.overcharge':.1*fan,boost:.06*fan}}}]))
  },
  parts:{
    ...Object.fromEntries(FOLDS.map(({turn},i)=>['vane'+i,{joint:'vane'+i,turn,draw:f=>vane(f,i)}])),
    rifle:{joint:'wrist.R',zone:'rifle',at:[-2.98,6.62,1.5],turn:[-.3,.02,0],draw:rifle,
      hit:[{box:[[-.06,.44,-.45],[.84,1.08,3.9]]},{box:[[0,.2,-2.95],[.3,1.25,1.3]]},{capsule:[[0,.5,1.5],[0,.5,7.4]],r:.33},{capsule:[[0,1.34,.2],[0,1.34,2.1]],r:.22}]},
    wristguns:{joint:'elbow.L',...bone(frame.elbow.L,frame.wrist.L,{down:true}),draw:wristguns,hit:[{box:[[.72,-.9,.05],[.5,2.2,.9]]}]}
  },
  arms:{L:aim('wrist',{kick:.03}),R:aim('rail',{kick:.16})},
  mounts:{rail:{part:'rifle',at:[0,.5,7.6]},wrist:{part:'wristguns',at:[.72,-2.65,.05],dir:[0,-1,0]}},
  chassis:{walk:5.3,boost:21,mass:.85},
  // The rifle has its own armour, so a lost arm is not needed to lose the gun, nor the other way round.
  zones:{rifle:{hp:210,sheds:true},core:{hp:380},head:{hp:90},armL:{hp:150},armR:{hp:150},legL:{hp:170},legR:{hp:170}},
  pilot:{range:[60,110]},lamp:{at:[0,10.76,1.36],color:0x38d8ff,power:.11},
  weapons:{
    rail:{name:'Rail rifle',kind:'shell',slot:'primary',mount:'rail',damage:150,cooldown:2.6,windup:.6,speed:320,range:200,heat:26,spread:.001,shove:.6,slow:{factor:.6,time:1.4},kick:.55},
    wrist:{name:'Wrist guns',kind:'shell',slot:'secondary',mount:'wrist',damage:4,burst:6,gap:.07,cooldown:.9,speed:160,range:60,spread:.02,heat:6,kick:.12},
    overcharge:{name:'Overcharge',kind:'shell',slot:'special',mount:'rail',damage:200,cooldown:14,windup:1.4,speed:420,range:220,heat:60,shove:.8,radius:.3,kick:.8}
  }
})
