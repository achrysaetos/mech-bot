// What the eye misses in a motion: planted feet that slide, joints that jump, parts under the floor.
import {Vector3, Quaternion} from 'three'
import {Drive, TIMESTEP, turned} from '../../src/mech/drive.js'
import {hull} from '../../src/mech/hull.js'

const vector=()=>new Vector3(),spot=vector(),up=vector(),q=new Quaternion()
export const touching=(drive,leg)=>leg.sole.y<1e-7&&!leg.free&&!drive.rig.goals.foot[leg.id].w&&!drive.walker.gliding&&drive.altitude===0&&drive.fly<1e-4&&drive.boost*drive.mech.chassis.hover<1e-4
// The lowest point of a foot or of its hinged toes, and the joint that carries it. It is what the foot stands on.
export function contact(drive,leg){
  const {mech,joints}=drive,ankle=leg.spec.joints[2];let low=Infinity,found=null
  for(const {joint,points} of Object.values(hull(mech)))if(joint===ankle||mech.joints[joint].parent===ankle)for(let i=0;i<points.length;i+=3){
    const {p,q}=joints[joint];spot.fromArray(points,i).applyQuaternion(q).add(p)
    if(spot.y<low){low=spot.y;found={joint,at:points.slice(i,i+3)}}
  }
  return found
}
export function world(drive,{joint,at},out=vector()){
  const {p,q}=drive.joints[joint]
  return turned(out.fromArray(at).applyQuaternion(q).add(p),drive.yaw).add(drive.pos)
}
// Runs a play and returns the worst of each fault, and when it happened.
export function measure(mech,play){
  const drive=new Drive(mech,play.options),names=Object.keys(mech.joints),parts=Object.entries(hull(mech)),old={},feet={},jump=vector()
  const worst={slide:{by:0},turn:{by:0},push:{by:0},low:{by:Infinity},gap:0},note=(key,by,what,t)=>{if(by>worst[key].by)worst[key]={by,what,t}}
  play.start?.(drive);drive.pose()
  for(let i=0;i<play.seconds/TIMESTEP;i++){
    const t=i*TIMESTEP
    play.step?.(t,drive);drive.step(play.input?.(t,drive)||{});drive.pose()
    for(const l of drive.legs){
      const f=feet[l.id]
      worst.gap=Math.max(worst.gap,l.error)
      if(!touching(drive,l)){feet[l.id]=null;continue}
      if(f)note('slide',world(drive,f.point).sub(f.at).setY(0).length(),'foot.'+l.id,t)
      const point=contact(drive,l);feet[l.id]={point,at:world(drive,point)}
    }
    for(const name of names){
      const j=drive.joints[name],o=old[name]
      if(!o){old[name]={q:j.q.clone(),p:j.p.clone(),v:vector(),w:0,n:0};continue}
      const w=2*Math.acos(Math.min(1,Math.abs(j.q.dot(o.q))))/TIMESTEP,v=jump.copy(j.p).sub(o.p).divideScalar(TIMESTEP)
      if(o.n++>1){
        if(!mech.joints[name].spin)note('turn',Math.abs(w-o.w)/TIMESTEP,name,t)
        note('push',v.distanceTo(o.v),name,t)
      }
      o.w=w;o.v.copy(v);o.p.copy(j.p);o.q.copy(j.q)
    }
    if(i%4)continue
    for(const [part,{joint,points}] of parts){
      const {p,q:r}=drive.joints[joint];up.set(0,1,0).applyQuaternion(q.copy(r).invert())
      for(let k=0;k<points.length;k+=3){const y=points[k]*up.x+points[k+1]*up.y+points[k+2]*up.z+p.y;if(y<worst.low.by)worst.low={by:y,what:part,t}}
    }
  }
  return {...worst,steps:drive.steps}
}
const n=(v,k)=>v.toFixed(k),when=w=>w.t===undefined?'':` (${w.what} at ${n(w.t,2)} s)`
export const report=o=>`${o.steps} steps. Feet slide ${n(o.slide.by*1000,1)} mm a tick${when(o.slide)}. Sharpest turn ${n(o.turn.by,0)} rad/s²${when(o.turn)}. Sharpest push ${n(o.push.by,2)} m/s${when(o.push)}. Lowest ${n(o.low.by,3)} m${when(o.low)}. Leg gap ${n(o.gap,4)} m`
