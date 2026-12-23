import {Vector3, Euler} from 'three'
import {biped} from '../../mech/biped.js'
import {offset, both} from '../../mech/blueprint.js'
import {LIFT} from './core.js'
import {kestrel} from './armour.js'
import {pod, boom, tubes} from './shoulderguns.js'
import {core, louvre, thruster, JETS, LOUVRE, PITCH, SEAT} from './dorsal.js'
import {ankle, sleeves, rods} from './legs.js'
import {palm, fingers, tips, thumb, KNUCKLE, MIDDLE} from './hands.js'
import {mount, slab, leaf, skirt, stage, PIVOT, LEAF, SKIRT, SLIDE} from './shield.js'
import pike from './pike.js'
import {handling} from './handling.js'
import {manner, gait} from './manner.js'

const turned=(p,turn)=>new Vector3(...p).applyEuler(new Euler(...turn)).toArray()
const lifted=p=>offset(p,LIFT),guns=lifted([-1.602,9.944,-2.144]),GUNS=[-.627,-.068,.04]
const along=(v,k)=>({x:v[0]*k,y:v[1]*k,z:v[2]*k})
// A move table that goes k metres along v as `signal` rises.
const slide=(v,k,signal)=>Object.fromEntries(Object.entries(along(v,k)).map(([axis,n])=>[axis,{[signal]:n}]))

// The arms stand slightly further out on the left. The right one is bent further, so that the gun on it
// clears the ground.
const frame={
  shoulder:{L:[2.667,8.261,-.143],R:[2.549,8.261,-.143]},
  elbow:{L:[3.294,6.808,-.156],R:[3.2,6.808,-.156]},
  wrist:{L:[3.484,5.312,.693],R:[3.3,5.5,1.13]}
}
// The hands carry on straight from the forearms, round whatever they hold.
const HAND={L:[-.516,0,.127],R:[-.785,0,0]}
const hand=(side,s,p=[0,0,0])=>offset([s*frame.wrist[side][0],...frame.wrist[side].slice(1)],turned(p,HAND[side]).map((n,i)=>i?n:n*s))
const held=(side,s)=>({at:hand(side,s),turn:HAND[side],mirror:s<0})
const knuckle=(side,s)=>{const a=turned([0,0,1],HAND[side]);return [a[0],a[1]*s,a[2]*s]}

// The shield rides on a bearing on the left forearm, FACE radians round from the nose. Behind it a
// second pair of plates and a skirt wait to slide out.
const FACE=.96,BEARING=[3.863,6.135,.555],ACROSS=[Math.cos(FACE),0,-Math.sin(FACE)],CENTRE=offset(BEARING,ACROSS.map(n=>-PIVOT*n))
// How much further the body and the skirt go down when it stands still.
const DIG=.55,DEEP=.6
const TEETH=[-.72,.72].map(x=>new Vector3(...turned([x,-4.24,.7],[0,FACE,0]))),spot=new Vector3()
const shield={at:CENTRE,turn:[0,FACE,0],zone:'shield'}

// The locking plate for guns, on the outer side of the right forearm.
const coupling={joint:'elbow.R',at:[-3.94,5.79,.85],turn:[.785,0,0],feed:[.12,.12,-1.2],grip:[.8,0,1.1]}

// Thrusters swing on their gimbals: down to hover, up for a dash ahead, and against the way it is pushed.
// The small pair below hardly tips down, or it would burn the smoke canisters.
const GIMBAL=[-.5,-.12].map(air=>({x:{air,thrust:.24,surge:.1},y:{slew:.28}}))
// Middles of the ends of the two heel dampers, and half the way from one damper to the other.
const TOP=[1.989,3.04,-.187],UP=[.345,.055,.012],HEEL={L:[2.215,.704,-.961],R:[-2.057,.704,-.92]},LOW={L:[.345,0,-.056],R:[.328,0,.124]}
// The missile cassettes run back on their cradle as they fire.
const POD=[-.111,.075,0]

