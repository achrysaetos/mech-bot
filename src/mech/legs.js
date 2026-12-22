import {Vector3, Quaternion, Matrix4, MathUtils} from 'three'
import {quat, forward, wrap} from './drive.js'

const {clamp,damp}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI

// A leg as numbers: hip, knee and ankle, with an optional hock between knee and ankle. The rest
// pose sets the link lengths. `bend` in the blueprint, or the rest pose, sets where the knee points.
export function limb(mech,spec){
  const rest=spec.joints.map(n=>vector(...mech.joints[n].at))
  const [h,k]=rest,a=rest.at(-1),end=rest[2]
  const upper=k.clone().sub(h),lower=end.clone().sub(k),axis=end.clone().sub(h).normalize(),bend=vector(...spec.bend)
  return {id:spec.id,spec,s:Math.sign(a.x),h,k,a,end,hock:rest.length===4,l1:upper.length(),l2:lower.length(),
    bend,normal:axis.cross(bend),upper:upper.normalize(),lower:lower.normalize(),
    home:a.clone().setY(0),sole:vector(),footYaw:0,ankle:vector(),hip:vector(),goal:vector(),contact:vector(),
    footQ:new Quaternion(),shankQ:new Quaternion(),pitch:0,turn:0,error:0}
}
const frame=new Matrix4(),third=vector()
const basis=(along,pin)=>{
  const normal=pin.clone().addScaledVector(along,-along.dot(pin)).normalize()
  return new Quaternion().setFromRotationMatrix(frame.makeBasis(along,normal,third.crossVectors(along,normal)))
}
// Turn a bone so that it lies along `now` and its hinge pin lies along `normal`.
const hinged=(rest,restNormal,now,normal)=>basis(now,normal).multiply(basis(rest,restNormal).invert())
// The knee follows this fraction of the foot's turn.
const TWIST=.34,poleOf=l=>forward(l.bend.clone(),l.turn*TWIST)
const gain=(rows,s,axis)=>rows.reduce((sum,[i,signal,k])=>i===axis?sum+k*(s[signal]??0):sum,0)

