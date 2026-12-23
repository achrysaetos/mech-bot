import {Vector3, Quaternion, MathUtils} from 'three'
import {quat, turned, wrap} from './drive.js'

const {clamp,damp}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI

// A leg as numbers. The rest pose sets the length of the thigh and the shin, and where the knee points.
function limb(mech,spec){
  const [h,k,a]=spec.joints.map(n=>vector(...mech.joints[n].at)),upper=k.clone().sub(h),lower=a.clone().sub(k)
  const line=a.clone().sub(h).normalize(),l1=upper.length(),l2=lower.length(),bend=upper.clone().addScaledVector(line,-upper.dot(line)).normalize()
  return {id:spec.id,spec,s:Math.sign(a.x),k,a,l1,l2,bend,far:Math.sqrt((l1+l2)**2-(.6*(h.y-a.y))**2),upper:upper.normalize(),lower:lower.normalize(),
    home:a.clone().setY(0),sole:vector(),footYaw:0,ankle:vector(),hip:vector(),contact:vector(),footQ:new Quaternion(),pitch:0,heel:0,turn:0,point:0,error:0}
}
// The knee follows this fraction of the foot's turn.
const TWIST=.34
// The ball of the foot, forward of the ankle, for each metre that the ankle is above the floor.
const BALL=1.5
const gain=(rows,s,axis)=>rows.reduce((sum,[i,signal,k])=>i===axis?sum+k*(s[signal]??0):sum,0)

