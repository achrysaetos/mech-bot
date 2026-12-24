// The two bones of an arm to a point: which way the upper and the lower one turn so that the wrist
// gets there, with the elbow on the side that `bend` points to.
import {Vector3, Quaternion, Matrix4} from 'three'
import {frameOf, direct} from './blueprint.js'
import {turned} from './drive.js'

const vector=()=>new Vector3(),line=vector(),pole=vector(),elbow=vector(),rest=vector(),from=vector()
// s, e, w: rest positions of shoulder, elbow and wrist. at: where the shoulder is. body: the turn of
// what the arm hangs from. Writes the turns of both bones in model coordinates.
export function reach({s,e,w},at,body,goal,bend,upper,lower){
  const l1=s.distanceTo(e),l2=e.distanceTo(w)
  line.copy(goal).sub(at)
  const far=stretch(Math.max(Math.abs(l1-l2)+.05,line.length()||.05),l1+l2-.01);line.normalize()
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
// How far an arm goes for a point that is `far` away. It slows down over the last bit, because an elbow that comes
// straight at an even speed of the hand whips round at the end.
const LAST=.03
function stretch(far,length){
  const last=LAST*length,over=far-length+last
  return over>0?length-last*Math.exp(-over/last):far
}
// The shortest turn from where the body carries a bone to where it has to point.
function swing(bone,to,body,out){
  out.setFromUnitVectors(from.copy(bone).normalize().applyQuaternion(body),pole.copy(to).normalize()).multiply(body)
}

const plate=vector(),line2=vector(),side=vector(),up=vector(),basis=new Matrix4(),home=new Quaternion()
// How the arm that changes guns has to stand to bring its coupling to a dock, {at,dir,up} in the world. Returns the goal
// for rig.hand in model coordinates, and `shift`, the way that the shoulder still has to go to get it there.
export function meet(drive,{at,dir,up:above=[0,1,0]},out={at:vector(),elbow:vector(),fore:new Quaternion(),shift:vector()}){
  const {mech,pos,yaw}=drive,{hand}=mech,{s,e,w}=drive.limbs['elbow.'+hand.side],shoulder=drive.joints['shoulder.'+hand.side].p
  // The turn that lays the coupling, as it is drawn, along the dock.
  const face=(z,y)=>{side.crossVectors(y,z).normalize();up.crossVectors(z,side);return basis.makeBasis(side,up,z)}
  const frame=frameOf(hand)
  home.setFromRotationMatrix(face(line2.fromArray(direct(frame,[0,0,1])).normalize(),plate.fromArray(direct(frame,[0,1,0])))).invert()
  turned(line2.fromArray(dir),-yaw).normalize();plate.fromArray(above)
  out.fore.setFromRotationMatrix(face(line2,plate)).multiply(home)
  // Where the elbow is when the plate sits on the dock.
  turned(plate.fromArray(at).sub(pos),-yaw).sub(line2.fromArray(hand.at).sub(e).applyQuaternion(out.fore))
  out.at.copy(w).sub(e).applyQuaternion(out.fore).add(plate)
  out.elbow.copy(plate).sub(shoulder)
  const far=out.elbow.length()
  out.shift.copy(out.elbow).multiplyScalar(1-s.distanceTo(e)/far)
  return out
}
