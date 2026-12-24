// Points the aimed joints at a target. An arm with a gun in it is a weight on a motor: it gets going,
// runs at its top speed, brakes, swims a little past the target and settles. The error is measured on the
// last solved pose without the kick of the guns, so lean and joints further along the arm are included.
// Like the turret of a tank it is stabilised: it answers the turning of the body below it at once. It learns
// how fast the target itself moves a moment later, so that a trembling hand does not shake the gun.
// A worn drive has less strength. It gets going late, sticks, and sinks under the weight of the gun until it catches
// it and heaves it back up. Everything else that shows on a worn arm is in slack.js.
import {Vector3, Quaternion, MathUtils} from 'three'
import {loft, wrap, quat} from './drive.js'

const {clamp,damp}=MathUtils,{PI,hypot,atan2,asin,abs,sign,min,max,sqrt}=Math
const inverse=new Quaternion(),spare=new Quaternion(),held=new Vector3()
const JUMP=.12   // radians in one tick from which a goal has jumped and is not followed but swung to
const GRIP=90    // how fast the motor gets to the speed it is asked for, 1/s
const PARK=1.2   // seconds without a target after which a gun on the back goes to its rest
const LEARN=9    // how fast it learns the speed of the target, 1/s
const SINK=1.3   // how fast a drive that sticks sinks, as a share a second of the way that it sticks
const DROOP=.42  // radians that a gun on a dead mount hangs down once it has no target
export const bearing=v=>[atan2(v.x,v.z),-asin(clamp(v.y,-1,1))]
// The same for a launcher that tips up first and then leans aside (`lobs`), which can go past straight up.
const lobbed=v=>[asin(clamp(v.x,-1,1)),atan2(-v.y,v.z)]
// Seconds to reach its top speed, how hard it follows a small error in 1/s, and how late it brakes: above 1 it
// swims past the target and comes back.
const FEEL={chest:[.16,13,1.1],shoulder:[.07,28,1.15],gear:[.06,30,1.1]}
const feel=name=>FEEL[name]||FEEL[name.split('.')[0]]||FEEL.gear

export function servo(drive,target,dt){
  const {mech,joints,tempo=1}=drive
  drive.aiming=damp(drive.aiming,target?1:0,8,dt)
  drive.sight=target?(drive.sight||new Vector3()).fromArray(target):null
  for(const a of drive.aimed){
    const {aim,parent,name}=a.joint,mount=drive.hold[aim.mount]??aim.mount,spot=drive.point[aim.mount]??(drive.hold[aim.mount]===null?null:target),[rise,k,late]=feel(name),read=aim.lobs?lobbed:bearing
    let yaw=-a.yaw,pitch=-a.pitch,swing=[0,0]
    if(spot){
      const {at,dir}=drive.muzzle(mount,true)
      // What a pose has turned the joint by is the body's doing as well.
      quat(0,drive.yaw,0,inverse).multiply(parent?(joints[parent].calm||joints[parent]).q:spare.identity()).multiply(drive.rig.slots[name].over).invert()
      const {arc}=mech.mounts[mount],pivot=drive.locate(name,a.joint.at,new Vector3(),true),want=new Vector3(...spot).sub(pivot)
      // Nearer than the muzzle there is no line to follow. The barrel then only faces that way.
      if(want.length()>at.distanceTo(pivot)+1)want.add(pivot).sub(at)
      if(arc)loft(want,arc)
      const seen=a.goal,line=want.normalize().clone(),[wy,wp]=read(want.applyQuaternion(inverse))
      if(seen){
        // The old line of sight in the new frame: what is between them is the target's own doing.
        const old=read(held.copy(seen).applyQuaternion(inverse)),now=[wy,wp]
        swing=now.map((n,i)=>{
          const body=wrap(old[i]-a.seen[i]),own=wrap(n-old[i])
          a.own[i]=damp(a.own[i],abs(own)>JUMP?0:own/dt,LEARN,dt)
          return clamp((abs(body)>JUMP?0:body/dt)+a.own[i],-aim.rate,aim.rate)
        })
      }else a.own=[0,0]
      a.goal=(seen||new Vector3()).copy(line);a.seen=[wy,wp]
      const have=dir.applyQuaternion(inverse)
      const [hy,hp]=read(have)
      yaw=aim.lobs||Math.min(hypot(want.x,want.z),hypot(have.x,have.z))>.05?wrap(wy-hy):0
      pitch=wrap(wp-hp)
      a.lost=0
    }else{
      // A mech that is dazed for a moment does not put its guns away. Arms and chest hang as the body does.
      a.goal=null;a.lost+=dt
      if(a.lost<PARK&&name!=='chest')yaw=pitch=0
      else pitch+=min(aim.pitch[1],DROOP*(drive.strain.k['motor.'+name]??0))
    }
    const {slow=1,stick=0}=drive.strain.servo[name]??{},top=aim.rate*slow
    const [lo,hi]=aim.yaw,[down,up]=aim.pitch,goal=a.yaw+yaw,round=hi-lo>=2*PI-1e-6
    // When the short way round ends outside the range, take the long way.
    if(!round&&goal>hi&&goal-2*PI>=lo)yaw-=2*PI
    else if(!round&&goal<lo&&goal+2*PI<=hi)yaw+=2*PI
    const most=top/(rise*tempo)
    const push=(err,v,along)=>{
      const want=along+sign(err)*min(k/tempo*abs(err),sqrt(2*most*late*abs(err)),top)
      return clamp(v+clamp((want-v)*GRIP*dt,-most*dt,most*dt),-top,top)
    }
    // A worn drive sticks. It lets go once it is pulled far enough, and jerks to where it should have been.
    // What lies outside its range does not pull at it.
    a.rise=a.pitch-clamp(a.pitch+pitch,down,up)
    const off=max(round?abs(yaw):abs(clamp(a.yaw+yaw,lo,hi)-a.yaw),abs(a.rise))
    a.stuck=stick>0&&(a.stuck?off<stick:off<stick*.12)
    if(a.stuck){yaw=pitch=0;if(spot)a.pitch+=SINK*stick*dt}
    a.vy=push(yaw,a.vy||0,a.stuck?0:swing[0]);a.vp=push(pitch,a.vp||0,a.stuck?0:swing[1])
    a.yaw+=a.vy*dt;a.pitch+=a.vp*dt
    if(round)a.yaw=wrap(a.yaw)
    else if(a.yaw<lo||a.yaw>hi){a.yaw=clamp(a.yaw,lo,hi);a.vy=0}
    if(a.pitch<down||a.pitch>up){a.pitch=clamp(a.pitch,down,up);a.vp=0}
  }
}
