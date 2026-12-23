// The workshop for armor that is bolted on: thick steel that shows how thick it is, and what holds it.
//
// Draw in model coordinates, in metres, as the mech stands at rest: +x its left, +y up, +z ahead. tools/plates.mjs prints
// where the hull is. Write a pair once, for the left side.
//
//   const steel=plates([x,y,z])                 plates that look away from this point inside the body
//   const g=steel(f,'armor',corners,{t:.26})    a thick plate with its outer face on these corners. Returns the frame of that face:
//                                               the origin in its middle, z out, y up it, x to the right as you look at it
//   boss, lug, bead, hinge, plug, scar, tally   what goes on such a face
//   hold(f,from,to), rib(f,points)              a strut from a plate back to the hull, and a channel across the back of a plate
//   shell(core,{name:corners},t)                several of them: draw(f) gives their frames, `hit` what they stop
//   box(core,corners,t)                         the hit volume of such a plate, for `hit`
//   flat(a,b,c), seam(P,Q,y)                    find more corners on the plane of three, and on the edge between two planes
//
// Corners that lie on one plane give edges that meet. Four that nearly do are laid flat, up to a few centimetres.
import {Vector3, Matrix4, Quaternion, Euler} from 'three'
import {ccw, insetPoly, smoothShade, tubeAlong} from '../../../geometry-quality-kit/procedural-mesh.js'
import {O, PI, V, mix} from '../../mech/forge.js'

// Finishes of its own, the same on every mech. The word after the last slash says how it wears, see src/arsenal/README.md.
// `cut` is the bare edge that the torch leaves, `primer` the red paint under every other paint.
// `coat` is the paint of the plates. Each class has its own, darker or paler than its hull, so that one sees from across the
// arena who wears them.
export const PAINT={'plate/cut/mid':[0x8a837b,.82,.36],'plate/weld/mid':[0x5f5a57,.72,.56],'plate/primer':[0x6b3527,.14,.68]}
export const COAT='plate/coat',CUT='plate/cut/mid',WELD='plate/weld/mid',PRIMER='plate/primer'
const {hypot,cos,sin,round,max,min}=Math

// The plane of some corners: its middle, its axes and the corners on it. `core` is behind it.
function lay(core,corners){
  const p=corners.map(V),mid=p.reduce((s,q)=>s.add(q),new Vector3()).divideScalar(p.length),z=new Vector3()
  p.forEach((q,i)=>z.add(q.clone().sub(mid).cross(p[(i+1)%p.length].clone().sub(mid))))
  if(z.normalize().dot(mid.clone().sub(V(core)))<0)z.negate()
  const y=(Math.abs(z.y)>.97?new Vector3(0,0,-Math.sign(z.y)):new Vector3(0,1,0)).projectOnPlane(z).normalize(),x=y.clone().cross(z)
  return {mid,turn:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)),outline:p.map(q=>{const d=q.clone().sub(mid);return [d.dot(x),d.dot(y)]})}
}
// The plane through three corners, as a way to find more of them: give it two coordinates and leave out the third.
//   const at=flat(a,b,c);at(1.2,7.9)      the point of the plane at x 1.2 and y 7.9
//   at(1.2,null,.4)                       the one at x 1.2 and z .4
export function flat(...abc){
  const [a,b,c]=abc.map(V),n=b.sub(a).cross(c.sub(a)).normalize().toArray(),d=a.toArray().reduce((s,v,i)=>s+v*n[i],0)
  const at=(...p)=>{
    const k=p.length<3?2:p.findIndex(v=>v===null),q=[0,1,2].map(i=>p[i]??0)
    q[k]=0;q[k]=(d-q.reduce((s,v,i)=>s+v*n[i],0))/n[k]
    return q
  }
  return Object.assign(at,{n,d})
}
// Where the edge between two such planes passes the height y.
export function seam(P,Q,y){
  const [a,,b]=P.n,[c,,e]=Q.n,p=P.d-P.n[1]*y,q=Q.d-Q.n[1]*y,den=a*e-b*c
  return [(p*e-b*q)/den,y,(a*q-c*p)/den]
}
// The painted face lies in a chamfer of `c`, which is worn to bare steel all round, and under that `t` metres of cut edge show.
export const plates=core=>(f,paint,corners,{t=.3,c=.07,edge=CUT}={})=>{
  const {mid,turn,outline}=lay(core,corners),g=f.at(mid.toArray(),turn),p=ccw(outline)
  if(f.crowd)return g.plate(paint,'z',p,-t,0,0),g
  g.hull(edge,'z',[[-t,0,0,0,0,p],[-c*.8,0,0,0,0,p],[-.012,0,0,0,0,insetPoly(p,c)]],.01)
  g.plate(paint,'z',insetPoly(p,c*.72),-.05,0,.012)
  return g
}
// Several plates that belong together, {name:corners}: draw(f) gives the frame of each, and `hit` is what they stop.
export const shell=(core,faces,t=.3)=>({faces,hit:Object.values(faces).map(p=>box(core,p,t)),draw:(f,paint=COAT)=>Object.fromEntries(Object.entries(faces).map(([name,p])=>[name,plates(core)(f,paint,p,{t})]))})
// The mirror image of some corners.
export const across=corners=>corners.map(([x,y,z])=>[-x,y,z])
// The same plate as a volume that stops shots. A little thicker than it is, because it stands proud of the hull.
export function box(core,corners,t=.26,more=.12){
  const {mid,turn,outline}=lay(core,corners),[xs,ys]=[0,1].map(k=>outline.map(p=>p[k])),[a,b,c,d]=[min(...xs),max(...xs),min(...ys),max(...ys)],deep=t+more
  const at=new Vector3((a+b)/2,(c+d)/2,-deep/2+.02).applyQuaternion(turn).add(mid),{x,y,z}=new Euler().setFromQuaternion(turn)
  return {box:[at.toArray(),[b-a,d-c,deep]],turn:[x,y,z]}
}

