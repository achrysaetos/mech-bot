import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor} from '../../mech/tailor.js'
import {chest, back, head, waist, THRUSTER} from './armour.js'
import {pauldron, upperarm, forearm, hand, thigh, knee, shin, foot} from './limbs.js'
import {tank, plumbing, projector, launcher, BORE} from './weapons.js'

const frame={hip:[1.4,5.6,-.18],knee:[1.8,3.55,.9],ankle:[2.1,.88,-.15],waist:[0,5.6,-.18],chest:[0,6.75,0],neck:[0,9.02,.42],shoulder:[2.95,8.6,0],elbow:[3.45,6.82,-.2],wrist:[3.53,5.4,1.3]}
const SLING=.72                                                 // how far the left forearm points down

export default biped({
  id:'scorch',name:'Scorch 16',mark:'16',
  blurb:'Close-range flame trooper with a fuel-fed flame projector, a revolver grenade launcher and a furnace in its chest.',
  height:12,
  glow:0xff6a10,
  finishes:{
    light:[0x685011,.34,.55],armor:[0x2b2826,.42,.45],mid:[0x4a4541,.5,.46],graphite:[0x37342f,.48,.47],frame:[0x3d3b3d,.62,.42],
    soot:[0x141211,.2,.6],ivory:[0xc9bd9c,.12,.46],shell:[0xb4541a,.35,.42],
    temper:[0x45424e,.86,.33],straw:[0x7d6240,.84,.34],
    ember:[0xc8400c,.1,.4,0xff4a08,1.1],pilot:[0x9cc8ff,.05,.25,0x2f7dff,5]
  },
  frame,girth:{legs:1.08,arms:1.1},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null,foot:null},
  without:['forearm.R','hand.R'],
  armour:tailor(frame,{chest,back,head,waist,pauldron,upperarm,forearm,hand,thigh,knee,shin,foot},{toe:{L:.17,R:.32},shoulder:[0,0,-.1],hand:[-.95,0,.04]}),
  parts:{
    ...both((side,s)=>({['tank.'+side]:{joint:'chest',at:[s*1.16,9.42,-2.42],turn:[-.05,0,-.045],mirror:s<0,zone:'tanks',draw:f=>tank(f,s),hit:[{capsule:[[0,-1.5,0],[0,1.6,0]],r:.7}]}})),
    plumbing:{joint:'chest',at:[0,0,0],zone:'tanks',draw:plumbing},
    projector:{joint:'elbow.R',turn:[.6,.02,0],mirror:true,draw:f=>projector(f,-1),hit:[{box:[[0,-.2,.25],[1.4,1.6,2.7]]},{capsule:[[0,-.06,1.6],[0,-.06,3.6]],r:.8}]},
    launcher:{joint:'elbow.L',off:[1.12,-.12,.36],turn:[SLING,.05,0],draw:f=>launcher(f,1),hit:[{capsule:[[0,0,-.4],[0,0,.8]],r:.66},{capsule:[[0,BORE,1],[0,BORE,2.7]],r:.26}]}
  },
  arms:{R:aim('nozzle'),L:aim('bore')},
  mounts:{
    nozzle:{part:'projector',at:[0,-.1,3.62]},
    bore:{part:'launcher',at:[0,BORE,2.88]},
    furnace:{part:'chest',at:[0,7.68,2.42]}
  },
  zones:{core:{hp:540},head:{hp:140},armL:{hp:220},armR:{hp:220},legL:{hp:240},legR:{hp:240},tanks:{hp:130,sheds:true,weapons:['flame']}},
  chassis:{walk:4.5,boost:18,mass:1.3},
  pilot:{range:[8,24]},
  jets:[-1,1].map(s=>({part:'back',at:[THRUSTER.at[0]*s,THRUSTER.at[1],THRUSTER.at[2]],dir:[0,-Math.sin(THRUSTER.tilt),-Math.cos(THRUSTER.tilt)],radius:.32,length:4.6})),
  weapons:{
    flame:{name:'Flame projector',kind:'shell',slot:'primary',mount:'nozzle',damage:3,burst:14,gap:.04,cooldown:.1,speed:45,range:28,spread:.07,radius:.4,heat:9,kick:.12,leaves:{radius:1.6,time:3,dps:6,chance:.05}},
    grenades:{name:'Fire grenades',kind:'shell',slot:'secondary',mount:'bore',damage:22,cooldown:2.6,speed:32,drop:18,range:60,splash:4,radius:.2,heat:12,kick:.35,leaves:{radius:3.5,time:5,dps:9}},
    flashover:{name:'Furnace flashover',kind:'shell',slot:'special',mount:'furnace',damage:4,burst:30,gap:.03,spread:.16,speed:40,range:32,radius:.4,cooldown:10,windup:.5,heat:40}
  }
})
