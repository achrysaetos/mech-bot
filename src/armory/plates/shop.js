// Armor that is bolted on over the hull: close to it, in its paint, drawn like the rest of it. A mech in heavy armor looks
// like the same mech with a thicker skin where it meets the enemy.
//
// Draw in model coordinates, in metres, as the mech stands at rest: +x its left, +y up, +z ahead. Write a pair once, for the
// left side.
//
//   skin({a:[x,y,z],b:…},{brow:'a b c d',cheek:'b e f c'},{core,out:.2,t:.16})
//     A second skin over some faces of the hull. Name the corners of those faces as they lie on the hull, and each face by its
//     corners, in order. Every face moves `out` metres off the hull, and faces that share an edge still meet there. `t` is how
//     thick the plates are, and `core` is a point inside the hull. The rest under them is a dark gap.
//     With `pair` the right side has the same: its corner b is b', and its face brow is brow'. A face that names such a corner
//     reaches across the middle, and there is one of it.
//   draw(f)      draws it, and gives the frame of each face: its origin in the middle, z out, y up it
//   hit          what it stops, for the zone
//   field(g,edge,mat)   a raised panel on a face, `edge` metres in from its outline, as the hull has them
//   bolts(g,points)   what holds it: small and few, like those of the hull
//   seats([{joint,on:[[x,y,z],…],at:[0,0,0],scale}])   bricks that lie flat on faces of the hull, for both sides. `on` are corners of
//     the face, and `at` moves the brick from its middle: metres to the right as you look at it, up, and off it
import {Vector3, Matrix4, Quaternion, Euler} from 'three'
import {ccw, insetPoly} from '../../../geometry-quality-kit/procedural-mesh.js'
import {V} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'

const {max,min,sign,abs}=Math
// The plane through some corners, as near as they allow: its middle, and the way out of the hull.
function plane(core,p){
  const mid=p.reduce((s,q)=>s.add(q),new Vector3()).divideScalar(p.length),n=new Vector3()
  p.forEach((q,i)=>n.add(q.clone().sub(mid).cross(p[(i+1)%p.length].clone().sub(mid))))
  if(n.normalize().dot(mid.clone().sub(V(core)))<0)n.negate()
  return {mid,n}
}
// A frame on a face, and its corners there.
function lay(core,p){
  const {mid,n:z}=plane(core,p),y=(abs(z.y)>.97?new Vector3(0,0,-sign(z.y)):new Vector3(0,1,0)).projectOnPlane(z).normalize(),x=y.clone().cross(z)
  return {mid,turn:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)),outline:p.map(q=>{const d=q.clone().sub(mid);return [d.dot(x),d.dot(y)]})}
}
function plate(f,mat,{mid,turn,outline},t){
  const g=f.at(mid.toArray(),turn)
  if(f.crowd)g.plate(mat,'z',ccw(outline),-t,0,0)
  else slab(g,mat,outline,{t,c:.045,b:.008,back:.05,...f.lite&&{under:null}})
  return Object.assign(g,{outline:ccw(outline)})
}
function box({mid,turn,outline},t){
  const [xs,ys]=[0,1].map(k=>outline.map(p=>p[k])),[a,b,c,d]=[min(...xs),max(...xs),min(...ys),max(...ys)]
  const at=new Vector3((a+b)/2,(c+d)/2,-t/2+.02).applyQuaternion(turn).add(mid),{x,y,z}=new Euler().setFromQuaternion(turn)
  return {box:[at.toArray(),[b-a,d-c,t+.12]],turn:[x,y,z]}
}
export function skin(points,faces,{core,out=.2,t=.16,pair}){
  if(pair){
    points={...points,...Object.fromEntries(Object.entries(points).map(([k,[x,y,z]])=>[k+"'",[-x,y,z]]))}
    faces={...faces,...Object.fromEntries(Object.entries(faces).filter(([,s])=>!s.includes("'")).map(([k,s])=>[k+"'",s.split(' ').map(n=>n+"'").join(' ')]))}
  }
  const names=Object.fromEntries(Object.entries(faces).map(([k,s])=>[k,s.split(' ')]))
  const flats=Object.fromEntries(Object.entries(names).map(([k,s])=>[k,plane(core,s.map(n=>V(points[n])))]))
  // A corner goes the shortest way that brings it onto every face that it belongs to.
  const moved=Object.fromEntries(Object.entries(points).map(([name,p])=>{
    const q=V(p),mine=Object.keys(names).filter(k=>names[k].includes(name))
    for(let i=0;i<60;i++)for(const k of mine){const {mid,n}=flats[k];q.addScaledVector(n,out-n.dot(q.clone().sub(mid)))}
    return [name,q]
  }))
  const laid=Object.entries(names).map(([k,s])=>[k,lay(core,s.map(n=>moved[n]))])
  return {hit:laid.map(([,l])=>box(l,t)),draw:(f,mat='armor')=>Object.fromEntries(laid.map(([k,l])=>[k,plate(f,mat,l,t)]))}
}
export function field(g,edge=.12,mat='armor'){g.panel(mat,insetPoly(g.outline,edge),-.03,.03,.022,.026,.009)}
export function bolts(g,points,r=.034){for(const p of points)g.bolt(...onto(insetPoly(g.outline,.06),p),0,r)}
// A bolt that would sit beside its plate goes to the nearest place near the rim.
function onto(rim,[x,y]){
  let inside=true,least=Infinity,spot
  rim.forEach(([a,b],i)=>{
    const [c,d]=rim[(i+1)%rim.length],u=c-a,v=d-b,k=max(0,min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1))),at=[a+u*k,b+v*k],far=Math.hypot(x-at[0],y-at[1])
    if(u*(y-b)-v*(x-a)<0)inside=false
    if(far<least){least=far;spot=at}
  })
  return inside?[x,y]:spot
}

const PAD=.05                       // metres that a tray stands off the face
const seat=(joint,on,[u,v,w=0],scale)=>{
  const points=on.map(p=>V(p)),height=points.reduce((sum,p)=>sum+p.y,0)/points.length
  const {mid,turn}=lay([0,height,-1],points),{x,y,z}=new Euler().setFromQuaternion(turn)
  return {joint,at:new Vector3(u,v,PAD+w).applyQuaternion(turn).add(mid).toArray(),turn:[x,y,z],scale}
}
export const seats=rows=>rows.flatMap(({joint,on,at:[u,v,w]=[0,0],scale=1})=>[1,-1].map(s=>
  seat(joint==='chest'?joint:joint+(s>0?'.L':'.R'),on.map(([x,y,z])=>[s*x,y,z]),[s*u,v,w],scale)))
