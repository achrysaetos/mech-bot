// An ammunition belt, or any other row of links that hangs between moving parts. It runs through a few
// points on different joints, keeps its length, and slides along as it feeds a gun. Every link is a
// joint and a part of its own, so a belt that is shot through falls down link by link.
//   chains:{belt:{zone:'belt',pitch:.27,slack:.06,run:{'spun.rotaryR':1.6},draw:(f,i)=>{...},
//     through:[{joint:'chest',at:[-1.9,9.4,-2.9],dir:[-1,0,0],up:[0,1,0]},...]}}
// `at`, `dir` (the way the belt runs) and `up` (its outer face) are in model coordinates, at least two
// points. In the frame of a link +z is the way it runs, +y its outer face and x its width.
// `run` turns signals into metres of belt fed. The first and the last link belong inside something.
import {Vector3, Quaternion, Matrix4, Euler} from 'three'

const SAMPLES=10
const v=()=>new Vector3(),z=v(),y=v(),x=v(),turn=new Matrix4(),q=new Quaternion()

// The joints, parts and paths that a blueprint with `chains` gets.
export function string(spec){
  if(!spec.chains)return spec
  const out={...spec,joints:{...spec.joints},parts:{...spec.parts}},paths=[]
  for(const [name,c] of Object.entries(spec.chains)){
    const knots=c.through.map(({joint,at,dir,up})=>({joint,at:v().fromArray(at),dir:v().fromArray(dir).normalize(),up:v().fromArray(up).normalize()}))
    const {curve,length}=thread(knots,1),count=Math.round(length*(1+(c.slack??.04))/c.pitch)
    const path={name,knots,links:[],pitch:c.pitch,length:count*c.pitch,run:Object.entries(c.run||{})}
    lay(path,fit(knots,path.length),0,(i,at,way)=>{
      const link=name+'.'+i,e=new Euler().setFromQuaternion(way)
      path.links.push({joint:link,rest:way.clone().invert()})
      // The parent only tells which limb the link belongs to. lay() decides where it goes.
      out.joints[link]={parent:c.through[0].joint,at:at.toArray(),chain:name}
      out.parts[link]={joint:link,at:at.toArray(),turn:[e.x,e.y,e.z],zone:c.zone,hit:c.hit?.(i),draw:f=>c.draw(f,i,count)}
    })
    paths.push(path)
  }
  return {...out,chains:paths}
}
// Put every link where the joints are now.
export function haul(path,{joints,mech},s){
  const knots=path.knots.map(k=>{
    const {p,q}=joints[k.joint],rest=mech.joints[k.joint].at
    return {at:v().copy(k.at).sub(x.fromArray(rest)).applyQuaternion(q).add(p),dir:k.dir.clone().applyQuaternion(q),up:k.up.clone().applyQuaternion(q)}
  })
  const fed=path.run.reduce((sum,[signal,gain])=>sum+gain*(s[signal]??0),0)/path.pitch
  lay(path,fit(knots,path.length),fed-Math.floor(fed),(i,at,way)=>{
    const {joint,rest}=path.links[i],out=joints[joint]
    out.p.copy(at);out.q.copy(way).multiply(rest)
  })
}

// Points along the path. `loose` lengthens the bends, which is how the belt gets rid of its slack.
function thread(knots,loose){
  const curve=[];let length=0
  for(let i=0;i<knots.length-1;i++){
    const a=knots[i],b=knots[i+1],reach=a.at.distanceTo(b.at)*loose
    for(let k=i?1:0;k<=SAMPLES;k++){
      const t=k/SAMPLES,u=1-t,at=v().copy(a.at).multiplyScalar(u*u*(1+2*t)).addScaledVector(b.at,t*t*(3-2*t)).addScaledVector(a.dir,reach*u*u*t).addScaledVector(b.dir,-reach*t*t*u)
      if(curve.length)length+=at.distanceTo(curve.at(-1).at)
      curve.push({at,s:length,up:v().copy(a.up).lerp(b.up,t)})
    }
  }
  return {curve,length}
}
function fit(knots,length){
  let lo=.35,hi=3,best
  for(let i=0;i<7;i++){const mid=(lo+hi)/2;best=thread(knots,mid);if(best.length<length)lo=mid;else hi=mid}
  return best
}
// Even steps along the curve. A belt that is pulled tighter than it is long opens its joints a little.
function lay({pitch,length:own},{curve,length},phase,put){
  const count=Math.round(own/pitch),step=length/count
  for(let i=0,k=1;i<count;i++){
    const s=(i+phase)*step
    while(k<curve.length-1&&curve[k].s<s)k++
    const a=curve[k-1],b=curve[k],t=(s-a.s)/(b.s-a.s||1),c=curve[Math.min(k+1,curve.length-1)],d=curve[Math.max(k-2,0)]
    // The way it runs, blended between the neighbours, so that links turn smoothly.
    z.copy(b.at).sub(d.at).normalize().lerp(x.copy(c.at).sub(a.at).normalize(),t).normalize()
    y.copy(a.up).lerp(b.up,t).addScaledVector(z,-y.dot(z)).normalize()
    turn.makeBasis(x.copy(y).cross(z),y,z)
    put(i,a.at.clone().lerp(b.at,t),q.setFromRotationMatrix(turn))
  }
}
