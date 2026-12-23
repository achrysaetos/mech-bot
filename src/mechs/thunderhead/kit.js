// Small things that every plate of this mech uses.
import {CatmullRomCurve3, Matrix4, Quaternion, Vector3} from 'three'
import {O, PI, V, shape} from '../../mech/forge.js'

// Outline of a box with cut corners: half width, from y0 to y1.
export const box=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+c],[-w+c,y0],[w-c,y0],[w,y0+c],[w,y1-c],[w-c,y1]]
export const pins=(f,points,z=0,r=.026,mat)=>{for(const [x,y] of points)f.bolt(x,y,z,r,mat)}
// A bolted cover with a vent, the standard hatch of this mech.
export function hatch(f,w,h,{mat='armor',rows=0,c=.1,z=.034,bolts=true}={}){
  f.panel(mat,shape(w,h,c),-.05,z,.022,.026,.009)
  if(rows)f.grille([0,0,z],w*.66,h*.62,rows,'mid',.05)
  if(bolts)pins(f,[[-w/2+.075,h/2-c],[w/2-.075,h/2-c],[-w/2+.075,c-h/2],[w/2-.075,c-h/2]],z,.02)
}
// An armour plate that stands clear of what it covers, on four posts.
export function spaced(f,draw,posts,gap=.16){
  for(const [x,y] of posts){f.disk('dark',[x,y,-gap-.04],'z',.075,gap*2,.01,16);f.bolt(x,y,0,.042)}
  draw(f)
}
// The gap between two plates of a skin: a dark line from a to b.
export function seam(f,...points){
  if(f.crowd)return
  for(let i=1;i<points.length;i++){
    const [a,b]=[points[i-1],points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(a[1]-b[1])/l*.009,(b[0]-a[0])/l*.009]
    // Lines that cross lie at different heights, a fraction of a millimetre apart.
    const z=.002+.0007*(Math.abs(Math.round(a[0]*700+a[1]*1300+b[0]*300+b[1]*1700))%5)
    f.plate('gap','z',[[a[0]-n[0],a[1]-n[1]],[b[0]-n[0],b[1]-n[1]],[b[0]+n[0],b[1]+n[1]],[a[0]+n[0],a[1]+n[1]]],-.004-z,z,.0004,'seam')
  }
}
// A plate from another batch of paint, let into a skin from corner to corner, with a dark joint round it.
export function patch(f,x0,y0,x1,y1,mat='faded',c=.05){
  if(f.crowd)return
  const outline=d=>[[x0-d,y0-d],[x0-d,y1+d-c],[x0-d+c,y1+d],[x1+d,y1+d],[x1+d,y0-d+c],[x1+d-c,y0-d]]
  f.plate('gap','z',outline(.012),-.0285,.0036,.0004,'seam');f.plate(mat,'z',outline(0),-.0235,.013,.006)
}
// A lifting eye welded to a deck.
export function eye(f,k=1){
  if(f.crowd)return
  const g=f.at(O,O,[k,k,k])
  g.pad('mid',[0,0,.02],.2,.12,.06,.03,.008)
  g.at([0,0,.1],[PI/2,0,0]).hoop('frame',O,'z',.1,.055,.045,.01,20)
}
// A crew is about 1.8 m tall, so steps are .4 m wide and .32 m apart. They run up the y axis from `y0`.
export function rungs(f,n,y0,{w=.42,pitch=.32,out=.13}={}){
  if(f.crowd)return
  for(let i=0;i<n;i++){
    const y=y0+i*pitch
    f.link('mid',[-w/2,y,out],[w/2,y,out],.021,.003,10)
    for(const k of [-1,1])f.link('mid',[k*w/2,y,-.02],[k*w/2,y,out+.02],.02,.003,10)
  }
}
// A bar to hold on to, between two points, on feet that reach down to z = 0.
export function grab(f,a,b,{feet=2,r=.022}={}){
  if(f.crowd)return
  f.link('mid',a,b,r,.003,10)
  for(let i=0;i<feet;i++){const p=a.map((n,k)=>n+(b[k]-n)*(feet>1?.04+.92*i/(feet-1):.5));f.link('mid',[p[0],p[1],-.02],p,r,.003,10)}
}
// A small, very bright work lamp in an armoured cup.
export function lamp(f,r=.1){
  f.disk('dark',[0,0,-.02],'z',r*1.3,r*1.5,.012,20);f.hoop('mid',[0,0,r*.72],'z',r*1.32,r*1.02,r*.7,.008,20)
  f.disk('lamp',[0,0,r*.62],'z',r*.86,r*.3,.008,18)
  f.pad('mid',[0,r*1.22,r*1.2],r*2.3,r*.24,r*1.5,.01,.005)
}
// Links of a belt along a curve through `points`, broad side up. w is across, h the thickness.
export function chute(f,points,n,w=.3,h=.13){
  if(f.crowd)n=Math.ceil(n/2)
  const curve=new CatmullRomCurve3(points.map(p=>V(p))),up=new Vector3(0,1,0)
  const long=curve.getLength()/n
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,p=curve.getPointAt(t),z=curve.getTangentAt(t),x=up.clone().cross(z)
    if(x.length()<.2)x.set(1,0,0)
    x.normalize()
    const g=f.at(p.toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z)))
    g.pad(i%3===1?'bronze':'mid',O,w,h,long*.74,.03,.008);g.pad('gap',O,w*.7,h*.7,long*1.2,.02,.004)
  }
}
// The place for a brick of reactive armour: a thin tray with a rim. Its middle is the seat.
export function tray(f,w=.76,h=.5){
  f.plate('graphite','z',shape(w,h,.05),-.05,0,.008);f.border('mid',shape(w,h,.05),0,.022,.035,.005)
  pins(f,[-1,1].flatMap(x=>[-1,1].map(y=>[x*(w/2-.055),y*(h/2-.055)])),.004,.034)
}
