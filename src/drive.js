import {Vector3, Quaternion, Euler, MathUtils} from 'three'

const {clamp,damp,smoothstep}=MathUtils
const vector=(...v)=>new Vector3(...v),quat=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))
const Y=vector(0,1,0), PI=Math.PI
const mix=(a,b,u)=>a+(b-a)*u
const forward=(p,a)=>p.applyAxisAngle(Y,a)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// GLB assemblies are authored in one common frame. An individual assembly rotates
// about its original bearing and is then translated to the solved bearing position.
function bind(model,name){
  const part=model.getObjectByName(name)
  if(!part)throw Error('Missing rigid assembly '+name)
  return (rest,newPos,q)=>{
    part.quaternion.copy(q)
    part.position.copy(rest).applyQuaternion(q).negate().add(newPos)
  }
}
function articulated(model,side){
  const s=side==='L'?1:-1,b=n=>bind(model,n+'_'+side),dx=s===1?.324:.206
  const h=vector(s*1.358,5.498,-.178),k=vector(s*1.917,3.392,.837),a=vector(s*2.346,.788,-.15)
  const upper=k.clone().sub(h),lower=a.clone().sub(k)
  const l1=upper.length(),l2=lower.length()
  const axis=a.clone().sub(h).normalize(),bend=upper.clone().addScaledVector(axis,-upper.dot(axis)).normalize()
  const shoulder=vector(s*(2.343+dx),8.261,-.143),elbow=vector(s*(2.97+dx),6.808,-.156)
  const wrist=vector(s*((s===1?3.16:3.206)+dx),s===1?5.312:5.301,s===1?.693:.931)
  const set={thigh:b('04_Thigh'),shin:b('05_Shin'),knee:b('05_Knee'),foot:b('06_Foot'),mantle:b('07_Mantle'),
    arm:b('08_Humerus'),fore:b('09_Ulna'),hand:b('10_Manipulator'),kit:bind(model,s===1?'15_Lateral_guard':'14_Survey_pike')}
  return {s,h,k,a,l1,l2,bend,upper:upper.normalize(),lower:lower.normalize(),shoulder,elbow,wrist,set,
    home:a.clone().setY(0),sole:vector(),footYaw:0,ankle:vector(),hip:vector(),contact:vector(),pitch:0,turn:0}
}
function solve(leg){
  const {hip,ankle,set,l1,l2,upper,lower,bend}=leg
  const line=ankle.clone().sub(hip),distance=line.length()
  line.normalize()
  const pole=forward(bend.clone(),leg.turn*.34)
  pole.addScaledVector(line,-pole.dot(line)).normalize()
  const along=clamp((l1*l1-l2*l2+distance*distance)/(2*distance),-l1,l1)
  const rise=Math.sqrt(Math.max(0,l1*l1-along*along))
  const knee=hip.clone().addScaledVector(line,along).addScaledVector(pole,rise)
  const thighQ=new Quaternion().setFromUnitVectors(upper,knee.clone().sub(hip).normalize())
  const shinQ=new Quaternion().setFromUnitVectors(lower,ankle.clone().sub(knee).normalize())
  const footQ=quat(leg.pitch,leg.turn,0)
  set.thigh(leg.h,hip,thighQ)
  set.shin(leg.a,ankle,shinQ)
  set.knee(leg.k,knee,thighQ.clone().slerp(shinQ,.47))
  set.foot(leg.a,ankle,footQ)
  leg.contact.copy(ankle).add(vector(0,-.788,.32).applyQuaternion(footQ))
  leg.error=Math.abs(knee.distanceTo(ankle)-l2)
}
const waist=vector(0,5.5,-.178),chest=vector(0,6.425,0),neck=vector(0,8.592,.214)
export const TIMESTEP=1/120, LIMIT=79, DEMO=8
export function sequence(t){
  // Same input vocabulary as the keyboard. The second half returns along a
  // congruent arc with an airborne phase added. Two 180° turns close the track.
  const u=t%4
  return {forward:u<2.72?1:0,side:0,steer:u>=1.25&&u<3.5?-1:0,
    boost:u>=1.52&&u<2.375,jump:t>=4.88&&t<4.96,
    attack:[.29,1.17,2.36,3.67,4.49,5.55,6.89].some(start=>t>=start&&t<start+.14)}
}
export class Drive {
  constructor(model){
    this.model=model
    this.legs=[articulated(model,'R'),articulated(model,'L')]
    this.waist=bind(model,'03_Waist')
    this.head=bind(model,'02_Peregrine_optics')
    this.body=['01_Fuselage','11_Spine','12_Twin_antenna','13_Cassette_A','13_Cassette_B'].map(n=>bind(model,n))
    this.reset()
  }
  reset(){
    Object.assign(this,{time:0,tick:0,pos:vector(),vel:vector(),yaw:0,angular:0,move:0,
      boost:0,fly:0,altitude:0,vy:0,load:0,impact:0,jet:0,phase:0,active:null,next:0,
      prelaunch:0,gliding:false,latched:false,forward:0,strafe:0,wall:false,pulse:0,steps:0})
    for(const l of this.legs){l.sole.copy(l.home);l.footYaw=0;l.pitch=0}
    this.pose()
  }
  anchor(leg,dt=0){
    return forward(leg.home.clone(),this.yaw+dt*this.angular).add(this.pos).addScaledVector(this.vel,dt)
  }
  plant(dt,free){
    if(free){
      this.active=null
      this.next=0
      for(const l of this.legs){
        if(!this.gliding)l.residual=forward(l.sole.clone().sub(this.pos),-this.yaw).sub(l.home)
        l.residual.multiplyScalar(Math.exp(-dt*13))
        l.sole.copy(this.anchor(l)).add(forward(l.residual.clone(),this.yaw))
        l.footYaw=this.yaw+wrap(l.footYaw-this.yaw)*Math.exp(-dt*15)
        l.pitch=damp(l.pitch,0,16,dt)
      }
      this.gliding=true
      return
    }
    if(this.gliding)for(const l of this.legs){l.sole.copy(this.anchor(l));l.footYaw=this.yaw;l.pitch=0}
    this.gliding=false
    if(!this.active){
      const errors=this.legs.map(l=>l.sole.distanceTo(this.anchor(l))+.33*Math.abs(wrap(this.yaw-l.footYaw)))
      const moving=this.vel.length()+Math.abs(this.angular)*2.35>.31
      if(moving||Math.max(...errors)>.075){
        let id=this.next
        if(!moving)id=errors[0]>errors[1]?0:1
        const l=this.legs[id]
        this.active={id,elapsed:0,duration:moving?.394:.283,from:l.sole.clone(),fromYaw:l.footYaw}
        this.next=1-id
      }
    }
    const a=this.active
    if(!a)return
    a.elapsed+=dt
    const l=this.legs[a.id],t=Math.min(1,a.elapsed/a.duration)
    const easing=t*t*(3-2*t),lift=Math.sin(t*PI)**2
    const horizon=(1-t+.48)*a.duration
    // Forecast the touchdown, reducing lead while decelerating.
    const goal=this.anchor(l,horizon)
    const stride=Math.min(1,a.from.distanceTo(goal)*.59)
    l.sole.lerpVectors(a.from,goal,easing)
    l.sole.y=(.115+.59*stride)*lift
    l.footYaw=a.fromYaw+wrap(this.yaw+this.angular*horizon-a.fromYaw)*easing
    l.pitch=lift*(.125*Math.cos(t*PI)+.033)*stride*this.forward
    this.phase=PI*(t+a.id)
    if(t===1){l.sole.y=0;l.pitch=0;this.active=null;this.steps++}
  }
  step(input,dt=TIMESTEP){
    this.time+=dt;this.tick++
    const turn=input.steer||0,strafe=input.side||0
    const fw=input.forward||(input.boost&&!strafe?1:0)
    this.angular=damp(this.angular,turn*PI/2.25,11,dt)
    this.yaw+=this.angular*dt
    this.boost=damp(this.boost,input.boost?1:0,input.boost?9:7,dt)
    const speed=mix(4.72,17.6,this.boost)
    const v=forward(vector(strafe*(.72+.25*this.boost),0,fw),this.yaw).multiplyScalar(speed/Math.max(1,Math.hypot(fw,strafe)))
    this.vel.lerp(v,1-Math.exp(-dt*(input.boost?8.4:9)))
    this.pos.addScaledVector(this.vel,dt)
    this.wall=this.pos.lengthSq()>=LIMIT*LIMIT
    if(this.wall){
      this.pos.setLength(LIMIT)
      const n=this.pos.clone().normalize()
      this.vel.addScaledVector(n,-Math.max(0,n.dot(this.vel)))
    }
    if(input.jump&&!this.latched&&this.altitude<=0&&!this.prelaunch&&this.impact<.35)this.prelaunch=.155
    this.latched=!!input.jump
    if(this.prelaunch>0){
      this.prelaunch=Math.max(0,this.prelaunch-dt)
      if(!this.prelaunch)this.vy=10.5
    }
    this.load=this.prelaunch?Math.sin((1-this.prelaunch/.155)*PI*.5):damp(this.load,0,22,dt)
    this.impact=damp(this.impact,0,8.5,dt)
    this.pulse=damp(this.pulse,0,6,dt)
    if(this.vy!==0||this.altitude>0){
      this.altitude+=this.vy*dt-9*dt*dt;this.vy-=18*dt
      if(this.altitude<=0){this.altitude=this.vy=0;this.impact=1;this.pulse=1}
    }
    this.fly=damp(this.fly,smoothstep(this.altitude,0,.98),this.vy>0?12:26,dt)
    this.jet=damp(this.jet,Math.max(this.boost,this.vy>0?1:this.altitude>0?.24:0),12,dt)
    const local=forward(this.vel.clone(),-this.yaw)
    this.forward=clamp(local.z/4.72,-1,1)
    this.strafe=clamp(local.x/3.4,-1,1)
    const free=this.boost>.135||this.altitude>.017
    this.move=damp(this.move,free?0:clamp((this.vel.length()+Math.abs(this.angular)*2.24)/3.2,0,1),9,dt)
    this.plant(dt,free)
  }
  pose(){
    const {legs,phase,move,fly,boost,forward:fw,strafe,impact,load,altitude}=this
    this.model.rotation.y=this.yaw
    const swing=Math.cos(phase)*move,bob=Math.sin(phase)**2*move
    const idle=Math.sin(this.time*PI*.5)*.024
    const sway=Math.sin(phase)*move*.218
    const dip=.31*load+.32*(4*impact*(1-impact))
    const lift=altitude+boost*.47
    const pelvis=vector(sway,lift-.17*move+.126*bob-dip-.21*fly-.233*boost+idle,0)
    const pelvisQ=quat(0,-.079*swing*fw,-.018*sway)
    const footY=.788
    for(const l of legs){
      const ankle=forward(l.sole.clone().sub(this.pos),-this.yaw)
      l.turn=wrap(l.footYaw-this.yaw)
      const tuck=fly*(l.s>0?.885:.492)
      ankle.y+=footY+lift+tuck
      ankle.z+=l.s*(.808*boost+.594*fly)-.413*boost*fw-.34*fly
      ankle.x-=l.s*(.178*boost+.105*fly)
      l.ankle.copy(ankle)
      l.hip.copy(l.h).sub(waist).applyQuaternion(pelvisQ).add(waist)
      const dist2=(ankle.x-l.hip.x-pelvis.x)**2+(ankle.z-l.hip.z)**2
      pelvis.y=Math.min(pelvis.y,ankle.y+Math.sqrt(Math.max(.01,(l.l1+l.l2-.004)**2-dist2))-l.hip.y)
    }
    this.waist(waist,waist.clone().add(pelvis),pelvisQ)
    for(const l of legs){
      l.hip.add(pelvis)
      const angle=l.pitch;l.pitch+=fly*smoothstep(altitude,0,.5)*(l.s<0?.388:-.065)+boost*(l.s<0?.102:0)
      solve(l);l.pitch=angle
    }
    const lean=.075*move*fw+.196*boost*fw+.113*fly+.077*dip
    const bodyQ=quat(lean,.089*swing*fw+.092*this.angular,-.067*strafe-.023*this.angular-.023*sway)
    const pivot=chest.clone().add(pelvis)
    const onBody=p=>p.clone().sub(chest).applyQuaternion(bodyQ).add(pivot)
    this.torso=bodyQ;this.transform=onBody
    for(const part of this.body)part(chest,pivot,bodyQ)
    this.head(neck,onBody(neck),bodyQ.clone().multiply(quat(-lean*.6+idle*.27,.18*this.angular+.074*strafe,0)))
    for(const l of legs){
      const {s,shoulder,elbow,wrist,set}=l
      const socket=onBody(shoulder)
      const pendulum=s*swing*fw
      const raise=move*.162+fly*.252+boost*.242+.69*dip+lean*.97
      const a=bodyQ.clone().multiply(quat(-raise*.47+pendulum*.201,0,s*(.028*move+.083*boost+.123*fly)))
      const b=a.clone().multiply(quat(-raise*.56-Math.abs(pendulum)*.055,0,0))
      const fore=elbow.clone().sub(shoulder).applyQuaternion(a).add(socket)
      const hand=wrist.clone().sub(elbow).applyQuaternion(b).add(fore)
      set.mantle(shoulder,socket,bodyQ.clone().multiply(quat(.045*pendulum,0,s*.032*boost)))
      set.arm(shoulder,socket,a);set.fore(elbow,fore,b)
      set.hand(wrist,hand,b);set.kit(wrist,hand,b)
    }
  }
  get status(){
    return this.wall?'Limit':this.prelaunch?'Lift':this.altitude>.01?'Airborne':this.impact>.23?'Landing':this.boost>.18?'Boost':this.vel.length()>.35?'Walk':Math.abs(this.angular)>.08?'Turn':'Idle'
  }
}
