import {Vector3, Quaternion, Euler, MathUtils} from 'three'
import {Legs} from './legs.js'
import {loopAt} from './belt.js'

const {clamp,damp,smoothstep}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI,Y=vector(0,1,0)
const mix=(a,b,u)=>a+(b-a)*u
const angles=new Euler(),spare=new Quaternion(),arm=vector(),local=vector(),spot=vector(),inverse=new Quaternion()
export const quat=(x=0,y=0,z=0,out=new Quaternion())=>out.setFromEuler(angles.set(x,y,z,'YXZ'))
export const forward=(p,a)=>p.applyAxisAngle(Y,a)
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
//   cues            recoil., strike. and raise.<weapon> levels, written by the battle
//   steps, landed   footfalls so far, and {id,at} of the feet that came down in this step
//   holds           true while the weapons cannot fire. A custom mover may set it
//   limp            speed and turn factors, jump permission and `fallen`, for damaged mechs
export class Drive{
  constructor(mech,{limit=LIMIT}={}){
    this.mech=mech;this.limit=limit
    this.joints=Object.fromEntries(Object.keys(mech.joints).map(n=>[n,{p:vector(),q:new Quaternion()}]))
    this.aimed=Object.values(mech.joints).filter(j=>j.aim).map(j=>({joint:j,yaw:0,pitch:0}))
    this.offsets=Object.fromEntries(this.aimed.map(a=>[a.joint.name,a]))
    const {kind,mover:Mover}=mech.chassis
    this.mover=kind==='legs'?new Legs(this):kind==='custom'?new Mover(this):null
    this.legs=this.mover?.legs||[]
    // Joints the mover places itself, and every joint that hangs from one of those.
    const {lead=[],driven=[]}=this.mover||{},own=this.own=new Set([...lead,...driven]),below=new Set(driven)
    for(const n of mech.order){
      const {parent,follow,look}=mech.joints[n]
      if(below.has(parent)||below.has(follow?.joint)||below.has(look)||below.has(mech.joints[look]?.parent))below.add(n)
    }
    this.early=mech.order.filter(n=>!below.has(n)&&!own.has(n));this.late=mech.order.filter(n=>below.has(n)&&!own.has(n))
    this.reset()
  }
  reset({at=[0,0],yaw=0}={}){
    const {mech}=this
    Object.assign(this,{time:0,power:1,tick:0,pos:vector(at[0],0,at[1]),vel:vector(),push:vector(),yaw,angular:0,move:0,
      boost:0,fly:0,altitude:0,vy:0,load:0,impact:0,jet:0,phase:0,prelaunch:0,latched:false,
      forward:0,strafe:0,surge:0,slew:0,rollL:0,rollR:0,aiming:0,down:0,wall:false,steps:0,landed:[],
      fuel:1,perched:false,holds:false,
      cues:Object.fromEntries(Object.keys(mech.weapons).flatMap(w=>['recoil.','strike.','raise.'].map(c=>[c+w,0]))),limp:{speed:1,turn:1,jump:true,fallen:false}})
    for(const a of this.aimed)a.yaw=a.pitch=0
    if(mech.chassis.cruise){this.altitude=mech.chassis.cruise;this.fly=1}
    this.mover?.reset()
    this.pose()
  }
  step(input,dt=TIMESTEP){
    const c=this.mech.chassis,{limp}=this
    this.power=damp(this.power,limp.fallen?0:1,1.5,dt)
    this.time+=dt*this.power;this.tick++;this.landed=[]
    this.down=damp(this.down,limp.fallen?1:0,3,dt)
    this.servo(input.aim||null,dt)
    const turn=input.steer||0,side=c.strafe?input.side||0:0
    const fw=input.forward||(input.boost&&!side?1:0)
    this.angular=damp(this.angular,turn*c.turn*limp.turn,c.grip,dt)
    this.yaw+=this.angular*dt
    if(c.kind==='rolling')forward(this.vel,this.angular*dt)   // wheels carry their speed round a turn
    this.boost=damp(this.boost,input.boost?1:0,input.boost?9:7,dt)
    const speed=mix(c.walk,c.boost,this.boost)*limp.speed
    const v=forward(vector(side*mix(c.strafe,c.boostStrafe,this.boost),0,fw),this.yaw).multiplyScalar(speed/Math.max(1,Math.hypot(fw,side)))
    const before=forward(this.vel.clone(),-this.yaw)
    this.vel.lerp(v,1-Math.exp(-dt*(input.boost?c.boostAccel:c.accel)))
    this.pos.addScaledVector(this.vel,dt).addScaledVector(this.push,dt)
    this.push.multiplyScalar(Math.exp(-dt*SKID))
    this.wall=this.pos.lengthSq()>=this.limit*this.limit
    if(this.wall){
      this.pos.setLength(this.limit)
      const n=this.pos.clone().normalize()
      this.vel.addScaledVector(n,-Math.max(0,n.dot(this.vel)))
    }
    const {jump}=c
    if(!input.jump)this.latched=false
    if(jump&&limp.jump&&input.jump&&!this.latched&&this.altitude<=0&&!this.prelaunch&&this.impact<.35){this.prelaunch=jump.windup;this.latched=true}
    if(this.prelaunch>0){
      this.prelaunch=Math.max(0,this.prelaunch-dt)
      if(!this.prelaunch)this.vy=jump.speed
    }
    this.load=this.prelaunch?Math.sin((1-this.prelaunch/jump.windup)*PI*.5):damp(this.load,0,22,dt)
    this.impact=damp(this.impact,0,8.5,dt)
    if(c.cruise&&!limp.fallen){
      // Fliers hold their cruising height. Jump climbs above it.
      if(c.flight){
        this.fuel=clamp(this.fuel+(!this.perched?-dt/c.flight.time:this.altitude?0:dt/c.flight.rest),0,1)
        this.holds=this.perched=this.perched?this.fuel<1:this.fuel===0
      }
      const was=this.altitude,height=this.perched?-1.5:c.cruise+(input.jump&&limp.jump?c.climb:0)
      this.vy=damp(this.vy,1.6*(height-was),8,dt);this.altitude+=this.vy*dt
      if(this.altitude<=0){this.altitude=this.vy=0;if(was>0)this.impact=1}
    }else if(this.vy!==0||this.altitude>0){
      this.altitude+=this.vy*dt-c.gravity*.5*dt*dt;this.vy-=c.gravity*dt
      if(this.altitude<=0){this.altitude=this.vy=0;this.impact=1}
    }
    this.fly=damp(this.fly,smoothstep(this.altitude,0,.98),this.vy>0?12:26,dt)
    this.jet=damp(this.jet,Math.max(this.boost,this.vy>.5?1:this.altitude>0?.24:0),12,dt)
    const now=forward(this.vel.clone(),-this.yaw)
    // Limited per step, so that running into a wall does not flip the pose.
    this.forward+=clamp(clamp(now.z/c.walk,-1,1)-this.forward,-18*dt,18*dt)
    this.strafe+=clamp((c.strafe?clamp(now.x/(c.walk*c.strafe),-1,1):0)-this.strafe,-18*dt,18*dt)
    this.surge=damp(this.surge,clamp((now.z-before.z)/dt/(c.walk*c.accel),-1,1),8,dt)
    this.slew=damp(this.slew,clamp((now.x-before.x)/dt/(c.walk*c.accel),-1,1),8,dt)
    const rate=this.vel.length()+Math.abs(this.angular)*(this.mover?.stance||c.radius)*.953
    if(c.track){
      this.rollL+=(now.z-this.angular*c.track/2)*dt
      this.rollR+=(now.z+this.angular*c.track/2)*dt
    }
    // Feet leave the ground in the air, on thrusters and when shoved. They land again once the
    // stride has faded and the speed is one the gait can follow.
    const skate=c.hover>0&&(this.boost>.135||this.vel.length()>(c.gait?.glide??Infinity)*c.walk)
    const free=this.mover&&!c.cruise&&(this.altitude>.017||skate||this.push.length()>1||this.mover.gliding&&this.move>.1)
    this.move=damp(this.move,free?0:clamp(rate/c.full,0,1),9,dt)
    this.mover?.step(dt,free,input)
  }
  // Turn the aimed joints until their mount points at a world position. The error is measured
  // on the last solved pose, so recoil, lean and joints further along the arm are included.
  servo(target,dt){
    this.aiming=damp(this.aiming,target?1:0,8,dt)
    for(const a of this.aimed){
      const {aim,parent}=a.joint
      const reach=aim.rate*dt
      let yaw=-a.yaw,pitch=-a.pitch
      if(target){
        const {at,dir}=this.muzzle(aim.mount)
        quat(0,this.yaw,0,inverse).multiply(parent?this.joints[parent].q:spare.identity()).invert()
        const {arc}=this.mech.mounts[aim.mount],pivot=this.locate(a.joint.name,a.joint.at),want=vector(...target).sub(pivot)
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
    const {phase,move,fly,boost,forward:fw,impact,altitude,mech}=this
    const legged=this.mover?1:0
    const swing=Math.cos(phase)*move*legged,pace=swing*fw
    const s={time:this.time,move,boost,fly,air:fly*smoothstep(altitude,0,.5),lift:altitude+boost*mech.chassis.hover,
      forward:fw,strafe:this.strafe,steer:this.angular,bank:this.angular*fw,surge:this.surge,slew:this.slew,
      stride:move*fw,thrust:boost*fw,swing,step:Math.sin(phase)**2*move*legged,sway:Math.sin(phase)*move*legged,
      pace,paceAbs:Math.abs(pace),idle:Math.sin(this.time*PI*.5),load:this.load,land:4*impact*(1-impact),
      jet:this.jet,rollL:this.rollL,rollR:this.rollR,aiming:this.aiming,down:this.down,...this.cues}
    this.mover?.signals?.(s)
    for(const [name,read] of Object.entries(mech.signals))s[name]=read(s,this)
    return s
  }
  // Where a joint sits: its parent's pose and its own move table.
  seat(j,s,out){
    if(j.path){const [y,z]=loopAt(j.path.loop,j.path.start+s[j.path.signal]);out.set(j.at[0],y,z)}
    else out.fromArray(j.at)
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
    if(j.path)quat(loopAt(j.path.loop,j.path.start+s[j.path.signal])[2]-j.path.tilt,0,0,out.q)
    else{
      const sum=[0,0,0],offset=this.offsets[name]
      for(const [axis,signal,gain] of j.turn)sum[axis]+=gain*(s[signal]??0)
      quat(...sum,out.q)
      if(offset)out.q.premultiply(quat(offset.pitch,offset.yaw,0,spare))
    }
    if(parent)out.q.premultiply(parent.q)
  }
  pose(){
    const s=this.signals()
    this.mover?.before?.(s)
    for(const n of this.early)this.solve(n,s)
    this.mover?.pose(s)
    for(const n of this.late)this.solve(n,s)
  }
  // World position of a point that is given in the rest pose and rides on a joint.
  locate(joint,rest,out=vector()){
    const {p,q}=this.joints[joint]
    return forward(out.fromArray(rest).sub(arm.fromArray(this.mech.joints[joint].at)).applyQuaternion(q).add(p),this.yaw).add(this.pos)
  }
  heading(joint,dir,out=vector()){
    return forward(out.fromArray(dir).applyQuaternion(this.joints[joint].q),this.yaw)
  }
  muzzle(mount){
    const m=this.mech.mounts[mount]
    return {at:this.locate(m.joint,m.at),dir:this.heading(m.joint,m.dir)}
  }
  get status(){
    return this.wall?'Limit':this.prelaunch?'Lift':this.altitude>.01?'Airborne':this.impact>.23?'Landing':this.boost>.18?'Boost':this.vel.length()>.35?'Walk':Math.abs(this.angular)>.08?'Turn':'Idle'
  }
}
