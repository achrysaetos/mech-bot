import {Vector3, Euler} from 'three'
import {biped, aim} from '../../mech/biped.js'
import {handling} from './handling.js'
import {both, offset} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import * as armour from './armour.js'
import {pistol, pod, fin, vane, vent, skeg, burner, cradle, MUZZLE, CELLS, NOZZLE, FIN, VANE, STRUT, VENT, SKEG, LIFT} from './gear.js'
import {manner, gait} from './manner.js'
import {right, bolt, magazine, THROW} from './smg.js'
import {paint} from './paint.js'
import {slide, HOLD} from './slide.js'

const {LEAN,...plates}=armour
const frame={hip:[1,6.2,-.3],knee:[1.3,3.95,1.15],ankle:[1.5,1.1,-.5],waist:[0,6.2,-.3],chest:[0,7.3,-.1],neck:[0,9.2,.5],
  shoulder:[1.95,8.88,.17],elbow:[2.42,7.35,-.3],wrist:[2.5,6.5,1.15]}
const turned=(p,turn)=>new Vector3(...p).applyEuler(new Euler(...turn)).toArray()
const side=(s,[x,y,z])=>[s*x,y,z]

// The hand closes .6 m below the wrist, and the gun lies across the fist.
const hand=[-1.32,0,0],toe={L:.16,R:.3}
const fist=s=>offset(side(s,frame.wrist),turned([-s*.05,-.6,0],hand)),held=[hand[0]+Math.PI/2,0,0]
const slam=turned([0,0,-THROW],held)
// The locking plate on the right forearm, just behind the hand. The gun is level.
const seat=[-3.05,6.72,.86],off=p=>p.map((n,i)=>n-seat[i])
const coupling={joint:'elbow.R',at:seat,turn:[0,0,0],feed:off([-2.92,7.34,-.34]),grip:off(fist(-1))}

// The pods sit on the back and lean out. Everything that belongs to one is drawn in its frame.
const POD=[LEAN.turn[0]-.1,-.6,-.04]
const root=s=>offset(LEAN.at,turned([s*1.16,1.62,-1.12],LEAN.turn))
const onPod=(s,p)=>offset(root(1),turned(p,POD)).map((n,i)=>i?n:s*n)
const podded=s=>({at:root(s),turn:POD,mirror:s<0})
const onBack=(s,p)=>side(s,offset(LEAN.at,turned(p,LEAN.turn)))
const hinge=offset(VENT.at,turned([VENT.hinge,0,-.04],VENT.turn))
const [tilt,splay]=NOZZLE.turn,exhaust=turned([0,-Math.sin(tilt),-Math.cos(tilt)],[0,splay,0])
const lift=turned(turned([0,0,1],[LIFT.tilt,0,0]),LIFT.turn),burn=offset(LIFT.at,turned(LIFT.jet,LIFT.turn))

const leftward=({vel,yaw})=>(vel.x*Math.cos(yaw)-vel.z*Math.sin(yaw))/24
const cells={kind:'missile',mount:['cellL','cellR'],range:60,homing:3,splash:1.2}

