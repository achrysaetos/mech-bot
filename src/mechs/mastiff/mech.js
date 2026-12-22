import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor} from '../../mech/tailor.js'
import {chest, back, head, waist, bank} from './torso.js'
import {breacher, brace, forearm, hand, thigh, knee, shin, foot} from './limbs.js'
import {scatter, drum, pump, harpoon, reel, barb, BORE, LINE, REACH, DRUM, REEL} from './guns.js'

const frame={hip:[1.45,5.6,-.18],knee:[1.98,3.5,.92],ankle:[2.35,.88,-.2],waist:[0,5.6,-.18],chest:[0,6.5,0],neck:[0,8.42,1.28],
  shoulder:{L:[3.2,8.66,.08],R:[3.05,8.6,.08]},elbow:{L:[3.95,6.75,-.3],R:[3.85,6.62,-.5]},wrist:{L:[4.02,5.05,1.05],R:[3.85,5.67,1.15]}}
// The harpoon gun hangs outside the left forearm and points down along it.
const DIP=.92,LAUNCHER={off:[1.22,-.5,.42],turn:[DIP,0,0]}
// The gun is level with the forearm: 30 degrees below the horizon at rest.
const TILT=.52,line=[0,-Math.sin(TILT),Math.cos(TILT)]
const STROKE=.52

export default biped({
  id:'mastiff',name:'Mastiff 88',mark:'88',blurb:'Hunched brawler with a twin-barrel scatter cannon, a harpoon gun and breaching rockets in its chest.',height:10.72,
  glow:0xe8f4ff,
  finishes:{light:[0x43474c,.46,.42],armor:[0x232529,.46,.46],bone:[0xb3a88e,.2,.5],graphite:[0x2f3136,.5,.46],mid:[0x55565a,.55,.44],frame:[0x3b3d43,.62,.42],brass:[0xb08434,.82,.32],shot:[0x6d2a1c,.15,.5],
    glow:[0xf4faff,.1,.2,0x9cc8ff,8],signal:[0xcfe6ff,.11,.235,0x90c2ff,5]},
  frame,stance:{toe:{L:.2,R:.34}},girth:{legs:1.15,upperarm:1.3,waist:1.05},
  bones:{chest:null,back:null,head:null,forearm:null,hand:null,foot:null},
  without:['forearm.R','hand.R'],
  armour:tailor(frame,{chest,back,head,waist,pauldron:{L:breacher,R:brace},forearm,hand,thigh,knee,shin,foot},{toe:{L:.2,R:.34},foot:1.08,shoulder:[.04,0,-.12],hand:[-.75,0,.05]}),
  signals:{pump:s=>Math.sin(Math.PI*Math.min(1,1.25*s['recoil.scatter']))},
  joints:{
    pump:{parent:'elbow.R',off:[0,0,0],move:{y:{pump:-STROKE*line[1]},z:{pump:-STROKE*line[2]}}},
    drum:{part:'scatter',at:DRUM,spin:{axis:[1,0,0],by:{'recoil.scatter':Math.PI/4}}},
    reel:{part:'harpoon',at:REEL,spin:{axis:[1,0,0],by:{'recoil.harpoon':-Math.PI*4}}},
    barb:{parent:'elbow.L',off:LAUNCHER.off,move:{y:{'recoil.harpoon':1.1*Math.sin(DIP)},z:{'recoil.harpoon':-1.1*Math.cos(DIP)}}}
  },
  parts:{
    scatter:{joint:'elbow.R',turn:[TILT,0,0],mirror:true,draw:scatter,hit:[{box:[[0,.05,1.2],[1.6,1.5,2]]},{box:[[0,.15,3.6],[1.7,1.2,2.6]]},{capsule:[[0,-1.05,1.28],[0,-1.06,1.28]],r:.9}]},
    drum:{joint:'drum',turn:[TILT,0,0],mirror:true,draw:drum},
    pump:{joint:'pump',turn:[TILT,0,0],mirror:true,draw:pump},
    harpoon:{joint:'elbow.L',...LAUNCHER,draw:harpoon,hit:[{box:[[0,0,.3],[.8,1.1,2.2]]}]},
    reel:{joint:'reel',turn:LAUNCHER.turn,draw:reel},
    barb:{joint:'barb',turn:LAUNCHER.turn,draw:barb,hit:[{capsule:[[0,0,1.4],[0,0,3.2]],r:.25}]},
    ...both((side,s)=>({['bank.'+side]:{joint:'chest',at:[s*1.45,7.76,1.74],turn:[-.02,.3,0],mirror:s<0,draw:bank}}))
  },
  arms:{L:aim('harpoon',{kick:.05,yaw:[-.5,.25]}),R:aim('boreL',{kick:.16,yaw:[-.25,.5]})},
  mounts:{boreL:{part:'scatter',at:[-BORE,LINE,REACH]},boreR:{part:'scatter',at:[BORE,LINE,REACH]},harpoon:{part:'barb',at:[0,0,3.42]},bankL:{part:'bank.L',at:[0,0,.2]},bankR:{part:'bank.R',at:[0,0,.2]}},
  zones:{core:{hp:580},head:{hp:150},armL:{hp:260},armR:{hp:260},legL:{hp:270},legR:{hp:270}},
  chassis:{walk:4.8,boost:20,mass:1.25},
  jets:[-1,1].map(s=>({part:'back',at:[s,7.28,-2.85],dir:[0,-Math.sin(.24),-Math.cos(.24)],radius:.46,length:5.6})),
  lamp:{at:[0,9.05,2.35],color:0x9cc8ff,power:.06},
  pilot:{range:[6,20]},
  weapons:{
    scatter:{name:'Scatter cannon',kind:'shell',slot:'primary',mount:['boreL','boreR'],damage:10.5,burst:9,gap:.01,spread:.25,speed:140,range:45,shove:.05,cooldown:1.35,heat:12,kick:.7},
    harpoon:{name:'Harpoon gun',kind:'shell',slot:'secondary',mount:'harpoon',damage:21,speed:90,range:45,shove:-1.2,slow:{factor:.6,time:1},cooldown:4,heat:10,kick:1.1},
    rockets:{name:'Breaching rockets',kind:'missile',slot:'special',mount:['bankL','bankR'],damage:13,burst:10,gap:.06,speed:60,homing:.4,range:35,splash:2,spread:.05,cooldown:9,heat:34}
  }
})
