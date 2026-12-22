import {Vector3, Quaternion, Euler, MathUtils} from 'three'
import {Legs} from './legs.js'
import {loopAt} from './belt.js'

const {clamp,damp,smoothstep}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI,Y=vector(0,1,0)
const mix=(a,b,u)=>a+(b-a)*u
const angles=new Euler(),spare=new Quaternion(),arm=vector(),local=vector(),inverse=new Quaternion()
export const quat=(x=0,y=0,z=0,out=new Quaternion())=>out.setFromEuler(angles.set(x,y,z,'YXZ'))
export const forward=(p,a)=>p.applyAxisAngle(Y,a)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const TIMESTEP=1/120, LIMIT=79

// Movement and posture of one mech. No scene, no browser: step() moves it, pose() solves every
// joint, and a view or a battle reads the result.
//   pos, yaw        where the mech stands in the world
//   joints[name]    {p,q} of each joint in the model frame, which sits at pos and faces yaw
//   cues            recoil.<weapon> and strike.<weapon> levels, written by the battle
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
    const {lead=[],driven=[]}=this.mover||{},own=new Set([...lead,...driven]),below=new Set(driven)
    for(const n of mech.order){
      const {parent,follow,look}=mech.joints[n]
      if(below.has(parent)||below.has(follow?.joint)||below.has(look))below.add(n)
    }
    this.early=mech.order.filter(n=>!below.has(n)&&!own.has(n));this.late=mech.order.filter(n=>below.has(n)&&!own.has(n))
    this.reset()
  }
  reset({at=[0,0],yaw=0}={}){
    const {mech}=this
    Object.assign(this,{time:0,tick:0,pos:vector(at[0],0,at[1]),vel:vector(),yaw,angular:0,move:0,
      boost:0,fly:0,altitude:0,vy:0,load:0,impact:0,jet:0,phase:0,prelaunch:0,latched:false,
      forward:0,strafe:0,surge:0,slew:0,rollL:0,rollR:0,aiming:0,wall:false,steps:0,
      cues:{},limp:{speed:1,turn:1,jump:true,fallen:false}})
    for(const a of this.aimed)a.yaw=a.pitch=0
    if(mech.chassis.cruise)this.altitude=mech.chassis.cruise
    this.mover?.reset()
    this.pose()
  }
  step(input,dt=TIMESTEP){
    const c=this.mech.chassis,{limp}=this
    this.time+=dt;this.tick++
    this.servo(input.aim||null,dt)
    const turn=input.steer||0,side=c.strafe?input.side||0:0
    const fw=input.forward||(input.boost&&!side?1:0)
    this.angular=damp(this.angular,turn*c.turn*limp.turn,c.grip,dt)
    this.yaw+=this.angular*dt
    this.boost=damp(this.boost,input.boost?1:0,input.boost?9:7,dt)
    const speed=mix(c.walk,c.boost,this.boost)*limp.speed
    const v=forward(vector(side*mix(c.strafe,c.boostStrafe,this.boost),0,fw),this.yaw).multiplyScalar(speed/Math.max(1,Math.hypot(fw,side)))
    const before=forward(this.vel.clone(),-this.yaw)
    this.vel.lerp(v,1-Math.exp(-dt*(input.boost?c.boostAccel:c.accel)))
    this.pos.addScaledVector(this.vel,dt)
    this.wall=this.pos.lengthSq()>=this.limit*this.limit
    if(this.wall){
      this.pos.setLength(this.limit)
      const n=this.pos.clone().normalize()
      this.vel.addScaledVector(n,-Math.max(0,n.dot(this.vel)))
    }
    const {jump}=c
    if(jump&&limp.jump&&input.jump&&!this.latched&&this.altitude<=0&&!this.prelaunch&&this.impact<.35)this.prelaunch=jump.windup
    this.latched=!!input.jump
    if(this.prelaunch>0){
      this.prelaunch=Math.max(0,this.prelaunch-dt)
      if(!this.prelaunch)this.vy=jump.speed
    }
    this.load=this.prelaunch?Math.sin((1-this.prelaunch/jump.windup)*PI*.5):damp(this.load,0,22,dt)
    this.impact=damp(this.impact,0,8.5,dt)
    if(c.cruise&&!limp.fallen){
      // Fliers hold their cruising height. Jump climbs above it.
      const height=this.altitude
      this.altitude=damp(height,c.cruise+(input.jump?c.climb:0),1.6,dt);this.vy=(this.altitude-height)/dt
    }else if(this.vy!==0||this.altitude>0){
      this.altitude+=this.vy*dt-c.gravity*.5*dt*dt;this.vy-=c.gravity*dt
      if(this.altitude<=0){this.altitude=this.vy=0;this.impact=1}
    }
    this.fly=damp(this.fly,smoothstep(this.altitude,0,.98),this.vy>0?12:26,dt)
    this.jet=damp(this.jet,Math.max(this.boost,this.vy>.5?1:this.altitude>0?.24:0),12,dt)
    const now=forward(this.vel.clone(),-this.yaw)
    this.forward=clamp(now.z/c.walk,-1,1)
    this.strafe=c.strafe?clamp(now.x/(c.walk*c.strafe),-1,1):0
    this.surge=damp(this.surge,clamp((now.z-before.z)/dt/(c.walk*c.accel),-1,1),8,dt)
    this.slew=damp(this.slew,clamp((now.x-before.x)/dt/(c.walk*c.accel),-1,1),8,dt)
    const rate=this.vel.length()+Math.abs(this.angular)*(this.mover?.stance||c.radius)*.953
    if(c.track){
      this.rollL+=(now.z-this.angular*c.track/2)*dt
      this.rollR+=(now.z+this.angular*c.track/2)*dt
    }
    const planted=this.mover&&!c.cruise,free=planted&&(this.boost>.135||this.altitude>.017)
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
        const want=arm.fromArray(target).sub(at).normalize().applyQuaternion(inverse),have=dir.applyQuaternion(inverse)
        yaw=Math.min(Math.hypot(want.x,want.z),Math.hypot(have.x,have.z))>.05?wrap(Math.atan2(want.x,want.z)-Math.atan2(have.x,have.z)):0
        pitch=Math.asin(clamp(have.y,-1,1))-Math.asin(clamp(want.y,-1,1))
      }
      a.yaw=clamp(a.yaw+clamp(yaw*10*dt,-reach,reach),...aim.yaw)
      a.pitch=clamp(a.pitch+clamp(pitch*10*dt,-reach,reach),...aim.pitch)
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
      jet:this.jet,rollL:this.rollL,rollR:this.rollR,aiming:this.aiming,...this.cues}
    this.mover?.signals?.(s)
    for(const [name,read] of Object.entries(mech.signals))s[name]=read(s,this)
    return s
  }
  solve(name,s){
    const j=this.mech.joints[name],out=this.joints[name]
    const parent=j.parent&&this.joints[j.parent]
    const sum=[0,0,0]
    if(j.path){
      const [y,z,tilt]=loopAt(j.path.loop,j.path.start+s[j.path.signal])
      local.set(j.at[0],y,z);quat(tilt-j.path.tilt,0,0,out.q)
    }else{
      local.fromArray(j.at)
      for(const [axis,signal,gain] of j.turn)sum[axis]+=gain*(s[signal]??0)
      quat(...sum,out.q)
      const offset=this.offsets[name]
      if(offset)out.q.premultiply(quat(offset.pitch,offset.yaw,0,spare))
    }
    if(j.move.length){
      sum.fill(0)
      for(const [axis,signal,gain] of j.move)sum[axis]+=gain*(s[signal]??0)
      local.x+=sum[0];local.y+=sum[1];local.z+=sum[2]
    }
    if(!parent){out.p.copy(local);return}
    out.p.copy(local).sub(arm.fromArray(this.mech.joints[j.parent].at)).applyQuaternion(parent.q).add(parent.p)
    if(j.follow)out.q.copy(parent.q).slerp(this.joints[j.follow.joint].q,j.follow.by)
    else if(j.look){
      // Keep pointing at the other joint: a ram's barrel and its rod look at each other's end.
      const from=arm.fromArray(this.mech.joints[j.look].at).sub(local.fromArray(j.at)).applyQuaternion(parent.q).normalize()
      const to=local.copy(this.joints[j.look].p).sub(out.p).normalize()
      out.q.setFromUnitVectors(from,to).multiply(parent.q)
    }
    else out.q.premultiply(parent.q)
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
