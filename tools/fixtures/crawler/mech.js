import {defineMech, both} from '../../../src/mech/blueprint.js'
import {belt} from '../../../src/mech/belt.js'
import {PI} from '../../../src/mech/forge.js'

const track=4.4, tyre=.6, line=.66
// Height and distance ahead of each axle: sprocket, idler, then the road wheels from the front.
const axles=[[1.5,-3.3],[1.5,3.3],[.78,2.3],[.78,.77],[.78,-.77],[.78,-2.3]]
const belts=both((side,s)=>({[side]:belt({side,parent:'base',x:s*track/2,wheels:axles.map(a=>[...a,line]),links:48})}))
const wheels=side=>axles.map((_,i)=>'wheel.'+side+'.'+i)

export default defineMech({
  id:'crawler',
  name:'Crawler',
  mark:'C1',
  blurb:'Tracked siege gun with an incendiary cannon and a breaching ram.',
  height:5,
  finishes:{armor:[0x6d6a4c,.3,.55],mid:[0x55533f,.4,.5]},

  joints:{
    base:{at:[0,0,0]},
    hull:{at:[0,1.9,0],parent:'base',turn:{x:{surge:-.02,'recoil.cannon':-.02},z:{bank:.015}},move:{y:{idle:.01}}},
    turret:{at:[0,3.3,-.6],parent:'hull',aim:{mount:'cannon',yaw:[-Infinity,Infinity],rate:1.1}},
    gun:{at:[0,4,.6],parent:'turret',aim:{mount:'cannon',pitch:[-1,.16],rate:.8}},
    barrel:{at:[0,4,1.2],parent:'gun',move:{z:{'recoil.cannon':-.55}}},
    ram:{at:[0,1.4,3.1],parent:'base',turn:{x:{boost:.06}}},
    ...both((side,s)=>({
      ...belts[side].joints,
      ...Object.fromEntries(wheels(side).map((name,i)=>[name,{at:[s*track/2,...axles[i]],parent:'base',turn:{x:{['roll'+side]:1/line}}}]))
    }))
  },

  parts:{
    chassis:{joint:'base'},
    hull:{joint:'hull',at:[0,0,0]},
    turret:{joint:'turret'},
    mantlet:{joint:'gun'},
    barrel:{joint:'barrel'},
    ram:{joint:'ram'},
    ...both((side,s)=>({
      ['bogie.'+side]:{joint:'base',at:[s*track/2,0,0],mirror:s<0},
      ...belts[side].parts,
      ...Object.fromEntries(wheels(side).map(name=>[name,{joint:name,mirror:s<0}]))
    }))
  },

  build(f){
    const chassis=f.part('chassis'),hull=f.part('hull'),turret=f.part('turret'),mantlet=f.part('mantlet'),barrel=f.part('barrel'),ram=f.part('ram')
    chassis.hull('frame','z',[[-3.4,0,1.35,2.2,.7],[-2.8,0,1.3,2.9,1.2],[2.8,0,1.3,2.9,1.2],[3.4,0,1.35,2.2,.7]],.03)
    hull.pad('dark',[0,2.1,-.1],2.6,6,1,.3,.03,'y')
    hull.hull('armor','z',[[-3.9,0,2.9,4.6,.7],[-3.3,0,2.88,5.3,.84],[2.5,0,2.88,5.3,.84],[3.9,0,2.6,4.7,.24]],.03)
    hull.pad('mid',[0,3.3,-3.15],2.6,1.1,.24,.15,.03,'y')
    turret.disk('frame',[0,.05,0],'y',1.45,.3,.03)
    turret.hull('armor','y',[[.15,0,-.2,2.9,3],[.8,0,-.2,3.1,3],[1.4,0,-.4,2.2,2]],.03)
    turret.disk('mid',[-.45,1.53,-.6],'y',.45,.34,.03)
    mantlet.link('frame',[-1,0,0],[1,0,0],.42)
    mantlet.pad('mid',[0,0,.45],1.2,.9,.5,.2,.03)
    barrel.link('frame',[0,0,-.8],[0,0,3],.2)
    barrel.link('dark',[0,0,2.6],[0,0,3.4],.3)
    for(const x of [-1.05,1.05])ram.link('frame',[x,0,-.2],[x,0,1.2],.16)
    ram.plate('armor','x',[[1.1,-1],[1.5,-1.05],[1.3,-.3],[1.4,.5],[1.1,.5],[1.02,-.3]],-2.4,2.4,.03)
    ram.hull('nickel','z',[[1.15,0,-.3,1.3,.8],[2.3,0,-.5,.2,.2]],.03)
    for(const side of ['L','R']){
      const bogie=f.part('bogie.'+side),{names,pitch}=belts[side]
      bogie.pad('frame',[-.68,1.2,0],6.2,.5,.24,.1,.03,'x')
      for(const [y,z] of axles)bogie.link('dark',[-.85,y,z],[.4,y,z],.14)
      for(const name of wheels(side)){
        const w=f.part(name)
        w.disk('rubber',[0,0,0],'x',tyre,.66,.03)
        w.disk('mid',[0,0,0],'x',.4,.76,.03)
        for(let k=0;k<5;k++)w.at([0,0,0],[k*PI*2/5,0,0]).pad('dark',[.37,.22,0],.1,.16,.06,.02,.01,'x')
      }
      for(const name of names){
        const l=f.part(name)
        l.pad('graphite',[0,0,0],pitch-.02,.1,1.1,.03,.01,'x')
        l.pad('dark',[0,.08,0],.08,.08,1,.02,.01,'x')
        l.link('nickel',[-.45,0,pitch/2],[.45,0,pitch/2],.035)
      }
    }
  },

  mounts:{
    cannon:{part:'barrel',at:[0,0,3.4]},
    ram:{part:'ram',at:[0,-.5,2.3]}
  },
  weapons:{
    cannon:{name:'Siege cannon',kind:'shell',slot:'primary',mount:'cannon',damage:60,cooldown:2.8,speed:75,range:130,drop:14,heat:30,splash:3,shove:3,kick:.7,leaves:{radius:4,time:5,dps:9,slow:.7}},
    ram:{name:'Breaching ram',kind:'ram',slot:'secondary',mount:'ram',damage:14,cooldown:1.5,min:3,shove:6}
  },
  zones:{
    core:{hp:460,vital:true,armor:{front:.45,side:.9,rear:1.7},parts:['chassis','hull']},
    turret:{hp:240,armor:{front:.6,rear:1.4},weapons:['cannon'],parts:['turret','mantlet','barrel']},
    ram:{hp:200,sheds:true,armor:{front:.5},weapons:['ram'],parts:['ram']},
    ...both(side=>({['track'+side]:{hp:210,lost:{speed:.5,turn:.5},parts:['bogie.'+side,...wheels(side),...belts[side].names]}}))
  },
  hit:[
    {zone:'core',part:'chassis',box:[[0,1.3,0],[2.9,1.2,6.8]]},
    {zone:'core',part:'hull',box:[[0,2.85,-.7],[5.3,.9,6.4]]},
    {zone:'core',part:'hull',box:[[0,2.7,3.2],[5,.7,1.4]]},
    {zone:'turret',part:'turret',box:[[0,.8,-.25],[3,1.5,3]]},
    {zone:'turret',part:'mantlet',box:[[0,0,.3],[2,.9,.9]]},
    {zone:'turret',part:'barrel',capsule:[[0,0,-.6],[0,0,3.1]],r:.3},
    {zone:'ram',part:'ram',box:[[0,-.27,1.25],[4.8,1.6,.5]]},
    {zone:'ram',part:'ram',capsule:[[0,-.35,1.4],[0,-.5,2.2]],r:.25},
    ...['L','R'].map(side=>({zone:'track'+side,part:'bogie.'+side,box:[[0,1.15,0],[1.1,2.3,7.9]]}))
  ],
  jets:[-1,1].map(s=>({part:'hull',at:[s*1.5,2.9,-3.9],radius:.25,length:1.6})),

  chassis:{kind:'rolling',radius:3.8,mass:2.4,walk:4,boost:9,strafe:0,turn:.7,grip:5,accel:3,boostAccel:2.5,track}
})
