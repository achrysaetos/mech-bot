// What shows where armour is gone: torn cables, bent struts and strips. Plain triangles.
import {Vector3} from 'three'

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),{cos,sin,PI,abs}=Math
export const soup=()=>({positions:[],normals:[]})

// A tube along some points, thinner towards the end with `tip` below 1.
export function tube(out,points,r,{sides=6,tip=1}={}){
  const rings=points.map((p,i)=>{
    const way=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize()
    const u=V().crossVectors(abs(way.y)<.9?V(0,1,0):V(1,0,0),way).normalize(),v=V().crossVectors(way,u),k=r*(1+(tip-1)*i/(points.length-1))
    return {p,way,dirs:Array.from({length:sides},(_,s)=>{const t=2*PI*s/sides;return u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t))}),k}
  })
  const put=(ring,s)=>{const d=ring.dirs[s%sides];out.positions.push(ring.p.x+d.x*ring.k,ring.p.y+d.y*ring.k,ring.p.z+d.z*ring.k);out.normals.push(d.x,d.y,d.z)}
  for(let i=0;i+1<rings.length;i++)for(let s=0;s<sides;s++){
    const a=rings[i],b=rings[i+1]
    put(a,s);put(a,s+1);put(b,s+1);put(a,s);put(b,s+1);put(b,s)
  }
  const end=rings[rings.length-1]
  for(let s=0;s<sides;s++)for(const [d,k] of [[null,0],[end.dirs[s],end.k],[end.dirs[(s+1)%sides],end.k]]){
    out.positions.push(end.p.x+(d?.x??0)*k,end.p.y+(d?.y??0)*k,end.p.z+(d?.z??0)*k);out.normals.push(end.way.x,end.way.y,end.way.z)
  }
  return out
}
// A flat bar that has been bent, seen from both sides.
export function strip(out,points,across,wide,thick=.03){
  const side=across.clone().normalize()
  const rows=points.map((p,i)=>{
    const way=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize(),up=V().crossVectors(way,side).normalize()
    const w=wide*(i===points.length-1?.55:1)/2
    return [[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>p.clone().addScaledVector(side,s*w).addScaledVector(up,t*thick/2))
  })
  const n=V(),face=(a,b,c,d)=>{
    n.crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize()
    for(const p of [a,b,c,a,c,d]){out.positions.push(p.x,p.y,p.z);out.normals.push(n.x,n.y,n.z)}
  }
  for(let i=0;i+1<rows.length;i++)for(let k=0;k<4;k++)face(rows[i][k],rows[i][(k+1)%4],rows[i+1][(k+1)%4],rows[i+1][k])
  face(...rows[rows.length-1])
  return out
}
