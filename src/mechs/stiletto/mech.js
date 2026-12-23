import {Vector3, Euler, MathUtils} from 'three'
import {biped, aim} from '../../mech/biped.js'
import {handling} from './handling.js'
import {both, offset} from '../../mech/blueprint.js'
import {tailor} from '../../mech/tailor.js'
import * as armour from './armour.js'
import {smg, wing, MUZZLE, CELLS, NOZZLE} from './gear.js'
import {manner, gait} from './manner.js'

const {LEAN,...plates}=armour
const frame={hip:[1,6.2,-.3],knee:[1.3,3.95,1.15],ankle:[1.5,1.1,-.5],waist:[0,6.2,-.3],chest:[0,7.3,-.1],neck:[0,9.2,.5],
  shoulder:[1.95,8.88,.17],elbow:[2.42,7.35,-.3],wrist:[2.5,6.5,1.15]}
const ease=t=>MathUtils.smootherstep(t,0,1)
const turned=(p,turn)=>new Vector3(...p).applyEuler(new Euler(...turn)).toArray()

// The hand closes .6 m below the wrist, and the gun lies across the fist.
const hand=[-1.32,0,0],toe={L:.16,R:.3}
const grip=s=>offset([s*frame.wrist[0],frame.wrist[1],frame.wrist[2]],turned([-s*.05,-.6,0],hand))
const root=s=>offset(LEAN.at,turned([s*1.16,1.62,-1.12],LEAN.turn))
const [tilt,splay]=NOZZLE.turn,exhaust=turned([0,-Math.sin(tilt),-Math.cos(tilt)],[0,splay,0])

const smgs=both((side,s)=>({['smg'+side]:{name:(s>0?'Left':'Right')+' submachine gun',kind:'shell',slot:'primary',mount:'gun'+side,
  damage:2.7,burst:8,gap:.05,cooldown:.3,spread:.035,speed:170,range:42,heat:4,kick:.09}}))
const cells={kind:'missile',mount:['cellL','cellR'],range:60,homing:3,splash:1.2}

export default biped({
  id:'stiletto',
  name:'Stiletto 05',
  mark:'05',
  blurb:'Fast skirmisher with two submachine guns and micro missiles in its wings.',
  height:12.5,
  shots:{
    main:[28,10,14.2,[0,6.1,.2],10.4],
    front:[0,5,14.2,[0,6.2,0],8.4],
    back:[205,14,14.2,[0,6.1,0],10],
    upper:[28,12,6.4,[0,8.8,.4],7],
    head:[24,8,3.2,[0,9.9,.6],3.4],
    legs:[36,9,7.4,[0,3,.4],7]
  },
  glow:0xff3fb4,
  finishes:{
    light:[0x3b2d49,.36,.44],armor:[0x231b2d,.42,.47],graphite:[0x2b2a31,.5,.46],mid:[0x4f4c55,.5,.46],frame:[0x393841,.62,.42],
    white:[0xa8a190,.24,.46],warhead:[0xb01f6a,.3,.36],glow:[0xffe6f5,.1,.2,0xff3fb4,4.2]
  },

  frame,
  girth:{legs:.82,arms:.86,waist:.86,hand:1.05},
  stance:{hand,toe},
  bones:{chest:null,back:null,head:null,forearm:null,shin:null,foot:null},
  armour:tailor(frame,plates,{hand,toe,shoulder:[0,0,0],foot:1.16}),
  parts:both((side,s)=>({
    ['smg.'+side]:{joint:'wrist.'+side,at:grip(s),turn:[hand[0]+Math.PI/2,0,0],mirror:s<0,draw:f=>smg(f,s),
      hit:[{box:[[0,.8,.3],[.6,1,2.6]]},{capsule:[[0,.86,1.5],[0,.86,2.7]],r:.24}]},
    ['wing.'+side]:{joint:'wing.'+side,turn:[LEAN.turn[0]-.1,-.6,-.04],mirror:s<0,zone:'wings',draw:f=>wing(f,s),
      hit:[{box:[[.05,.5,-.2],[.7,2.6,1.2]]},{box:[[.1,2.4,-1],[.4,1.6,1.4]],turn:[-.6,0,0]},{box:[[.1,-2.2,-.8],[.4,2.8,1]],turn:[.3,0,0]}]}
  })),

  // It lies flat in a dash, with the wings spread and both legs streaming behind. Less so in the air, where the jump
  // moves the legs too.
  signals:{dash:s=>ease(s.boost)**2*ease(s.forward)*(1-.65*s.fly)},
  joints:{
    chest:{turn:{z:{strafe:-.07}}},
    ...both((side,s)=>({
      ['wing.'+side]:{parent:'chest',at:root(s),turn:{x:{boost:.3,land:.12},z:{boost:-.22*s,fly:-.3*s,idle:-.012*s}}}
    }))
  },
  manner,
  chassis:{gait,
    walk:6,boost:24,turn:1.9,mass:.7,hover:.8,jump:{speed:9.8,windup:.16},
    // `thrust` takes out the shared motion of the legs, which starts with a jerk. `dash` is all of it, eased.
    // Sideways the legs drag far behind. At the top of a jump the left knee comes up and the right leg streams back.
    trail:{
      L:{x:{veer:-.9},y:{boost:.5,thrust:-.4,dash:1.2,apex:.45},z:{thrust:-.11,dash:-4.1,apex:.6},tilt:{thrust:-.12,dash:1.6}},
      R:{x:{veer:-.9},y:{boost:.15,thrust:-.11,dash:2.15},z:{thrust:1.2,dash:-3.9,apex:-1.7},tilt:{thrust:-.61,dash:1.75,apex:.6}}
    }
  },
  jets:['L','R'].map(side=>({part:'wing.'+side,at:offset(NOZZLE.at,exhaust.map(n=>n*.4)),dir:exhaust,radius:.3,length:4.6})),

  handling,
  arms:{L:aim('gunL',{kick:.05}),R:aim('gunR',{kick:.05})},
  mounts:both(side=>({
    ['gun'+side]:{part:'smg.'+side,at:MUZZLE},
    ['cell'+side]:{part:'wing.'+side,at:offset(CELLS.at,[0,.06,.3]),dir:turned([0,0,1],CELLS.turn)}
  })),
  pilot:{range:[12,26]},
  weapons:{
    ...smgs,
    micro:{...cells,name:'Micro missiles',slot:'secondary',damage:10,burst:6,gap:.07,cooldown:5,speed:45,spread:.12,heat:14},
    swarm:{...cells,name:'Swarm',slot:'special',damage:6,burst:16,gap:.05,cooldown:11,speed:42,spread:.3,heat:32}
  },
  zones:{core:{hp:340},head:{hp:90},armL:{hp:170},armR:{hp:170},legL:{hp:170},legR:{hp:170},wings:{hp:140,sheds:true}}
})
