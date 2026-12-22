import {defineMech, both, blend, offset} from '../../mech/blueprint.js'
import {core} from './core.js'
import {arms} from './arms.js'
import {dorsal} from './dorsal.js'
import {equipment} from './equipment.js'
import {legs} from './legs.js'

const PI=Math.PI, torso=[0,.58,0]
const flip=(s,[x,y,z])=>[s*x,y,z]

// The arms were modelled in a frame that sits slightly further out on the left.
const armFrame=s=>offset([s>0?.324:.206,0,-.096],torso)
const inArm=(s,p)=>flip(s,offset(p,armFrame(s)))
const shoulder=s=>inArm(s,[2.343,7.681,-.047])
const elbow=s=>inArm(s,[2.97,6.228,-.06])
const wrist=s=>inArm(s,s>0?[3.16,4.732,.789]:[3.206,4.721,1.027])

// The forearm geometry is 1.8 m long. Point it from elbow to wrist and stretch it to fit.
function ulna(s){
  const e=[2.97,6.228,-.06],w=s>0?[3.16,4.732,.789]:[3.206,4.721,1.027]
  const [x,y,z]=w.map((n,i)=>n-e[i]),length=Math.sqrt(x*x+y*y+z*z)
  return {turn:[-Math.atan2(z,-y),0,Math.asin(x/length)],scale:[1,length/1.8,1]}
}

const dip={load:.31,land:.32}
const lean=blend([{stride:.075,thrust:.196,fly:.113},1],[dip,.077])
const raise=blend([{move:.162,fly:.252,boost:.242},1],[dip,.69],[lean,.97])

