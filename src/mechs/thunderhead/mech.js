import {biped} from '../../mech/biped.js'
import {both, frameOf, place, direct} from '../../mech/blueprint.js'
import {tailor} from '../../mech/tailor.js'
import {MathUtils} from 'three'
import {fist} from '../../mech/fist.js'
import {handling} from './handling.js'
import {pointing} from '../../arsenal/carry.js'
import {chest, back, magazine, waist, guard, skirt, slat, RADIATOR, BRICKS} from './torso.js'
import * as works from './works.js'
import {head} from './head.js'
import {pauldron, forearm, gunarm, hand, RING, SEAT, FEED, DECK} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'
import {trailJoints, trailParts} from './trail.js'
import {cradle, tube, front, block, tray, ram, round, MUZZLE, FRONT, HINGE, SWING, RAM, DROP} from './howitzer.js'
import {mortars, TUBES, hullgun, MOUTH} from './arsenal.js'
import autocannon from './autocannon.js'
import {manner, gait} from './manner.js'

// The right forearm is held up to level its gun.
const elbow={L:[3.86,6.42,-.3],R:[3.95,6.4,-.68]},wrist={L:[3.95,4.95,1.08],R:[3.95,5.55,1.14]}
const frame={hip:[1.6,5.3,-.25],knee:[2.25,3.32,.86],ankle:[2.66,.95,-.25],waist:[0,5.3,-.25],chest:[0,6.35,0],neck:[0,8.42,.72],shoulder:[3.12,8.2,-.1],elbow,wrist}
const {smoothstep}=MathUtils,{PI,sin,cos}=Math,RISE=.46,SLIDE=1.1
const trunnion=s=>[s*1.74,9.55,-1.3]
const box=[5.08,5.72,.34],ball=[-.86,7.925,1.962]
// The locking plate of the gun, on the seat of the ring round the right forearm.
const from=[-elbow.R[0],...elbow.R.slice(1)],turn=pointing(from,[-wrist.R[0],...wrist.R.slice(1)]),along=direct(frameOf({at:from,turn}),[0,0,1])
const ring={joint:'elbow.R',at:from.map((n,i)=>n+along[i]*RING-(i?0:SEAT+.16)),turn,feed:[SEAT+.08-FEED[2],FEED[1],FEED[0]-RING],grip:[SEAT+.33,0,1.16],fist:.68}
const deck=place(frameOf({at:frame.shoulder,turn:[0,0,-DECK.tilt]}),DECK.at)
// What a howitzer does by itself after a shot. `t` is the share of the wait until it can fire again. The
// tube runs back over the shoulder and is home at .34. The tray comes up with a shell, the rammer
// strikes at .66, and that shell stays in the chamber until it is fired.
const wait=(d,id)=>d.cues['reload.'+id]??(d.cues['recoil.'+id]?.34-.34*d.cues['recoil.'+id]:null)
const slide=t=>t===null||t>=.34?0:t<.025?sin(t/.025*PI/2):(1+cos((t-.025)/.315*PI))/2
const ramming=t=>t===null?0:smoothstep(t,.61,.66)
// Where the shell is on its line, 1 is one shell's length ahead of the tray, and how far it is below the tray:
// it slides back out of the drum and comes up onto the tray, long before the tray swings.
const travel=t=>t===null?1:t<.4?1-smoothstep(t,.1,.25):ramming(t),sunk=t=>t===null?.7:.7*(1-smoothstep(t,.22,.34))
const gunframe=s=>frameOf({at:trunnion(s),turn:[-RISE,0,0],mirror:s<0})
// The hinges of the radiator slats, in model coordinates.
const along0=direct(gunframe(1),[0,0,1]),run=signals=>Object.fromEntries(['y','z'].map((k,i)=>[k,Object.fromEntries(signals.map(n=>[n,RAM*along0[i+1]]))]))
const louvres=both((side,s)=>Object.fromEntries(RADIATOR.slats.map((y,i)=>{
  const flip=([x,y,z])=>[s*x,y,z],f=frameOf(RADIATOR),[x,v,w]=direct(f,[1,0,0])
  return ['slat.'+side+i,{at:flip(place(f,[0,y,.02])),axis:[x,s*v,s*w],s}]
})))

