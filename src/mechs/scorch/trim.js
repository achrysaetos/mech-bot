// Fittings that several parts of Scorch share.
import {CatmullRomCurve3, Quaternion, Vector3} from 'three'
import {O} from '../../mech/forge.js'

// An eight-sided plan with a flat front: width and z of the front, width and z of the sides, width and z of the back.
export const plan=(fw,zf,w,zs,bw,zb)=>[[fw,zf],[w,zs],[w,zb+.3],[bw,zb],[-bw,zb],[-w,zb+.3],[-w,zs],[-fw,zf]]
export const pin=(f,pts,z=0,r=.024)=>{for(const [x,y] of pts)f.bolt(x,y,z,r)}
// Slanted ivory bars on a black strip, w wide and h tall.
export function hazard(f,w,h,n=Math.max(2,Math.round(w/h*.95))){
  f.pad('soot',[0,0,.002],w,h,.036,Math.min(w,h)*.14,.006)
  const step=(w-h*.42)/n
  for(let i=0;i<n;i++)f.slash((i-(n-1)/2)*step,0,.02,step*.5,h*.78)
}
// A ribbed fuel line, with clamps every `pitch` metres.
export function feedline(f,pts,r,{mat='rubber',ring='frame',pitch=.17}={}){
  if(f.hidden)return
  f.hose(mat,pts,f.lite?r*1.12:r)
  if(f.lite)return
  const curve=new CatmullRomCurve3(pts.map(p=>new Vector3(...p))),n=Math.max(2,Math.round(curve.getLength()/pitch)),forward=new Vector3(0,0,1)
  for(let i=1;i<n;i++)f.at(curve.getPointAt(i/n).toArray(),new Quaternion().setFromUnitVectors(forward,curve.getTangentAt(i/n))).disk(ring,O,'z',r*1.17,pitch*.42,.01,18)
}
// A coupling where a line enters a plate, facing +z.
export function port(f,r){
  f.disk('frame',[0,0,.02],'z',r*1.75,.12,.02,32)
  f.disk('bronze',[0,0,.11],'z',r*1.45,.1,.016,32)
  f.disk('nickel',[0,0,.17],'z',r*1.3,.05,.01,6)
  for(let i=0;i<6;i++){const a=(i+.5)*Math.PI/3;f.bolt(r*1.55*Math.cos(a),r*1.55*Math.sin(a),.08,.024)}
}
// A pressure gauge: a sooty dial with ivory marks and a lit needle.
export function gauge(f,r,turn=.7){
  f.disk('frame',[0,0,-.02],'z',r*1.2,.14,.02,32)
  f.hoop('bronze',[0,0,.05],'z',r*1.1,r*.86,.06,.012,32)
  f.disk('soot',[0,0,.045],'z',r*.88,.03,.005,32)
  for(let i=0;i<7;i++){const a=-.7+i*.76;f.at([r*.68*Math.cos(a),r*.68*Math.sin(a),.062],[0,0,a]).pad('ivory',O,r*.2,r*.07,.012,.003,.002)}
  f.at([0,0,.067],[0,0,turn]).pad('signal',[r*.26,0,0],r*.72,r*.09,.016,.004,.003)
  f.disk('nickel',[0,0,.07],'z',r*.15,.03,.005,16)
}