export default biped({
  id:'stiletto',
  name:'Stiletto 05',
  mark:'05',
  blurb:'Slides on its own recoil and steers with its blades. Two submachine guns, and micro missiles on its back.',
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
    ...paint,white:[0x8f897b,.2,.52],bronze:[0x6b503d,.72,.44],
    warhead:[0x8f2a35,.2,.45],ember:[0x3a130a,.2,.6,0xff5a1c,1.5],glow:[0xffe6f5,.1,.2,0xff3fb4,4.2]
  },

  // Dust stops at the knee. The blades take the scrapes.
  weather:{reach:3.4,dust:.8,parts:{'fin.L':{chips:1.3},'fin.R':{chips:1.3},'vane.L':{soot:1.6},'vane.R':{soot:1.6}}},

  frame,
  coupling,gun:{...right,slot:'primary'},
  // Boxes on top of the hips, ahead of the jets. It is too light for reactive bricks.
  support:{carry:['smoke','interceptor'],smoke:{joint:'waist',at:[1.42,6.78,0],scale:.8},interceptor:{joint:'waist',at:[-1.42,6.78,0],mirror:true,scale:.8}},
  girth:{legs:.82,arms:.86,waist:.86,hand:1.05},
  stance:{hand,toe},
  bones:{chest:null,back:null,head:null,forearm:null,shin:null,foot:null},
  armour:tailor(frame,plates,{hand,toe,shoulder:[0,0,0],foot:1.16}),
  parts:{
    'bolt.L':{joint:'bolt.L',at:fist(1),turn:held,draw:f=>bolt(f,1)},
    'mag.L':{joint:'mag.L',at:fist(1),turn:held,draw:magazine},
    'smg.L':{joint:'wrist.L',at:fist(1),turn:held,draw:pistol,
      hit:[{box:[[0,.8,.3],[.6,1,2.6]]},{capsule:[[0,.86,1.5],[0,.86,2.7]],r:.24}]},
    'cradle':{joint:coupling.joint,at:coupling.at,turn:coupling.turn,draw:f=>cradle(f,coupling)},
    ...both((k,s)=>({
      ['pod.'+k]:{joint:'pod.'+k,...podded(s),draw:f=>pod(f,s),hit:[{box:[[.05,.35,-.1],[.75,2.3,1.2]]}]},
      ['fin.'+k]:{joint:'fin.'+k,...podded(s),zone:'wings',draw:f=>fin(f,s),hit:[{box:[[.62,2.1,-1.1],[.4,3.2,1.2]],turn:[-.42,0,-.3]}]},
      ['vane.'+k]:{joint:'vane.'+k,...podded(s),zone:'wings',draw:f=>vane(f,s),hit:[{box:[[.75,-2.1,-.8],[.4,3,.9]],turn:[.24,0,.34]}]},
      ['strut.'+k]:{joint:'strut.'+k,...podded(s),draw:f=>f.barrel(STRUT.pod,STRUT.vane,.06)},
      ['rod.'+k]:{joint:'rod.'+k,...podded(s),draw:f=>f.rod(STRUT.pod,STRUT.vane,.06)},
      ['vent.'+k]:{joint:'vent.'+k,at:LEAN.at,turn:LEAN.turn,mirror:s<0,draw:f=>vent(f,s)},
      ['skeg.'+k]:{joint:'skeg.'+k,at:[0,0,0],mirror:s<0,draw:f=>skeg(f,s)},
      ['burner.'+k]:{joint:'knee.'+k,...bone(frame.ankle,frame.knee,{s}),draw:burner}
    }))
  },

  // Everything it does at speed is part of one slide. Its shots push it, and the blades bend its path.
  brace:{name:'Slide',kind:'slide',start:'dash',in:.12,out:.35,speed:1,turn:1,gives:{spread:.6},carried:{wings:{off:.5}},move:slide},
  // slip is how fast it slides to its left, skid how hard it brakes on its feet at the end. The trailing
  // foot reaches down with reach, which is gone before the feet land.
  signals:{
    dash:s=>Math.max(0,s.thrust),
    slip:(s,d)=>s.boost*leftward(d),
    reach:(s,d)=>s.boost**4*leftward(d),
    bend:s=>s.carve*s.boost,
    skid:(s,d)=>d.stand.phase==='out'?s.brace*Math.min(1,d.vel.length()/HOLD):0
  },
  joints:{
    base:{move:{y:{skid:-.9}},turn:{x:{dash:.2,skid:-.16,surge:.06},z:{bend:-.18,slip:-.3}}},
    chest:{turn:{x:{dash:.16,skid:.12},z:{strafe:-.05,bend:-.08,slip:.1}}},
    // Each shot throws the bolt back. The magazine can drop out of the left gun.
    'bolt.L':{parent:'wrist.L',at:fist(1),move:{y:{'recoil.smgL':slam[1]},z:{'recoil.smgL':slam[2]}}},
    'mag.L':{parent:'wrist.L',at:offset(fist(1),turned([0,.3,.94],held))},
    neck:{turn:{x:{dash:-.32},z:{bend:.2,slip:.18}}},
    ...both((k,s)=>({
      ['shoulder.'+k]:{turn:{x:{dash:-.36}}},
      // The pods tip back in a dash, and lean against the way it wants to go.
      ['pod.'+k]:{parent:'chest',at:root(s),turn:{x:{boost:.3,land:.12},z:{boost:-.08*s,fly:-.1*s,idle:-.012*s}}},
      // Raised blades spread, and turn flat into the wind to slow it down.
      ['fin.'+k]:{parent:'pod.'+k,at:onPod(s,FIN),turn:{y:{bend:.3,surge:-.35*s,slip:.16},z:{boost:-.18*s,fly:-.2*s,vent:-.35*s}}},
      // Lowered blades swing in beside the jet and turn in its exhaust.
      ['vane.'+k]:{parent:'pod.'+k,at:onPod(s,VANE),turn:{x:{brace:.12},y:{bend:.6,slip:.25},z:{brace:-.3*s,vent:.3*s}}},
      ['strut.'+k]:{parent:'pod.'+k,at:onPod(s,STRUT.pod),look:'rod.'+k},
      ['rod.'+k]:{parent:'vane.'+k,at:onPod(s,STRUT.vane),look:'strut.'+k},
      ['vent.'+k]:{parent:'chest',at:onBack(s,hinge),turn:{y:{vent:-1.15*s}}},
      ['skeg.'+k]:{parent:'waist',at:side(s,SKEG),turn:{x:{dash:.45},y:{bend:.4,slip:.2},z:{brace:-.1*s}}}
    }))
  },
  manner,
  // One leg trails far back. The feet swing out to the side that it slides from.
  chassis:{gait,
    walk:6,boost:24,turn:1.9,mass:.7,steady:1,hover:.8,jump:{speed:9.8,windup:.16},
    trail:{L:{x:{slip:-1.5,bend:-.5,skid:.35},y:{dash:.45,reach:.5},z:{dash:-1.2,skid:1.1},tilt:{dash:.4}},R:{x:{slip:-1.5,bend:-.5,skid:-.35},y:{dash:1.2,reach:-.5},z:{dash:-1.65,skid:-.5},tilt:{dash:.8}}}
  },
  jets:['L','R'].flatMap(k=>[
    {part:'pod.'+k,at:offset(NOZZLE.at,exhaust.map(n=>n*.4)),dir:exhaust,radius:.3,length:4.6},
    {part:'burner.'+k,at:burn,dir:lift,radius:.12,length:1.5}
  ]).sort((a,b)=>b.radius-a.radius),

  handling,
  arms:{L:aim('gunL',{kick:.05})},
  mounts:{
    gunL:{part:'smg.L',at:MUZZLE},
    ...both(k=>({['cell'+k]:{part:'pod.'+k,at:offset(CELLS.at,[0,.06,.3]),dir:turned([0,0,1],CELLS.turn)}}))
  },
  pilot:{range:[12,26]},
  weapons:{
    smgL:{...right.weapon,name:'Left submachine gun',slot:'primary',mount:'gunL',family:right.family,impulse:right.kick},
    micro:{...cells,name:'Micro missiles',slot:'secondary',damage:10,burst:6,gap:.07,cooldown:5,speed:45,spread:.12,heat:14},
    swarm:{...cells,name:'Swarm',slot:'special',damage:6,burst:16,gap:.05,cooldown:11,speed:42,spread:.3,heat:32}
  },
  zones:{core:{hp:340},head:{hp:90},armL:{hp:170},armR:{hp:170},legL:{hp:170},legR:{hp:170},wings:{hp:140,sheds:true,lost:{turn:.8}}}
})