// ---- What holds it ----
// A bolt as big as a fist, sunk into a collar. It holds tonnes, so it is far larger than the bolts of the hull.
export function boss(f,points,r=.085){
  if(f.crowd)return f
  for(const [x,y] of points){
    if(f.lite){f.disk('nickel',[x,y,.03],'z',r*.95,.08,0,6);continue}
    f.turn(CUT,[x,y,0],'z',[[r*1.7,-.02],[r*1.55,.022],[r*1.18,.04],[r*1.1,.015]],28)
    f.disk('gap',[x,y,.012],'z',r*1.12,.02,.003,24)
    f.disk('nickel',[x,y,.034],'z',r*.86,.062,.012,6)
    f.disk('dark',[x,y,.068],'z',r*.36,.012,.003,12)
  }
  return f
}
// A lifting eye for the crane, on the face at [x,y]. Its ring stands in the plane of y and z before `turn`.
export function lug(f,[x,y,z=0],turn=0,k=1){
  if(f.crowd)return f
  const g=f.at([x,y,z],[0,0,turn],[k,k,k])
  g.hull(CUT,'z',[[-.02,0,0,.07,.36,.01],[.06,0,0,.07,.32,.01],[.1,0,0,.07,.18,.01]],.008)
  g.hoop(CUT,[0,0,.15],'x',.115,.055,.07,.012,f.lite?10:22)
  if(!f.lite)for(const s of [-1,1])bead(g,[[s*.042,-.18],[s*.042,.18]],.015)
  return f
}
// A weld line along points. Each drop of it shows in the full version.
export function bead(f,points,r=.024,mat=WELD){
  if(f.crowd||f.hidden)return f
  const P=points.map(([x,y,z=0])=>V([x,y,z]))
  if(f.lite){if(r>=.03)for(let i=1;i<P.length;i++)f.link(mat,P[i-1].toArray(),P[i].toArray(),r,0,5);return f}
  const path=[],size=[]
  P.slice(1).forEach((q,i)=>{
    const p=P[i],n=max(2,2*round(p.distanceTo(q)/(r*2.4)))
    for(let k=i?1:0;k<=n;k++){path.push(p.clone().lerp(q,k/n).toArray());size.push(k%2?[.78,.78]:[1.08,1.08])}
  })
  const m=tubeAlong(path,Array.from({length:6},(_,i)=>[r*cos(i*PI/3),r*sin(i*PI/3)]),{up:[0,0,1],scale:size})
  return f.add(mat,smoothShade(m,60),'weld')
}
// A piano hinge with a pin as thick as an arm, from a to b in the frame of f. Every second knuckle is on the plate.
export function hinge(f,a,b,{r=.085,n=5}={}){
  if(f.crowd)return f
  const s=k=>mix(a,b,k)
  f.link('nickel',s(-.03),s(1.03),r*.55,.01,f.lite?8:20)
  for(let i=0;i<n;i++)f.link(i%2?CUT:'frame',s((i+.04)/n),s((i+.96)/n),r,.012,f.lite?8:22)
  return f
}
// A strut from a plate back to the hull, with a foot at the far end.
export function hold(f,from,to,r=.07){
  if(f.crowd)return f
  f.link('frame',from,to,r,.008,f.lite?6:16)
  if(!f.lite)f.link(CUT,mix(from,to,.86),to,r*1.5,.01,6)
  return f
}

