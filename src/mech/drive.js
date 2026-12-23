import {Vector3, Quaternion, Euler, MathUtils} from 'three'
import {Legs} from './legs.js'
import {Brace} from './brace.js'

const {clamp,damp,smoothstep}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI,Y=vector(0,1,0)
const mix=(a,b,u)=>a+(b-a)*u
const angles=new Euler(),spare=new Quaternion(),arm=vector(),local=vector(),spot=vector(),inverse=new Quaternion()
export const quat=(x=0,y=0,z=0,out=new Quaternion())=>out.setFromEuler(angles.set(x,y,z,'YXZ'))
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
// How fast a shove dies away, per second. A push of SKID m/s moves a mech one metre.
export const SKID=9

// Movement and posture of one mech. No scene, no browser: step() moves it, pose() solves every
// joint, and a view or a battle reads the result.
//   pos, yaw        where the mech stands in the world
//   joints[name]    {p,q} of each joint in the model frame, which sits at pos and faces yaw
//   cues            recoil., strike., raise. and spun.<weapon> levels, written by the battle
//   steps, landed   footfalls so far, and {id,at} of the feet that came down in this step
//   stand           the stance it takes and how it rocks under its own guns, see brace.js
//   vent, heat      how far the heat vents are open and how hot it is, 0 to 1, written by the battle
//   hold            {mount of a weapon that is gone: mount of the one that took its place}, for aimed arms
//   point           {mount: world position} where an aimed arm points instead of at the target
//   limp            speed and turn factors, jump permission and `fallen`, for damaged mechs
export class Drive{
  constructor(mech){
    this.mech=mech;this.limit=LIMIT;this.hold={};this.point={}
    this.joints=Object.fromEntries(Object.keys(mech.joints).map(n=>[n,{p:vector(),q:new Quaternion()}]))
    this.aimed=Object.values(mech.joints).filter(j=>j.aim).map(j=>({joint:j,yaw:0,pitch:0}))
    this.offsets=Object.fromEntries(this.aimed.map(a=>[a.joint.name,a]))
    this.stand=new Brace(this)
    this.walker=mech.chassis.legs?new Legs(this):null
    this.legs=this.walker?.legs||[]
    // The gait places the leg joints. Whatever hangs from one of those comes after it.
    const own=this.own=new Set(this.legs.flatMap(l=>l.spec.joints)),below=new Set(own)
    for(const n of mech.order){
      const {parent,follow,look}=mech.joints[n]
      if(below.has(parent)||below.has(follow?.joint)||below.has(look)||below.has(mech.joints[look]?.parent))below.add(n)
    }
    this.early=mech.order.filter(n=>!below.has(n)&&!own.has(n));this.late=mech.order.filter(n=>below.has(n)&&!own.has(n))
    this.reset()
  }
  reset({at=[0,0],yaw=0}={}){
    const {mech}=this
    Object.assign(this,{time:0,power:1,tick:0,pos:vector(at[0],0,at[1]),vel:vector(),want:vector(),push:vector(),skid:SKID,steering:0,tread:0,yaw,angular:0,move:0,
      boost:0,fly:0,altitude:0,vy:0,load:0,impact:0,jet:0,vent:0,heat:0,phase:0,prelaunch:0,latched:false,
      forward:0,strafe:0,surge:0,slew:0,aiming:0,down:0,wall:false,steps:0,landed:[],
      cues:Object.fromEntries(Object.keys(mech.weapons).flatMap(w=>['recoil.','strike.','raise.'].map(c=>[c+w,0]))),limp:{speed:1,turn:1,jump:true,fallen:false}})
    for(const a of this.aimed)a.yaw=a.pitch=0
    this.stand.reset()
    this.walker?.reset()
    this.pose()
  }
  // Whether it can push off from the ground.
  get footing(){return this.limp.jump&&this.altitude<=0&&!this.prelaunch}
  get brace(){return this.stand.eased}
  get bite(){return this.stand.bite}
  // How well its feet push, as a share. A stance can take some of that away.
  get purchase(){const {spec,eased}=this.stand;return spec?mix(1,spec.stop,eased):1}
  // How far it travels in the next h seconds, if the pilot keeps asking for the same.
  coast(h,out=vector()){
    const {thrust=Infinity,accel}=this.mech.chassis,{purchase}=this
    out.copy(this.want).sub(this.vel)
    const change=out.length(),time=change/purchase/Math.min(thrust,Math.max(1e-6,change*accel))
    return turned(out.multiplyScalar(h<time?h*h/(2*time):h-time/2).addScaledVector(this.vel,h),this.angular*h/2)
  }
  step(input){
    const dt=TIMESTEP,c=this.mech.chassis,{limp,stand}=this
    input=stand.ask(input,dt)
    this.power=damp(this.power,limp.fallen?0:1,1.5,dt)
    this.time+=dt*this.power;this.tick++;this.landed=[]
    this.down=damp(this.down,limp.fallen?1:0,3,dt)
    this.servo(input.aim||null,dt)
    const turn=input.steer||0,side=c.strafe?input.side||0:0
    const fw=input.forward||(input.boost&&!side?1:0)
    this.angular=damp(this.angular,turn*c.turn*limp.turn,c.grip,dt)
    this.yaw+=this.angular*dt
    this.boost=damp(this.boost,input.boost?1:0,input.boost?9:7,dt)
    const speed=mix(c.walk,c.boost,this.boost)*limp.speed
    const v=turned(vector(side*mix(c.strafe,c.boostStrafe,this.boost),0,fw),this.yaw).multiplyScalar(speed/Math.max(1,Math.hypot(fw,side)))
    const before=turned(this.vel.clone(),-this.yaw)
    this.want.copy(v);this.skid=stand.bite>0&&!stand.broken?60:SKID;this.steering=clamp(this.angular/c.turn,-1,1)
    if(!stand.level||!stand.spec.move?.(this,dt,{want:v,level:stand.eased})){
      // A heavy body gains and sheds speed no faster than its legs or its thrusters can push it.
      const {thrust=Infinity,boostThrust=Infinity,brake=Infinity}=c,grip=this.purchase
      const most=(input.boost?boostThrust:this.vel.length()>1.15*c.walk?brake:thrust)*grip
      this.vel.add(v.sub(this.vel).multiplyScalar(1-Math.exp(-dt*(input.boost?c.boostAccel:c.accel)*grip)).clampLength(0,most*dt))
    }
    this.pos.addScaledVector(this.vel,dt).addScaledVector(this.push,dt)
    this.push.multiplyScalar(Math.exp(-dt*this.skid))
    this.wall=this.pos.lengthSq()>=this.limit*this.limit
    if(this.wall){
      this.pos.setLength(this.limit)
      const n=this.pos.clone().normalize()
      this.vel.addScaledVector(n,-Math.max(0,n.dot(this.vel)))
    }
    const {jump}=c
    if(!input.jump)this.latched=false
    if(jump&&input.jump&&this.footing&&!this.latched&&this.impact<.35){this.prelaunch=jump.windup;this.latched=true}
    if(this.prelaunch>0){
      this.prelaunch=Math.max(0,this.prelaunch-dt)
      if(!this.prelaunch)this.vy=jump.speed
    }
    this.load=this.prelaunch?Math.sin((1-this.prelaunch/jump.windup)*PI*.5):damp(this.load,0,22,dt)
    this.impact=damp(this.impact,0,c.heave??8.5,dt)
    this.tread=damp(this.tread,0,(c.heave??8.5)*.8,dt)
    if(this.vy!==0||this.altitude>0){
      this.altitude+=this.vy*dt-c.gravity*.5*dt*dt;this.vy-=c.gravity*dt
      if(this.altitude<=0){this.altitude=this.vy=0;this.impact=1}
    }
    this.fly=damp(this.fly,smoothstep(this.altitude,0,.98),this.vy>0?12:26,dt)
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
    this.move=damp(this.move,free?0:clamp(rate/c.full,0,1),9,dt)
    this.walker?.step(dt,free)
    if(this.landed.length)this.tread=1
  }
  // Turn the aimed joints until their mount points at a world position. The error is measured
  // on the last solved pose, so recoil, lean and joints further along the arm are included.
  servo(target,dt){
    this.aiming=damp(this.aiming,target?1:0,8,dt)
    for(const a of this.aimed){
      const {aim,parent}=a.joint,mount=this.hold[aim.mount]??aim.mount,spot=this.point[aim.mount]??target
      const reach=aim.rate*dt
      let yaw=-a.yaw,pitch=-a.pitch
      if(spot){
        const {at,dir}=this.muzzle(mount)
        quat(0,this.yaw,0,inverse).multiply(parent?this.joints[parent].q:spare.identity()).invert()
        const {arc}=this.mech.mounts[mount],pivot=this.locate(a.joint.name,a.joint.at),want=vector(...spot).sub(pivot)
        // Nearer than the muzzle there is no line to follow. The barrel then only faces that way.
        if(want.length()>at.distanceTo(pivot)+1)want.add(pivot).sub(at)
        if(arc)loft(want,arc)
        want.normalize().applyQuaternion(inverse)
        const have=dir.applyQuaternion(inverse)
        yaw=Math.min(Math.hypot(want.x,want.z),Math.hypot(have.x,have.z))>.05?wrap(Math.atan2(want.x,want.z)-Math.atan2(have.x,have.z)):0
        pitch=Math.asin(clamp(have.y,-1,1))-Math.asin(clamp(want.y,-1,1))
      }
      const [lo,hi]=aim.yaw,goal=a.yaw+yaw,round=hi-lo>=2*PI-1e-6
      // When the short way round ends outside the range, take the long way.
      if(!round&&goal>hi&&goal-2*PI>=lo)yaw-=2*PI
      else if(!round&&goal<lo&&goal+2*PI<=hi)yaw+=2*PI
      a.yaw+=clamp(yaw*30*dt,-reach,reach)
      a.yaw=round?wrap(a.yaw):clamp(a.yaw,lo,hi)
      a.pitch=clamp(a.pitch+clamp(pitch*30*dt,-reach,reach),...aim.pitch)
    }
  }
  signals(){
    const {phase,move,fly,boost,forward:fw,impact,altitude,mech,stand,tread}=this
    const swing=Math.cos(phase)*move,pace=swing*fw
    const s={time:this.time,move,boost,fly,air:fly*smoothstep(altitude,0,.5),lift:altitude+boost*mech.chassis.hover,
      forward:fw,strafe:this.strafe,steer:this.angular,bank:this.angular*fw,surge:this.surge,slew:this.slew,
      stride:move*fw,thrust:boost*fw,swing,step:Math.sin(phase)**2*move,sway:Math.sin(phase)*move,
      pace,paceAbs:Math.abs(pace),idle:Math.sin(this.time*PI*.5),load:this.load,land:4*impact*(1-impact),
      jet:this.jet,aiming:this.aiming,down:this.down,brace:stand.eased,bite:stand.bite,kickX:stand.kick.x,kickZ:stand.kick.z,
      tread:4*tread*(1-tread),carve:this.steering,drift:clamp(turned(arm.copy(this.vel),-this.yaw).x/mech.chassis.walk,-1,1),vent:this.vent,heat:this.heat,...this.cues}
    for(const [name,read] of Object.entries(mech.signals))s[name]=read(s,this)
    return s
  }
  // Where a joint sits: its parent's pose and its own move table.
  seat(j,s,out){
    out.fromArray(j.at)
    for(const [axis,signal,gain] of j.move)out.setComponent(axis,out.getComponent(axis)+gain*(s[signal]??0))
    if(!j.parent)return out
    const parent=this.joints[j.parent]
    return out.sub(arm.fromArray(this.mech.joints[j.parent].at)).applyQuaternion(parent.q).add(parent.p)
  }
  solve(name,s){
    const {joints}=this.mech,j=joints[name],out=this.joints[name],parent=j.parent&&this.joints[j.parent]
    this.seat(j,s,out.p)
    if(j.follow){out.q.copy(parent.q).slerp(this.joints[j.follow.joint].q,j.follow.by);return}
    if(j.look){
      // Keep pointing at the other joint: a ram's barrel and its rod look at each other's end.
      const to=(this.own.has(j.look)?local.copy(this.joints[j.look].p):this.seat(joints[j.look],s,local)).sub(out.p).normalize()
      const from=arm.fromArray(joints[j.look].at).sub(spot.fromArray(j.at)).applyQuaternion(parent.q).normalize()
      out.q.setFromUnitVectors(from,to).multiply(parent.q)
      return
    }
    const sum=[0,0,0],offset=this.offsets[name]
    for(const [axis,signal,gain] of j.turn)sum[axis]+=gain*(s[signal]??0)
    quat(...sum,out.q)
    if(j.spin)out.q.multiply(spare.setFromAxisAngle(arm.fromArray(j.spin.axis),j.spin.by.reduce((a,[signal,gain])=>a+gain*(s[signal]??0),0)))
    if(offset)out.q.premultiply(quat(offset.pitch,offset.yaw,0,spare))
    if(parent)out.q.premultiply(parent.q)
  }
  pose(){
    const s=this.signals()
    for(const n of this.early)this.solve(n,s)
    this.walker?.pose(s)
    for(const n of this.late)this.solve(n,s)
  }
  // World position of a point that is given in the rest pose and rides on a joint.
  locate(joint,rest,out=vector()){
    const {p,q}=this.joints[joint]
    return turned(out.fromArray(rest).sub(arm.fromArray(this.mech.joints[joint].at)).applyQuaternion(q).add(p),this.yaw).add(this.pos)
  }
  heading(joint,dir,out=vector()){
    return turned(out.fromArray(dir).applyQuaternion(this.joints[joint].q),this.yaw)
  }
  muzzle(mount){
    const m=this.mech.mounts[mount]
    return {at:this.locate(m.joint,m.at),dir:this.heading(m.joint,m.dir)}
  }
  get status(){
    return this.wall?'Limit':this.prelaunch?'Lift':this.altitude>.01?'Airborne':this.impact>.23?'Landing':this.boost>.18?'Boost':this.vel.length()>.35?'Walk':Math.abs(this.angular)>.08?'Turn':'Idle'
  }
}
