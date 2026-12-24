// What the guns on the shoulder stand on: a bolted foot, a ring that turns the load into the deck, and two cheeks
// that hold the trunnions. Drawn in the frame of the seat: the origin is the middle of the foot, +y up, +z forward.
import {O, PI, shape} from '../../../mech/forge.js'
import {far, stud, ringOf} from '../../../arsenal/gunsmith.js'

const {cos, sin, atan2, hypot, acos}=Math
// A plate that runs from a foot, z0 to z1 at height y0, up to a round head, and touches the head on both sides.
export function cheek([z0,z1,y0],[y,z,r],{n=9,step=.14}={}){
  const touch=(p,s)=>{const d=hypot(z-p[0],y-p[1]);return atan2(p[1]-y,p[0]-z)+s*acos(r/d)}
  const left=[z0,y0+step],right=[z1,y0+step],a=touch(right,1),b=touch(left,-1),end=b<a?b+2*PI:b
  return [[z0,y0],[z1,y0],right,...Array.from({length:n},(_,i)=>{const t=a+(end-a)*i/(n-1);return [z+r*cos(t),y+r*sin(t)]}),left]
}
// `y`,`z`: the trunnions. `wide`: half of what has to fit between the cheeks. `foot`: where they stand on the ring.
export function stand(f,{y,z=0,wide,r=.24,foot=[-.42,.42],paint='armor',top=.2,cap=true}){
  const w=wide+.16,mid=(foot[0]+foot[1])/2,deep=(foot[1]-foot[0])/2+.1
  // King pin, foot, race and turntable.
  f.disk('cast/frame',[0,-.17,0],'y',.36,.36,.02,28)
  f.disk('steel/mid',[0,.035,0],'y',.62,.07,.014,32)
  f.disk('bronze',[0,.085,0],'y',.54,.05,.008,32)
  if(!far(f))for(let i=0;i<10;i++){const a=i*PI/5+.3;stud(f.face([.575*cos(a),.07,.575*sin(a)],'y'),0,0,0,.028)}
  f.hull('cast/frame','y',[[.11,0,mid,2*w-.16,2*deep-.12,.16],[.15,0,mid,2*w,2*deep,.18],[top,0,mid,2*w,2*deep,.18]],.016)
  for(const s of [-1,1]){
    const g=f.flip(s),line=cheek([...foot,top-.02],[y,z,r])
    g.plate('cast/frame','x',line,wide,wide+.11,.014)
    // Armour over it, a hand's breadth inside its edge, with the bearing on top.
    g.plate(paint,'x',cheek([foot[0]+.09,foot[1]-.09,top+.1],[y,z,r*.72],{step:.08}),wide+.1,wide+.15,.012)
    const c=g.face([wide+.15,y,z],'x')
    c.disk('steel/mid',[0,0,.01],'z',r*.86,.07,.014,28)
    if(cap){c.disk('nickel',[0,0,.05],'z',r*.5,.05,.01,24);if(!far(f))ringOf(c,[0,0,.045],r*.68,8,.02)}
    // A rib inside, and a bolted flange at the foot.
    g.plate('cast/frame','z',[[wide+.02,top],[wide-.2,top],[wide+.02,top+.24]],mid-.04,mid+.04,.008)
    if(!far(f))for(let i=0;i<3;i++)stud(g.face([wide+.11,top+.05,foot[0]+.12+i*(foot[1]-foot[0]-.24)/2],'x'),0,0,0,.026)
  }
}
// A toothed arc round the trunnion, and the motor whose pinion runs on it. From `a` to `b`, counted from +z upwards.
export function sector(f,[x,y,z],r,a,b,mat='steel/mid'){
  const n=far(f)?6:Math.round((b-a)*r/.036),tooth=f.lite?0:.022,out=[]
  for(let i=0;i<=n;i++){const t=a+(b-a)*i/n;out.push([z+(r+(i%2?tooth:0))*cos(t),y+(r+(i%2?tooth:0))*sin(t)])}
  const inner=Array.from({length:7},(_,i)=>{const t=b+(a-b)*i/6;return [z+(r-.09)*cos(t),y+(r-.09)*sin(t)]})
  f.plate(mat,'x',[...out,...inner],x-.03,x+.03,.002)
  // Two spokes to the hub, so that the arc hangs on something.
  for(const t of [a+.12,b-.12])f.link(mat,[x,y+.08*sin(t),z+.08*cos(t)],[x,y+(r-.06)*sin(t),z+(r-.06)*cos(t)],.035,.006,10)
  f.disk(mat,[x,y,z],'x',.12,.09,.014,20)
}