// Planted feet that step in groups. Works for any number of legs.
export class Legs{
  constructor(drive){
    const {mech}=drive,{gait}=mech.chassis
    this.drive=drive;this.gait=gait
    this.legs=mech.chassis.legs.map(spec=>limb(mech,spec))
    this.groups=gait.groups.map(ids=>ids.map(id=>this.legs.find(l=>l.id===id)))
    this.stance=gait.stance||Math.max(...this.legs.map(l=>l.home.length()))
    this.driven=this.legs.flatMap(l=>l.spec.joints)
  }
  reset(){
    this.active=null;this.next=0;this.gliding=false
    for(const l of this.legs){l.sole.copy(this.anchor(l));l.footYaw=this.drive.yaw;l.pitch=0}
  }
  // Without thrusters to glide on, a boosting mech runs: same stride, quicker steps.
  hurry(){
    const {vel,mech:{chassis:c}}=this.drive
    return c.hover>0?1:Math.min(1,1.3*c.walk/vel.length())
  }
  anchor(leg,dt=0){
    const {yaw,angular,pos,vel}=this.drive
    return forward(leg.home.clone(),yaw+dt*angular).add(pos).addScaledVector(vel,dt)
  }
  step(dt,free){
    const {drive,gait}=this,{yaw}=drive
    if(free){
      this.active=null
      this.next=0
      for(const l of this.legs){
        if(!this.gliding)l.residual=forward(l.sole.clone().sub(drive.pos),-yaw).sub(l.home)
        l.residual.multiplyScalar(Math.exp(-dt*13))
        l.sole.copy(this.anchor(l)).add(forward(l.residual.clone(),yaw))
        l.footYaw=yaw+wrap(l.footYaw-yaw)*Math.exp(-dt*15)
        l.pitch=damp(l.pitch,0,16,dt)
      }
      this.gliding=true
      return
    }
    if(this.gliding)for(const l of this.legs){l.sole.copy(this.anchor(l));l.footYaw=yaw;l.pitch=0}
    this.gliding=false
    if(!this.active){
      const errors=this.groups.map(group=>Math.max(...group.map(l=>l.sole.distanceTo(this.anchor(l))+.33*Math.abs(wrap(yaw-l.footYaw)))))
      const moving=drive.vel.length()+Math.abs(drive.angular)*this.stance>.31
      const worst=Math.max(...errors)
      if(moving||worst>gait.slack){
        const id=moving?this.next:errors.lastIndexOf(worst)
        this.active={id,elapsed:0,duration:moving?gait.time*this.hurry():gait.settle,from:this.groups[id].map(l=>({sole:l.sole.clone(),yaw:l.footYaw}))}
        this.next=(id+1)%this.groups.length
      }
    }
    const a=this.active
    if(!a)return
    a.elapsed+=dt
    const t=Math.min(1,a.elapsed/a.duration)
    const easing=t*t*(3-2*t),lift=Math.sin(t*PI)**2
    const horizon=(1-t+gait.lead)*a.duration
    this.groups[a.id].forEach((l,i)=>{
      const from=a.from[i]
      // Forecast the touchdown, reducing lead while decelerating.
      const goal=this.anchor(l,horizon)
      const stride=Math.min(1,from.sole.distanceTo(goal)*gait.reach)
      l.sole.lerpVectors(from.sole,goal,easing)
      l.sole.y=(gait.lift+gait.arch*stride)*lift
      l.footYaw=from.yaw+wrap(yaw+drive.angular*horizon-from.yaw)*easing
      l.pitch=lift*(gait.toe*Math.cos(t*PI)+.033)*stride*drive.forward
      if(t===1){l.sole.y=0;l.pitch=0}
    })
    drive.phase=2*PI/this.groups.length*(t+a.id)
    if(t===1){
      this.active=null;drive.steps++
      drive.landed=this.groups[a.id].map(l=>({id:l.id,at:l.sole}))
    }
  }
  // Place the feet, lower the body until every leg can reach, then solve the links.
  pose(s){
    const {drive}=this,{joints,early}=drive
    let drop=0
    for(const l of this.legs){
      const {trail,tilt,joints:[hip]}=l.spec
      l.turn=wrap(l.footYaw-drive.yaw)
      l.ankle.copy(l.sole).sub(drive.pos)
      forward(l.ankle,-drive.yaw)
      l.ankle.x+=gain(trail,s,0);l.ankle.y+=l.a.y+s.lift+gain(trail,s,1);l.ankle.z+=gain(trail,s,2)
      drive.solve(hip,s)
      l.hip.copy(joints[hip].p)
      quat(l.pitch+gain(tilt,s,0),l.turn,0,l.footQ)
      l.hock?l.goal.copy(this.hock(l)):l.goal.copy(l.ankle)
      const level=(l.goal.x-l.hip.x)**2+(l.goal.z-l.hip.z)**2
      drop=Math.min(drop,l.goal.y+Math.sqrt(Math.max(.01,(l.l1+l.l2-.004)**2-level))-l.hip.y)
    }
    for(const n of early)joints[n].p.y+=drop
    for(const l of this.legs){l.hip.y+=drop;bendLimb(drive,l)}
  }
  // The shank above the foot leans further over as the leg folds. It stays in the plane of the
  // thigh and the shin, so that the hock hinges and the ankle takes the turn of the foot.
  hock(l){
    const fold=clamp(1-l.ankle.distanceTo(l.hip)/l.a.distanceTo(l.h),-.2,.5)
    quat(l.pitch*.6+Math.sign(l.end.z-l.a.z)*fold*1.3,l.turn*TWIST,0,l.shankQ)
    const rest=l.end.clone().sub(l.a),now=rest.clone().applyQuaternion(l.shankQ)
    const normal=l.ankle.clone().sub(l.hip).cross(poleOf(l)).normalize(),length=rest.length()
    now.addScaledVector(normal,rest.dot(l.normal)-now.dot(normal)).setLength(length)
    l.shankQ.copy(hinged(rest.clone().normalize(),l.normal,now.clone().normalize(),normal))
    return now.add(l.ankle)
  }
}
// Bend one leg from l.hip to l.goal and write its joints. The caller sets hip, goal, ankle, footQ
// and turn, and shankQ for a leg with a hock. A custom mover can call this directly.
export function bendLimb({joints},l){
  const {hip,goal,l1,l2,upper,lower}=l,names=l.spec.joints
  const line=goal.clone().sub(hip),distance=line.length()
  line.normalize()
  const pole=poleOf(l)
  pole.addScaledVector(line,-pole.dot(line)).normalize()
  const along=clamp((l1*l1-l2*l2+distance*distance)/(2*distance),-l1,l1)
  const rise=Math.sqrt(Math.max(0,l1*l1-along*along))
  const knee=hip.clone().addScaledVector(line,along).addScaledVector(pole,rise)
  const down=knee.clone().sub(hip).normalize(),on=goal.clone().sub(knee).normalize()
  let thigh,shin
  if(l.spec.hinge){
    const normal=line.cross(pole)
    thigh=hinged(upper,l.normal,down,normal);shin=hinged(lower,l.normal,on,normal)
  }else{
    thigh=new Quaternion().setFromUnitVectors(upper,down);shin=new Quaternion().setFromUnitVectors(lower,on)
  }
  joints[names[0]].p.copy(hip);joints[names[0]].q.copy(thigh)
  joints[names[1]].p.copy(l.k).sub(l.end).applyQuaternion(shin).add(goal);joints[names[1]].q.copy(shin)
  if(l.hock){joints[names[2]].p.copy(goal);joints[names[2]].q.copy(l.shankQ)}
  joints[names.at(-1)].p.copy(l.ankle);joints[names.at(-1)].q.copy(l.footQ)
  l.contact.fromArray(l.spec.sole).applyQuaternion(l.footQ).add(l.ankle)
  l.error=Math.abs(knee.distanceTo(goal)-l2)
}
