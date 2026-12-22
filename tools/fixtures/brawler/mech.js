import {defineMech, both} from '../../../src/mech/blueprint.js'

const arm=side=>['shoulder.','elbow.','wrist.'].map(j=>j+side)
const leg=side=>['hip.','knee.','ankle.'].map(j=>j+side)
// A fist that is also a foot passes its planted spot halfway through a strike, so both blows scoop up from the floor.
const scoop=id=>s=>{const u=s['strike.'+id]??0;return u<0?.35*u*u:u*u*(3-2*u)}

export default defineMech({
  id:'brawler',
  name:'Brawler',
  mark:'B1',
  blurb:'Test fixture: a knuckle-walker whose arms are its front legs, with a punch, a shove and a grapple beam.',
  height:8.9,

  joints:{
    base:{at:[0,0,0],move:{y:{lift:1,load:-.6,land:-.5,boost:-.3,idle:.03}}},
    pelvis:{at:[0,3.7,-1.9],parent:'base',turn:{x:{sway:-.05,boost:.12},z:{strafe:-.05}}},
    chest:{at:[0,4.3,-1.5],parent:'base',turn:{x:{sway:.05,thrust:.14,load:.12},y:{'strike.punch':.24,'strike.shove':-.2,steer:.06},z:{strafe:-.06}}},
    neck:{at:[0,6.9,1.5],parent:'chest',turn:{x:{sway:-.05,thrust:-.14},y:{steer:.2}}},
    ring:{at:[0,8.02,-.3],parent:'chest',aim:{mount:'hook',yaw:[-1.2,1.2],rate:3}},
    winch:{at:[0,8.5,-.3],parent:'ring',aim:{mount:'hook',pitch:[-.7,.5],rate:3}},
    ...both((side,s)=>({
      ['shoulder.'+side]:{at:[s*2.5,6.5,.9],parent:'chest'},
      ['elbow.'+side]:{at:[s*3.3,4.1,.2],parent:'shoulder.'+side},
      ['wrist.'+side]:{at:[s*3,1.35,1.5],parent:'elbow.'+side},
      ['hip.'+side]:{at:[s*1.2,3.5,-1.9],parent:'pelvis'},
      ['knee.'+side]:{at:[s*1.7,2.3,-.7],parent:'hip.'+side},
      ['ankle.'+side]:{at:[s*1.7,.65,-1.9],parent:'knee.'+side}
    }))
  },
  signals:{punch:scoop('punch'),shove:scoop('shove')},

  parts:{
    torso:{joint:'chest'},pelvis:{joint:'pelvis'},head:{joint:'neck'},ring:{joint:'ring'},winch:{joint:'winch'},
    ...both((side,s)=>Object.fromEntries([['upperarm','shoulder'],['forearm','elbow'],['fist','wrist'],['thigh','hip'],['shin','knee'],['foot','ankle']]
      .map(([part,joint])=>[part+'.'+side,{joint:joint+'.'+side,mirror:s<0}])))
  },

  build(f){
    const torso=f.part('torso'),pelvis=f.part('pelvis'),head=f.part('head'),ring=f.part('ring'),winch=f.part('winch')
    torso.hull('armor','y',[[-.5,0,-.1,2.3,1.7],[1.1,0,.8,3.5,2.9],[2.5,0,1.5,4.2,3.3],[3.3,0,1.3,3,2.5]],.06)
    torso.hull('mid','y',[[1.4,0,-.45,2.4,1.1],[2.9,0,.2,2.8,1.5],[3.62,0,.9,2,1.7]],.05)
    pelvis.hull('frame','y',[[-.7,0,0,1.7,1.4],[.1,0,.05,2.3,1.9],[.75,0,.3,1.9,1.5]],.05)
    head.hull('light','z',[[-.3,0,.2,1.3,1.3],[1.2,0,.1,1.2,1.1],[1.75,0,-.1,.9,.7]],.05)
    head.pad('signal',[0,.28,1.55],.7,.16,.3)
    ring.disk('frame',[0,0,0],'y',.75,.44,.04)
    for(const s of [-1,1])ring.pad('mid',[s*.5,.42,0],.2,.7,.6)
    winch.disk('bronze',[0,0,0],'x',.4,1.3,.04)
    winch.link('dark',[0,.1,-.6],[0,.1,1.7],.3)
    winch.link('chrome',[0,.1,1.6],[0,.1,2],.14)
    for(const side of ['R','L']){
      const upper=f.part('upperarm.'+side),fore=f.part('forearm.'+side),fist=f.part('fist.'+side)
      upper.disk('mid',[-.1,0,0],'x',.95,1.6,.08)
      upper.link('armor',[.1,-.2,-.05],upper.joint('elbow.'+side),.62,.05)
      fore.disk('dark',[0,0,0],'x',.7,1.4,.06)
      fore.hull('armor','y',[[-2.3,-.25,1.05,1.5,1.6],[-1.2,-.12,.55,1.4,1.5],[.2,0,.05,.95,1]],.05)
      fist.disk('dark',[0,0,0],'x',.55,1.1,.05)
      fist.hull('frame','y',[[-1.35,0,.15,1.5,1.7],[-.7,0,.15,1.75,2],[-.1,0,.05,1.4,1.4]],.06)
      const thigh=f.part('thigh.'+side),shin=f.part('shin.'+side),foot=f.part('foot.'+side)
      thigh.disk('mid',[-.05,0,0],'x',.7,.9,.06)
      thigh.link('armor',[.05,0,0],thigh.joint('knee.'+side),.52,.05)
      shin.disk('dark',[0,0,0],'x',.55,1.15,.05)
      shin.link('armor',[0,0,0],shin.joint('ankle.'+side),.42,.04)
      foot.disk('dark',[0,0,0],'x',.45,.95,.04)
      foot.hull('frame','y',[[-.65,0,.35,1.3,2.3],[-.2,0,.3,1.2,1.9],[.1,0,0,.8,.8]],.05)
    }
  },

  mounts:{
    fist:{part:'fist.R',at:[0,-.7,1.15]},
    palm:{part:'fist.L',at:[0,-.7,1.15]},
    hook:{part:'winch',at:[0,.1,2]}
  },
  weapons:{
    punch:{name:'Haymaker',kind:'melee',slot:'primary',mount:'fist',damage:55,cooldown:.5,reach:1.6,windup:.28,active:.2,recover:.35,radius:.8,heat:12,shove:8,stun:.25},
    shove:{name:'Shove',kind:'melee',slot:'secondary',mount:'palm',damage:12,cooldown:1.2,reach:1.6,windup:.2,active:.18,recover:.4,radius:.9,heat:14,shove:45},
    grapple:{name:'Grapple beam',kind:'beam',slot:'special',mount:'hook',damage:1.5,cooldown:4,burst:12,gap:.07,range:45,heat:2,shove:-11}
  },
  zones:{
    core:{hp:520,vital:true,armor:{front:.75,rear:1.4},parts:['torso','pelvis']},
    head:{hp:120,sheds:true,parts:['head'],lost:{turn:.75}},
    winch:{hp:110,sheds:true,weapons:['grapple'],parts:['ring','winch']},
    ...both(side=>({
      ['arm'+side]:{hp:230,weapons:[side==='R'?'punch':'shove'],parts:['upperarm.'+side,'forearm.'+side,'fist.'+side],lost:{speed:.65,turn:.8,jump:false}},
      ['leg'+side]:{hp:180,parts:['thigh.'+side,'shin.'+side,'foot.'+side],lost:{speed:.65,turn:.8,jump:false}}
    }))
  },
  hit:[
    {zone:'core',part:'torso',box:[[0,2.25,1.1],[3.8,2.7,3.1]]},
    {zone:'core',part:'torso',box:[[0,.3,.35],[2.9,1.5,2.2]]},
    {zone:'core',part:'pelvis',box:[[0,0,.1],[2.1,1.5,1.7]]},
    {zone:'head',part:'head',box:[[0,.1,.7],[1.25,1.2,2.1]]},
    {zone:'winch',part:'ring',box:[[0,.25,0],[1.4,.95,1.4]]},
    {zone:'winch',part:'winch',capsule:[[0,.1,-.4],[0,.1,1.8]],r:.3},
    ...['R','L'].flatMap(side=>[
      {zone:'arm'+side,part:'upperarm.'+side,capsule:[[0,0,0],[.8,-2.4,-.7]],r:.85},
      {zone:'arm'+side,part:'forearm.'+side,capsule:[[0,-.1,.1],[-.2,-1.8,.8]],r:.75},
      {zone:'arm'+side,part:'fist.'+side,box:[[0,-.65,.15],[1.7,1.4,1.9]]},
      {zone:'leg'+side,part:'thigh.'+side,capsule:[[0,0,0],[.5,-1.2,1.2]],r:.6},
      {zone:'leg'+side,part:'shin.'+side,capsule:[[0,0,0],[0,-1.65,-1.2]],r:.5},
      {zone:'leg'+side,part:'foot.'+side,box:[[0,-.3,.35],[1.25,.7,2.2]]}
    ])
  ],
  jets:[-1,1].map(s=>({part:'torso',at:[.6*s,2.3,-.95],dir:[0,-.35,-.94],radius:.4,length:5})),

  chassis:{
    kind:'legs',radius:3,mass:1.5,
    walk:5,boost:24,strafe:.6,boostStrafe:.7,boostAccel:10,turn:1.35,hover:.35,
    jump:{speed:9,windup:.2},
    legs:[...['R','L'].map(side=>({id:'F'+side,joints:arm(side),
      trail:{y:{boost:.5,fly:.7,[side==='R'?'punch':'shove']:3.3},z:{thrust:1.1,fly:.5,[side==='R'?'strike.punch':'strike.shove']:2.6}}})),
    ...['R','L'].map(side=>({id:'B'+side,joints:leg(side),trail:{y:{boost:.35,fly:.3},z:{thrust:-1,fly:-.5}}}))],
    gait:{time:.3,groups:[['FR','FL'],['BR','BL']]}
  }
})
