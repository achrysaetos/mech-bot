// How worn arms, turrets and barrels are carried. An arm whose shoulder drive is worn hangs down when it has nothing
// to aim at, and is held close to the body when it has. The body heaves it up. Forearms with a worn elbow shake,
// guns on a worn mount droop, and a barrel that was hit is bent. All of it grows with the wear and has no steps.
// What the drive itself can no longer do is in servo.js, how loose parts swing in follow.js.
import {Vector3, MathUtils} from 'three'
import {Spring} from './spring.js'
import {quat} from './drive.js'

const {clamp,damp,smoothstep}=MathUtils,{abs,exp,min}=Math,UP=new Vector3(0,1,0)
const BENT=7              // how many times further a barrel is bent to the eye than for its shots
const LIMP=side=>({['shoulder.'+side]:[.1,0,0],['elbow.'+side]:[.34,0,0]}) // how a dead arm hangs, in radians from the rest pose
const TUCK=.46            // radians that the elbow is bent more, to carry the gun close to the body
const SAG={down:.3,tilt:-.2} // a dead shoulder sinks in its mount: metres, and radians that its plate tips outwards
const LEAN=.1             // radians that the chest hangs over to the side of the dead arm
const HEAVE={chest:.17,roll:.15,sink:.3} // what the body does to get a dead arm up: radians back, radians to the other side, metres down
const FULL=.24            // radians that a gun has to come up for the whole of it
const SHAKE=[.006,.017,.038],HZ=1.7 // radians that a dead elbow shakes at rest, on top of it while it holds a gun up, and right after a shot
const NOD=.11,CANT=.15    // radians that a gun on a dead mount hangs below its line, and leans over to its side
const JERK=1.1            // radians a second that a dead drive shakes its load with when it breaks loose

