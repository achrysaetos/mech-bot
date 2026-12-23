// Small things that a crew touches: rungs, hatches, lifting eyes, actuators, cable runs. They are drawn
// at the size of a person, which is what makes 12.5 m look like 12.5 m.
import {Vector3, Quaternion, Matrix4, CatmullRomCurve3} from 'three'
import {O, V, shape} from '../../mech/forge.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'
const less=(a,b)=>a.map((n,i)=>n-b[i])

// Handrail rungs up a face, .3 m apart. The first one is at the origin.
export function rungs(f,n,{w=.26,pitch=.3,out=.075,r=.013}={}){
  if(f.lite)return
  for(let i=0;i<n;i++){
    const q=f.at([0,i*pitch,0])
    q.link(M,[-w/2,0,out],[w/2,0,out],r,.004)
    for(const k of [-1,1]){q.link(M,[k*w/2*.94,0,-.01],[k*w/2*.94,0,out],r*.9,.003);q.pad(D,[k*w/2*.94,0,.004],.06,.05,.012,.012,.003)}
  }
}
// Access cover with two hinges, two latches and a handle.
export function hatch(f,w,h,mat=L,{hinge=-1,mark=true}={}){
  f.panel(mat,shape(w,h,Math.min(w,h)*.14),-.04,.02,.014,.016,.006)
  if(f.lite)return
  const x=hinge*w*.5
  for(const y of [-h*.3,h*.3]){
    f.link(M,[x,y-.035,.022],[x,y+.035,.022],.016,.004)
    f.pad(D,[-x*.8,y,.024],.045,.06,.014,.01,.003);f.disk('nickel',[-x*.8,y,.033],'z',.014,.01,.002,10)
  }
  f.link(M,[-x*.55,-h*.09,.05],[-x*.55,h*.09,.05],.01,.003)
  for(const y of [-h*.09,h*.09])f.link(M,[-x*.55,y,.015],[-x*.55,y,.05],.009,.003)
  if(mark)f.ticks([x*.2,h*.12,.021],w*.34)
}
// Lifting eye on a pad.
export function eye(f,r=.06){
  if(f.lite)return
  f.pad(D,[0,0,.008],r*2.6,r*1.7,.03,.02,.005);f.at([0,0,.02+r*.8],[0,Math.PI/2,0]).hoop(M,O,'z',r,r*.55,r*.55,.008,20)
  for(const k of [-1,1])f.bolt(k*r*.95,0,.022,.012)
}
// A straight actuator with a fork and a pin at each end. `side` is the direction of the pins.
export function jack(f,p,q,r=.05,side='x'){
  f.ram(p,q,r)
  if(f.lite)return
  const way=less(q,p),n=Math.hypot(...way),u=way.map(v=>v/n)
  for(const [at,k] of [[p,1],[q,-1]]){
    f.disk('nickel',at,side,r*.62,r*3.5,.006,14);f.disk(D,at,side,r*1.25,r*1.5,.008,18)
    f.disk(F,at.map((v,i)=>v+u[i]*r*.12*k),side,r*1.05,r*2.6,.008,18)
  }
  // Fluid lines along the barrel.
  const off=side==='x'?[0,0,1]:[1,0,0],a=p.map((v,i)=>v+u[i]*n*.1+off[i]*r*1.35),b=p.map((v,i)=>v+u[i]*n*.46+off[i]*r*1.35)
  f.link('bronze',a,b,r*.2,.002);f.pad(D,b,r*.7,r*.7,r*.7,.008,.003)
}
// Several lines side by side, with clamps where they pass a plate. across is the direction they lie in.
export function loom(f,pts,{n=3,r=.022,pitch=.055,across=[1,0,0],mats=['rubber','bronze','rubber',D],clamps=[1]}={}){
  if(f.lite){f.hose('rubber',pts,r*1.8);return}
  for(let i=0;i<n;i++){const k=(i-(n-1)/2)*pitch;f.hose(mats[i%mats.length],pts.map(p=>p.map((v,j)=>v+across[j]*k)),r)}
  for(const c of clamps){
    const w=n*pitch+.03,box=[.055,.055,.055].map((v,j)=>v+Math.abs(across[j])*(w-.055)),[x,y,z]=box
    f.at(pts[c]).pad(M,O,x,y,z,.012,.004)
  }
}
// A ring of clamps round a drum. `axis` is the axis of the drum, r its radius, `d` how long the clamps are.
export function collar(f,at,axis,r,n,{w=.1,h=.05,d=.12,mat=M,bolts=true,turn=0}={}){
  const q=f.face(at,axis)
  if(f.lite)n=Math.ceil(n/2)
  for(let i=0;i<n;i++){
    const a=turn+i*2*Math.PI/n,c=q.at([r*Math.cos(a),r*Math.sin(a),0],[0,0,a])
    c.pad(mat,O,h*2,w,d,.014,.005)
    if(bolts&&!f.lite)for(const k of [-1,1])c.at([h,0,k*d*.25],[0,Math.PI/2,0]).disk('nickel',[0,0,.003],'z',.014,.014,.003,6,'fastener')
  }
}
// A position light in a guard.
export function lamp(f,mat='glow',r=.03){
  if(f.lite)return
  f.disk(D,[0,0,.012],'z',r*1.7,.03,.006,18);f.disk(mat,[0,0,.034],'z',r,.022,.007,16)
  f.link(M,[-r*1.5,0,.03],[r*1.5,0,.06],.006,.002)
}
// Panel joint across a flat plate from a to b, with bolts along one side.
export function seam(f,a,b,{w=.014,bolts=0,side=1,z=0}={}){
  if(f.lite)return
  const [dx,dy]=[b[0]-a[0],b[1]-a[1]],n=Math.hypot(dx,dy),q=f.at([(a[0]+b[0])/2,(a[1]+b[1])/2,z],[0,0,Math.atan2(dy,dx)])
  q.plate('gap','z',shape(n,w,.003),-.004,.0035,.0006,'seam')
  pin(q,Array.from({length:bolts},(_,i)=>[(i+.5)/bolts*n-n/2,side*.045]),0,.012)
}
// Row of knife-edged louvres in a frame, standing on a plate that faces +z. ajar tilts them.
export function louvre(f,w,h,n,{ajar=.5,mat=G,rim=M,depth=.07}={}){
  f.plate('gap','z',shape(w-.02,h-.02,.045),-.016,.003,.002,'duct')
  f.border(rim,shape(w,h,.05),-.012,depth*.72,.03,.006)
  if(f.lite)n=Math.min(n,Math.max(2,Math.round(h/.2)))
  const pitch=(h-.08)/n,slat=[[-.024,-pitch*.1],[.0,-pitch*.5],[.012,-pitch*.48],[.014,.0],[.004,pitch*.4],[-.02,pitch*.36]]
  for(let i=0;i<n;i++)f.at([0,(i-(n-1)/2)*pitch,depth*.42],[-ajar,0,0]).hull(mat,'x',[-1,1].map(k=>[k*(w-.066)/2,0,0,0,0,slat]),0)
}
// Small flush rivets and screws. bolt() has a washer and suits larger ones.
export function pin(f,points,z=0,r=.013,mat='nickel'){
  if(f.lite)return
  for(const [x,y] of points)f.disk(mat,[x,y,z+r*.15],'z',r,r*.9,r*.2,6,'fastener')
}
// Articulated ammunition chute through the given points: links on two rails.
export function chute(f,pts,{w=.24,h=.12,pitch=.075}={}){
  const path=new CatmullRomCurve3(pts.map(V)),n=Math.max(2,Math.round(path.getLength()/(f.lite?pitch*3:pitch)))
  const frames=Array.from({length:n+1},(_,i)=>({at:path.getPointAt(i/n),way:path.getTangentAt(i/n)}))
  for(const [i,{at,way}] of frames.entries()){
    const z=way.clone().normalize(),x=new Vector3(1,0,0).addScaledVector(z,-z.x).normalize(),y=z.clone().cross(x)
    const q=f.at(at.toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)))
    q.pad(i%2?D:M,O,w,h,f.lite?pitch*2.6:pitch*.74,.02,.004)
    if(!f.lite&&i%2)for(const k of [-1,1])q.disk('nickel',[k*w*.5,0,0],'x',.022,.02,.004,10)
  }
}
