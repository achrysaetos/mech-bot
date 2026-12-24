// Whatever hangs from the body comes after it. Arms, shoulder plates, the head and the gear that a mech
// brings are weights on springs, driven by how their pivots really moved from one pose to the next. So
// they answer every motion alike: a footfall, a stop, a hit, a fall. The top layer, over all others.
import {Vector3, Quaternion} from 'three'
import {Spring} from './spring.js'
import {hull} from './hull.js'
import {TIMESTEP, turned} from './drive.js'

const vector=(...v)=>new Vector3(...v),AXES=['x','y','z'],UP=vector(0,1,0)
// hz        how fast it swings back
// damp      how soon it rests. Below .5 it swings to and fro after every step, and forty tonnes look like jelly
// share     how much of the push it takes. 1 hangs free
// most      the furthest it can swing, radians
// steady    how much of the swing is left while the joint aims
const LOOSE={
  neck:{hz:2.1,damp:.6,share:.14,most:.16,steady:.8},
  shoulder:{hz:1.05,damp:.5,share:.3,most:.3,steady:.14},
  elbow:{hz:1.5,damp:.5,share:.3,most:.3,steady:.25},
  pauldron:{hz:3.1,damp:.55,share:.1,most:.11,steady:1},
  gear:{hz:3.6,damp:.55,share:.1,most:.09,steady:.25}
}
// The same for a joint whose own drive is dead: nothing but its bearing holds it. In between it is as loose as the
// drive is worn.
const DEAD={
  shoulder:{hz:.62,damp:.2,share:.5,most:.5,steady:.2},
  elbow:{hz:1,damp:.2,share:.42,most:.42,steady:.26},
  gear:{hz:1.5,damp:.15,share:.6,most:.2,steady:.9}
}
const LIMBS={neck:1,shoulder:1,elbow:1}
const force=vector(),lag=vector(),now=vector(),axis=vector(),facing=new Quaternion(),frame=new Quaternion(),change=new Quaternion()

// The middle of what hangs from a joint, seen from the joint.
function middle(mech,name){
  const [part,side]=name.split('.')
  const to={neck:[0,.55,.35],shoulder:mech.joints['elbow.'+side]?.at,elbow:mech.joints['wrist.'+side]?.at}[part]
  if(part==='neck')return vector(...to)
  if(to)return vector(...to).sub(vector(...mech.joints[name].at))
  const sum=vector();let n=0
  for(const {joint,points} of Object.values(hull(mech)))if(joint===name)for(let i=0;i<points.length;i+=3,n++)sum.add(axis.fromArray(points,i))
  return n?sum.divideScalar(n):sum
}
export function follow(drive){
  const {mech,tempo,rig}=drive,own=mech.manner?.loose||{}
  // What the stance ties down, with all that hangs from it.
  const firm=new Set(mech.handling?.brace?.firm)
  for(const n of mech.order)if(firm.has(mech.joints[n].parent))firm.add(n)
  const stands=n=>!!n&&(n.startsWith('ankle.')||stands(mech.joints[n].parent))
  const loose=n=>rig.groups.gear.includes(n)
  const hangs=Object.values(mech.joints).filter(j=>j.parent&&!j.look&&!j.follow&&!j.spin).flatMap(j=>{
    const kind=loose(j.name)?'gear':j.name.split('.')[0]
    // What a foot carries is stood on, so it cannot swing.
    // The barrels of a gun are stiff, or a long muzzle would swing through the floor. What sits on a loose part
    // goes with it, or a fin on a pod would swing on top of the swing of the pod.
    if(!LOOSE[kind]||stands(j.parent)||j.name.includes(':')||kind==='gear'&&loose(j.parent))return []
    const set={...LOOSE[kind],...own[kind],...own[j.name]}
    // The forearm points the gun together with the shoulder above it.
    const aims=!!(j.aim||(kind==='elbow'&&mech.joints[j.parent].aim))
    return set.share?[{joint:j,set,whole:set,drive:['motor.'+j.name,j.name].find(id=>mech.works?.[id]),gone:0,dead:DEAD[kind],aims,firm:firm.has(j.name),limb:kind in LIMBS,springs:AXES.map(()=>new Spring({hz:set.hz/tempo,damp:set.damp}))}]:[]
  })
  const track=Object.fromEntries(Object.keys(mech.joints).map(n=>[n,{p:vector(),v:vector(),dv:vector()}]))
  const spins=Object.fromEntries([...new Set(hangs.map(h=>h.joint.parent))].map(n=>[n,{q:new Quaternion(),w:vector(),dw:vector()}]))
  let seen=-1,known=0
  drive.tracker={velocity:(name,out)=>known>1?out.copy(track[name].v):null}
  return {
    reset(){known=0;seen=-1;for(const h of hangs)for(const s of h.springs)s.reset()},
    settle(){this.reset()},
    // Where everything went since the last pose.
    solved(){
      const dt=(drive.tick-seen)*TIMESTEP
      if(known&&dt<=0)return
      facing.setFromAxisAngle(UP,drive.yaw)
      for(const [n,t] of Object.entries(track)){
        turned(now.copy(drive.joints[n].p),drive.yaw).add(drive.pos)
        if(known){lag.copy(now).sub(t.p).divideScalar(dt);t.dv.copy(lag).sub(t.v);t.v.copy(lag)}
        t.p.copy(now)
      }
      for(const [n,t] of Object.entries(spins)){
        frame.copy(facing).multiply(drive.joints[n].q)
        if(known){
          change.copy(t.q).invert().premultiply(frame);if(change.w<0)change.set(-change.x,-change.y,-change.z,-change.w)
          lag.set(change.x,change.y,change.z).multiplyScalar(2/dt);t.dw.copy(lag).sub(t.w);t.w.copy(lag)
        }
        t.q.copy(frame)
      }
      seen=drive.tick;known++
      // The first two poses only give a place and a speed.
      if(known<3)return
      for(const h of hangs){
        h.at??=middle(mech,h.joint.name);h.size??=Math.max(.35,h.at.length())
        const {dw,q}=spins[h.joint.parent]
        frame.copy(q).invert()
        // Pushed back by the change of speed at its pivot, and left behind by the turn of what carries it.
        force.copy(track[h.joint.name].dv).applyQuaternion(frame).clampLength(0,6)
        lag.copy(dw).applyQuaternion(frame).clampLength(0,4)
        axis.crossVectors(force,h.at).divideScalar(h.size*h.size).sub(lag)
        h.springs.forEach((s,i)=>s.kick(axis.getComponent(i)*h.set.share))
      }
    },
    step(dt){
      for(const h of hangs){
        const gone=drive.strain.k[h.drive]??0
        if(gone!==h.gone){
          h.gone=gone;h.set=Object.fromEntries(Object.entries(h.whole).map(([key,n])=>[key,n+((h.dead[key]??n)-n)*gone]))
          for(const s of h.springs)Object.assign(s,{hz:h.set.hz/tempo,damp:h.set.damp})
        }
        for(const s of h.springs)s.step(0,dt)
      }
    },
    pose(rig){
      const free=1-drive.stand.eased
      for(const {joint,set,aims,firm,limb,springs} of hangs){
        const w=(limb?rig.swing:1)*(aims?1+(set.steady-1)*drive.aiming:1)*(firm?free:1),[x,y,z]=springs.map(s=>w*set.most*Math.tanh(s.at/set.most))
        // The aim must not chase what swings by itself: two springs after each other never rest.
        if(x||y||z)rig.kick(joint.name,x,y,z)
      }
    }
  }
}
