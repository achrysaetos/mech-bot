import {Vector3, Quaternion, Euler, MathUtils} from 'three'
import {Legs} from './legs.js'
import {haul} from './chain.js'
import {Brace} from './brace.js'
import {servo} from './servo.js'
import {Rig} from './rig.js'
import {stack} from './layers.js'
import {reach} from './reach.js'
import {SOUND} from './works.js'
import {hale} from './limp.js'

const {clamp,damp,smoothstep}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI,Y=vector(0,1,0)
const mix=(a,b,u)=>a+(b-a)*u
const angles=new Euler(),spare=new Quaternion(),arm=vector(),local=vector(),spot=vector(),inverse=new Quaternion()
// A signal that is a function is read only when its joint is placed. The joints above it are then in their place.
const level=(s,name)=>{const v=s[name]??0;return typeof v==='function'?v():v}
export const quat=(x=0,y=0,z=0,out=new Quaternion(),order='YXZ')=>out.setFromEuler(angles.set(x,y,z,order))
// Turn a vector round the vertical axis.
export const turned=(p,a)=>p.applyAxisAngle(Y,a)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
// Raise a line of fire so that a falling shot reaches its end: the flatter of the two arcs, or
// the higher one with `lob`. Beyond its range the shot leaves at 45 degrees.
export function loft(want,{speed,drop,lob}){
  const flat=Math.hypot(want.x,want.z)||1e-6,v2=speed**2,root=v2*v2-drop*(drop*flat*flat+2*want.y*v2)
  want.y=flat*(root>0?(v2+(lob?1:-1)*Math.sqrt(root))/(drop*flat):1)
  return want
}
export const TIMESTEP=1/120, LIMIT=79
// How many steps each picture gets. A screen shows its pictures evenly, but the browser rounds the time it gives for them. A
// plain count hands 1 or 3 steps to a picture that is worth 2, and everything shivers. So a picture gets the steps that its own
// time is closest to, until the count is off by most of a step. After a pause it makes up a tenth of a second at most.
export function ticker(){
  let owed=0
  return dt=>{
    const own=dt/TIMESTEP
    owed=Math.min(12,owed+own)
    let steps=Math.round(own)
    if(Math.abs(owed-steps)>.75)steps=Math.max(0,Math.round(owed))
    owed-=steps
    return steps
  }
}
// How fast a shove dies away, per second. A push of SKID m/s moves a mech one metre.
export const SKID=9
// Radians a second that a mech with thrust on one side only is turned by, and radians that it drifts off its course.
const VEER=.3,DRIFT=.14

