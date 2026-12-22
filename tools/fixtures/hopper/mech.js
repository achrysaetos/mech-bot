import {MathUtils} from 'three'
import {defineMech} from '../../../src/mech/blueprint.js'
import {quat, forward, wrap} from '../../../src/mech/drive.js'
import {limb, bendLimb} from '../../../src/mech/legs.js'

const {lerp,smoothstep}=MathUtils,PI=Math.PI
const hip=[0,4.3,-.1],knee=[0,2.5,1],ankle=[0,.7,0]
// Turns local y to run up the bone from a to b.
const along=(a,b)=>[Math.atan2(b[2]-a[2],b[1]-a[1]),0,0]

// Springs off one foot. The body passes over the foot while it is down and carries it while it is up.
// A crouch starts at the landing speed and ends at the take-off speed, so the body never jerks.
class Hop{
  constructor(drive){
    const {mech}=drive
    this.drive=drive;this.leg=limb(mech,mech.chassis.legs[0])
    this.legs=[this.leg];this.driven=this.leg.spec.joints
  }
  reset(){
    const {leg,drive}=this
    Object.assign(this,{flight:null,clock:0,hold:0,landed:0,launch:0,leap:false,held:false,tuck:0,squat:0})
    forward(leg.sole.copy(leg.home),drive.yaw).add(drive.pos);leg.footYaw=drive.yaw
  }
  // How far the foot is from its rest position under the body.
  get stray(){
    const {leg,drive}=this
    return forward(leg.sole.clone().sub(drive.pos),-drive.yaw).sub(leg.home)
  }
  // Time on the ground. Shorter at speed, because the foot can only trail so far behind.
  get rest(){
    const {vel,mech:{chassis:{hop}}}=this.drive
    return Math.min(hop.hold,hop.travel/Math.max(1,vel.length()))
  }
  step(dt,free,input){
    const {drive,leg,flight}=this,{vel,yaw,angular,limp}=drive,{gravity,hop}=drive.mech.chassis
    const lead=forward(vel.clone(),-yaw).multiplyScalar(this.rest/2)
    this.leap=limp.jump&&(this.leap||!!input.jump&&!this.held);this.held=!!input.jump
    if(flight){
      const u=Math.min(1,(flight.t+=dt)/flight.time),ease=smoothstep(u,0,1)
      forward(leg.sole.lerpVectors(flight.from,lead,ease).add(leg.home),yaw).add(drive.pos)
      leg.footYaw=yaw+lerp(flight.turn,angular*this.rest/2,ease)
      this.tuck=Math.min(1.1,.14*this.launch)*Math.sin(u*PI)**2;this.squat=flight.squat*(1-ease)
      drive.phase=PI*u
      if(drive.altitude>0)return
      this.flight=null;this.tuck=0;drive.steps++;drive.landed=[{id:leg.id,at:leg.sole}]
      return this.crouch(this.launch,input)
    }
    const u=Math.min(1,(this.clock+=dt)/this.hold)
    this.squat=this.hold*u*(1-u)*((1-u)*this.landed+u*this.launch);drive.phase=PI*(1+u)
    // A shove can carry the body off the foot before the crouch is over.
    const dragged=this.stray.length()>hop.travel*.8
    if(u<1&&!dragged)return
    if(dragged)this.launch||=hop.settle
    if(!this.launch)return this.crouch(0,input)
    drive.vy=this.launch
    this.flight={t:0,squat:this.squat,time:2*this.launch/gravity,from:this.stray,turn:wrap(leg.footYaw-yaw)}
  }
  crouch(landed,input){
    const {drive,leg}=this,{hop,boost}=drive.mech.chassis,hold=input.boost?Math.min(this.rest,hop.travel/boost):this.rest
    const going=drive.vel.length()>.3||Math.abs(drive.angular)>.15
    const off=this.stray.length()+Math.abs(wrap(leg.footYaw-drive.yaw))
    const launch=drive.limp.fallen?0:this.leap?hop.leap:going?lerp(hop.walk,hop.boost,drive.boost):off>.2?hop.settle:0
    Object.assign(this,{landed,launch,hold,clock:landed||launch?0:hold,leap:this.leap&&!launch})
  }
  // Sink further when the foot is too far out for the leg to reach.
  signals(s){
    const {leg}=this,{x,z}=this.stray,room=Math.sqrt(Math.max(.01,(leg.l1+leg.l2-.05)**2-x*x-(z+leg.a.z-leg.h.z)**2))
    s.tuck=this.tuck;s.squat=Math.max(this.squat,leg.h.y-leg.a.y-this.tuck-room)
  }
  pose(s){
    const {drive,leg}=this
    drive.solve('hip',s)
    leg.hip.copy(drive.joints.hip.p);leg.turn=wrap(leg.footYaw-drive.yaw)
    leg.ankle.copy(this.stray).add(leg.a);leg.ankle.y+=s.lift+s.tuck;leg.goal.copy(leg.ankle)
    quat(.4*s.tuck,leg.turn,0,leg.footQ)
    bendLimb(drive,leg)
  }
}

