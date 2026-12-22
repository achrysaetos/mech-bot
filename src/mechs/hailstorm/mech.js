import {biped, aim} from '../../mech/biped.js'
import {both} from '../../mech/blueprint.js'
import {tailor, bone} from '../../mech/tailor.js'
import {chest, back, head, waist, skirt, thruster, HANG, THRUSTER} from './torso.js'
import {pauldron, rack, door, flap, launcher, HINGE, FOLD, SLOT, OPEN, MOUTH} from './arms.js'
import {thigh, knee, shin, foot} from './legs.js'
import {bank, muzzle, volume, PIVOT, TUBES} from './fan.js'

const frame={
  hip:[1.35,5.85,-.18],knee:[1.75,3.7,.9],ankle:[2.1,.9,-.15],waist:[0,5.85,-.18],chest:[0,6.8,0],neck:[0,9.32,.55],
  shoulder:[2.88,8.5,-.1],elbow:[3.38,6.78,-.36],wrist:{L:[3.46,6.0,1.43],R:[3.46,5.6,1.22]}
}
const TILT=-.14
const across=(s,[x,y,z])=>[s*x,y,z]
// A point on the shoulder magazine, from the shoulder joint.
const canted=([x,y,z])=>[x*Math.cos(TILT)-y*Math.sin(TILT),x*Math.sin(TILT)+y*Math.cos(TILT),z]
const each=draw=>both((side,s)=>draw(side,s,s>0?'Left':'Right'))

export default biped({
  id:'hailstorm',name:'Hailstorm 27',mark:'27',blurb:'Missile carrier with a fan of six launch tubes, missile racks in the shoulders and rocket clusters for forearms.',height:13.2,
  glow:0x3a7bff,
  finishes:{light:[0x868d92,.24,.52],armor:[0x151f34,.36,.47],mid:[0x40454e,.5,.46],frame:[0x31353e,.6,.42],graphite:[0x272c35,.5,.46],dark:[0x202329,.52,.44],warhead:[0x7a1c0d,.26,.46],seeker:[0x0c0e13,.3,.2],lamp:[0x9fbdf0,.1,.25,0x3a7bff,1.9],ivory:[0xb9b6a9,.11,.45],glow:[0xdbe7ff,.1,.2,0x3a7bff,4.2]},
  frame,girth:{legs:1.08,arms:1.1},stance:{toe:{L:.2,R:.32}},
  bones:{chest:null,back:null,head:null,foot:null,forearm:null,hand:null},
  armour:tailor(frame,{chest,back,head,waist,pauldron,thigh,knee,shin,foot},{toe:{L:.2,R:.32},shoulder:[0,0,TILT]}),
  joints:{
    // Each bank spreads a little before the big salvo and rocks with every launch.
    ...each((side,s)=>({
      ['bank'+side]:{parent:'chest',at:across(s,PIVOT),turn:{z:{'raise.hail':-.09*s,'recoil.hail':.03*s},x:{'recoil.hail':-.03}}},
      // The forearms point forward already, so they rise less than a hanging arm would, or they would go
      // into the shoulders.
      ['shoulder.'+side]:{turn:{x:{boost:.06}}},
      ['elbow.'+side]:{turn:{x:{down:.5,fly:.3,boost:.1}}},
      ['skirt'+side]:{parent:'waist',at:across(s,HANG),follow:{joint:'hip.'+side,by:.9}},
      ['door'+side]:{parent:'pauldron.'+side,off:across(s,canted(HINGE)),turn:{x:{shut:-OPEN.door,['recoil.swarm'+side]:-.14}}},
      ['flap'+side]:{parent:'door'+side,off:across(s,FOLD),turn:{x:{shut:-OPEN.flap}}}
    }))
  },
  // The shoulder housings are struck through the racks, which share their frame.
  hit:{pauldron:[],shin:[{box:[[0,1.15,.05],[1.55,2.1,2.3]]}]},
  // The shoulder doors close for a sprint, unless there is a target.
  signals:{shut:s=>s.boost*(1-s.aiming)},
  parts:each((side,s)=>({
    ['bank'+side]:{joint:'bank'+side,mirror:s<0,zone:'tubes',draw:f=>bank(f,s),hit:TUBES.map(volume)},
    ['skirt'+side]:{joint:'skirt'+side,mirror:s<0,draw:skirt},
    ['thruster'+side]:{joint:'chest',at:across(s,THRUSTER.at),turn:THRUSTER.turn,draw:thruster},
    ['rack'+side]:{joint:'pauldron.'+side,at:across(s,frame.shoulder),turn:[0,0,TILT],mirror:s<0,draw:rack,hit:[{box:[[.43,.2,-.05],[2.34,1.9,3.0]]}]},
    ['door'+side]:{joint:'door'+side,mirror:s<0,draw:door,hit:[{box:[[.03,.2,.37],[1.95,.84,.28]],turn:[OPEN.door,0,0]}]},
    ['flap'+side]:{joint:'flap'+side,mirror:s<0,draw:flap},
    ['launcher'+side]:{joint:'elbow.'+side,...bone(frame.elbow,frame.wrist[side],{down:true,s}),draw:launcher,hit:[{capsule:[[0,.2,0],[0,-.8,0]],r:.6},{box:[[.08,-1.98,0],[1.6,2.1,1.6]]}]}
  })),
  arms:{L:aim('launcherL'),R:aim('launcherR')},
  mounts:{
    ...each((side,s)=>({
      ['launcher'+side]:{part:'launcher'+side,at:[0,MOUTH-.16,0],dir:[0,-1,0]},
      ['slot'+side]:{part:'rack'+side,at:[SLOT[0],SLOT[1],SLOT[2]+.31]},
      ...Object.fromEntries(TUBES.map((t,i)=>['tube'+side+i,{part:'bank'+side,...muzzle(t)}]))
    }))
  },
  zones:{core:{hp:480},head:{hp:120},armL:{hp:180},armR:{hp:180},legL:{hp:230},legR:{hp:230},tubes:{hp:130,sheds:true}},
  jets:['thrusterL','thrusterR'].map(part=>({part,at:[0,0,.45],dir:[0,0,1],radius:.34,length:5})),
  chassis:{walk:4.4,boost:15,mass:1.15},
  pilot:{range:[40,90]},
  weapons:{
    ...each((side,s,word)=>({
      ['rockets'+side]:{name:word+' rockets',kind:'shell',slot:'primary',mount:'launcher'+side,damage:16,burst:3,gap:.1,cooldown:2,speed:110,range:100,spread:.006,splash:1.8,heat:11},
      ['swarm'+side]:{name:word+' swarm',kind:'missile',slot:'secondary',mount:'slot'+side,damage:9,burst:6,gap:.12,cooldown:5,speed:60,range:110,homing:3.2,spread:.24,splash:1.5,heat:12}
    })),
    hail:{name:'Hail salvo',kind:'missile',slot:'special',mount:[0,1,2].flatMap(i=>['tubeL'+(2-i),'tubeR'+(2-i)]),damage:34,burst:6,gap:.15,cooldown:9,windup:.45,speed:54,range:130,homing:3.6,splash:5,spread:.03,heat:34}
  }
})