// Movement and posture of one mech. No scene, no browser: step() moves it, pose() solves every
// joint, and a view or a battle reads the result.
//   pos, yaw        where the mech stands in the world
//   joints[name]    {p,q} of each joint in the model frame, which sits at pos and faces yaw
//   cues            recoil., strike., raise. and spun.<weapon> levels, written by the battle
//   steps, landed   footfalls so far, and {id,at} of the feet that came down in this step
//   marks           moments of a motion that were reached and not yet reported, for sound, dust and camera
//   stand           the stance it takes and how it rocks under its own guns, see brace.js
//   vent, heat      how far the heat vents are open and how hot it is, 0 to 1, written by the battle
//   hold            {mount of a weapon that is gone: mount of the one that took its place, or null for an empty hand}, for aimed arms
//   point           {mount: world position} where an aimed arm points instead of at the target
//   limp            speed and turn factors, jump permission and `fallen`, for damaged mechs
//   strain          what worn machinery costs it, and in `k` how far each piece is gone. SOUND in works.js has the fields,
//                   combat/wear.js the numbers
//   ails            the same as the body feels it: eased, and as places for the feet, see limp.js
//   worn            how much of its core is gone, written by the battle
export class Drive{
  // `layers` are extra ones for this drive alone, on top of the usual stack.
  constructor(mech,{layers=[]}={}){
    this.mech=mech;this.limit=LIMIT;this.strain=SOUND;this.ails=hale();this.hold={};this.point={}
    this.joints=Object.fromEntries(Object.keys(mech.joints).map(n=>[n,{p:vector(),q:new Quaternion()}]))
    this.aimed=Object.values(mech.joints).filter(j=>j.aim).map(j=>({joint:j,yaw:0,pitch:0}))
    this.offsets=Object.fromEntries(this.aimed.map(a=>[a.joint.name,a]))
    this.stand=new Brace(this)
    // Seconds stretch with the cube root of the weight, metres with the height of the hips.
    this.tempo=Math.cbrt(mech.chassis.mass||1);this.size=(mech.joints['hip.L']?.at[1]||5.498)/5.498
    this.rig=new Rig(this)
    this.still=Object.fromEntries(Object.keys(mech.joints).map(n=>[n,{p:vector(),q:new Quaternion()}]))
    const arms=['L','R'].filter(side=>['shoulder','elbow','wrist'].every(n=>mech.joints[n+'.'+side]))
    this.limbs=Object.fromEntries(arms.flatMap(side=>{
      const [s,e,w]=['shoulder','elbow','wrist'].map(n=>vector(...mech.joints[n+'.'+side].at)),arm={side,s,e,w,upper:new Quaternion(),lower:new Quaternion()}
      return [['shoulder.'+side,arm],['elbow.'+side,arm],['wrist.'+side,arm]]
    }))
    this.walker=mech.chassis.legs?new Legs(this):null
    this.legs=this.walker?.legs||[]
    // The gait places the leg joints. Whatever hangs from one of those comes after it.
    const own=this.own=new Set(this.legs.flatMap(l=>l.spec.joints)),below=new Set(own)
    for(const n of mech.order){
      const {parent,follow,look}=mech.joints[n]
      if(below.has(parent)||below.has(follow?.joint)||below.has(look)||below.has(mech.joints[look]?.parent))below.add(n)
    }
    const alone=mech.order.filter(n=>!own.has(n)&&!mech.joints[n].chain)
    this.early=alone.filter(n=>!below.has(n));this.late=alone.filter(n=>below.has(n))
    this.layers=stack(layers).map(make=>make(this))
    this.reset()
  }
  reset({at=[0,0],yaw=0}={}){
    const {mech}=this
    Object.assign(this,{time:0,power:1,tick:0,pos:vector(at[0],0,at[1]),vel:vector(),want:vector(),push:vector(),skid:SKID,steering:0,carve:0,tread:0,yaw,angular:0,move:0,marks:[],ails:hale(),worn:0,staggered:0,fallen:0,
      boost:0,fly:0,altitude:0,vy:0,load:0,impact:0,jet:0,vent:0,heat:0,phase:0,prelaunch:0,latched:false,
      forward:0,strafe:0,slide:0,rise:0,surge:0,slew:0,aiming:0,down:0,wall:false,steps:0,landed:[],
      cues:Object.fromEntries(Object.keys(mech.weapons).flatMap(w=>['recoil.','strike.','raise.'].map(c=>[c+w,0]))),limp:{speed:1,turn:1,jump:true,fallen:false}})
    for(const a of this.aimed)Object.assign(a,{yaw:0,pitch:0,vy:0,vp:0,goal:null,lost:Infinity})
    this.stand.reset()
    this.walker?.reset()
    for(const l of this.layers)l.reset?.()
    this.pose()
  }
  // Height of the floor under it, 0 but for a mech on a lift.
  get deck(){return this.pos.y}
  set deck(height){this.pos.y=height}
  // Move it at a cut in the picture. Its clocks run on, and nothing swings or steps because of the jump.
  place({at,yaw=this.yaw,altitude=0,vy=0,deck=this.deck}){
    this.pos.set(at[0],deck,at.at(-1));this.yaw=yaw;Object.assign(this,{altitude,vy,angular:0,impact:0,tread:0,surge:0,slew:0,prelaunch:0,load:0})
    for(const v of [this.vel,this.push,this.want])v.set(0,0,0)
    this.walker?.reset()
    for(const l of this.layers)l.settle?.()
    this.pose()
  }
  // What happens to this mech in the battle, for the layers.
  hear(e){for(const l of this.layers)l.hear?.(e)}
  // A moment of a motion: a knee on the floor, a hand on a gun. The battle reports it as `motion`.
  mark(name,detail={}){this.marks.push({mark:name,...detail})}
  // Whether it can push off from the ground.
  get footing(){return this.limp.jump&&this.strain.leap>.4&&this.altitude<=0&&!this.prelaunch}
  get brace(){return this.stand.eased}
  get bite(){return this.stand.bite}
  // How well its feet push, as a share. A stance can take that away, but never all of it: others divide by this.
  get purchase(){const {spec,eased}=this.stand,sole=mix(this.strain.grip,1,this.boost);return spec?Math.max(1e-6,sole*mix(1,spec.stop,eased)):sole}
  // How far it travels in the next h seconds, if the pilot keeps asking for the same.
  coast(h,out=vector()){
    const {thrust=Infinity,accel}=this.mech.chassis,{purchase}=this
    out.copy(this.want).sub(this.vel)
    const change=out.length(),time=change/purchase/Math.min(thrust,Math.max(1e-6,change*accel))
    return turned(out.multiplyScalar(h<time?h*h/(2*time):h-time/2).addScaledVector(this.vel,h),this.angular*h/2)
  }
  step(input){
    const dt=TIMESTEP,c=this.mech.chassis,{limp,stand,strain}=this
    input=stand.ask(input,dt)
    this.power=damp(this.power,limp.fallen?0:1,1.5,dt)
    this.time+=dt*this.power;this.tick++;this.landed=[]
    if(this.marks.length>32)this.marks.length=0
    this.down=damp(this.down,limp.fallen?1:0,3,dt)
    // Guns that a fall has in its hands follow nothing, or they would swing out as far as they go once it lets go.
    this.servo(this.reactions?.holds?null:input.aim||null,dt)
    const turn=input.steer||0,side=c.strafe?input.side||0:0
    const fw=input.forward||(input.boost&&!side?1:0)
    this.angular=damp(this.angular,(turn*c.turn*mix(strain.turn,1,this.boost)+VEER*strain.veer*this.boost)*limp.turn,c.grip,dt)
    this.yaw+=this.angular*dt
    this.boost=damp(this.boost,input.boost?1:0,input.boost?9:7,dt)
    const speed=mix(c.walk*strain.speed,c.boost*strain.boost,this.boost)*limp.speed
    const v=turned(vector(side*mix(c.strafe,c.boostStrafe,this.boost),0,fw),this.yaw+DRIFT*strain.veer*this.boost).multiplyScalar(speed/Math.max(1,Math.hypot(fw,side)))
    const before=turned(this.vel.clone(),-this.yaw)
    this.want.copy(v);this.skid=stand.bite>0&&!stand.broken?60:SKID;this.steering=clamp(this.angular/c.turn,-1,1)
    if(!stand.level||!stand.spec.move?.(this,dt,{want:v,level:stand.eased})){
      // A heavy body gains and sheds speed no faster than its legs or its thrusters can push it.
      const {thrust=Infinity,boostThrust=Infinity,brake=Infinity}=c,grip=this.purchase
      const most=(input.boost?boostThrust:this.vel.length()>1.15*c.walk?brake:thrust)*grip
      this.vel.add(v.sub(this.vel).multiplyScalar(1-Math.exp(-dt*(input.boost?c.boostAccel:c.accel)*grip)).clampLength(0,most*dt))
    }
    // How far the body leans into the curve. It takes a moment, however fast the curve begins.
    this.carve=damp(this.carve,this.steering,9,dt)
    // A shove that makes it stumble is walked off, from the first tick on.
    this.pos.addScaledVector(this.vel,dt).addScaledVector(this.push,this.reactions?.asked?0:dt)
    this.push.multiplyScalar(Math.exp(-dt*this.skid))
    const out=Math.hypot(this.pos.x,this.pos.z)
    this.wall=out>=this.limit
    if(this.wall){
      const n=vector(this.pos.x/out,0,this.pos.z/out)
      this.pos.set(n.x*this.limit,this.deck,n.z*this.limit)
      this.vel.addScaledVector(n,-Math.max(0,n.dot(this.vel)))
    }
    const {jump}=c
    if(!input.jump)this.latched=false
    if(jump&&input.jump&&this.footing&&!this.latched&&this.impact<.35){this.prelaunch=jump.windup;this.latched=true}
    if(this.prelaunch>0){
      this.prelaunch=Math.max(0,this.prelaunch-dt)
      if(!this.prelaunch)this.vy=jump.speed*Math.sqrt(strain.leap)
    }
    this.load=this.prelaunch?Math.sin((1-this.prelaunch/jump.windup)*PI*.5):damp(this.load,0,22,dt)
    this.impact=damp(this.impact,0,c.heave??8.5,dt)
    this.tread=damp(this.tread,0,(c.heave??8.5)*.8,dt)
    if(this.vy!==0||this.altitude>0){
      this.altitude+=this.vy*dt-c.gravity*.5*dt*dt;this.vy-=c.gravity*dt
      if(this.altitude<=0){this.altitude=this.vy=0;this.impact=1}
    }
    this.fly=damp(this.fly,smoothstep(this.altitude,0,.98),this.vy>0?12:26,dt)
    this.rise=damp(this.rise,clamp(this.vy/7,-1,1),18,dt)
    this.jet=damp(this.jet,Math.max(this.boost,this.vy>.5?1:this.altitude>0?.24:0),12,dt)
    const now=turned(this.vel.clone(),-this.yaw)
    // Limited per step, so that running into a wall does not flip the pose.
    this.forward+=clamp(clamp(now.z/c.walk,-1,1)-this.forward,-18*dt,18*dt)
    this.strafe+=clamp((c.strafe?clamp(now.x/(c.walk*c.strafe),-1,1):0)-this.strafe,-18*dt,18*dt)
    const full=c.thrust??c.walk*c.accel
    this.surge=damp(this.surge,clamp((now.z-before.z)/dt/full,-1,1),c.sway??8,dt)
    this.slew=damp(this.slew,clamp((now.x-before.x)/dt/full,-1,1),c.sway??8,dt)
    const pace=this.vel.length(),rate=pace+Math.abs(this.angular)*(c.gait?.stance||c.radius)*.953
    // Feet leave the ground in the air, on thrusters and when shoved. They land again once the
    // stride has faded and the speed is one the gait can follow.
    const skate=c.hover>0?this.boost>.135||pace>c.gait?.glide*c.walk:pace>1.1*c.boost
    const free=this.walker&&!stand.locked&&(this.altitude>.017||skate||this.push.length()>1||this.walker.gliding&&this.move>.1)
    // Off the thrusters and still too fast to walk: it digs its feet in.
    this.slide=damp(this.slide,this.walker&&!input.boost&&skate&&this.boost<.5&&this.altitude<=0?1:0,this.slide<.5?11:7,dt)
    this.move=damp(this.move,free?0:clamp(rate/c.full,0,1),9,dt)
    this.walker?.step(dt,free)
    if(this.landed.length)this.tread=1
    for(const l of this.layers)l.step?.(dt,input)
  }
  // Turn the aimed joints until their mounts point at a world position, or home without one.
  servo(target,dt){servo(this,target,dt)}
  signals(){
    const {phase,move,fly,forward:fw,impact,altitude,mech,stand,tread}=this
    // The thrusters come on and go off at once. The body needs a moment to follow.
    const boost=smoothstep(this.boost,0,1)
    const swing=Math.cos(phase)*move,pace=swing*fw
    const s={time:this.time,move,boost,fly,air:fly*smoothstep(altitude,0,.5),rise:fly*this.rise,apex:fly*(1-Math.abs(this.rise)),veer:boost*this.strafe,slide:this.slide,lift:altitude+boost*mech.chassis.hover,
      forward:fw,strafe:this.strafe,steer:this.angular,bank:this.angular*fw,surge:this.surge,slew:this.slew,
      stride:move*fw,thrust:boost*fw,haul:boost*this.surge,swing,step:Math.sin(phase)**2*move,sway:Math.sin(phase)*move,
      pace,paceAbs:Math.abs(pace),idle:Math.sin(this.time*PI*.5),load:this.load,land:4*impact*(1-impact),
      jet:this.jet,aiming:this.aiming,down:this.down,brace:stand.eased,bite:stand.bite,kickX:stand.kick.x,kickZ:stand.kick.z,
      tread:4*tread*(1-tread),carve:this.carve,drift:clamp(turned(arm.copy(this.vel),-this.yaw).x/mech.chassis.walk,-1,1),vent:this.vent,heat:this.heat,...this.cues}
    for(const [name,read] of Object.entries(mech.signals))s[name]=read(s,this)
    return s
  }
  // Where a joint sits: its parent's pose and its own move table.
  seat(j,s,out){
    const {rig}=this,{keep}=rig.slots[j.name]
    out.fromArray(j.at)
    // The height of a jump always counts.
    for(const [axis,signal,gain] of j.move)out.setComponent(axis,out.getComponent(axis)+(signal==='lift'?gain:gain*keep)*level(s,signal))
    rig.shift(j.name,out)
    if(!j.parent)return out
    const parent=this.joints[j.parent]
    return out.sub(arm.fromArray(this.mech.joints[j.parent].at)).applyQuaternion(parent.q).add(parent.p)
  }
  solve(name,s){
    const {joints}=this.mech,j=joints[name],out=this.joints[name],parent=j.parent&&this.joints[j.parent]
    this.seat(j,s,out.p)
    out.calm=null
    if(j.follow){out.q.copy(parent.q).slerp(this.joints[j.follow.joint].q,j.follow.by);return}
    if(j.look){
      // Keep pointing at the other joint: a ram's barrel and its rod look at each other's end.
      const to=(this.own.has(j.look)?local.copy(this.joints[j.look].p):this.seat(joints[j.look],s,local)).sub(out.p).normalize()
      const from=arm.fromArray(joints[j.look].at).sub(spot.fromArray(j.at)).applyQuaternion(parent.q).normalize()
      out.q.setFromUnitVectors(from,to).multiply(parent.q)
      return
    }
    const sum=[0,0,0],offset=this.offsets[name]
    for(const [axis,signal,gain] of j.turn)sum[axis]+=gain*level(s,signal)
    quat(...sum,out.q)
    const limb=this.limbs[name]
    if(j.spin)out.q.multiply(spare.setFromAxisAngle(arm.fromArray(j.spin.axis),j.spin.by.reduce((a,[signal,gain])=>a+gain*(s[signal]??0),0)))
    this.rig.finish(name,out.q,offset&&quat(offset.pitch,offset.yaw,0,spare,j.aim.lobs?'XYZ':'YXZ'))
    this.steady(name,out,parent)
    if(parent)out.q.premultiply(parent.q)
    else{
      if(out.calm)this.rig.seatRoot(out.calm)
      this.rig.seatRoot(out)
    }
    if(limb)this.grasp(name,limb,out,parent)
  }
  pose(){
    const s=this.levels=this.signals(),{rig}=this
    rig.write(this.layers,s)
    this.settle(s)
    if(rig.grounded){
      // Lift the whole body out of the floor, which bends the legs less. The steel reaches up to 2 mm past the
      // points that stand for it.
      const deep=rig.sunk+.002,soft=rig.cushion,sunk=soft>.001?soft*Math.log(1+Math.exp(Math.min(40,deep/soft))):deep
      if(sunk>.001){this.heave(sunk);this.settle(s)}
    }
    if(rig.knee.part){
      const {part,w}=rig.knee,high=rig.above(part),to=Math.max(0,high)*(1-w)
      // The knee does not follow the hips one to one, so each try learns from the one before.
      let gap=high-to,slope=1
      for(let i=0;i<4&&Math.abs(gap)>.0003;i++){
        const up=clamp(-gap/slope,-.5,.5),was=gap
        this.heave(up);this.settle(s);gap=rig.above(part)-to
        slope=clamp((gap-was)/up,.4,2.5)
      }
    }
    for(const l of this.layers)l.solved?.()
  }
  heave(up){const {rig}=this;rig.slots[this.mech.root].y+=up;rig.body.at.y+=up}
  settle(s){
    for(const n of this.early)this.solve(n,s)
    this.walker?.pose(s)
    for(const n of this.late)this.solve(n,s)
    for(const c of this.mech.chains)haul(c,this,s)
  }
  // A second pose without the kick of the guns, for the joints that carry one. The aim is measured on it,
  // or it would pull the barrel back down while the shot still throws it up.
  steady(name,out,parent){
    const {kicked,kick}=this.rig.slots[name],calm=parent?.calm
    out.calm=null
    if(!kicked&&!calm)return
    const still=this.still[name]
    still.q.copy(out.q);still.p.copy(out.p)
    if(parent){
      const from=calm||parent
      still.p.sub(parent.p).applyQuaternion(spare.copy(from.q).multiply(inverse.copy(parent.q).invert())).add(from.p)
      still.q.premultiply(from.q)
    }
    out.calm=still
    if(kicked)out.q.premultiply(kick)
  }
  // Bring the wrist to where a layer wants the hand.
  grasp(name,limb,out,parent){
    const goal=this.rig.goals.hand[limb.side]
    if(!goal.w)return
    if(name.startsWith('shoulder')){
      reach(limb,out.p,parent.q,goal.at,goal.bends?goal.bend:null,limb.upper,limb.lower)
      out.q.slerp(limb.upper,goal.w)
    }else if(name.startsWith('elbow'))out.q.slerp(goal.fores?limb.lower.slerp(goal.fore,goal.fores):limb.lower,goal.w)
    else if(goal.aims)out.q.slerp(goal.q,goal.w*goal.aims)
  }
  // How fast a joint moves through the world, in m/s, from the last two poses.
  jointVelocity(name,out=vector()){return this.tracker?.velocity(name,out)??out.copy(this.vel)}
  // World position of a point that is given in the rest pose and rides on a joint.
  // With `calm`, where it would be without the kick of the guns.
  locate(joint,rest,out=vector(),calm=false){
    const {p,q}=calm&&this.joints[joint].calm||this.joints[joint]
    return turned(out.fromArray(rest).sub(arm.fromArray(this.mech.joints[joint].at)).applyQuaternion(q).add(p),this.yaw).add(this.pos)
  }
  heading(joint,dir,out=vector(),calm=false){
    return turned(out.fromArray(dir).applyQuaternion((calm&&this.joints[joint].calm||this.joints[joint]).q),this.yaw)
  }
  muzzle(mount,calm=false){
    const m=this.mech.mounts[mount]
    return {at:this.locate(m.joint,m.at,vector(),calm),dir:this.heading(m.joint,m.dir,vector(),calm)}
  }
  // Where a shot leaves and the line it is aimed along. The gun may be thrown off that line by its own kick,
  // but whoever fires it knows its swing and waits for the middle of it.
  bore(mount){return {at:this.muzzle(mount).at,dir:this.muzzle(mount,true).dir}}
  get status(){
    return this.wall?'Limit':this.prelaunch?'Lift':this.altitude>.01?'Airborne':this.impact>.23?'Landing':this.boost>.18?'Boost':this.vel.length()>.35?'Walk':Math.abs(this.angular)>.08?'Turn':'Idle'
  }
}
