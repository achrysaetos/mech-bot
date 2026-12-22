// A lofted armour shell that remembers its sections, so trim, panels and fittings can be placed
// exactly on its slanted faces. Sections are [t, [[u,v],...]] with the same number of points.
// Axis y: u,v are x,z. Axis z: x,y. Axis x: z,y.
import {Vector3, Matrix4, Quaternion} from 'three'
import {ccw, insetPoly} from '../../geometry-quality-kit/procedural-mesh.js'

const lerp=(a,b,f)=>a+(b-a)*f
const lift={x:(u,v,t)=>[t,v,u],y:(u,v,t)=>[u,t,v],z:(u,v,t)=>[u,v,t]}
export class Shell{
  constructor(axis,secs){this.axis=axis;this.secs=secs.map(([t,p])=>[t,ccw(p)]).sort((a,b)=>a[0]-b[0])}
  get lo(){return this.secs[0][0]}
  get hi(){return this.secs.at(-1)[0]}
  // The outline at height t.
  cut(t,grow=0){
    const s=this.secs;let i=0;while(i<s.length-2&&t>s[i+1][0])i++
    const f=(t-s[i][0])/(s[i+1][0]-s[i][0]),p=s[i][1].map((q,k)=>q.map((n,j)=>lerp(n,s[i+1][1][k][j],f)))
    return grow?insetPoly(p,-grow):p
  }
  // One solid from t0 to t1.
  piece(f,mat,t0=this.lo,t1=this.hi,{bevel=.022,grow=0}={}){
    const inner=this.secs.map(s=>s[0]).filter(t=>t>t0+.03&&t<t1-.03)
    f.hull(mat,this.axis,[t0,...inner,t1].map(t=>[t,0,0,0,0,this.cut(t,grow)]),bevel)
    return this
  }
  // Separate plates with open joints between them. mats is one finish or a list.
  stack(f,mats,cuts=[],{gap=.035,...o}={}){
    const edge=[this.lo,...cuts,this.hi]
    for(let i=0;i<edge.length-1;i++)this.piece(f,Array.isArray(mats)?mats[i%mats.length]:mats,edge[i]+(i?gap/2:0),edge[i+1]-(i<edge.length-2?gap/2:0),o)
    return this
  }
  band(f,mat,t0,t1,grow=.012,bevel=.004){return this.piece(f,mat,t0,t1,{grow,bevel})}
  // A frame on face `edge` (from point edge to edge+1) at height t, fraction u. Z is outward, Y runs up.
  on(f,edge,t,u=.5,out=0){
    const e=.02,h=lift[this.axis],n=this.secs[0][1].length
    const at=(tt,uu)=>{const p=this.cut(tt),a=p[(edge+n)%n],b=p[(edge+1+n)%n];return new Vector3(...h(lerp(a[0],b[0],uu),lerp(a[1],b[1],uu),tt))}
    const c=at(t,u),along=at(t,1).sub(at(t,0)).normalize()
    const rise=at(Math.min(this.hi,t+e),u).sub(at(Math.max(this.lo,t-e),u)).normalize()
    const z=new Vector3().crossVectors(along,rise).normalize()
    const mid=this.cut(t).reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0])
    if(z.dot(c.clone().sub(new Vector3(...h(mid[0],mid[1],t))))<0)z.negate()
    let y=this.axis==='y'?rise.clone():new Vector3(0,1,0)
    y.addScaledVector(z,-y.dot(z));if(y.length()<.15){y=rise.clone();y.addScaledVector(z,-y.dot(z))}
    y.normalize()
    const x=new Vector3().crossVectors(y,z)
    return f.at(c.addScaledVector(z,out).toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)))
  }
  // Fasteners along a face at height t.
  rivets(f,edge,t,us,r=.024,mat){for(const u of us)this.on(f,edge,t,u).bolt(0,0,0,r,mat);return this}
}
// An octagon-like outline around a centre, handy for limbs: half width, front, back, corner cut.
export const oct=(w,front,back,c=.3,x=0)=>[[x-w+c,front],[x-w,front-c],[x-w,back+c],[x-w+c,back],[x+w-c,back],[x+w,back+c],[x+w,front-c],[x+w-c,front]]
// The largest inset, up to c, that keeps every edge of the outline pointing the same way.
const safe=(p,c)=>{
  const n=p.length,ok=d=>{const q=insetPoly(p,d);return p.every((a,i)=>{const b=p[(i+1)%n],u=q[i],v=q[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);return ((b[0]-a[0])*(v[0]-u[0])+(b[1]-a[1])*(v[1]-u[1]))/L>Math.min(.012,L*.3)})}
  while(c>.004&&!ok(c))c*=.8
  return c
}
// A thick armour slab: any convex outline, facing +Z of the frame, with a deep chamfer all round and
// a dark backing that shows as a shadow line.
export function slab(f,mat,outline,{t=.3,c=.1,back=.05,b=.012,under='gap'}={}){
  const p=ccw(outline),n=p.length
  // Sharp points leave no room for the extra edge facet.
  const sharp=p.some((q,i)=>{const a=p[(i+n-1)%n],d=p[(i+1)%n],u=[q[0]-a[0],q[1]-a[1]],v=[d[0]-q[0],d[1]-q[1]];return u[0]*v[0]+u[1]*v[1]<-.12*Math.hypot(...u)*Math.hypot(...v)||Math.hypot(...u)<b*4})
  let k=safe(p,c+b)-b;if(k<.004){k=safe(p,c)*.6;b=k*.4}
  if(under){const u=insetPoly(p,safe(p,.05));f.plate(under,'z',u,-t-back,-t+.05,.006)}
  f.hull(mat,'z',[[-t,0,0,0,0,p],[-Math.min(c,t*.7)*.8,0,0,0,0,p],[0,0,0,0,0,insetPoly(p,k)]],sharp?0:b*.8)
  return f
}
export const mirrorX=p=>[...p,...p.filter(q=>Math.abs(q[0])>1e-6).map(([x,y])=>[-x,y]).reverse()]
// Scale and shift an outline.
export const fit=(p,sx,sy=sx,dx=0,dy=0)=>p.map(([x,y])=>[x*sx+dx,y*sy+dy])
// Which face of an outline points forwards, outwards, or in between.
export function edges(sh){
  const p=sh.cut((sh.lo+sh.hi)/2),n=p.length,out={},mid=p.reduce((s,q)=>[s[0]+q[0]/n,s[1]+q[1]/n],[0,0])
  const best=(name,dir)=>{let top=-9,k=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];let m=[b[1]-a[1],a[0]-b[0]];const l=Math.hypot(...m);m=m.map(v=>v/l);if(m[0]*((a[0]+b[0])/2-mid[0])+m[1]*((a[1]+b[1])/2-mid[1])<0)m=m.map(v=>-v);const d=m[0]*dir[0]+m[1]*dir[1];if(d>top){top=d;k=i}}out[name]=k}
  for(const [n,d] of Object.entries({up:[0,1],out:[1,0],in:[-1,0],down:[0,-1],upout:[.707,.707],downout:[.707,-.707],upin:[-.707,.707],downin:[-.707,-.707]}))best(n,d)
  return out
}
