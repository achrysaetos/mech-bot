import {defineMech, both} from '../../../src/mech/blueprint.js'

const PI=Math.PI, ends=['FL','FR','BL','BR']
const rear=end=>end[0]==='B'
const bones=end=>rear(end)?['thigh','shin','shank','foot']:['thigh','shin','foot']
const chain=end=>rear(end)?['hip','knee','hock','ankle']:['hip','knee','ankle']
const pair=table=>both((side,s)=>table(side,s*1.5))

function hull(f){
  const h=f.part('hull')
  h.hull('armor','z',[[-2.45,0,.1,1.3,.9],[-1.9,0,0,2.1,1.5],[1.5,0,0,2.1,1.5],[2.2,0,-.05,1.3,1]],.04)
  h.pad('mid',[0,.79,-.45],1.7,2.5,.2,.4,.03,'y')
  h.pad('dark',[0,-.8,0],1.3,2.6,.3,.3,.03,'y')
  for(const s of [-1,1])h.disk('dark',[s*.72,.15,-2.42],'z',.3,.5,.03)
  for(const end of ends){
    const [x,y,z]=h.joint('hip.'+end)
    h.disk('frame',[x-.42*Math.sign(x),y,z],'x',.4,.56,.04)
  }
}

function turret(f){
  const r=f.part('ring'),t=f.part('trunnion'),b=f.part('tube')
  r.disk('dark',[0,.03,0],'y',.88,.3,.04)
  r.pad('armor',[0,.27,-.1],1.7,1.9,.26,.35,.03,'y')
  for(const s of [-1,1])r.pad('armor',[s*.68,.75,-.05],.9,.9,.24,.25,.03,'x')
  r.pad('mid',[0,.8,-.86],1.5,.95,.4,.2,.04)
  t.disk('frame',[0,0,0],'x',.36,1.2,.03)
  t.hull('mid','z',[[-.3,0,0,.8,.8],[.6,0,0,.7,.7]],.03)
  b.disk('graphite',[0,0,.9],'z',.24,1.7,.03)
  b.hoop('dark',[0,0,1.83],'z',.3,.17,.36,.03)
}

function nose(f){
  const n=f.part('nose')
  n.disk('dark',[0,0,-.1],'z',.34,.5,.03)
  n.hull('light','z',[[.1,0,0,.95,.8],[.55,0,0,.9,.72],[.95,0,-.05,.5,.4]],.03)
  n.lens([0,-.05,.96],.15)
}

function leg(f,end){
  const joints=chain(end)
  bones(end).slice(0,-1).forEach((name,i)=>{
    const b=f.part(name+'.'+end),r=[.28,.23,.19][i]
    b.disk('frame',[0,0,0],'x',r*1.25,r*2.1,.03)
    b.link(i<2?'armor':'mid',[0,0,0],b.joint(joints[i+1]+'.'+end),r,.03,12)
  })
  const foot=f.part('foot.'+end)
  foot.disk('frame',foot.joint('ankle.'+end),'x',.26,.44,.03)
  foot.hull('mid','y',[[.2,0,.05,.6,.8],[.5,0,0,.34,.36]],.03)
  foot.pad('dark',[0,.13,.1],.85,1.15,.26,.25,.03,'y')
}

function ram(f,end){
  const barrel=f.part('barrel.'+end),rod=f.part('rod.'+end)
  for(const g of [barrel,rod])g.disk('frame',[0,0,0],'x',.15,.54,.02)
  barrel.barrel([0,0,0],barrel.joint('rod.'+end),.11)
  rod.rod(rod.joint('barrel.'+end),[0,0,0],.11)
}

