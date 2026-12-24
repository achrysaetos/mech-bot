// Keeps what the arms carry off the floor. A long gun would go into it when the body folds over, loses its aim or
// lets a dead arm hang, and a wide shield when the hips go down. So it stands above the layers that do that.
import {Vector3, MathUtils} from 'three'

const {clamp,damp,smoothstep}=MathUtils,{max,min,abs,hypot,atan2,sin,cos,PI}=Math
const CLEAR=.45  // metres that the muzzle of a gun stays above the floor
const BRIM=[.1,.3] // and the lowest edge of a gun or a shield, more on a dead shoulder: the floor already lifts the body for one that comes closer, which swings a loose arm down
const NEAR=[.8,2.2],STEEP=1.1 // metres above the floor where a gun begins to come out of the vertical, and how steep it is then. One that hangs straight down cannot be lifted off the floor, only swung over it
const LOWER=1.5  // radians a second that an arm comes down again
const RAISE=5    // and that it goes up at most
const SHARE=.35  // of the way up in one tick: the floor lifts the body for the same gun, and with a whole step each the hips hop. A mech that gets up needs the whole step, or its gun stays in the floor
const FOLD=[.4,.5,2.6] // how an arm without a gun folds up: shares of the shoulder and the elbow, and metres that a radian lifts it
const spot=new Vector3()

export const clear=drive=>{
  const {mech,rig,stand}=drive,on=(joint,n)=>{for(;joint;joint=mech.joints[joint].parent)if(joint===n)return true}
  const arms=['L','R'].filter(s=>rig.has('shoulder.'+s)&&rig.has('elbow.'+s)).map(s=>{
    const elbow='elbow.'+s,own=Object.entries(mech.weapons).filter(([id])=>!(id in (mech.hand?.guns??{})))
    return {elbow,shoulder:'shoulder.'+s,zone:'arm'+s,hand:mech.hand?.side===s&&mech.hand.guns,by:0,
      // The gun that is bolted to this arm.
      gun:own.flatMap(([,w])=>w.mounts).find(m=>on(mech.mounts[m].joint,elbow)),aims:!!mech.joints['shoulder.'+s].aim,on:part=>on(part.joint,elbow)}
  })
  // The gun that hangs from the elbow, or nothing for an empty hand.
  const muzzle=({hand,gun})=>{for(const id in hand||{})if(!drive.arms||drive.arms[id]?.held)return [mech.weapons[id].mount].flat()[0];return hand?null:gun}
  const brim=a=>BRIM[0]+(BRIM[1]-BRIM[0])*(drive.strain.k[a.shoulder]??0)
  let was=null
  const reset=()=>{for(const a of arms)a.by=0}
  return {
    reset,
    step(dt){
      // A stumble starts from the pose of now, and that has the lift in it already.
      const act=drive.reactions?.act??null;if(act&&act!==was)reset();was=act
      const down=drive.limp.fallen||drive.fallen&&drive.reactions.holds,low=a=>brim(a)-min(...rig.steel.filter(o=>a.on(o.part)).map(o=>rig.lowest(o.part)))
      for(const a of arms){
        const mount=a.aims&&muzzle(a),lift=far=>a.by=clamp(a.by+clamp(far>0&&!act?far*SHARE:far,-LOWER*dt,RAISE*dt),0,1.2)
        if(down||a.aims&&(!mount||drive.swap&&drive.swap.phase!=='wake'&&a.hand)||stand.gone.has(a.zone))a.by=damp(a.by,0,8,dt)
        else if(a.aims){
          const {at,dir}=drive.muzzle(mount),high=at.y-drive.deck,most=STEEP+(PI/2-STEEP)*smoothstep(high,...NEAR),ahead=dir.x*sin(drive.yaw)+dir.z*cos(drive.yaw),aside=abs(dir.x*cos(drive.yaw)-dir.z*sin(drive.yaw))
          // One that points down and back has gone past the vertical. One that points to the side has not.
          const steep=atan2(-dir.y,ahead>0?hypot(ahead,aside):aside+ahead)
          lift(max(max(CLEAR-high,high<NEAR[1]?low(a):-9)/max(2,at.distanceTo(drive.locate(a.elbow,mech.joints[a.elbow].at,spot))),min(.3*(steep-most),high<NEAR[1]?9:LOWER*dt)))
        }
        // What a stance puts on the floor stays there.
        else lift((low(a)-brim(a)*stand.eased)/(FOLD[2]*drive.size))
      }
    },
    pose(rig){
      for(const {shoulder,elbow,aims,by} of arms)if(by>.001){
        if(aims)rig.kick(elbow,-by,0,0)
        else{rig.turn(shoulder,-FOLD[0]*by);rig.turn(elbow,-FOLD[1]*by)}
      }
    }
  }
}
