import {Vector3, Quaternion, MathUtils} from 'three'

const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3(),q=new Quaternion()
const {clamp}=MathUtils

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
// Cover with holes in it: v is the box around the blocks that still stand, v.boxes are the blocks as
// [x0,y0,z0,x1,y1,z1] in the frame of their piece.
function blocks(from,step,v,r,best){
  if(box(from,step,v,r,best)===best)return best
  const {x,z,cos,sin}=v.piece,px=from.x-x,pz=from.z-z
  const p=[px*cos-pz*sin,from.y,px*sin+pz*cos],s=[step.x*cos-step.z*sin,step.y,step.x*sin+step.z*cos]
  search:for(const b of v.boxes){
    let enter=0,leave=best
    for(let i=0;i<3;i++){
      const lo=b[i]-r,hi=b[i+3]+r
      if(Math.abs(s[i])<1e-12){if(p[i]<lo||p[i]>hi)continue search;continue}
      const u=(lo-p[i])/s[i],w=(hi-p[i])/s[i]
      enter=Math.max(enter,Math.min(u,w));leave=Math.min(leave,Math.max(u,w))
      if(enter>leave)continue search
    }
    best=enter
  }
  return best
}
// Upright and round, from the floor to v.height.
function pillar(from,step,v,r,best){
  const x=from.x-v.x,z=from.z-v.z,reach=v.r+r,k=step.x*step.x+step.z*step.z,h=x*step.x+z*step.z,l=x*x+z*z-reach*reach
  let enter=0,leave=best
  if(k<1e-12){if(l>0)return best}
  else{
    const root=h*h-k*l
    if(root<0)return best
    enter=Math.max(0,(-h-Math.sqrt(root))/k);leave=Math.min(best,(-h+Math.sqrt(root))/k)
  }
  const low=-r-from.y,high=v.height+r-from.y
  if(Math.abs(step.y)<1e-12){if(low>0||high<0)return best}
  else{const u=low/step.y,w=high/step.y;enter=Math.max(enter,Math.min(u,w));leave=Math.min(leave,Math.max(u,w))}
  return enter>leave?best:enter
}
// First contact of a ball of radius r that moves from `from` by `step`, as a fraction of the
// step. Returns `best` when it stays clear or touches later than that. Boxes grow by r with
// square corners, so a ball that passes a corner can count as touching up to .73 r early.
export function cast(from,step,v,r=0,best=Infinity){
  if(v.shape==='box')return v.boxes?blocks(from,step,v,r,best):box(from,step,v,r,best)
  return v.shape==='pillar'?pillar(from,step,v,r,best):capsule(from,step,v,v.r+r,best)
}
// The first of several volumes that it touches: {t,zone}, or null when none comes before `best`. Volumes are
// rounder than the body, so a plate that lies on it can sink into one. A plate with `over` still counts when
// it follows within that many metres of a `body` volume. A shield or a gun in front of it does stop the shot.
export function first(from,step,volumes,r,best=Infinity){
  const wall=best
  let hit=null
  for(const v of volumes){const t=cast(from,step,v,r,best);if(t<best){best=t;hit={t,zone:v.zone}}}
  if(!hit)return hit
  const plates=volumes.filter(v=>v.over),{t:skin}=hit,length=step.length()
  if(!plates.length)return hit
  let plate=null,cap=wall
  for(const v of volumes)if(!v.over&&!v.body)cap=cast(from,step,v,r,cap)
  for(const v of plates){
    const late=Math.min(cap,skin+v.over/length,plate?plate.t:Infinity),t=cast(from,step,v,r,late)
    if(t<late)plate={t,zone:v.zone}
  }
  return plate||hit
}

// Distance from a point to the surface of a volume. Zero inside.
export function gap(p,v){
  if(v.shape==='box'){
    d.copy(p).sub(v.at).applyQuaternion(q.copy(v.turn).invert())
    return Math.hypot(...d.toArray().map((n,i)=>Math.max(0,Math.abs(n)-v.half[i])))
  }
  const axis=b.copy(v.b).sub(v.a),t=clamp(c.copy(p).sub(v.a).dot(axis)/(axis.lengthSq()||1),0,1)
  return Math.max(0,d.copy(v.a).addScaledVector(axis,t).distanceTo(p)-v.r)
}
// The volume closest to a point: how far it is, its zone and its middle.
export function nearest(p,volumes){
  let best={near:Infinity,zone:null,at:p}
  for(const v of volumes){
    const near=gap(p,v)
    if(near<best.near)best={near,zone:v.zone,at:v.shape==='box'?v.at:v.a.clone().lerp(v.b,.5)}
  }
  return best
}
// Scenery as it is written in the arena: {at:[x,z],size:[w,h,d],yaw} or {at:[x,z],r,height}. `id`, `kind` and
// `material` are there for whoever breaks it, plays its sound or draws it.
export function solid({at:[x,z],size,yaw=0,r,height,id,kind,material}){
  return size
    ?{id,kind,material,shape:'box',x,z,yaw,height:size[1],half:size.map(n=>n/2),at:new Vector3(x,size[1]/2,z),turn:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw)}
    :{id,kind,material,shape:'pillar',x,z,yaw:0,r,height}
}