export default defineMech({
  id:'quad',
  name:'Quad',
  mark:'Q4',
  blurb:'Four-legged walker with a turret mortar and a beam in the nose.',
  height:6.9,

  joints:{
    base:{at:[0,0,0],move:{y:{lift:1,step:.05,load:-.4,land:-.35,idle:.015}}},
    chest:{at:[0,4.7,0],parent:'base',turn:{x:{surge:-.05,thrust:.06},z:{slew:.04,sway:.012}}},
    ring:{at:[0,5.6,-.5],parent:'chest',aim:{mount:'mortar',yaw:[-PI,PI],rate:2}},
    trunnion:{at:[0,6.5,-.4],parent:'ring',aim:{mount:'mortar',pitch:[-1.1,.35],rate:1.5}},
    tube:{at:[0,6.5,-.4],parent:'trunnion',move:{z:{'recoil.mortar':-.4}}},
    nose:{at:[0,4.65,2.35],parent:'chest',aim:{mount:'lance',yaw:[-.7,.7],pitch:[-.5,.6],rate:2.5}},
    ...pair((side,x)=>({
      ['hip.F'+side]:{at:[x,4.55,1.6],parent:'chest'},
      ['knee.F'+side]:{at:[x,2.6,.6],parent:'hip.F'+side},
      ['ankle.F'+side]:{at:[x,.5,1.65],parent:'knee.F'+side},
      ['hip.B'+side]:{at:[x,4.55,-1.5],parent:'chest'},
      ['knee.B'+side]:{at:[x,3.3,-.7],parent:'hip.B'+side},
      ['hock.B'+side]:{at:[x,1.85,-2.2],parent:'knee.B'+side},
      ['ankle.B'+side]:{at:[x,.5,-1.75],parent:'hock.B'+side},
      ['barrel.B'+side]:{at:[x,4.6,-1.75],parent:'hip.B'+side,look:'rod.B'+side},
      ['rod.B'+side]:{at:[x,2.9,-1.15],parent:'knee.B'+side,look:'barrel.B'+side}
    }))
  },

  parts:{
    ...Object.fromEntries(['hull','ring','trunnion','tube','nose'].map(name=>[name,{joint:name==='hull'?'chest':name}])),
    ...pair((side,x)=>({
      ...Object.fromEntries(['F'+side,'B'+side].flatMap(end=>bones(end).map((bone,i)=>[bone+'.'+end,{joint:chain(end)[i]+'.'+end}]))),
      ['foot.F'+side]:{joint:'ankle.F'+side,at:[x,0,1.65]},
      ['foot.B'+side]:{joint:'ankle.B'+side,at:[x,0,-1.75]},
      ['barrel.B'+side]:{joint:'barrel.B'+side},
      ['rod.B'+side]:{joint:'rod.B'+side}
    }))
  },

  build(f){
    for(const make of [hull,turret,nose])make(f)
    for(const end of ends)leg(f,end)
    for(const end of ends.filter(rear))ram(f,end)
  },

  mounts:{mortar:{part:'tube',at:[0,0,2]},lance:{part:'nose',at:[0,-.05,1]}},
  weapons:{
    mortar:{name:'Mortar',kind:'shell',slot:'primary',mount:'mortar',damage:60,cooldown:1.6,speed:36,range:120,drop:18,splash:3,heat:16,kick:.5},
    lance:{name:'Nose lance',kind:'beam',slot:'secondary',mount:'lance',damage:22,cooldown:.7,range:70,heat:9}
  },
  zones:{
    core:{hp:540,vital:true,armor:{front:.85,rear:1.25},parts:['hull']},
    turret:{hp:200,sheds:true,parts:['ring','trunnion','tube'],weapons:['mortar']},
    nose:{hp:180,sheds:true,parts:['nose'],weapons:['lance'],lost:{turn:.8}},
    ...Object.fromEntries(ends.map(end=>['leg'+end,{hp:150,lost:{speed:.75,turn:.8,jump:false},
      parts:[...bones(end),...rear(end)?['barrel','rod']:[]].map(p=>p+'.'+end)}]))
  },
  hit:[
    {zone:'core',part:'hull',box:[[0,0,-.2],[2.1,1.8,4.8]]},
    {zone:'turret',part:'ring',box:[[0,.6,-.15],[1.7,1.2,1.9]]},
    {zone:'turret',part:'tube',capsule:[[0,0,0],[0,0,1.8]],r:.28},
    {zone:'nose',part:'nose',box:[[0,0,.35],[.95,.8,1.2]]},
    ...ends.flatMap(end=>[
      ...Object.entries(rear(end)
        ?{thigh:[-1.25,.8,.36],shin:[-1.45,-1.5,.3],shank:[-1.35,.45,.26],barrel:[-.99,.35,.15],rod:[1.36,-.48,.12]}
        :{thigh:[-1.95,-1,.36],shin:[-2.1,1.05,.3]}
      ).map(([part,[y,z,r]])=>({zone:'leg'+end,part:part+'.'+end,capsule:[[0,0,0],[0,y,z]],r})),
      {zone:'leg'+end,part:'foot.'+end,box:[[0,.3,.1],[.85,.6,1.15]]}
    ])
  ],
  jets:[-1,1].map(s=>({part:'hull',at:[.72*s,.15,-2.67],radius:.26,length:3})),

  chassis:{
    kind:'legs',radius:2.7,mass:1.3,
    walk:4.2,boost:12,strafe:.5,boostStrafe:.7,turn:1,hover:.35,
    jump:{speed:8,windup:.22},
    legs:ends.map(end=>({id:end,joints:chain(end).map(j=>j+'.'+end)})),
    gait:{groups:[['FL','BR'],['FR','BL']]}
  }
})
