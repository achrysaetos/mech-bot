import {Vector3, Quaternion} from 'three'

const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3(),q=new Quaternion()
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))

function sphere(from,step,centre,r,best){
  a.copy(from).sub(centre)
  const k=step.lengthSq(),h=a.dot(step),l=a.lengthSq()-r*r
  if(l<=0)return 0
  const root=h*h-k*l
  if(root<0||k===0)return best
  const t=(-h-Math.sqrt(root))/k
  return t>=0&&t<best?t:best
}
function capsule(from,step,v,r,best){
  best=sphere(from,step,v.b,r,sphere(from,step,v.a,r,best))
  const axis=b.copy(v.b).sub(v.a),len=axis.lengthSq()
  if(best===0||len<1e-9)return best
  const m=c.copy(from).sub(v.a),md=m.dot(axis),nd=step.dot(axis)
  const k=len*step.lengthSq()-nd*nd,h=len*m.dot(step)-nd*md,l=len*(m.lengthSq()-r*r)-md*md
  if(l<=0&&md>=0&&md<=len)return 0
  const root=h*h-k*l
  if(k<1e-12||root<0)return best
  const t=(-h-Math.sqrt(root))/k,along=md+t*nd
  return t>=0&&t<best&&along>=0&&along<=len?t:best
}
function box(from,step,v,r,best){
  q.copy(v.turn).invert()
  const p=a.copy(from).sub(v.at).applyQuaternion(q).toArray(),s=b.copy(step).applyQuaternion(q).toArray()
  let enter=0,leave=best
  for(let i=0;i<3;i++){
    const h=v.half[i]+r
    if(Math.abs(s[i])<1e-12){if(Math.abs(p[i])>h)return best;continue}
    const u=(-h-p[i])/s[i],w=(h-p[i])/s[i]
    enter=Math.max(enter,Math.min(u,w));leave=Math.min(leave,Math.max(u,w))
    if(enter>leave)return best
  }
  return enter
}
// First contact of a ball of radius r that moves from `from` by `step`, as a fraction of the
// step. Returns `best` when it stays clear or touches later than that.
export const cast=(from,step,v,r=0,best=Infinity)=>v.shape==='box'?box(from,step,v,r,best):capsule(from,step,v,v.r+r,best)

// Distance from a point to the surface of a volume. Zero inside.
export function gap(p,v){
  if(v.shape==='box'){
    d.copy(p).sub(v.at).applyQuaternion(q.copy(v.turn).invert())
    return Math.hypot(...d.toArray().map((n,i)=>Math.max(0,Math.abs(n)-v.half[i])))
  }
  const axis=b.copy(v.b).sub(v.a),t=clamp(c.copy(p).sub(v.a).dot(axis)/(axis.lengthSq()||1),0,1)
  return Math.max(0,d.copy(v.a).addScaledVector(axis,t).distanceTo(p)-v.r)
}