export default biped({
  id:'thunderhead',
  name:'Thunderhead 60',
  mark:'60',
  blurb:'Low, wide artillery mech with two howitzers on its back, a mortar box and an autocannon.',
  height:12.9,
  glow:0xc8f030,
  finishes:{
    lamp:[0xfff0d2,.05,.2,0xffdca8,7],ember:[0x2a0f06,.3,.6,0xff5a18,2.6],steel:[0x8d8c88,.9,.24],
    light:[0x675d47,.22,.6],faded:[0x73694f,.2,.66],shade:[0x574f3f,.24,.6],armor:[0x423a2e,.28,.58],ivory:[0xa89e85,.1,.62],
    mid:[0x55514a,.5,.46],frame:[0x3f3d3c,.62,.42],graphite:[0x35342f,.5,.46],dark:[0x292724,.53,.44],
    brass:[0xa87f3c,.82,.33],warhead:[0x6b2614,.3,.42],amber:[0xc8842c,.2,.4],bore:[0x040405,.1,.95]
  },
  weather:{chips:.85,dust:1.3,soot:1.2},
  frame,girth:{legs:1.15,arms:1.16,upperarm:1.02,waist:1.2,hand:1.42},stance:{toe:.2,hand:{L:[-.62,0,.04],R:[-1.134,0,0]}},
  bones:{...tailor(frame,{chest:works.chest,pauldron:works.shoulder,forearm:works.arm},{shoulder:[0,0,-.1]}),back:null,head:null,foot:null,hand:fist},
  armour:{hand,...tailor(frame,{chest,back,head,waist,pauldron,forearm:{L:forearm,R:gunarm},thigh,knee,shin,foot},{shoulder:[0,0,-.1]})},
  // It takes a wide step, drops its hips and drives both spades into the floor. Then it can fire flat.
  brace:{name:'Dig in',kind:'dig',in:1.2,out:1,limit:2.2,feet:{L:{at:[3,0,.55],yaw:.35},R:{at:[-3,0,-.35],yaw:-.35}},bite:[.18,.5],
    gives:{cooldown:.55,spread:.6},carried:{spadeL:{limit:.5,off:.5},spadeR:{limit:.5,off:.5}}},
  // A smoke rack or an interceptor stands on each shoulder, and bricks go on the cheeks and the lower glacis.
  support:{carry:['bricks','interceptor'],...Object.fromEntries([['smoke','L',1],['interceptor','R',-1]].map(([id,side,s])=>[id,{joint:'pauldron.'+side,at:deck.map((n,i)=>i?n:s*n)}])),
    bricks:BRICKS.map(b=>({joint:'chest',at:place(frameOf(b),b.on),turn:b.turn}))},
  coupling:ring,handling,gun:{...autocannon,slot:'secondary',aim:{rate:2.6}},
  joints:{
    ...both((side,s)=>({
      ['gun.'+side]:{parent:'chest',at:trunnion(s),turn:{x:{brace:RISE-.09}},aim:{mount:'howitzer'+side,pitch:[-.4,.6],yaw:[-.08,.08],rate:1.1}},
      // The tube runs back along its own axis.
      ['tube.'+side]:{parent:'gun.'+side,at:trunnion(s),move:{y:{['slide.'+side]:-SLIDE*sin(RISE)},z:{['slide.'+side]:-SLIDE*cos(RISE)}}},
      ['tube.'+side+':front']:{parent:'tube.'+side,at:place(gunframe(s),[0,0,FRONT])},
      // The breech block drops across the tube. The tray, its rammer and the shell swing round one hinge.
      ['block.'+side]:{parent:'tube.'+side,at:trunnion(s),move:{y:{['open.howitzer'+side]:-DROP*cos(RISE)},z:{['open.howitzer'+side]:DROP*sin(RISE)}}},
      ['tray.'+side]:{parent:'gun.'+side,at:place(gunframe(s),HINGE),spin:{axis:along0,by:{['load.howitzer'+side]:-s*SWING}}},
      ['ram.'+side]:{parent:'tray.'+side,at:place(gunframe(s),HINGE),move:run(['strike.'+side])},
      ['lift.'+side]:{parent:'gun.'+side,at:place(gunframe(s),HINGE),spin:{axis:along0,by:{['lift.'+side]:-s*SWING}}},
      ['round.'+side]:{parent:'lift.'+side,at:place(gunframe(s),HINGE),move:run(['round.'+side])},
      ['skirt.'+side]:{parent:'waist',at:[s*1.12,5.6,.86],follow:{joint:'hip.'+side,by:.8}},
      ['guard.'+side]:{parent:'waist',at:[s*2.24,5.6,-.24],follow:{joint:'hip.'+side,by:.7}},
      ...trailJoints(side,s,frame.ankle)
    })),
    // Each slat swings out a little further than the one below it.
    ...Object.fromEntries(Object.entries(louvres).map(([name,{at,axis}])=>[name,{parent:'chest',at,spin:{axis,by:{vent:-1.05}}}])),
    magazine:{parent:'chest',at:[0,7.86,-2.16],turn:{z:{'recoil.howitzerL':PI/4,'recoil.howitzerR':PI/4}}},
    mortars:{parent:'elbow.L',at:box,aim:{mount:'mortars',pitch:[-1.7,.5],yaw:[-.3,.3],rate:2.4}},
    hullgun:{parent:'chest',at:ball,aim:{mount:'hullgun',pitch:[-.3,.4],yaw:[-.45,.45],rate:4}}
  },
  parts:{
    ...both((side,s)=>({
      ['cradle.'+side]:{joint:'gun.'+side,turn:[-RISE,0,0],mirror:s<0,zone:'gun'+side,draw:cradle,hit:[{box:[[0,0,-.2],[1.1,1.7,2.8]]}]},
      ['tube.'+side]:{joint:'tube.'+side,turn:[-RISE,0,0],mirror:s<0,zone:'gun'+side,draw:tube,hit:[{capsule:[[0,0,1.2],[0,0,3.4]],r:.42}]},
      ['tube.'+side+':front']:{joint:'tube.'+side+':front',at:trunnion(s),turn:[-RISE,0,0],mirror:s<0,zone:'gun'+side,draw:front,hit:[{capsule:[[0,0,3.4],[0,0,6.2]],r:.42}]},
      ['block.'+side]:{joint:'block.'+side,turn:[-RISE,0,0],mirror:s<0,zone:'gun'+side,draw:block},
      ...Object.fromEntries(Object.entries({tray,ram,round}).map(([name,draw])=>[name+'.'+side,{joint:name+'.'+side,turn:[-RISE,0,SWING],mirror:s<0,zone:'gun'+side,draw}])),
      ['skirt.'+side]:{joint:'skirt.'+side,turn:[-.5,.24,.06],mirror:s<0,draw:skirt},
      ['guard.'+side]:{joint:'guard.'+side,mirror:s<0,draw:guard},
      ...trailParts(side,s)
    })),
    ...Object.fromEntries(Object.entries(louvres).map(([name,{s}])=>[name,{joint:name,turn:RADIATOR.turn,mirror:s<0,draw:slat}])),
    magazine:{joint:'magazine',draw:magazine},
    mortars:{joint:'mortars',turn:[-1.75,0,0],draw:mortars,hit:[{box:[[0,-.1,0],[1.05,2.3,1.3]]}]},
    hullgun:{joint:'hullgun',draw:hullgun,hit:[{capsule:[[0,0,0],[0,0,1]],r:.12}]}
  },
  mounts:{
    ...both(side=>({['howitzer'+side]:{part:'tube.'+side+':front',at:[0,0,MUZZLE]},['bite.'+side]:{part:'spade.'+side,at:[0,-1.02,-.36],dir:[0,-1,0]},['case.howitzer'+side]:{part:'tube.'+side,at:[0,0,-2.02],dir:[0,.2,-1]}})),
    mortars:{part:'mortars',at:[0,-TUBES,0],dir:[0,-1,0]},
    hullgun:{part:'hullgun',at:[0,0,MOUTH]}
  },
  zones:{core:{hp:590,armor:{front:.6,side:.85,rear:1.3}},head:{hp:120},...both(side=>({['arm'+side]:{hp:230},['leg'+side]:{hp:290},['gun'+side]:{hp:130,plate:{front:50,side:36,rear:18,top:18},sheds:true},['spade'+side]:{hp:90,sheds:true}}))},
  manner,
  chassis:{gait,walk:3.8,boost:12.5,mass:1.5},
  jets:[-1,1].map(s=>({part:'back',at:[.78*s,6.2,-1.74],dir:[0,-sin(.5),-cos(.5)],radius:.33,length:4.2})),
  pilot:{range:[50,100]},
  signals:both(side=>{
    const id='howitzer'+side,at=read=>(s,d)=>read(wait(d,id),s)
    return {
      ['slide.'+side]:at(slide),
      ['strike.'+side]:at(t=>t===null?0:ramming(t)*(1-smoothstep(t,.67,.72))),
      ['round.'+side]:at(travel),
      // The shell goes with the tray until it is rammed. Then it stays in line with the tube.
      ['lift.'+side]:at((t,s)=>t!==null&&t>=.66?1:(s['load.'+id]||0)-sunk(t))
    }
  }),
  shots:{
    main:[34,10,13.9,[0,6.2,.4],12.6],
    front:[0,5,14.3,[0,6.5,0],12.4],
    back:[180,9,14.3,[0,6.5,0],12.4],
    upper:[28,15,7.2,[0,8.9,.6],9.4],
    head:[26,15,4.2,[0,8.8,1.2],4.2],
    legs:[32,14,7.2,[0,3.1,.3],8.2]
  },
  weapons:{
    ...both((side,s)=>({['howitzer'+side]:{name:'Howitzer '+(s>0?'left':'right'),kind:'shell',slot:'primary',mount:'howitzer'+side,damage:59,cooldown:3.4,windup:s>0?.25:.6,speed:140,drop:14,range:190,splash:7,heat:28,spread:.006,shove:.3,kick:1.7,impulse:30}})),
    hullgun:{name:'Hull machine gun',kind:'shell',slot:'secondary',mount:'hullgun',damage:2.8,cooldown:1.1,burst:8,gap:.07,speed:170,range:50,heat:3,spread:.02,radius:.1,kick:.08},
    mortars:{name:'Mortar box',kind:'shell',slot:'special',mount:'mortars',damage:18,cooldown:9,burst:6,gap:.16,lob:true,speed:80,drop:85,range:100,splash:7,heat:28,spread:.05,gimbal:.3,kick:.3}
  }
})
