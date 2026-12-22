import {biped, aim} from '../../mech/biped.js'
import {tailor} from '../../mech/tailor.js'
import {kestrel} from '../kestrel/armour.js'
import {chest, back, head, waist, plateL, plateR, forearm, hand, shin, rifle} from './armour.js'

const frame={hip:[1.05,6.9,-.18],knee:[1.32,4.25,1.1],ankle:[1.5,.86,-.2],waist:[0,6.9,-.18],chest:[0,8,0],neck:[0,10.28,.3],shoulder:[2.15,9.65,-.05],
  elbow:{L:[2.6,7.9,-.35],R:[2.62,7.95,-.45]},wrist:{L:[2.72,6.4,.85],R:[2.7,7.05,1.15]}}
// Shin art was drawn for a bone 3.63 m long.
const longShin=(f,s,l)=>shin(f.at([0,0,0],[0,0,0],[1,l/3.63,1]),s)

export default biped({
  id:'longreach',name:'Longreach 44',mark:'44',blurb:'Tall sniper with an eleven metre rail rifle.',height:12.38,
  glow:0x38d8ff,
  finishes:{light:[0x24405e,.38,.44],armor:[0x182c42,.4,.47],white:[0x9aabb0,.25,.48],graphite:[0x34363c,.5,.46],black:[0x17171a,.2,.5],mid:[0x50555a,.5,.46],frame:[0x3a3e45,.62,.42],
    glow:[0xe2fbff,.1,.2,0x38d8ff,4.2],amber:[0xd8a040,.2,.35]},
  frame,girth:{legs:.82,arms:.82,foot:.95},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null},
  armour:{...kestrel,upperarm:null,...tailor(frame,{chest,back,head,waist,pauldron:{L:plateL,R:plateR},forearm,hand,shin:longShin},{shoulder:[0,0,-.06]})},
  parts:{rifle:{joint:'wrist.R',at:[-2.78,6.62,1.5],turn:[-.3,.02,0],draw:rifle,hit:[{box:[[0,.45,-1],[1,1.5,5]]},{capsule:[[0,.5,1.4],[0,.5,7.4]],r:.3}]}},
  arms:{R:aim('rail')},
  mounts:{rail:{part:'rifle',at:[0,.5,7.6]}},
  chassis:{walk:4.9,boost:18,mass:.85},
  pilot:{range:[60,110]},
  weapons:{
    rail:{name:'Rail rifle',kind:'shell',slot:'primary',mount:'rail',damage:95,cooldown:2.6,windup:.6,speed:320,range:200,heat:26,spread:.001,shove:.3,kick:.5}
  }
})
