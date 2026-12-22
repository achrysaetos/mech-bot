import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {fist} from '../../mech/fist.js'
import {chest, back, waist, crown} from './torso.js'
import {head} from './head.js'
import {pauldron, forearm, cannon, projector, MUZZLE, TINES} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'

const elbow=[3.3,7.1,-.25],wrist=[3.46,5.5,1.15]
// Gear with its +z axis along the forearm.
const along=wrist.map((n,i)=>n-elbow[i]),reach=Math.hypot(...along)
const turn=[Math.atan2(-along[1],along[2]),Math.asin(along[0]/reach),0]

export default biped({
  id:'arclight',
  name:'Arclight 21',
  mark:'21',
  blurb:'Plasma gunner with a coil cannon for a right arm, hooded lamps in its shoulders and a crown of insulators.',
  height:12.27,
  frame:{hip:[1.25,6.1,-.18],knee:[1.6,3.9,1],ankle:[1.9,.88,-.15],waist:[0,6.1,-.18],chest:[0,7.1,0],neck:[0,9.24,.42],shoulder:[2.85,8.95,-.05],elbow,wrist},
  girth:{forearm:1.15,hand:1.35,foot:1.1,shin:1.08,head:1.2},
  stance:{toe:{L:.16,R:.32},head:[.06,.05,0]},
  glow:0x4dffa0,
  lamp:{at:[0,9.98,1.0],color:0x4dffa0,power:.12},
  finishes:{light:[0x284b48,.42,.43],armor:[0x193432,.44,.47],mid:[0x565b59,.5,.46],frame:[0x3c4041,.62,.42],graphite:[0x2c3031,.5,.46],dark:[0x212426,.53,.44],
    ceramic:[0xcfc7b0,.06,.36],copper:[0xa8623a,.86,.34],bronze:[0x8a5a38,.75,.42]},
  armour:{chest,back,waist,head,pauldron,forearm:{L:forearm},thigh,knee,shin,foot},
  bones:{hand:fist},
  without:['forearm.R','hand.R'],
  arms:{L:aim('tines',{kick:.05}),R:aim('muzzle')},
  parts:{
    cannon:{joint:'elbow.R',turn,mirror:true,draw:cannon,hit:[{box:[[0,-.15,.7],[1.5,1.9,2.2]]},{capsule:[[0,0,2],[0,0,4.2]],r:.85}]},
    projector:{joint:'elbow.L',turn,draw:projector,hit:[{box:[[.8,0,1.5],[.6,.8,2.8]]}]},
    crown:{joint:'chest',at:[0,9.24,-1.66],turn:[-.16,0,0],draw:crown,hit:[{box:[[0,1.5,0],[4.6,2.8,.7]]}]}
  },
  mounts:{
    muzzle:{part:'cannon',at:[0,0,MUZZLE]},
    tines:{part:'projector',at:[.84,.04,TINES]},
    lampL:{part:'pauldron.L',at:[.3,.18,.64]},
    lampR:{part:'pauldron.R',at:[.3,.18,.64]}
  },
  pilot:{range:[20,50]},
  weapons:{
    plasma:{name:'Plasma cannon',kind:'shell',slot:'primary',mount:'muzzle',damage:56,windup:.25,cooldown:.8,speed:120,range:80,radius:.35,splash:1.5,heat:12,shove:.1,kick:.4},
    ...both(side=>({['lamp'+side]:{name:(side==='L'?'Left':'Right')+' lamp',kind:'beam',slot:'secondary',mount:'lamp'+side,damage:21,cooldown:1.4,range:52,heat:5.5,gimbal:.3}})),
    arc:{name:'Arc projector',kind:'beam',slot:'special',mount:'tines',damage:13.5,burst:6,gap:.06,range:35,stun:.3,cooldown:8,heat:24}
  },
  zones:{core:{hp:450},head:{hp:110},armL:{hp:200},armR:{hp:200},legL:{hp:220},legR:{hp:220}},
  chassis:{walk:4.6,boost:17,mass:1},
  jets:[-1,1].flatMap(s=>[
    {part:'back',at:[1.046*s,7.754,-1.975],dir:[0,-Math.sin(.411),-Math.cos(.411)],radius:.391,length:5.2},
    {part:'back',at:[.922*s,7.147,-1.634],dir:[0,-Math.sin(.561),-Math.cos(.561)],radius:.264,length:3.1}
  ])
})
