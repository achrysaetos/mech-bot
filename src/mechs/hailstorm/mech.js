import {biped, aim} from '../../mech/biped.js'
import {both, offset} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import {chest, back, head, waist, skirt, HANG, NOZZLE} from './torso.js'
import {pauldron, rack, door, launcher, HINGE, SLOT, MOUTH} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'
import {bank, muzzle, volume, PIVOT, TUBES} from './fan.js'

const frame={
  hip:[1.35,5.85,-.18],knee:[1.75,3.7,.9],ankle:[2.1,.9,-.15],waist:[0,5.85,-.18],chest:[0,6.8,0],neck:[0,9.2,.45],
  shoulder:[2.85,8.7,-.1],elbow:[3.35,6.95,-.25],wrist:[3.45,5.5,1.13]
}
const TILT=-.14
const across=(s,[x,y,z])=>[s*x,y,z]
// A point on the shoulder magazine, from the shoulder joint.
const canted=([x,y,z])=>[x*Math.cos(TILT)-y*Math.sin(TILT),x*Math.sin(TILT)+y*Math.cos(TILT),z]
const each=draw=>both((side,s)=>draw(side,s,s>0?'Left':'Right'))

export default biped({
  id:'hailstorm',name:'Hailstorm 27',mark:'27',blurb:'Missile carrier with a fan of six launch tubes, missile racks in the shoulders and rocket clusters for forearms.',height:13.2,
  glow:0x3a7bff,
  finishes:{light:[0x868d92,.24,.52],armor:[0x131d30,.36,.46],mid:[0x40454e,.5,.46],frame:[0x31353e,.6,.42],graphite:[0x272c35,.5,.46],dark:[0x202329,.52,.44],warhead:[0x84200f,.26,.42],ivory:[0xb9b6a9,.11,.45],glow:[0xdbe7ff,.1,.2,0x3a7bff,4.2]},
  frame,girth:{legs:1.08,arms:1.1},stance:{toe:{L:.2,R:.32}},
  bones:{chest:null,back:null,head:null,foot:null,forearm:null,hand:null},
  armour:tailor(frame,{chest,back,head,waist,pauldron,thigh,knee,shin,foot},{toe:{L:.2,R:.32},shoulder:[0,0,TILT]}),
  joints:{
    fan:{parent:'chest',at:[0,PIVOT[1],PIVOT[2]]},
    // Each bank spreads a little before the big salvo and rocks with every launch.
    ...each((side,s)=>({
      ['bank'+side]:{parent:'fan',at:across(s,PIVOT),turn:{z:{'raise.hail':-.09*s,'recoil.hail':.03*s},x:{'recoil.hail':-.03}}},
      ['skirt'+side]:{parent:'waist',at:across(s,HANG),follow:{joint:'hip.'+side,by:.6}},
      ['door'+side]:{parent:'pauldron.'+side,off:across(s,canted(HINGE)),turn:{x:{shut:2.12,['recoil.swarm'+side]:-.14}}}
    }))
  },
  // The shoulder doors close for a sprint, unless there is a target.
  signals:{shut:s=>s.boost*(1-s.aiming)},
  parts:each((side,s)=>({
    ['bank'+side]:{joint:'bank'+side,mirror:s<0,zone:'tubes',draw:f=>bank(f,s),hit:TUBES.map(volume)},
    ['skirt'+side]:{joint:'skirt'+side,mirror:s<0,draw:skirt},
    ['rack'+side]:{joint:'pauldron.'+side,at:across(s,frame.shoulder),turn:[0,0,TILT*s],mirror:s<0,draw:rack},
    ['door'+side]:{joint:'door'+side,mirror:s<0,draw:door,hit:[{box:[[.1,.34,.62],[1.9,.9,1.3]]}]},
    ['launcher'+side]:{joint:'elbow.'+side,...bone(frame.elbow,frame.wrist,{down:true,s}),draw:f=>launcher(f,s),hit:[{capsule:[[0,.2,0],[0,-.8,0]],r:.6},{box:[[0,-2,0],[1.55,2.1,1.7]]}]}
  })),
  arms:{L:aim('launcherL'),R:aim('launcherR')},
  mounts:{
    ...each((side,s)=>({
      ['launcher'+side]:{part:'launcher'+side,at:[0,MOUTH-.16,0],dir:[0,-1,0]},
      ['slot'+side]:{part:'rack'+side,at:[SLOT[0],SLOT[1],SLOT[2]+.25]},
      ...Object.fromEntries(TUBES.map((t,i)=>['tube'+side+i,{part:'bank'+side,...muzzle(t)}]))
    }))
  },
  zones:{core:{hp:420},armL:{hp:170},armR:{hp:170},tubes:{hp:120,sheds:true}},
  jets:[-1,1].map(s=>({part:'back',at:across(s,NOZZLE.at),dir:NOZZLE.dir,radius:.36,length:5})),
  chassis:{walk:4.4,boost:15,mass:1.15},
  // It can fire everything it has once, but not much more before it must cool.
  cooling:17,
  pilot:{range:[40,90]},
  weapons:{
    ...each((side,s,word)=>({
      ['rockets'+side]:{name:word+' rockets',kind:'shell',slot:'primary',mount:'launcher'+side,damage:13,burst:3,gap:.1,cooldown:2,speed:75,range:100,spread:.012,splash:1.8,heat:11},
      ['swarm'+side]:{name:word+' swarm',kind:'missile',slot:'secondary',mount:'slot'+side,damage:7,burst:6,gap:.12,cooldown:5,speed:45,range:110,homing:2.2,spread:.24,splash:1.5,heat:12}
    })),
    hail:{name:'Hail salvo',kind:'missile',slot:'special',mount:[0,1,2].flatMap(i=>['tubeL'+(2-i),'tubeR'+(2-i)]),damage:28,burst:6,gap:.15,cooldown:10,windup:.45,speed:38,range:130,homing:1.8,splash:4,spread:.03,heat:45}
  }
})
