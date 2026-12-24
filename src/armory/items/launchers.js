// What the rocket pods, the guided missiles and the swarm have in common.
import {Matrix4, Quaternion, Vector3} from 'three'
import {pipe, far, PAINT} from '../../arsenal/gunsmith.js'

const {PI,cos,sin}=Math
// What launchers are made of under the paint: cast iron, bare steel, and soot where the fire comes out.
export const METAL={...PAINT,white:[0xa8a190,.22,.5],'steel/mid':[0x6a696a,.78,.36]}
// Gear that a crew bolts on in the garage gets the paint of the mech. What slides, gets hot or is a round keeps its own.
// `without` are parts that a mech has no use for: a back with a socket needs no post, and Kestrel has a boom.
export const painted=(id,without={})=>(spec,mech)=>{
  const parts={...spec.parts}
  for(const part of without[mech.id]??[])for(const side of ['','.L','.R'])delete parts[id+side+':'+part]
  return {...spec,parts,finishes:{...spec.finishes,
    ...Object.fromEntries(['light','armor','white'].filter(name=>mech.finishes?.[name]).map(name=>[id+'/'+name,mech.finishes[name]]))}}
}
// The post under a foot, for a shoulder that slopes away below it. It leans in towards the spine and ends inside the body.
export function post(f){
  f.hull('graphite','y',[[-1.05,-.34,.42,.86,.86,.18],[-.66,-.2,.24,.6,.66,.12],[-.24,-.03,.02,.52,.58,.1],[-.1,0,0,.8,.8,.24],[-.03,0,0,.8,.8,.24]],.018)
  if(far(f))return
  for(const s of [-1,1])f.at([s*.27-.1,-.5,.1],[-.2,0,-.24]).plate('steel/mid','x',[[-.2,-.42],[.2,-.42],[.1,.3],[-.1,.3]],-.03,.03,.012)
  f.ram([-.34,-.9,-.1],[-.02,-.16,-.33],.05)
}
// The outline of a hexagon with a flat side to the left and right.
export const hexagon=r=>Array.from({length:6},(_,i)=>{const a=(i+.5)*PI/3;return [r*cos(a),r*sin(a)]})
// An open bore: thick wall, a lip that catches the light, black inside. z0 is its floor and z1 its mouth.
export function bore(f,r,wall,z0,z1,mats=['steel/mid','soot/dark'],n=32){
  const [steel,soot]=mats,R=r+wall,b=wall*.34
  pipe(f,steel,far(f)?[[r,z0],[R,z0],[R,z1],[r,z1]]:[[r,z0],[R,z0],[R,z1-b],[R-b,z1],[r+b,z1],[r,z1-b*1.6]],n,10)
  if(!far(f))pipe(f,soot,[[r-.012,z0+.005],[r+.004,z0+.005],[r+.004,z1-b*2],[r-.004,z1-b*2]],n*.6|0,7)
  f.disk('gap',[0,0,z0+.025],'z',r+wall*.3,.02,0,far(f)?8:16)
}
// The frame of a flat plate through these points, seen from outside against the clock, and its outline in that frame.
export function plane(f,points){
  const p=points.map(q=>new Vector3(...q)),n=p.length,mid=p.reduce((s,q)=>s.add(q),new Vector3()).divideScalar(n),z=new Vector3()
  p.forEach((a,i)=>{const b=p[(i+1)%n];z.add(a.clone().sub(mid).cross(b.clone().sub(mid)))})
  z.normalize()
  const x=p[1].clone().sub(p[0]);x.addScaledVector(z,-x.dot(z)).normalize()
  const y=z.clone().cross(x),q=f.at(mid.toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)))
  return [q,p.map(a=>{a.sub(mid);return [a.dot(x),a.dot(y)]})]
}