export const slack=drive=>{
  const {mech,stand}=drive,{tempo=1,size=1}=drive,spring=(hz,damp)=>new Spring({hz:hz/tempo,damp}),seen={}
  const arms=['L','R'].filter(side=>mech.works['shoulder.'+side]&&mech.works['elbow.'+side]).map((side,i)=>({side,s:i?-1:1,joints:['shoulder.'+side,'elbow.'+side],limp:Object.entries(mech.handling?.limp?.[side]??LIMP(side)),
    aims:!!mech.joints['shoulder.'+side].aim,firm:!!mech.handling?.brace?.firm?.includes('shoulder.'+side),heave:spring(.95,.6),shake:spring(2.5,.16),shot:0,stuck:false,there:1}))
  // An arm without a gun to aim gives up what it holds with all that turns on it, but for a gun that turns by itself.
  for(const a of arms)a.falls=a.aims?a.joints:drive.rig.groups['arm'+a.side].filter(n=>a.joints.includes(n)||!mech.joints[n].aim)
  const works=Object.values(mech.works),mounts=works.filter(w=>w.kind==='motor').map(w=>({id:w.id,joint:w.turns,side:Math.sign(mech.joints[w.turns].at[0]),shake:spring(2.8,.16),stuck:false}))
  // The joints that the barrels hang from, and the ways to their left and up. A mount on a limb has no barrel of its own.
  const barrels=works.filter(w=>w.kind==='barrel').flatMap(w=>[...new Map(w.mounts.map(m=>[mech.mounts[m].joint,m])).values()].flatMap(mount=>{
    const {joint,dir}=mech.mounts[mount],line=new Vector3(...dir),left=new Vector3().crossVectors(UP,line).normalize()
    return /^(shoulder|elbow|wrist)\./.test(joint)?[]:[{id:w.id,mount,joint,left,up:line.cross(left),now:[0,0]}]
  }))
  const ids=works.filter(w=>['shoulder','elbow','motor'].includes(w.kind)).map(w=>w.id),axis=new Vector3()
  // It breaks loose with a jolt that runs through what hangs from it.
  const loose=(row,joint,gone)=>{const {stuck=false}=drive.offsets[joint]??{};if(row.stuck&&!stuck)row.shake.kick(-JERK*gone);row.stuck=stuck}
  let free=1
  return {
    reset(){
      for(const id of ids)seen[id]=drive.strain.k[id]??0
      for(const b of barrels)b.now=[...drive.strain.bend[b.mount]??[0,0]]
      for(const a of arms){a.heave.reset();a.shake.reset();a.shot=0;a.there=stand.gone.has('arm'+a.side)?0:1}
      for(const m of mounts)m.shake.reset()
    },
    hear(e){if(e.type==='fire'){const side=drive.kickback?.guns[e.weapon]?.[e.mount]?.side;for(const a of arms)if(a.side===side)a.shot=1}},
    step(dt){
      const {k,bend}=drive.strain
      for(const id of ids)seen[id]=damp(seen[id],k[id]??0,4,dt)
      for(const b of barrels)b.now=b.now.map((n,i)=>damp(n,bend[b.mount]?.[i]??0,18,dt))
      free=damp(free,drive.swap?0:1,5,dt)
      for(const a of arms){
        const [shoulder]=a.joints,gone=seen[shoulder],at=drive.offsets[shoulder]
        loose(a,shoulder,gone)
        // The body has nothing to heave for once the arm is off.
        a.there=damp(a.there,stand.gone.has('arm'+a.side)?0:1,4,dt)
        a.heave.step(at?.goal&&!at.stuck&&!stand.gone.has('arm'+a.side)?gone*clamp(at.rise/FULL,-.2,1):0,dt);a.shake.step(0,dt);a.shot*=exp(-1.6*dt)
      }
      for(const m of mounts){loose(m,m.joint,seen[m.id]);m.shake.step(0,dt)}
    },
    pose(rig,s){
      arms.forEach(({side,s:out,joints:[shoulder,elbow],falls,there,limp,aims,firm,heave,shake,shot},i)=>{
        // A shield that hangs would stand on the floor when the hips are low.
        const gone=seen[shoulder]*there,weak=seen[elbow]*there,hold=1-(firm?1:.8)*stand.eased
        if(gone>.001){
          const given=gone*free*hold,hung=given*(aims?1-s.aiming:1-min(1,2*(drive.deep?.[side]??0))),held=aims?given*s.aiming:0,h=heave.at
          rig.take(falls,hung)
          for(const [joint,[x,y,z]] of limp)rig.turn(joint,x*hung,y*hung,z*hung)
          if(aims){rig.turn(shoulder,TUCK*held);rig.turn(elbow,-TUCK*held)}
          rig.turn('chest',-HEAVE.chest*h,0,out*(HEAVE.roll*h-LEAN*given));rig.turn('neck',HEAVE.chest*h*.7,0,out*LEAN*.8*given)
          for(const joint of [shoulder,'pauldron.'+side])rig.move(joint,0,-SAG.down*given*size,0)
          rig.turn('pauldron.'+side,0,0,out*SAG.tilt*given)
          rig.move('base',0,-HEAVE.sink*h*size,0)
          rig.kick(shoulder,shake.at*.5);rig.kick(elbow,shake.at)
        }
        if(weak>.001){
          const far=weak*(SHAKE[0]+SHAKE[1]*(aims?s.aiming:.5)+SHAKE[2]*shot)
          rig.kick(elbow,far*rig.noise(31+i*7,HZ/tempo),far*.8*rig.noise(33+i*7,HZ*.83/tempo),0)
        }
      })
      for(const {id,joint,side,shake} of mounts)if(seen[id]>.001)rig.kick(joint,NOD*seen[id]*s.aiming+shake.at,0,-side*CANT*seen[id])
      for(const {joint,left,up,now:[x,y]} of barrels)if(abs(x)+abs(y)>1e-4){
        axis.copy(up).multiplyScalar(x*BENT).addScaledVector(left,-y*BENT)
        // A gun that turns on its own mount takes its left and its right along.
        const at=drive.offsets[joint]
        if(at)axis.applyQuaternion(quat(at.pitch,at.yaw))
        rig.kick(joint,axis.x,axis.y,axis.z)
      }
    }
  }
}
