import {biped, aim} from '../../mech/biped.js'
import {offset} from '../../mech/blueprint.js'
import {LIFT} from './core.js'
import {kestrel} from './armour.js'
import {pod, boom} from './dorsal.js'
import {pike, shield} from './equipment.js'

const lifted=p=>offset(p,LIFT),guns=lifted([-1.602,9.944,-2.144])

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

  // The arms stand slightly further out on the left, and the right forearm reaches for the pike.
  frame:{
    shoulder:{L:[2.667,8.261,-.143],R:[2.549,8.261,-.143]},
    elbow:{L:[3.294,6.808,-.156],R:[3.176,6.808,-.156]},
    wrist:{L:[3.484,5.312,.693],R:[3.412,5.301,.931]}
  },
  stance:{toe:{L:.161,R:.36},hand:{L:[-.319,0,.135],R:[-.358,0,.135]},head:[.075,.069,0]},
  armour:kestrel,
  arms:{R:aim('pike')},
  joints:{
    chest:{aim:{mount:'gunLow',yaw:[-.7,.7],rate:2.2}},
    guns:{at:guns,parent:'chest',aim:{mount:'gunLow',pitch:[-.2,1.1],rate:1.8}}
  },
  parts:{
    guns:{joint:'guns',turn:[-.627,-.068,.04],zone:'guns',draw:boom,hit:[{box:[[0,0,.1],[1.4,1.5,2.9]]},{box:[[0,0,2.9],[.6,1.2,2.9]]}]},
    ...Object.fromEntries(['rackA','rackB'].map((name,i)=>[name,{joint:'chest',at:lifted([1.498+1.026*i,10.484,-2.283]),turn:[-.111,.075,0],zone:'rack',draw:f=>pod(f,i),hit:[{box:[[0,0,0],[1,1.6,2.6]]}]}])),
    pike:{joint:'wrist.R',at:lifted([-3.972,4.163,1.099]),turn:[.725,.176,-.071],mirror:true,draw:pike,hit:[{box:[[0,0,1],[1,1.2,3.9]]},{capsule:[[0,0,2.8],[0,0,5.4]],r:.22}]},
    shield:{joint:'wrist.L',at:lifted([4.502,4.282,.615]),turn:[-.251,.097,.152],zone:'shield',draw:shield,hit:[{box:[[0,-.45,.15],[1.7,6,1.2]]}]}
  },

  mounts:{
    pike:{part:'pike',at:[0,0,5.5]},
    gunHigh:{part:'guns',at:[0,.317,4.33]},
    gunLow:{part:'guns',at:[0,-.317,4.33]},
    rackA:{part:'rackA',at:[0,.1,1.25]},
    rackB:{part:'rackB',at:[0,.1,1.25]}
  },
  pilot:{range:[25,60]},
  weapons:{
    pike:{name:'Survey pike',kind:'shell',slot:'primary',mount:'pike',damage:38,cooldown:.85,speed:150,range:130,heat:9,spread:.004,shove:.13,kick:.35},
    guns:{name:'Twin guns',kind:'beam',slot:'secondary',mount:['gunHigh','gunLow'],damage:17,cooldown:1.1,burst:2,gap:.12,range:85,heat:15},
    rack:{name:'Cassette rack',kind:'missile',slot:'special',mount:['rackA','rackB'],damage:14,cooldown:6,burst:6,gap:.09,speed:42,range:110,homing:2.4,splash:2.2,spread:.2,heat:26}
  },
  support:{
    carry:['smoke','interceptor'],
    smoke:{joint:'waist',at:[1.75,5.3,-.75],turn:[0,Math.PI,0],mirror:true,side:true},
    interceptor:{joint:'waist',at:[-1.75,5.3,-.75],mirror:true,side:true},
    bricks:[[.98,7.78,1.62,.12],[.95,7.22,1.42,.5]].flatMap(([x,y,z,tip])=>[-1,1].map(k=>({joint:'chest',at:[x*k,y,z],turn:[tip,.72*k,0]})))
  },
  zones:{guns:{hp:120,sheds:true},rack:{hp:110,sheds:true},shield:{hp:300,sheds:true}},
  jets:[-1,1].flatMap(s=>[
    {part:'back',at:[1.046*s,7.754,-1.975],dir:[0,-Math.sin(.411),-Math.cos(.411)],radius:.391,length:5.52},
    {part:'back',at:[.922*s,7.147,-1.634],dir:[0,-Math.sin(.561),-Math.cos(.561)],radius:.264,length:3.22}
  ])
})
