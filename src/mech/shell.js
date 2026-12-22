// Armour outlines and shells that know where their own faces are. Import what you need next to a Forge.
import {Vector3, Matrix4, Quaternion} from 'three'
import {ccw, insetPoly} from '../../geometry-quality-kit/procedural-mesh.js'

const lerp=(a,b,f)=>a+(b-a)*f
const lift={x:(u,v,t)=>[t,v,u],y:(u,v,t)=>[u,t,v],z:(u,v,t)=>[u,v,t]}

// A lofted shell that remembers its sections, so that trim, panels and fittings sit exactly on its
// slanted faces. A section is [t,[[u,v],...]], with the same number of points in each. u and v are
// x and z for axis y, x and y for axis z, z and y for axis x.
export class Shell{
  constructor(axis,sections){this.axis=axis;this.secs=sections.map(([t,p])=>[t,ccw(p)]).sort((a,b)=>a[0]-b[0])}
  get lo(){return this.secs[0][0]}
  get hi(){return this.secs.at(-1)[0]}
  // The outline at t.
  cut(t,grow=0){
    const s=this.secs;let i=0
    while(i<s.length-2&&t>s[i+1][0])i++
    const f=(t-s[i][0])/(s[i+1][0]-s[i][0]),p=s[i][1].map((q,k)=>q.map((n,j)=>lerp(n,s[i+1][1][k][j],f)))
    return grow?insetPoly(p,-grow):p
  }
  // One solid from t0 to t1.
  piece(f,mat,t0=this.lo,t1=this.hi,{bevel=.022,grow=0}={}){
    const inner=this.secs.map(s=>s[0]).filter(t=>t>t0+.03&&t<t1-.03)
    f.hull(mat,this.axis,[t0,...inner,t1].map(t=>[t,0,0,0,0,this.cut(t,grow)]),bevel)
    return this
  }
  // Separate plates with open joints at `cuts`. mats is one finish or a list to go round.
  stack(f,mats,cuts=[],{gap=.035,...o}={}){
    const edge=[this.lo,...cuts,this.hi],list=[].concat(mats)
    for(let i=0;i<edge.length-1;i++)this.piece(f,list[i%list.length],edge[i]+(i?gap/2:0),edge[i+1]-(i<edge.length-2?gap/2:0),o)
    return this
  }
  // A thin belt around the shell.
  band(f,mat,t0,t1,grow=.012,bevel=.004){return this.piece(f,mat,t0,t1,{grow,bevel})}
  // A frame on the face between points `edge` and `edge`+1, at t and a fraction u along it. Its z
  // axis points out of the shell and its y axis runs up.
  on(f,edge,t,u=.5,out=0){
    const h=lift[this.axis],n=this.secs[0][1].length,e=.02
    const at=(t,u)=>{const p=this.cut(t),a=p[(edge+n)%n],b=p[(edge+1+n)%n];return new Vector3(...h(lerp(a[0],b[0],u),lerp(a[1],b[1],u),t))}
    const c=at(t,u),along=at(t,1).sub(at(t,0)).normalize()
    const rise=at(Math.min(this.hi,t+e),u).sub(at(Math.max(this.lo,t-e),u)).normalize()
    const z=along.cross(rise).normalize()
    const mid=this.cut(t).reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0])
    if(z.dot(c.clone().sub(new Vector3(...h(mid[0],mid[1],t))))<0)z.negate()
    const level=v=>v.addScaledVector(z,-v.dot(z))
    let y=level(this.axis==='y'?rise.clone():new Vector3(0,1,0))
    if(y.length()<.15)y=level(rise.clone())
    y.normalize()
    return f.at(c.addScaledVector(z,out).toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z)))
  }
  // Bolts along a face at t, one at each fraction in `us`.
  rivets(f,edge,t,us,r=.024,mat){for(const u of us)this.on(f,edge,t,u).bolt(0,0,0,r,mat);return this}
}
// A thick armour slab with any outline, facing +z, with a deep chamfer all round and a dark backing
// that shows as a shadow line. Its front face is at z = 0.
export function slab(f,mat,outline,{t=.3,c=.1,back=.05,b=.014,under='gap'}={}){
  const p=ccw(outline)
  if(under)f.hull(under,'z',[[-t-back,0,0,0,0,insetPoly(p,.05)],[-t+.05,0,0,0,0,insetPoly(p,.05)]],.01)
  f.hull(mat,'z',[[-t,0,0,0,0,p],[-c*.8,0,0,0,0,p],[0,0,0,0,0,insetPoly(p,c)]],b)
  return f
}
// An octagon for limbs: half width, front, back, corner cut, and a sideways shift.
export const oct=(w,front,back,c=.3,x=0)=>[[x-w+c,front],[x-w,front-c],[x-w,back+c],[x-w+c,back],[x+w-c,back],[x+w,back+c],[x+w,front-c],[x+w-c,front]]
// Half an outline and its mirror image across x = 0.
export const mirrorX=p=>[...p,...p.filter(q=>Math.abs(q[0])>1e-6).map(([x,y])=>[-x,y]).reverse()]
// Scale and shift an outline.
export const fit=(p,sx,sy=sx,dx=0,dy=0)=>p.map(([x,y])=>[x*sx+dx,y*sy+dy])