export default defineMech({
  id:'hopper',name:'Hopper',mark:'H1',
  blurb:'One-legged test mech that hops, swings a hammer and drops mines from its tail.',
  height:8,

  joints:{
    base:{at:[0,0,0],move:{y:{lift:1,squat:-1,idle:.02}}},
    hip:{at:hip,parent:'base'},knee:{at:knee,parent:'hip'},ankle:{at:ankle,parent:'knee'},
    hull:{at:[0,4.8,0],parent:'base',turn:{x:{forward:.06,thrust:.12,tuck:-.08,squat:.2},z:{strafe:-.09,bank:-.05}}},
    ring:{at:[0,7,.1],parent:'hull',aim:{mount:'gun',yaw:[-2.6,2.6],rate:3}},
    gun:{at:[0,7.5,.3],parent:'ring',turn:{x:{'recoil.gun':-.06}},aim:{mount:'gun',pitch:[-.6,.5],rate:2.5}},
    arm:{at:[-1.75,6.3,0],parent:'hull',turn:{x:{'strike.hammer':1.1,pace:.1}}},
    tail:{at:[0,5.4,-1.2],parent:'hull',turn:{x:{counter:.3},y:{steer:-.1,strafe:.1}}},
    tip:{at:[0,5.8,-3.1],parent:'tail',turn:{x:{counter:.4},y:{steer:-.1}}}
  },
  // The tail rises as the leg folds up and drops as the body sinks.
  signals:{counter:s=>s.tuck-1.5*s.squat},

  parts:{
    foot:{joint:'ankle'},shin:{joint:'knee',turn:along(ankle,knee)},thigh:{joint:'hip',turn:along(knee,hip)},
    pelvis:{joint:'base',at:hip},hull:{joint:'hull'},turret:{joint:'ring'},gun:{joint:'gun'},
    hammer:{joint:'arm',turn:[.3,0,0]},tail:{joint:'tail'},weight:{joint:'tip'}
  },
  build(f){
    const [foot,shin,thigh,pelvis]=['foot','shin','thigh','pelvis'].map(n=>f.part(n))
    const [hull,turret,gun,hammer,tail,weight]=['hull','turret','gun','hammer','tail','weight'].map(n=>f.part(n))
    foot.pad('armor',[0,-.45,.15],1.8,2.7,.5,.4,.06,'y')
    foot.disk('bronze',[0,0,0],'x',.36,1,.03)
    shin.link('chrome',shin.joint('ankle'),[0,0,0],.2,.02)
    shin.hull('armor','y',[[-1.6,0,.05,.6,.6],[-.9,0,.1,.8,1],[-.2,0,0,.7,.7]],.05)
    shin.disk('bronze',[0,0,0],'x',.36,1.1,.03)
    thigh.hull('armor','y',[[-1.9,0,0,.6,.6],[-.8,0,0,.9,1.1],[0,0,0,.8,.8]],.05)
    thigh.disk('bronze',[0,0,0],'x',.4,1.2,.03)
    pelvis.pad('dark',[0,.35,.05],1.5,1.5,.9,.3,.05,'y')
    hull.hull('armor','y',[[-.35,0,-.1,1.6,1.8],[.6,0,0,2.4,2.9],[1.7,0,0,2.3,2.7],[2.2,0,-.1,1.6,1.8]],.08)
    hull.disk('bronze',[-1.35,1.5,0],'x',.45,.6,.04)
    turret.disk('dark',[0,.05,0],'y',.75,.3,.03)
    turret.hull('armor','y',[[.15,0,.05,1.3,1.5],[.7,0,.1,1.3,1.5],[1,0,0,.9,1]],.05)
    gun.disk('bronze',[0,0,.35],'x',.32,1.45,.03)
    gun.link('frame',[0,0,.2],[0,0,2.4],.17,.02)
    hammer.disk('dark',[0,0,0],'x',.4,.5,.03)
    hammer.link('frame',[0,0,0],[0,0,2],.17,.02)
    hammer.hull('armor','y',[[-.8,0,2.2,.8,.8],[.8,0,2.2,.8,.8]],.08)
    tail.link('frame',[0,-.1,.4],tail.joint('tip'),.24,.03)
    weight.pad('armor',[0,0,-.3],1.1,1,1.3,.25,.08)
    weight.disk('bronze',[0,-.55,-.3],'y',.35,.3,.03)
  },

  mounts:{
    gun:{part:'gun',at:[0,0,2.4]},
    hammer:{part:'hammer',at:[0,0,2.6]},
    chute:{part:'weight',at:[0,-.7,-.3],dir:[0,-1,0]}
  },
  weapons:{
    gun:{name:'Turret gun',kind:'shell',slot:'primary',mount:'gun',damage:16,cooldown:.7,speed:110,range:90,heat:7,spread:.006},
    hammer:{name:'Hammer',kind:'melee',slot:'secondary',mount:'hammer',damage:70,cooldown:.8,reach:1.4,windup:.35,active:.18,recover:.4,radius:.5,shove:2,stun:.25,heat:12},
    mines:{name:'Mine layer',kind:'mine',slot:'special',mount:'chute',damage:45,cooldown:2.5,trigger:2.5,life:25,arm:.8,heat:14}
  },
  zones:{
    core:{hp:300,vital:true,armor:{front:.8,rear:1.3},parts:['hull','pelvis']},
    turret:{hp:110,sheds:true,weapons:['gun'],parts:['turret','gun']},
    hammer:{hp:130,sheds:true,weapons:['hammer'],parts:['hammer']},
    tail:{hp:100,sheds:true,weapons:['mines'],parts:['tail','weight'],lost:{turn:.6}},
    leg:{hp:230,parts:['thigh','shin','foot'],lost:{speed:.4,turn:.6,jump:false}}
  },
  hit:[
    {zone:'core',part:'hull',box:[[0,.95,0],[2.3,2.5,2.7]]},
    {zone:'core',part:'pelvis',box:[[0,.3,.05],[1.5,1,1.5]]},
    {zone:'turret',part:'turret',box:[[0,.5,.05],[1.3,1,1.5]]},
    {zone:'turret',part:'gun',capsule:[[0,0,.6],[0,0,2.2]],r:.2},
    {zone:'hammer',part:'hammer',capsule:[[0,0,0],[0,0,1.8]],r:.3},
    {zone:'hammer',part:'hammer',box:[[0,0,2.2],[.8,1.6,.8]]},
    {zone:'tail',part:'tail',capsule:[[0,0,0],[0,.4,-1.7]],r:.28},
    {zone:'tail',part:'weight',box:[[0,-.1,-.3],[1.1,1.2,1.3]]},
    {zone:'leg',part:'thigh',capsule:[[0,-1.7,0],[0,-.2,0]],r:.45},
    {zone:'leg',part:'shin',capsule:[[0,-1.6,.05],[0,0,.05]],r:.42},
    {zone:'leg',part:'foot',box:[[0,-.35,.15],[1.8,.7,2.7]]}
  ],

  chassis:{
    kind:'custom',mover:Hop,signals:['tuck','squat'],radius:1.6,mass:.55,
    walk:5,boost:14,strafe:.7,boostStrafe:.8,turn:1.7,
    legs:[{id:'M',joints:['hip','knee','ankle']}],
    // Take-off speeds in m/s, longest time on the ground in seconds, and how far the body may pass over the foot.
    hop:{walk:4,boost:6,leap:10,settle:2.4,hold:.3,travel:2.2}
  }
})
