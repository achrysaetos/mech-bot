// The two bones of an arm to a point: which way the upper and the lower one turn so that the wrist
// gets there, with the elbow on the side that `bend` points to.
import {Vector3} from 'three'

const vector=()=>new Vector3(),line=vector(),pole=vector(),elbow=vector(),rest=vector(),from=vector()
// s, e, w: rest positions of shoulder, elbow and wrist. at: where the shoulder is. body: the turn of
// what the arm hangs from. Writes the turns of both bones in model coordinates.
export function reach({s,e,w},at,body,goal,bend,upper,lower){
  const l1=s.distanceTo(e),l2=e.distanceTo(w)
  line.copy(goal).sub(at)
  const far=Math.min(l1+l2-.01,Math.max(Math.abs(l1-l2)+.05,line.length()||.05));line.normalize()
  if(bend)pole.copy(bend)
  else{
    // Where the elbow points when the arm is at rest.
    from.copy(w).sub(s).normalize();pole.copy(e).sub(s);pole.addScaledVector(from,-pole.dot(from)).applyQuaternion(body)
  }
  pole.addScaledVector(line,-pole.dot(line))
  if(pole.lengthSq()<1e-6)pole.set(0,0,-1).addScaledVector(line,line.z)
  pole.normalize()
  const along=(l1*l1-l2*l2+far*far)/(2*far),rise=Math.sqrt(Math.max(0,l1*l1-along*along))
  elbow.copy(line).multiplyScalar(along).addScaledVector(pole,rise)
  swing(rest.copy(e).sub(s),elbow,body,upper)
  swing(rest.copy(w).sub(e),line.multiplyScalar(far).sub(elbow),body,lower)
}
// The shortest turn from where the body carries a bone to where it has to point.
function swing(bone,to,body,out){
  out.setFromUnitVectors(from.copy(bone).normalize().applyQuaternion(body),pole.copy(to).normalize()).multiply(body)
}