export default defineMech({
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

  joints:{
    base:{at:[0,0,0],move:{x:{sway:.218},y:{lift:1,move:-.17,step:.126,load:-.31,land:-.32,fly:-.21,boost:-.233,idle:.024,down:-2.6}}},
    waist:{at:[0,5.5,-.178],parent:'base',turn:{y:{pace:-.079},z:{sway:-.018*.218}}},
    chest:{at:[0,6.425,0],parent:'base',turn:{x:{...lean,down:.55},y:{pace:.089,steer:.092},z:{strafe:-.067,steer:-.023,sway:-.023*.218}},
      aim:{mount:'gunLow',yaw:[-.7,.7],rate:2.2}},
    neck:{at:[0,8.592,.214],parent:'chest',turn:{x:blend([lean,-.6],[{idle:.024},.27]),y:{steer:.18,strafe:.074}}},
    guns:{at:offset([-1.602,9.944,-2.144],torso),parent:'chest',aim:{mount:'gunLow',pitch:[-.2,1.1],rate:1.8}},
    ...both((side,s)=>({
      ['hip.'+side]:{at:[s*1.358,5.498,-.178],parent:'waist'},
      ['knee.'+side]:{at:[s*1.917,3.392,.837],parent:'hip.'+side},
      ['ankle.'+side]:{at:[s*2.346,.788,-.15],parent:'knee.'+side},
      ['kneecap.'+side]:{at:[s*1.917,3.392,.837],parent:'hip.'+side,follow:{joint:'knee.'+side,by:.47}},
      ['mantle.'+side]:{at:shoulder(s),parent:'chest',turn:{x:{pace:.045*s},z:{boost:.032*s}}},
      ['shoulder.'+side]:{at:shoulder(s),parent:'chest',
        turn:{x:blend([raise,-.47],[{pace:s},.201],...s<0?[[{'recoil.pike':1},-.12]]:[]),z:blend([{move:.028,boost:.083,fly:.123},s])},
        aim:s<0?{mount:'pike',pitch:[-1.7,.5],yaw:[-.25,.4],rate:3.4}:null},
      ['elbow.'+side]:{at:elbow(s),parent:'shoulder.'+side,turn:{x:blend([raise,-.56],[{paceAbs:1},-.055])}},
      ['wrist.'+side]:{at:wrist(s),parent:'elbow.'+side}
    }))
  },

  parts:{
    '01_Fuselage':{joint:'chest',at:torso},
    '02_Peregrine_optics':{joint:'neck',at:offset([0,7.997,.251],torso),turn:[.075,.069,0]},
    '03_Waist':{joint:'waist',at:torso},
    '11_Spine':{joint:'chest',at:torso},
    '12_Twin_antenna':{joint:'guns',at:offset([-1.602,9.944,-2.144],torso),turn:[-.627,-.068,.04]},
    '13_Cassette_A':{joint:'chest',at:offset([1.498,10.484,-2.283],torso),turn:[-.111,.075,0]},
    '13_Cassette_B':{joint:'chest',at:offset([1.498+1.026,10.484,-2.283],torso),turn:[-.111,.075,0]},
    '14_Survey_pike':{joint:'wrist.R',at:offset([-3.972,4.163,1.099],torso),turn:[.725,.176,-.071],mirror:true},
    '15_Lateral_guard':{joint:'wrist.L',at:offset([4.502,4.282,.615],torso),turn:[-.251,.097,.152]},
    ...both((side,s)=>({
      ['04_Thigh_'+side]:{joint:'hip.'+side,at:[s*1.917,3.392,.837],turn:[-.462,-.005,.252],mirror:s<0},
      ['05_Shin_'+side]:{joint:'knee.'+side,at:[s*2.346,.788,-.15],turn:[.362,.023,.16],scale:[1,1.237,1],mirror:s<0},
      ['05_Knee_'+side]:{joint:'kneecap.'+side,turn:[0,.129,0],mirror:s<0},
      ['06_Foot_'+side]:{joint:'ankle.'+side,at:[s*2.346,0,-.15],turn:[0,s>0?.161:.36,0],scale:[1.06,1.02,1.096],mirror:s<0},
      ['07_Mantle_'+side]:{joint:'mantle.'+side,at:inArm(s,[2.349,7.927,-.011]),turn:[.081,-.086,.069],scale:[.943,1.038,1.089],mirror:s<0},
      ['08_Humerus_'+side]:{joint:'shoulder.'+side,at:flip(s,armFrame(s)),mirror:s<0},
      ['09_Ulna_'+side]:{joint:'elbow.'+side,...ulna(s),mirror:s<0},
      ['10_Manipulator_'+side]:{joint:'wrist.'+side,turn:[s>0?-.319:-.358,0,.135],mirror:s<0}
    }))
  },

  // Build order sets the vertex order of Kestrel-07.glb.
  build(f){for(const make of [core,arms,dorsal,equipment,legs])make(f)},

  mounts:{
    pike:{part:'14_Survey_pike',at:[0,0,5.5]},
    gunHigh:{part:'12_Twin_antenna',at:[0,.317,4.33]},
    gunLow:{part:'12_Twin_antenna',at:[0,-.317,4.33]},
    rackA:{part:'13_Cassette_A',at:[0,.1,1.25]},
    rackB:{part:'13_Cassette_B',at:[0,.1,1.25]}
  },
  pilot:{range:[25,60]},
  weapons:{
    pike:{name:'Survey pike',kind:'shell',slot:'primary',mount:'pike',damage:38,cooldown:.85,speed:150,range:130,heat:9,spread:.004,shove:.13,kick:.35},
    guns:{name:'Twin guns',kind:'beam',slot:'secondary',mount:['gunHigh','gunLow'],damage:17,cooldown:1.1,burst:2,gap:.12,range:85,heat:15},
    rack:{name:'Cassette rack',kind:'missile',slot:'special',mount:['rackA','rackB'],damage:14,cooldown:6,burst:6,gap:.09,speed:42,range:110,homing:2.4,splash:2.2,spread:.2,heat:26}
  },
  zones:{
    core:{hp:420,vital:true,armor:{front:.8,rear:1.3},parts:['01_Fuselage','03_Waist','11_Spine']},
    head:{hp:110,sheds:true,parts:['02_Peregrine_optics'],lost:{turn:.75}},
    guns:{hp:120,sheds:true,parts:['12_Twin_antenna'],weapons:['guns']},
    rack:{hp:110,sheds:true,parts:['13_Cassette_A','13_Cassette_B'],weapons:['rack']},
    shield:{hp:300,sheds:true,parts:['15_Lateral_guard']},
    armR:{hp:190,sheds:true,weapons:['pike'],parts:['07_Mantle_R','08_Humerus_R','09_Ulna_R','10_Manipulator_R','14_Survey_pike']},
    armL:{hp:190,parts:['07_Mantle_L','08_Humerus_L','09_Ulna_L','10_Manipulator_L']},
    ...both(side=>({['leg'+side]:{hp:210,parts:['04_Thigh_'+side,'05_Shin_'+side,'05_Knee_'+side,'06_Foot_'+side],lost:{speed:.55,turn:.7,jump:false}}}))
  },
  hit:[
    {zone:'core',part:'01_Fuselage',box:[[0,7.15,.2],[3.6,2.1,3.3]]},
    {zone:'core',part:'03_Waist',box:[[0,5.2,-.05],[2.2,1.9,2]]},
    {zone:'core',part:'11_Spine',box:[[0,7.8,-1.8],[3.8,3.4,1.6]]},
    {zone:'head',part:'02_Peregrine_optics',capsule:[[0,.45,-.3],[0,.5,.4]],r:.62},
    {zone:'guns',part:'12_Twin_antenna',box:[[0,0,.1],[1.4,1.5,2.9]]},
    {zone:'guns',part:'12_Twin_antenna',box:[[0,0,2.9],[.6,1.2,2.9]]},
    {zone:'rack',part:'13_Cassette_A',box:[[0,0,0],[1,1.6,2.6]]},
    {zone:'rack',part:'13_Cassette_B',box:[[0,0,0],[1,1.6,2.6]]},
    {zone:'shield',part:'15_Lateral_guard',box:[[0,-.45,.15],[1.7,6,1.2]]},
    {zone:'armR',part:'14_Survey_pike',box:[[0,0,1],[1,1.2,3.9]]},
    {zone:'armR',part:'14_Survey_pike',capsule:[[0,0,2.8],[0,0,5.4]],r:.22},
    ...['R','L'].flatMap(side=>[
      {zone:'arm'+side,part:'07_Mantle_'+side,box:[[0,.1,.1],[1.9,2.1,3.7]]},
      {zone:'arm'+side,part:'08_Humerus_'+side,capsule:[[2.35,7.6,-.05],[2.97,6.23,-.06]],r:.55},
      {zone:'arm'+side,part:'09_Ulna_'+side,capsule:[[0,.6,-.15],[0,-1.6,.05]],r:.55},
      {zone:'arm'+side,part:'10_Manipulator_'+side,capsule:[[0,-.25,0],[0,-.6,0]],r:.4},
      {zone:'leg'+side,part:'04_Thigh_'+side,capsule:[[0,.6,0],[0,2.2,0]],r:.75},
      {zone:'leg'+side,part:'05_Knee_'+side,capsule:[[0,0,0],[0,.1,.6]],r:.75},
      {zone:'leg'+side,part:'05_Shin_'+side,capsule:[[0,.4,0],[0,1.8,0]],r:.7},
      {zone:'leg'+side,part:'06_Foot_'+side,box:[[0,.65,.4],[1.35,1.3,3.3]]}
    ])
  ],
  jets:[-1,1].flatMap(s=>[
    {part:'11_Spine',at:[1.046*s,7.174,-1.975],dir:[0,-Math.sin(.411),-Math.cos(.411)],radius:.391,length:5.52},
    {part:'11_Spine',at:[.922*s,6.567,-1.634],dir:[0,-Math.sin(.561),-Math.cos(.561)],radius:.264,length:3.22}
  ]),

  chassis:{
    kind:'legs',radius:2.9,mass:1,
    walk:4.72,boost:17.6,strafe:.72,boostStrafe:.97,full:3.2,turn:PI/2.25,hover:.47,
    jump:{speed:10.5,windup:.155},
    legs:[-1,1].map(s=>({id:s>0?'L':'R',joints:['hip','knee','ankle'].map(j=>j+(s>0?'.L':'.R')),hinge:false,sole:[0,-.788,.32],
      trail:{x:{boost:-.178*s,fly:-.105*s},y:{fly:s>0?.885:.492},z:{boost:.808*s,fly:.594*s-.34,thrust:-.413},
        tilt:s>0?{air:-.065}:{air:.388,boost:.102}}})),
    gait:{groups:[['R'],['L']],time:.394,settle:.283,lift:.115,arch:.59,reach:.59,slack:.075,stance:2.35,glide:1.9}
  }
})
