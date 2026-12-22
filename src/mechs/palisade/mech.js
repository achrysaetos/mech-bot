import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor} from '../../mech/tailor.js'
import {chest, back, head, waist, skirt} from './trunk.js'
import {pauldron, forearm, hand, thigh, knee, shin, foot} from './limbs.js'
import {shield, PORT} from './shield.js'
import {autocannon, flak, pintle, FLAK, MUZZLE} from './guns.js'

const frame={
  hip:[1.65,5.05,-.2],knee:[2.15,3.2,.8],ankle:[2.55,.9,-.2],waist:[0,5.05,-.2],chest:[0,5.95,0],neck:[0,8.24,.42],
  shoulder:[3.25,7.95,-.1],elbow:{L:[3.95,6.2,-.3],R:[3.9,6.25,-.35]},wrist:{L:[4.05,5.0,1.4],R:[3.95,5.05,1.35]}
}
// The cannon lies along the line from the elbow to the wrist.
const [,drop,reach]=frame.wrist.R.map((n,i)=>n-frame.elbow.R[i])
const stance=.45
const flakAt=[2.0,9.78,-1.3]

export default biped({
  id:'palisade',name:'Palisade 31',mark:'31',blurb:'Walking fortress with a tower shield, a heavy autocannon and a flak gun.',height:10.42,
  glow:0xffd040,lamp:{at:[0,9.18,1.45],color:0xffd040,power:.065},
  finishes:{light:[0x535234,.3,.5],armor:[0x32321d,.34,.5],white:[0xa9a184,.2,.5],mid:[0x504f45,.5,.46],frame:[0x3a3b36,.62,.42],graphite:[0x34362f,.5,.46],brass:[0x9a7432,.8,.34],
    glow:[0xfff3cc,.1,.2,0xffd040,4],ember:[0xf3d489,.1,.25,0xffd040,1.5]},
  frame,girth:{legs:1.25,arms:1.2,upperarm:1.08,waist:1.2},
  bones:{chest:null,back:null,head:null,hand:null,foot:null},
  without:['hand.R','forearm.R'],
  armour:tailor(frame,{chest,back,head,waist,pauldron,forearm,hand,thigh,knee,shin,foot},{shoulder:[0,0,-.06],toe:{L:.2,R:.26},foot:1.04}),
  hit:{
    head:[{box:[[0,.93,0],[1.5,1.32,1.55]]}],
    chest:[{box:[[0,7.73,.2],[3.6,2.1,3.3]]},{box:[[0,8.85,.3],[2,.75,2.3]]},{box:[[0,9.6,-.6],[1.5,1.2,.6]]}],
    pauldron:[{box:[[.34,-.35,-.03],[2.2,2,2.5]]}],
    shin:[{box:[[0,.97,.03],[1.5,1.86,1.85]]}]
  },
  joints:{
    neck:{turn:{y:{aiming:stance}}},
    ...both((side,s)=>({['skirt.'+side]:{parent:'waist',at:[s*frame.hip[0],...frame.hip.slice(1)],follow:{joint:'hip.'+side,by:.4}}})),
    // The shield always faces the way the chest does.
    shield:{parent:'wrist.L',follow:{joint:'chest',by:1}},
    flak:{parent:'chest',at:flakAt,aim:{mount:'flakA',yaw:[-.6,1.2],pitch:[-.2,1.2],rate:3}}
  },
  parts:{
    ...both((side,s)=>({['skirt.'+side]:{joint:'skirt.'+side,mirror:s<0,draw:f=>skirt(f,s),hit:[{box:[[.35,-.35,0],[2.1,1.5,3]]}]}})),
    cannon:{joint:'elbow.R',turn:[Math.atan2(-drop,reach),0,0],mirror:true,draw:autocannon,hit:[{box:[[0,0,.8],[1.7,1.6,3.6]]},{box:[[.2,-1.2,.92],[1.65,1.66,1.1]]},{capsule:[[0,0,2.6],[0,0,6]],r:.36}]},
    shield:{joint:'shield',at:[4.35,4.6,2.4],turn:[0,.2,0],zone:'shield',draw:shield,hit:[{box:[[0,-.2,-.1],[3.5,5.6,.8]]}]},
    pintle:{joint:'chest',at:flakAt,draw:pintle},
    flak:{joint:'flak',zone:'flak',draw:flak,hit:[{box:[[0,0,.3],[1.1,.8,2.4]]}]}
  },
  jets:[-1,1].map(s=>({part:'back',at:[.578*s,6.6,-2.26],dir:[0,-.47,-.883],radius:.33,length:4.2})),
  arms:{R:aim('muzzle',{kick:.07,yaw:[-.2,.8]})},
  mounts:{
    // It fights with its left shoulder forward, so that the shield stands between it and the enemy.
    heading:{part:'chest',at:[0,8,0],dir:[Math.sin(stance),0,Math.cos(stance)]},
    muzzle:{part:'cannon',at:[0,0,MUZZLE]},port:{part:'shield',at:PORT},flakA:{part:'flak',at:FLAK[0]},flakB:{part:'flak',at:FLAK[1]}
  },
  zones:{core:{hp:580},head:{hp:160},armL:{hp:250},armR:{hp:250},legL:{hp:310},legR:{hp:310},shield:{hp:450,sheds:true},flak:{hp:120,sheds:true}},
  chassis:{walk:3.5,boost:11.5,mass:1.7},
  pilot:{range:[15,45]},
  weapons:{
    autocannon:{name:'Bastion autocannon',kind:'shell',slot:'primary',mount:'muzzle',damage:30,cooldown:.75,speed:130,range:100,shove:.1,heat:7,kick:.3},
    port:{name:'Port grenades',kind:'shell',slot:'secondary',mount:'port',damage:28,burst:2,gap:.18,drop:16,speed:45,range:60,splash:3,gimbal:.32,cooldown:3,heat:10,radius:.22},
    flak:{name:'Flak gun',kind:'shell',slot:'special',mount:['flakA','flakB'],damage:10.5,burst:8,gap:.1,spread:.04,splash:2.5,speed:140,range:90,cooldown:7,heat:24,kick:.1}
  }
})
