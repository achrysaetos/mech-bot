// Points the aimed joints at a target. An arm with a gun in it is a weight on a motor: it gets going,
// runs at its top speed, brakes, swims a little past the target and settles. The error is measured on the
// last solved pose without the kick of the guns, so lean and joints further along the arm are included.
// Like the turret of a tank it is stabilised: it answers the turning of the body below it at once, and
// only a target that jumps makes it swing.
import {Vector3, Quaternion, MathUtils} from 'three'
import {loft, wrap, quat} from './drive.js'

const {clamp,damp}=MathUtils,{PI,hypot,atan2,asin,abs}=Math
const inverse=new Quaternion(),spare=new Quaternion()
const JUMP=.12   // radians in one tick from which a goal has jumped and is not followed but swung to
// How eagerly each kind of joint follows, in Hz, how much it overshoots, and seconds to reach its top speed.
const FEEL={chest:[1.7,.8,.16],shoulder:[2.7,.66,.1],gear:[3.2,.72,.08]}
const feel=name=>FEEL[name]||FEEL[name.split('.')[0]]||FEEL.gear

export function servo(drive,target,dt){
  const {mech,joints,tempo=1}=drive
  drive.aiming=damp(drive.aiming,target?1:0,8,dt)
  drive.sight=target?(drive.sight||new Vector3()).fromArray(target):null
  for(const a of drive.aimed){
    const {aim,parent,name}=a.joint,mount=drive.hold[aim.mount]??aim.mount,spot=drive.point[aim.mount]??target,[hz,z,rise]=feel(name),w=2*PI*hz/tempo
    let yaw=-a.yaw,pitch=-a.pitch,wy,wp
    if(spot){
      const {at,dir}=drive.muzzle(mount,true)
      quat(0,drive.yaw,0,inverse).multiply(parent?(joints[parent].calm||joints[parent]).q:spare.identity()).invert()
      const {arc}=mech.mounts[mount],pivot=drive.locate(name,a.joint.at,new Vector3(),true),want=new Vector3(...spot).sub(pivot)
      // Nearer than the muzzle there is no line to follow. The barrel then only faces that way.
      if(want.length()>at.distanceTo(pivot)+1)want.add(pivot).sub(at)
      if(arc)loft(want,arc)
      want.normalize().applyQuaternion(inverse)
      wy=atan2(want.x,want.z);wp=-asin(clamp(want.y,-1,1))
      const have=dir.applyQuaternion(inverse)
      yaw=Math.min(hypot(want.x,want.z),hypot(have.x,have.z))>.05?wrap(wy-atan2(have.x,have.z)):0
      pitch=wp+asin(clamp(have.y,-1,1))
    }
    const [lo,hi]=aim.yaw,goal=a.yaw+yaw,round=hi-lo>=2*PI-1e-6
    // When the short way round ends outside the range, take the long way.
    if(!round&&goal>hi&&goal-2*PI>=lo)yaw-=2*PI
    else if(!round&&goal<lo&&goal+2*PI<=hi)yaw+=2*PI
    const most=aim.rate/(rise*tempo)
    const push=(err,v,now,last)=>{
      const by=now===undefined||last===undefined?0:wrap(now-last),swing=abs(by)>JUMP?0:clamp(by/dt,-aim.rate,aim.rate)
      return clamp(v+clamp(w*w*err+2*z*w*(swing-v),-most,most)*dt,-aim.rate,aim.rate)
    }
    a.vy=push(yaw,a.vy||0,wy,a.wy);a.vp=push(pitch,a.vp||0,wp,a.wp);a.wy=wy;a.wp=wp
    a.yaw+=a.vy*dt;a.pitch+=a.vp*dt
    if(round)a.yaw=wrap(a.yaw)
    else if(a.yaw<lo||a.yaw>hi){a.yaw=clamp(a.yaw,lo,hi);a.vy=0}
    const [down,up]=aim.pitch
    if(a.pitch<down||a.pitch>up){a.pitch=clamp(a.pitch,down,up);a.vp=0}
  }
}