export default biped({
  id:'kestrel',
  name:'Kestrel 07',
  mark:'07',
  blurb:'All-round biped with a long rifle, twin shoulder guns, a missile rack and a shield.',
  height:13.4887,
  lamp:{at:[.1,8.876,1.314],color:0xff0923,power:.065},
  // yaw and pitch in degrees, height of the frame, point to look at, width to keep in view
  shots:{
    main:[32.2,17.3,15.88,[-.663,6.268,.32],13.713],
    front:[0,5,15.81,[.343,6.523,0],12.328],
    back:[180,9,15.78,[.267,6.676,0],12.647],
    upper:[28,15,6.62,[0,8.28,.611],8.4],
    head:[26,15,3.45,[0,8.819,.964],3.48],
    legs:[32,14,7.86,[0,3.01,.462],8.49]
  },

  frame,
  stance:{toe:{L:.161,R:.36},hand:HAND,head:[.075,.069,0]},
  armour:kestrel,
  bones:{hand:palm,back:core,foot:ankle},
  coupling,gun:{...pike,slot:'primary'},swap:{pace:.5,zone:'shield'},handling,
  signals:{
    // The arm is across the body before the plates slide out.
    wall:s=>{const u=Math.min(1,Math.max(0,(s.brace-.4)/.6));return u*u*(3-2*u)},
    // Standing still behind the wall it sinks, and the skirt bites into the floor.
    plant:s=>s.wall*(1-Math.min(1,2.5*s.move))*(1-Math.min(1,s.fly)),
    // How far the floor holds the skirt back, from where its teeth stood a moment ago. At most all of the
    // way that it has come out, and a wall that lies flat never pushes against the floor.
    floor:(s,{joints:{slab,skirt}})=>{
      const out=SKIRT*s.wall+DEEP*s.plant
      if(out<=0)return 0
      const [a,b]=TEETH.map(p=>spot.copy(p).applyQuaternion(skirt.q).y+skirt.p.y),up=spot.set(0,1,0).applyQuaternion(skirt.q).y
      return up<.3?0:Math.min(out,Math.max(0,out-slab.p.distanceTo(skirt.p)-Math.min(a,b)/up+.03))
    },
    // The jolt that goes through the body once the claws have slammed shut on a gun.
    clack:s=>s['swap.wake']>0?Math.exp(-7*s['swap.wake'])*Math.sin(16*s['swap.wake']):0
  },
  joints:{
    base:{move:{y:{brace:-.4,plant:-DIG}}},
    waist:{turn:{y:{brace:-.3}}},
    'shoulder.L':{turn:{x:{brace:-.924},y:{brace:-.883},z:{brace:.158}}},
    'elbow.L':{turn:{x:{brace:.429},y:{brace:-.152},z:{brace:-.389}}},
    'pauldron.L':{turn:{x:{brace:-.35}}},
    bearing:{parent:'elbow.L',at:BEARING,turn:{x:{brace:.347},y:{brace:.096},z:{brace:.36}}},
    slab:{parent:'bearing',at:CENTRE,move:slide(ACROSS,-SLIDE,'brace')},
    'leaf.L':{parent:'slab',at:CENTRE,move:slide(ACROSS,LEAF,'wall')},
    'leaf.R':{parent:'slab',at:CENTRE,move:slide(ACROSS,-LEAF,'wall')},
    skirt:{parent:'slab',at:CENTRE,move:{y:{wall:-SKIRT,plant:-DEEP,floor:1}}},
    stage:{parent:'slab',at:CENTRE,move:{y:{wall:-SKIRT/2,plant:-DEEP/2,floor:.5}}},
    ...both((side,s)=>({
      ['fingers.'+side]:{parent:'wrist.'+side,at:hand(side,s,KNUCKLE),...s<0&&{spin:{axis:knuckle(side,s),by:{'swap.open':.75}}}},
      ['tips.'+side]:{parent:'fingers.'+side,at:hand(side,s,MIDDLE),...s<0&&{spin:{axis:knuckle(side,s),by:{'swap.open':1.1}}}}
    })),
    ...Object.fromEntries([0,1,2,3].map(i=>['louvre'+i,{parent:'chest',at:offset(LOUVRE,[0,-i*PITCH,0]),turn:{x:{vent:1.3}}}])),
    ...both((side,s)=>({
      ...Object.fromEntries(JETS.map(([[x,y,z]],i)=>['jet.'+side+i,{parent:'chest',at:[s*x,y,z],turn:GIMBAL[i]}])),
      ['damper.'+side]:{parent:'knee.'+side,at:[s*TOP[0],TOP[1],TOP[2]],look:'heel.'+side},
      ['heel.'+side]:{parent:'ankle.'+side,at:HEEL[side],look:'damper.'+side}
    })),
    pods:{parent:'chest',at:lifted([2.011,10.484,-2.283]),move:slide(turned([0,0,1],POD),-.09,'recoil.rack')},
    chest:{aim:{mount:'gunLow',yaw:[-.7,.7],rate:2.2},turn:{z:{clack:.035}}},
    neck:{turn:{x:{'swap.reach':.12},y:{'swap.reach':-.5}}},
    'elbow.R':{turn:{x:{clack:-.07}}},
    guns:{at:guns,parent:'chest',aim:{mount:'gunLow',pitch:[-.2,1.1],rate:1.8}},
    tubes:{parent:'guns',at:guns,move:slide(turned([0,0,1],GUNS),-.42,'recoil.guns')}
  },
  parts:{
    guns:{joint:'guns',turn:GUNS,zone:'guns',draw:boom,hit:[{box:[[0,0,.1],[1.4,1.5,2.9]]},{box:[[0,0,2.9],[.6,1.2,2.9]]}]},
    tubes:{joint:'tubes',turn:GUNS,zone:'guns',draw:tubes},
    ...Object.fromEntries(['rackA','rackB'].map((name,i)=>[name,{joint:'pods',at:lifted([1.498+1.026*i,10.484,-2.283]),turn:POD,zone:'rack',draw:f=>pod(f,i),hit:[{box:[[0,0,0],[1,1.6,2.6]]}]}])),
    ...Object.fromEntries([0,1,2,3].map(i=>['louvre'+i,{joint:'louvre'+i,draw:f=>louvre(f,i)}])),
    ...both((side,s)=>({
      ['fingers.'+side]:{joint:'fingers.'+side,...held(side,s),draw:fingers},
      ['tips.'+side]:{joint:'tips.'+side,...held(side,s),draw:tips},
      ['thumb.'+side]:{joint:'wrist.'+side,...held(side,s),draw:thumb}
    })),
    ...both((side,s)=>({
      ...Object.fromEntries(JETS.map((_,i)=>['jet.'+side+i,{joint:'jet.'+side+i,mirror:s<0,draw:f=>thruster(f,i)}])),
      ['damper.'+side]:{joint:'damper.'+side,draw:f=>sleeves(f,f.joint('heel.'+side),[UP[0],s*UP[1],s*UP[2]],LOW[side])},
      ['heel.'+side]:{joint:'heel.'+side,draw:f=>rods(f,f.joint('damper.'+side),[UP[0],s*UP[1],s*UP[2]],LOW[side])}
    })),
    bearing:{joint:'bearing',...shield,draw:mount,hit:[{box:[[-.02,0,.05],[1.4,.9,.4]]}]},
    slab:{joint:'slab',...shield,draw:slab,hit:[{box:[[0,-1,.66],[1.9,5.1,.8]]}]},
    'leaf.L':{joint:'leaf.L',...shield,draw:leaf,hit:[{box:[[.51,-1.04,.41],[.86,4.7,.2]]}]},
    'leaf.R':{joint:'leaf.R',...shield,draw:f=>leaf(f.flip(-1)),hit:[{box:[[-.51,-1.04,.41],[.86,4.7,.2]]}]},
    stage:{joint:'stage',...shield,draw:stage},
    skirt:{joint:'skirt',...shield,draw:skirt,hit:[{box:[[0,-2.54,.56],[1.5,2.7,.12]]},{box:[[0,-4.05,.7],[1.6,.4,.46]]}]}
  },

  mounts:{
    gunHigh:{part:'tubes',at:[0,.317,4.33]},
    gunLow:{part:'tubes',at:[0,-.317,4.33]},
    rackA:{part:'rackA',at:[0,.1,1.25]},
    rackB:{part:'rackB',at:[0,.1,1.25]}
  },
  manner,chassis:{gait},
  pilot:{range:[25,60]},
  weapons:{
    guns:{name:'Twin guns',kind:'beam',slot:'secondary',mount:['gunHigh','gunLow'],damage:17,cooldown:1.1,burst:2,gap:.12,range:85,heat:15},
    rack:{name:'Cassette rack',kind:'missile',slot:'special',mount:['rackA','rackB'],damage:14,cooldown:6,burst:6,gap:.09,speed:42,range:110,homing:2.4,splash:2.2,spread:.2,heat:26}
  },
  support:{
    carry:['smoke','interceptor'],
    // The smoke canisters stand on the outrigger behind the left hip, the interceptor on the deck behind the head.
    smoke:{joint:'waist',at:lifted([1.25,5.25,-1.45]),turn:[0,Math.PI,0]},
    interceptor:{joint:'chest',at:SEAT},
    // Two on the bare plates of the yokes, two side by side on the glacis.
    bricks:[[1.095,8.8,.83,-1.15,.34,.96],[.31,8.13,1.99,-.93,0,.8]].flatMap(([x,y,z,tip,yaw,scale])=>[-1,1].map(k=>({joint:'chest',at:[x*k,y,z],turn:[tip,yaw*k,0],scale})))
  },
  zones:{guns:{hp:120,sheds:true},rack:{hp:110,sheds:true},shield:{hp:300,sheds:true}},
  // One foot back and the shield across the front. Guns change in half the time behind it.
  brace:{name:'Trade',kind:'trade',in:.35,out:.25,speed:.45,turn:.6,limit:2,feet:{L:{at:[2.6,0,-.45],yaw:.2},R:{at:[-2.35,0,-1.55],yaw:-.3}},carried:{shield:{off:1}}},
  jets:['L','R'].flatMap(side=>JETS.map(([,tip],i)=>({part:'jet.'+side+i,at:[0,0,0],dir:[0,-Math.sin(tip),-Math.cos(tip)],radius:[.391,.264][i],length:[5.52,3.22][i]})))
})
