// An ammunition belt, or any other row of links that hangs between moving parts. It runs through a few
// points on different joints, keeps its length, and slides along as it feeds a gun. Every link is a
// joint and a part of its own, so a belt that is shot through falls down link by link.
//   chains:{belt:{zone:'belt',pitch:.27,slack:.06,run:{'spun.rotaryR':1.6},draw:(f,i)=>{...},
//     through:[{joint:'chest',at:[-1.9,9.4,-2.9],dir:[-1,0,0],up:[0,1,0]},...]}}
// `at`, `dir` (the way the belt runs) and `up` (its outer face) are in model coordinates, at least two
// points. In the frame of a link +z is the way it runs, +y its outer face and x its width.
// `run` turns signals into metres of belt fed. The first and the last link belong inside something.
import {Vector3, Quaternion, Matrix4, Euler} from 'three'

const SAMPLES=10,TRIES=7
const v=()=>new Vector3(),x=v(),y=v(),z=v(),turn=new Matrix4()

// The joints, parts and paths that a blueprint with `chains` gets.
export function string(spec){
  if(!spec.chains)return spec
  const out={...spec,joints:{...spec.joints},parts:{...spec.parts}},paths=[]
  for(const [name,c] of Object.entries(spec.chains)){
    const {pitch,zone,slack=.04}=c
    const knots=c.through.map(({joint,at,dir,up})=>({joint,at:v().fromArray(at),dir:v().fromArray(dir).normalize(),up:v().fromArray(up).normalize()}))
    const curve=new Curve(knots.length)
    knots.forEach((k,i)=>curve.set(i,k.at,k.dir,k.up))
    const count=Math.round(curve.draw(1)*(1+slack)/pitch),path={name,knots,links:[],pitch,length:count*pitch,run:Object.entries(c.run||{})}
    curve.reach(path.length)
    for(let i=0;i<count;i++){
      const link=name+'.'+i,at=v(),way=new Quaternion()
      curve.lay(i,count,0,at,way)
      const e=new Euler().setFromQuaternion(way)
      path.links.push({joint:link,rest:way.clone().invert()})
      // The parent only tells which limb the link belongs to. haul() decides where it goes.
      out.joints[link]={parent:c.through[0].joint,at:at.toArray(),chain:name}
      out.parts[link]={joint:link,at:at.toArray(),turn:[e.x,e.y,e.z],zone,hit:c.hit?.(i),draw:f=>c.draw(f,i,count)}
    }
    paths.push(path)
  }
  return {...out,chains:paths}
}
// Put every link where the joints are now. Each drive has its own curve, and nothing is made on the way.
export function haul(path,drive,s){
  const {joints,mech}=drive,curve=(drive.curves??=new Map()).get(path)||new Curve(path.knots.length),count=path.links.length
  drive.curves.set(path,curve)
  for(let i=0;i<path.knots.length;i++){
    const k=path.knots[i],{p,q}=joints[k.joint],[a,b,c]=mech.joints[k.joint].at
    x.set(k.at.x-a,k.at.y-b,k.at.z-c).applyQuaternion(q).add(p)
    curve.set(i,x,y.copy(k.dir).applyQuaternion(q),z.copy(k.up).applyQuaternion(q))
  }
  curve.reach(path.length)
  let fed=0
  for(const [signal,gain] of path.run)fed+=gain*(s[signal]??0)
  fed/=path.pitch;fed-=Math.floor(fed)
  for(let i=0;i<count;i++){
    const {joint,rest}=path.links[i],out=joints[joint]
    curve.lay(i,count,fed,out.p,out.q)
    out.q.multiply(rest)
  }
}

// A smooth curve through the knots, as points with the distance along it and the outer face.
class Curve{
  constructor(n){
    this.n=n;this.size=(n-1)*SAMPLES+1;this.knots=Array.from({length:n},()=>({at:v(),dir:v(),up:v()}))
    for(const key of ['x','y','z','s','u','v','w'])this[key]=new Float64Array(this.size)
  }
  set(i,at,dir,up){const k=this.knots[i];k.at.copy(at);k.dir.copy(dir);k.up.copy(up)}
  // `loose` lengthens the bends, which is how the belt gets rid of its slack. Returns the length.
  draw(loose){
    let i=0,length=0
    for(let j=0;j<this.n-1;j++){
      const a=this.knots[j],b=this.knots[j+1],r=a.at.distanceTo(b.at)*loose
      for(let k=j?1:0;k<=SAMPLES;k++,i++){
        const t=k/SAMPLES,m=1-t,A=m*m*(1+2*t),B=t*t*(3-2*t),C=r*m*m*t,D=-r*t*t*m
        this.x[i]=a.at.x*A+b.at.x*B+a.dir.x*C+b.dir.x*D
        this.y[i]=a.at.y*A+b.at.y*B+a.dir.y*C+b.dir.y*D
        this.z[i]=a.at.z*A+b.at.z*B+a.dir.z*C+b.dir.z*D
        this.u[i]=a.up.x*m+b.up.x*t;this.v[i]=a.up.y*m+b.up.y*t;this.w[i]=a.up.z*m+b.up.z*t
        if(i)length+=Math.hypot(this.x[i]-this.x[i-1],this.y[i]-this.y[i-1],this.z[i]-this.z[i-1])
        this.s[i]=length
      }
    }
    return length
  }
  // Take the slack that makes it this long, or as near as it gets.
  reach(length){
    let lo=.35,hi=3
    for(let i=0;i<TRIES;i++){const mid=(lo+hi)/2;if(this.draw(mid)<length)lo=mid;else hi=mid}
  }
  // The middle and the turn of link i of `count`. A belt pulled tighter than it is long opens its joints a little.
  lay(i,count,phase,at,way){
    const {size,s}=this,far=s[size-1]*(i+phase)/count
    let lo=0,hi=size-1
    while(hi-lo>1){const mid=(lo+hi)>>1;if(s[mid]<=far)lo=mid;else hi=mid}
    const t=(far-s[lo])/(s[hi]-s[lo]||1),before=Math.max(lo-1,0),after=Math.min(hi+1,size-1)
    // The way it runs, blended between the neighbours, so that links turn smoothly.
    this.way(before,hi,z);this.way(lo,after,x);z.lerp(x,t).normalize()
    y.set(this.u[lo]+(this.u[hi]-this.u[lo])*t,this.v[lo]+(this.v[hi]-this.v[lo])*t,this.w[lo]+(this.w[hi]-this.w[lo])*t)
    y.addScaledVector(z,-y.dot(z)).normalize()
    way.setFromRotationMatrix(turn.makeBasis(x.copy(y).cross(z),y,z))
    at.set(this.x[lo]+(this.x[hi]-this.x[lo])*t,this.y[lo]+(this.y[hi]-this.y[lo])*t,this.z[lo]+(this.z[hi]-this.z[lo])*t)
  }
  way(a,b,out){return out.set(this.x[b]-this.x[a],this.y[b]-this.y[a],this.z[b]-this.z[a]).normalize()}
}
