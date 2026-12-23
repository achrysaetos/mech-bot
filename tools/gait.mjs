import assert from 'node:assert/strict'
import {writeFileSync, mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {Vector3, Quaternion} from 'three'
import {ConvexHull} from 'three/addons/math/ConvexHull.js'
import {Drive} from '../src/mech/drive.js'
import {DEMO, sequence} from '../src/mech/demo.js'
import {compile} from '../src/mech/build.js'
import {loadMech, pick} from './mechs.mjs'
import {touching, contact, world} from './motion/measure.mjs'

export const drills={
  demo:sequence,
  walk:t=>({forward:t<1.55?1:t<3?-1:0,steer:t>4&&t<6?1:0}),
  strafe:t=>({side:t<1.5?1:t<3?-1:0,steer:t>1&&t<4?-1:0}),
  burst:t=>({boost:t<1||t>2&&t<3,forward:t<1.1?1:t<3?-1:0,jump:t>1&&t<1.3}),
  orbit:t=>({forward:1,steer:1,side:1,jump:t>4&&t<4.2}),
  sprint:()=>({forward:1,boost:true}),
  // Into the stance from a walk, turning while it stands, out of it by itself and out of it by a boost.
  brace:t=>({forward:t<1||t>5.5&&t<7?1:0,steer:t>2&&t<3?1:0,brace:t>1&&t<4.5||t>7,boost:t>10&&t<10.5})
}
// The outermost points of every part. The lowest of them is the lowest point of the part in any pose.
export function hulls(root){
  return Object.fromEntries(root.children.map(part=>{
    const points=new Map()
    for(const {geometry:{attributes:{position:p}}} of part.children)for(let i=0;i<p.count;i++)points.set([p.getX(i),p.getY(i),p.getZ(i)].join(),new Vector3().fromBufferAttribute(p,i))
    const corners=new Set()
    for(const face of new ConvexHull().setFromPoints([...points.values()]).faces){
      let e=face.edge
      do{corners.add(e.head().point);e=e.next}while(e!==face.edge)
    }
    return [part.name,[...corners]]
  }))
}
// Run every drill and record how deep each part goes (spades may), how far planted feet slide, how far the
// leg solver misses, and the largest gap that opens between a joint and its parent.
export function drill(mech,shell){
  const drive=new Drive(mech),q=new Quaternion(),v=new Vector3(),results={}
  const spades=new Set(mech.brace?.bite?Object.keys(mech.brace.carried).flatMap(z=>mech.zones[z].parts):[])
  for(const [name,input] of Object.entries(drills)){
    drive.reset()
    const low={},gaps={},last=[]
    let err=0,extent=0,alt=0,slip=0
    for(let j=0;j<=120*DEMO;j++){
      if(j){drive.step(input((j-1)/120));drive.pose()}
      extent=Math.max(extent,drive.pos.length());alt=Math.max(alt,drive.altitude)
      drive.legs.forEach((l,i)=>{
        err=Math.max(err,l.error)
        // What the foot stood on a moment ago is still where it was, also while the foot rolls over it. On the way
        // into a stance and out of it the feet move.
        if(!touching(drive,l)||drive.brace&&!drive.stand.set){last[i]=null;return}
        if(last[i])slip=Math.max(slip,world(drive,l,last[i].point).sub(last[i].at).setY(0).length())
        const point=contact(drive,l);last[i]={point,at:world(drive,l,point)}
      })
      if(j%4)continue
      for(const {name,at,parent,move} of Object.values(mech.joints)){
        const here=drive.joints[name].p
        assert.ok(Number.isFinite(here.x+here.y+here.z+drive.joints[name].q.w),mech.id+': joint '+name+' has no position')
        if(!parent||move.length)continue
        const up=drive.joints[parent]
        v.fromArray(at).sub(new Vector3(...mech.joints[parent].at)).applyQuaternion(up.q).add(up.p)
        gaps[name]=Math.max(gaps[name]||0,v.distanceTo(here))
      }
      for(const part of Object.values(mech.parts)){
        if(drive.bite&&spades.has(part.name))continue
        const joint=drive.joints[part.joint],rest=mech.joints[part.joint].at
        const down=v.set(0,1,0).applyQuaternion(q.copy(joint.q).invert())
        let y=Infinity
        for(const p of shell[part.name])y=Math.min(y,p.x*down.x+p.y*down.y+p.z*down.z)
        y+=joint.p.y-(rest[0]*down.x+rest[1]*down.y+rest[2]*down.z)
        low[part.name]=Math.min(low[part.name]??Infinity,y)
      }
    }
    results[name]={steps:drive.steps,extent,alt,slip,err,low,gaps,travel:drive.pos.toArray(),yaw:drive.yaw}
  }
  return results
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const mech=await loadMech(pick().id),results=drill(mech,hulls(compile(mech,{audit:false}).root))
  mkdirSync('checks',{recursive:true});writeFileSync('checks/kinematics.json',JSON.stringify(results,null,2))
  for(const [name,o] of Object.entries(results)){
    const deepest=Object.entries(o.low).sort((a,b)=>a[1]-b[1])[0]
    console.log(name,{steps:o.steps,extent:+o.extent.toFixed(2),slip:+o.slip.toFixed(6),reach:+o.err.toFixed(6),lowest:deepest[0]+' '+deepest[1].toFixed(4),travel:o.travel.map(n=>+n.toFixed(3))})
    assert.ok(o.err<.001&&o.slip<.001,name+' linkage or stance')
    assert.ok(deepest[1]>=-.001,name+' ground contact')
    assert.ok(o.extent<=79.001,name+' perimeter')
  }
  if(mech.id==='kestrel'){
    assert.ok(results.demo.alt>2.8&&results.demo.steps>=8)
    assert.ok(Math.hypot(...results.demo.travel)<.001,'the demo ends where it starts')
  }
}
