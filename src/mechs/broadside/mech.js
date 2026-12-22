import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import {rotary, pod} from '../../mech/fittings.js'
import {kestrel} from '../kestrel/armour.js'
import * as armour from './armour.js'

const frame={hip:[1.32,6.2,-.18],knee:[1.68,3.92,.86],ankle:[2,.9,-.15],waist:[0,6.2,-.18],chest:[0,7.1,0],neck:[0,9.36,.2],shoulder:[2.95,9.05,-.05],elbow:[3.42,7.16,-.38],wrist:[3.5,5.72,1.62]}

export default biped({
  id:'broadside',name:'Broadside 12',mark:'12',blurb:'Heavy gunner with a rotary cannon on each arm and two rocket pods.',height:12.1,
  glow:0xffa040,
  finishes:{light:[0x7e2f17,.38,.44],armor:[0x57200f,.4,.47],white:[0xa8a190,.22,.5],warhead:[0xc9a03a,.3,.4],graphite:[0x3a3b41,.5,.46],black:[0x17171a,.2,.5],mid:[0x55524f,.5,.46],frame:[0x3b3c42,.62,.42],
    glow:[0xfff0d0,.1,.2,0xffa040,4.2],amber:[0xff8a1c,.1,.3,0xff6a00,1.6]},
  frame,girth:{legs:1.1,arms:1.15},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null,foot:null},
  armour:{...tailor(frame,armour,{toe:{L:.17,R:.3}})},
  parts:{
    ...both((side,s)=>({
      ['cannon.'+side]:{joint:'elbow.'+side,...bone(frame.elbow,frame.wrist,{down:true,s}),draw:f=>rotary(f.at([1.2,.1,.02],[0,0,0],[1.22,1.12,1.22]),s),
        hit:[{box:[[1.2,.1,0],[1.35,3.2,1.6]]},{capsule:[[1.2,-1.6,.02],[1.2,-4.6,.02]],r:.48}]},
      ['pod.'+side]:{joint:'chest',at:[s*1.78,11.12,-1.15],turn:[-.2,.05,-.04],mirror:s<0,zone:'pods',draw:f=>pod(f),hit:[{box:[[0,0,-.1],[1.4,1.7,2.2]]}]}
    }))
  },
  arms:{L:aim('gunL'),R:aim('gunR')},
  mounts:{gunL:{part:'cannon.L',at:[1.2,-4.9,.02],dir:[0,-1,0]},gunR:{part:'cannon.R',at:[1.2,-4.9,.02],dir:[0,-1,0]},podL:{part:'pod.L',at:[0,0,1.05]},podR:{part:'pod.R',at:[0,0,1.05]}},
  zones:{core:{hp:480},pods:{hp:140,sheds:true}},
  chassis:{walk:4.2,boost:14,mass:1.35},
  pilot:{range:[18,45]},
  weapons:{
    ...both((side,s)=>({['rotary'+side]:{name:(s>0?'Left':'Right')+' rotary cannon',kind:'shell',slot:'primary',mount:'gun'+side,damage:4,burst:10,gap:.06,cooldown:.45,windup:.3,speed:170,range:90,spread:.016,heat:7,kick:.12}})),
    rockets:{name:'Rocket pods',kind:'missile',slot:'secondary',mount:['podL','podR'],damage:12,burst:8,gap:.09,cooldown:4.5,speed:55,range:100,homing:.5,splash:2,spread:.05,heat:16},
    ripple:{name:'Full ripple',kind:'missile',slot:'special',mount:['podL','podR'],damage:9,burst:24,gap:.05,cooldown:14,speed:48,range:90,homing:.3,splash:2.4,spread:.12,heat:45,windup:.5}
  }
})
