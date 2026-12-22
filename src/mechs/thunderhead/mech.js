import {biped} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor} from '../../mech/tailor.js'
import {kestrel} from '../kestrel/armour.js'
import {chest, back, head, waist, pauldron, forearm, hand, thigh, knee, shin, howitzer} from './armour.js'

const frame={hip:[1.7,5.2,-.25],knee:[2.35,3.3,.85],ankle:[2.75,.95,-.25],waist:[0,5.2,-.25],chest:[0,6.2,0],neck:[0,8.12,.95],shoulder:[2.95,7.9,-.1],elbow:[3.55,6.2,-.3],wrist:[3.6,5,1.15]}
// Leg art was drawn for bones of another length.
const reach=(draw,base,g=1)=>(f,s,l)=>draw(f.at([0,0,0],[0,0,0],[g,l/base,g]),s,l)

export default biped({
  id:'thunderhead',name:'Thunderhead 60',mark:'60',blurb:'Low, wide artillery mech with two howitzers on its back.',height:12.14,
  glow:0xc8f030,
  finishes:{light:[0x6f6249,.3,.5],armor:[0x4c4332,.34,.5],white:[0xb5ab92,.2,.5],warhead:[0xa83a1c,.3,.4],graphite:[0x3d3c38,.5,.46],black:[0x1a1917,.2,.5],mid:[0x57524a,.5,.46],frame:[0x3f3d3c,.62,.42],
    glow:[0xfaffd8,.1,.2,0xc8f030,3.6],amber:[0xd8a040,.2,.35]},
  frame,girth:{legs:1.12,arms:1.05,waist:1.25,foot:1.12},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null},
  armour:{...kestrel,upperarm:null,...tailor(frame,{chest,back,head,waist,pauldron,forearm,hand,thigh:reach(thigh,2.35,1.05),knee,shin:reach(shin,2.5)},{shoulder:[0,0,-.1]})},
  joints:both((side,s)=>({['howitzer.'+side]:{parent:'chest',at:[s*1.65,9.28,-1.25],aim:{mount:'big'+side,pitch:[-.5,1.1],rate:1.2}}})),
  parts:both((side,s)=>({['howitzer.'+side]:{joint:'howitzer.'+side,turn:[-.42,s*.03,0],mirror:s<0,zone:'guns',draw:howitzer,hit:[{box:[[0,0,-.5],[1,1.3,3]]},{capsule:[[0,0,1],[0,0,6]],r:.36}]}})),
  mounts:both((side)=>({['big'+side]:{part:'howitzer.'+side,at:[0,0,6.4]}})),
  zones:{core:{hp:460},guns:{hp:160,sheds:true}},
  chassis:{walk:3.8,boost:12.5,mass:1.5},
  pilot:{range:[55,100]},
  weapons:{
    howitzers:{name:'Twin howitzers',kind:'shell',slot:'primary',mount:['bigL','bigR'],damage:62,cooldown:2.4,windup:.35,speed:95,drop:14,range:170,splash:5,heat:20,spread:.006,shove:.3,kick:.5}
  }
})