// A channel across the back of a plate, which keeps it stiff, through the points. The struts hold on to it.
export function rib(f,points,w=.16){
  if(f.crowd)return f
  for(let i=1;i<points.length;i++){
    const p=V(points[i-1]),d=V(points[i]).sub(p),long=d.length(),q=new Quaternion().setFromUnitVectors(new Vector3(1,0,0),d.normalize())
    f.at(mix(points[i-1],points[i],.5),q).pad('frame',O,long,w,w,.03,.012)
  }
  return f
}

// ---- What it has been through ----
// A hole that a shell made, closed with a round plug and welded.
export function plug(f,[x,y],r=.16,mat=PRIMER){
  if(f.crowd)return f
  f.disk(mat,[x,y,.012],'z',r,.05,.012,f.lite?10:28)
  if(!f.lite)bead(f,Array.from({length:19},(_,i)=>[x+(r+.008)*cos(i*PI/9),y+(r+.008)*sin(i*PI/9),.004]),.02)
  return f
}
// A piece of steel welded over damage.
export function patch(f,x,y,w,h,turn=0,mat=PRIMER){
  if(f.crowd)return f
  const g=f.at([x,y,.02],[0,0,turn]),p=[[-w/2,-h/2+.03],[-w/2+.04,-h/2],[w/2-.07,-h/2],[w/2,-h/2+.08],[w/2,h/2-.02],[w/2-.03,h/2],[-w/2+.05,h/2],[-w/2,h/2-.05]]
  g.plate(mat,'z',p,-.03,.014,.005)
  if(!f.lite)bead(g,[...p,p[0]].map(([u,v])=>[u*1.01,v*1.01,-.012]),.018)
  return f
}
// The furrow of a shot that glanced off: a groove with bright lips, `long` metres in the direction `turn`.
export function scar(f,[x,y],turn=0,long=.4,w=.07){
  if(f.lite)return f
  const g=f.at([x,y,0],[0,0,turn]),p=k=>[[-long/2,0],[-long*.3,w*.42*k],[long*.2,w*.5*k],[long/2,w*.12*k],[long*.44,-w*.3*k],[-long*.1,-w*.5*k]]
  g.plate(CUT,'z',p(1),-.01,.004,.002)
  g.plate('dark','z',p(.5),-.01,.006,.001)
  return f
}
// One stroke of paint for every rival that it has outlived, in bundles of five.
export function tally(f,[x,y],n,h=.2,mat='ivory'){
  if(f.crowd)return f
  const g=f.at([x,y,0]).text
  for(let i=0;i<n;i++){
    const k=i%5,at=Math.floor(i/5)*h*1.35
    if(k<4)g.at([at+k*h*.26,0,0],[0,0,((i*7)%5-2)*.035]).pad(mat,O,h*.09,h*(.94+.1*((i*3)%4)/4),.008,.004,.001)
    else g.at([at+h*.39,0,.002],[0,0,-1.02]).pad(mat,O,h*.09,h*1.22,.01,.004,.001)
  }
  return f
}
export {O, PI, mix}
export {mirrorX} from '../../mech/plating.js'
