import {defineMech, both} from '../../../src/mech/blueprint.js'

const corners=make=>Object.assign({},...[['F',1],['B',-1]].map(([end,e])=>both((side,s)=>make(end+side,s,e))))

export default defineMech({
  id:'flyer',
  name:'Flyer fixture',
  mark:'FX',
  blurb:'Block gunship on four tilting thruster pods, with chin guns, guided missiles and a stun beam.',
  height:6,

  joints:{
    base:{at:[0,0,0],move:{y:{lift:1,bob:.14}}},
    hull:{at:[0,3,0],parent:'base',turn:{x:{nose:1},z:{list:1}}},
    rotor:{at:[0,5.7,0],parent:'hull',turn:{y:{time:16}}},
    turret:{at:[0,1.95,2.3],parent:'hull',aim:{mount:'gunL',yaw:[-1.6,1.6],rate:3.2}},
    gun:{at:[0,1.6,2.5],parent:'turret',turn:{x:{'recoil.chin':-.02}},aim:{mount:'gunL',pitch:[-.5,1.2],rate:3.2}},
    eye:{at:[0,1.4,-.6],parent:'hull',aim:{mount:'eye',yaw:[-2.8,2.8],pitch:[-.4,1.3],rate:2.6}},
    ...corners((id,s,e)=>({['pod.'+id]:{at:[3.1*s,3.2,2.1*e],parent:'hull',turn:{x:{surge:.45,forward:.3},z:{slew:-.4,strafe:-.2}}}}))
  },

  parts:{
    hull:{joint:'hull'},
    gear:{joint:'hull'},
    rotor:{joint:'rotor'},
    turret:{joint:'turret'},
    gun:{joint:'gun'},
    eye:{joint:'eye'},
    ...both((side,s)=>({['rack.'+side]:{joint:'hull',at:[1.44*s,2.75,0],mirror:s<0}})),
    ...corners((id,s)=>({['pod.'+id]:{joint:'pod.'+id,mirror:s<0}}))
  },

  build(f){
    const hull=f.part('hull')
    hull.hull('armor','z',[[-3.2,0,.35,.8,.8],[-1.6,0,0,2.1,1.9],[1.4,0,0,2.3,2],[3,0,-.25,1.3,1.1]],.04)
    hull.hull('glass','z',[[.9,0,.85,1.2,.6],[1.7,0,.75,1.1,.7],[2.7,0,.2,.7,.5]],.03)
    hull.plate('mid','x',[[-3.4,.4],[-2.2,.4],[-2.75,1.7],[-3.3,1.7]],-.07,.07)
    hull.link('frame',[0,.8,0],[0,2.6,0],.2)
    for(const z of [2.1,-2.1])hull.link('frame',[-3.1,.2,z],[3.1,.2,z],.17)

    const gear=f.part('gear')
    for(const x of [1,-1])for(const z of [1,-1]){
      gear.link('graphite',[.7*x,-.6,1.3*z],[1.5*x,-2.86,1.6*z],.12)
      gear.disk('dark',[1.5*x,-2.92,1.6*z],'y',.36,.16)
    }

    const rotor=f.part('rotor')
    rotor.disk('frame',[0,0,0],'y',.42,.6)
    rotor.pad('graphite',[0,-.06,0],6.8,.42,.07,.1,.01,'y')
    rotor.pad('graphite',[0,.08,0],.42,6.8,.07,.1,.01,'y')

    f.part('turret').disk('mid',[0,0,0],'y',.48,.5)
    const gun=f.part('gun')
    gun.pad('armor',[0,0,.05],.94,.44,.8)
    for(const x of [.25,-.25])gun.link('dark',[x,0,.3],[x,0,1.7],.08)

    const eye=f.part('eye')
    eye.disk('frame',[0,.23,0],'y',.4,.9)
    eye.link('nickel',[0,-.08,.2],[0,-.08,.8],.15)
    eye.disk('signal',[0,-.08,.82],'z',.11,.08)

    for(const side of ['L','R']){
      const rack=f.part('rack.'+side)
      rack.pad('mid',[0,0,0],.76,.72,2.2)
      for(const y of [.17,-.17])rack.disk('amber',[.1,y,1.1],'z',.13,.12)
      for(const end of ['F','B']){
        const pod=f.part('pod.'+end+side)
        pod.disk('armor',[0,0,0],'y',.62,1.3,.08)
        pod.disk('dark',[0,.62,0],'y',.48,.2)
        pod.disk('bronze',[0,-.7,0],'y',.46,.24)
      }
    }
  },

  mounts:{
    gunL:{part:'gun',at:[.25,0,1.7]},
    gunR:{part:'gun',at:[-.25,0,1.7]},
    eye:{part:'eye',at:[0,-.08,.86]},
    ...both(side=>({['rack'+side]:{part:'rack.'+side,at:[.1,0,1.1]}}))
  },
  weapons:{
    chin:{name:'Chin guns',kind:'shell',slot:'primary',mount:['gunL','gunR'],damage:6,cooldown:.45,burst:4,gap:.07,speed:140,range:110,heat:5,spread:.006,kick:.06},
    missiles:{name:'Guided missiles',kind:'missile',slot:'secondary',mount:['rackL','rackR'],damage:16,cooldown:5.5,burst:4,gap:.16,speed:40,range:120,homing:2.6,splash:2,heat:24},
    stun:{name:'Stun beam',kind:'beam',slot:'special',mount:'eye',damage:4,cooldown:7,range:70,stun:1.1,heat:18}
  },
  zones:{
    core:{hp:260,vital:true,armor:{top:1.2,rear:1.2},parts:['hull','gear']},
    rotor:{hp:90,sheds:true,parts:['rotor'],lost:{speed:.75}},
    chin:{hp:90,sheds:true,parts:['turret','gun'],weapons:['chin']},
    eye:{hp:70,sheds:true,parts:['eye'],weapons:['stun']},
    racks:{hp:110,sheds:true,parts:['rack.L','rack.R'],weapons:['missiles']},
    ...corners(id=>({['pod'+id]:{hp:90,sheds:true,parts:['pod.'+id],lost:{speed:.8,turn:.8}}}))
  },
  hit:[
    {zone:'core',part:'hull',box:[[0,0,-.1],[2.1,1.9,3]]},
    {zone:'core',part:'hull',box:[[0,.05,2.15],[1.6,1.5,1.7]]},
    {zone:'core',part:'hull',box:[[0,.25,-2.4],[1.3,1.2,1.6]]},
    {zone:'core',part:'hull',box:[[0,1.2,-2.9],[.2,1,.9]]},
    {zone:'core',part:'hull',capsule:[[0,.9,0],[0,2.4,0]],r:.2},
    ...[2.1,-2.1].map(z=>({zone:'core',part:'hull',capsule:[[-2.6,.2,z],[2.6,.2,z]],r:.18})),
    ...[1,-1].flatMap(x=>[1,-1].map(z=>({zone:'core',part:'gear',capsule:[[.7*x,-.6,1.3*z],[1.5*x,-2.8,1.6*z]],r:.2}))),
    {zone:'rotor',part:'rotor',box:[[0,-.06,0],[6.8,.2,.42]]},
    {zone:'rotor',part:'rotor',box:[[0,.08,0],[.42,.2,6.8]]},
    {zone:'rotor',part:'rotor',capsule:[[0,-.05,0],[0,.05,0]],r:.42},
    {zone:'chin',part:'turret',box:[[0,0,0],[.9,.5,.9]]},
    {zone:'chin',part:'gun',box:[[0,0,.05],[.94,.44,.8]]},
    {zone:'chin',part:'gun',box:[[0,0,1.05],[.7,.2,1.3]]},
    {zone:'eye',part:'eye',box:[[0,.23,0],[.76,.9,.76]]},
    {zone:'eye',part:'eye',capsule:[[0,-.08,.2],[0,-.08,.7]],r:.16},
    ...['L','R'].map(side=>({zone:'racks',part:'rack.'+side,box:[[0,0,0],[.76,.72,2.3]]})),
    ...['FL','FR','BL','BR'].map(id=>({zone:'pod'+id,part:'pod.'+id,capsule:[[0,.12,0],[0,-.22,0]],r:.62}))
  ],
  jets:['FL','FR','BL','BR'].map(id=>({part:'pod.'+id,at:[0,-.8,0],dir:[0,-1,0],radius:.4,length:3})),
  signals:{
    bob:s=>s.idle*s.air,
    nose:s=>(.16*s.thrust+.1*s.surge)*s.air,
    list:s=>-(.08*s.strafe+.1*s.slew+.1*s.bank)*s.air
  },

  chassis:{kind:'hover',radius:3.7,mass:.45,walk:9,boost:21,strafe:.85,boostStrafe:.9,turn:1.5,grip:5,accel:2.2,boostAccel:2.6,cruise:9,climb:6}
})