// Planted feet that step in turn.
export class Legs{
  constructor(drive){
    const {mech}=drive,{gait}=mech.chassis
    this.drive=drive;this.gait=gait
    this.legs=mech.chassis.legs.map(spec=>limb(mech,spec))
  }
  reset(){
    this.active=null;this.next=0;this.gliding=false;this.rest=0;this.beat={id:0,elapsed:0,total:1}
    for(const l of this.legs){l.sole.copy(this.anchor(l));l.footYaw=this.facing(l);l.pitch=l.heel=0}
  }
  // Short steps are quicker. So are steps faster than a walk, on the way down from the thrusters or while
  // turning at speed, and those of a mech that runs because it has no thrusters to glide on.
  hurry(){
    const {vel,angular,mech:{chassis:c}}=this.drive,pace=(vel.length()+Math.abs(angular)*this.gait.stance)/c.walk
    return (.6+.4*Math.min(1,pace))*Math.min(1,(c.hover>0?1:1.3)/pace)
  }
  // Where a foot belongs dt seconds from now: under the hip, or where the stance puts it.
  anchor(leg,dt=0){
    const {yaw,angular,pos,stand}=this.drive,place=stand.foot(leg.id)
    const at=turned(place?vector(place.at[0],0,place.at[2]):leg.home.clone(),yaw+dt*angular).add(pos)
    return dt?at.add(this.drive.coast(dt)):at
  }
  facing(leg){return this.drive.yaw+(this.drive.stand.foot(leg.id)?.yaw||0)}
  // A foot is on its way, or not yet where the stance wants it.
  get busy(){return !!this.active||this.gliding||!!this.drive.stand.spec?.feet&&this.legs.some(l=>l.sole.distanceTo(this.anchor(l))>this.gait.slack*1.5)}
  // Something moved the mech faster than it can step. Reaching for the old footprint would pull the
  // hips down to the ankles.
  get stranded(){return this.legs.some((l,i)=>i!==this.active?.id&&l.sole.distanceTo(this.anchor(l))>l.far)}
  step(dt,free){
    const {drive,gait}=this,{yaw}=drive
    if(free||this.stranded){
      this.active=null;this.rest=0
      this.next=0
      for(const l of this.legs){
        if(!this.gliding)l.residual=turned(l.sole.clone().sub(drive.pos),-yaw).sub(l.home).clampLength(0,l.far)
        l.residual.multiplyScalar(Math.exp(-dt*13))
        l.sole.copy(this.anchor(l)).add(turned(l.residual.clone(),yaw))
        l.footYaw=yaw+wrap(l.footYaw-yaw)*Math.exp(-dt*15)
        l.pitch=damp(l.pitch,0,16,dt);l.heel=damp(l.heel,0,16,dt)
      }
      this.gliding=true
      return
    }
    if(this.gliding)for(const l of this.legs){l.sole.copy(this.anchor(l));l.footYaw=yaw;l.pitch=0}
    this.gliding=false
    // Feet that are locked skid along with a body that is shoved.
    if(drive.stand.locked)for(const l of this.legs)if(l.id!==this.active?.id)l.sole.addScaledVector(drive.push,dt)
    const {beat}=this,{stand}=drive
    this.rest=Math.max(0,this.rest-dt)
    if(this.active||this.rest){beat.elapsed+=dt;drive.phase=PI*(Math.min(1,beat.elapsed/beat.total)+beat.id)}
    if(!this.active&&!this.rest&&!stand.locked){
      const errors=this.legs.map(l=>l.sole.distanceTo(this.anchor(l))+.33*Math.abs(wrap(this.facing(l)-l.footYaw)))
      const moving=drive.vel.length()+Math.abs(drive.angular)*gait.stance>.31
      const worst=Math.max(...errors)
      if(moving||worst>gait.slack){
        const first=this.legs.findIndex((l,i)=>stand.foot(l.id)?.first&&errors[i]>gait.slack)
        const id=first>=0?first:moving?this.next:errors.lastIndexOf(worst)
        // After each step both feet stay down while the weight comes over.
        const brisk=this.hurry()
        const duration=moving?gait.time*brisk:stand.stepping||gait.settle*(1+.3*worst),rest=moving?gait.rest*brisk:0
        this.active={id,elapsed:0,duration,rest,from:this.legs[id].sole.clone(),yaw:this.legs[id].footYaw,heel:this.legs[id].heel}
        this.beat={id,elapsed:0,total:duration+rest}
        this.next=(id+1)%this.legs.length
      }
    }
    const a=this.active
    if(!a)return
    a.elapsed+=dt
    const t=Math.min(1,a.elapsed/a.duration)
    // The foot rises gently and falls with its weight.
    const easing=t*t*(3-2*t),lift=t<.5?Math.sin(t*PI)**2:1-(2*t-1)**gait.stamp
    const horizon=(1-t)*a.duration+gait.lead*(a.duration+2*a.rest),l=this.legs[a.id]
    // Forecast the touchdown, reducing lead while decelerating.
    const goal=this.anchor(l,horizon)
    const stride=Math.min(1,a.from.distanceTo(goal)*gait.reach)
    l.sole.lerpVectors(a.from,goal,easing)
    l.sole.y=(gait.lift+gait.arch*stride)*lift
    l.footYaw=a.yaw+wrap(this.facing(l)+drive.angular*horizon-a.yaw)*easing
    l.pitch=lift*(gait.toe*Math.cos(t*PI)+.033)*stride*drive.forward
    l.heel=a.heel+((stand.foot(l.id)?.heel||0)-a.heel)*easing
    if(t===1){
      l.sole.y=0;l.pitch=0
      this.active=null;this.rest=a.rest;drive.steps++
      drive.landed=[{id:l.id,at:l.sole}]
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
      turned(l.ankle,-drive.yaw)
      l.ankle.x+=gain(trail,s,0);l.ankle.y+=l.a.y+s.lift+gain(trail,s,1);l.ankle.z+=gain(trail,s,2)
      drive.solve(hip,s)
      l.hip.copy(joints[hip].p)
      quat(l.pitch+gain(tilt,s,0)+l.heel,l.turn,0,l.footQ)
      // With the heel up, the foot stands on its ball.
      if(l.heel){
        const h=l.a.y,b=BALL*l.a.y,rise=h*(Math.cos(l.heel)-1)+b*Math.sin(l.heel),fore=b*(1-Math.cos(l.heel))+h*Math.sin(l.heel)
        l.ankle.y+=rise;l.ankle.x+=Math.sin(l.turn)*fore;l.ankle.z+=Math.cos(l.turn)*fore
      }
      l.point=(drive.stand.spec?.feet?.[l.spec.id]?.knee||0)*drive.stand.eased
      const level=(l.ankle.x-l.hip.x)**2+(l.ankle.z-l.hip.z)**2
      drop=Math.min(drop,l.ankle.y+Math.sqrt(Math.max(.01,(l.l1+l.l2-.004)**2-level))-l.hip.y)
    }
    for(const n of early)joints[n].p.y+=drop
    for(const l of this.legs){l.hip.y+=drop;bend(drive,l)}
  }
}
// Bend one leg from l.hip to l.ankle and write its joints.
function bend({joints},l){
  const {hip,ankle,l1,l2,upper,lower}=l,[h,k,a]=l.spec.joints.map(n=>joints[n])
  const line=ankle.clone().sub(hip),distance=line.length()
  line.normalize()
  const pole=turned(l.bend.clone(),l.turn*TWIST+l.point)
  pole.addScaledVector(line,-pole.dot(line)).normalize()
  const along=clamp((l1*l1-l2*l2+distance*distance)/(2*distance),-l1,l1)
  const rise=Math.sqrt(Math.max(0,l1*l1-along*along))
  const knee=hip.clone().addScaledVector(line,along).addScaledVector(pole,rise)
  h.p.copy(hip);h.q.setFromUnitVectors(upper,knee.clone().sub(hip).normalize())
  k.q.setFromUnitVectors(lower,ankle.clone().sub(knee).normalize());k.p.copy(l.k).sub(l.a).applyQuaternion(k.q).add(ankle)
  a.p.copy(ankle);a.q.copy(l.footQ)
  l.contact.fromArray(l.spec.sole).applyQuaternion(l.footQ).add(ankle)
  l.error=Math.abs(knee.distanceTo(ankle)-l2)
}
