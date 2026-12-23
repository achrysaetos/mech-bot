// A mech as thirteen heavy bodies on joints, for the moments when it no longer stands on its own
// feet. It starts from the very pose and speed that the mech had, falls under gravity, and its
// motors pull towards a pose with as much torque as they have left. No browser and no chance: the
// same start gives the same fall.
//
// Position based dynamics with small steps: M. Mueller et al., "Detailed Rigid Body Simulation
// with Extended Position Based Dynamics" (2020). Motors and joint friction act on the speeds.
import {Vector3, Quaternion} from 'three'
import {design} from './build.js'

const {min,max,abs,sqrt,hypot,exp,sin,cos,atan2,PI}=Math
const SUBSTEPS=8,TONNES=40
export const GRAVITY=11
const GRIP=.62,BOUNCE=.1,SLOP=.004

// Each body, the joint it turns about, and the body that joint belongs to.
export const BODIES=[
  ['pelvis','waist',null],['chest','chest','pelvis'],['head','neck','chest'],
  ...['L','R'].flatMap(s=>[['upper.'+s,'shoulder.'+s,'chest'],['fore.'+s,'elbow.'+s,'upper.'+s],
    ['thigh.'+s,'hip.'+s,'pelvis'],['shin.'+s,'knee.'+s,'thigh.'+s],['foot.'+s,'ankle.'+s,'shin.'+s]])
]
// How far each joint turns, in radians from the pose that the mech was drawn in, as [low, high] about
// x, y and z of the parent. Written for the left side. Knees and elbows only have their hinge, which
// lies across the plane that the limb was drawn in.
const REACH={
  chest:{x:[-.45,.85],y:[-.75,.75],z:[-.4,.4]},
  head:{x:[-.5,.6],y:[-.9,.9],z:[-.35,.35]},
  upper:{x:[-2.7,1.1],y:[-.7,.7],z:[-.25,1.5]},
  fore:{x:[-1.7,.5]},
  thigh:{x:[-1.75,.75],y:[-.4,.5],z:[-.3,.75]},
  shin:{x:[-.45,1.75]},
  foot:{x:[-.65,.75],y:[-.3,.3],z:[-.4,.4]}
}
// Share of the full torque that each joint has.
const MUSCLE={chest:1.6,head:.12,upper:.45,fore:.3,thigh:1.5,shin:1.2,foot:.55}
const kind=name=>name.split('.')[0],side=name=>name.split('.')[1]
// Pairs that keep out of each other, as capsules along the bodies.
const APART=[['thigh.L','thigh.R'],['shin.L','shin.R'],['foot.L','foot.R'],['fore.L','fore.R'],
  ...['L','R'].flatMap(a=>[['fore.'+a,'pelvis'],['fore.'+a,'chest'],...['L','R'].flatMap(b=>[['fore.'+a,'thigh.'+b],['fore.'+a,'shin.'+b]])]),
  ['shin.L','foot.R'],['shin.R','foot.L'],['shin.L','thigh.R'],['shin.R','thigh.L']]

// The outermost points of a cloud in evenly spread directions.
const COMPASS=Array.from({length:42},(_,i)=>{const y=1-(i+.5)/21,r=sqrt(1-y*y),a=i*2.39996;return [cos(a)*r,y,sin(a)*r]})
function outline(points){
  const kept=new Set()
  for(const [x,y,z] of COMPASS){
    let best=-Infinity,pick=null
    for(const p of points){const h=p[0]*x+p[1]*y+p[2]*z;if(h>best){best=h;pick=p}}
    if(pick)kept.add(pick)
  }
  return [...kept]
}
// The axis of a knee or an elbow, pointing to the left of the mech.
function hinge(mech,joint){
  const [p,q,r]=[mech.joints[joint].parent,joint,joint.replace('knee','ankle').replace('elbow','wrist')].map(n=>mech.joints[n].at)
  const u=q.map((n,i)=>n-p[i]),v=r.map((n,i)=>n-q[i]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],k=(w[0]<0?-1:1)/hypot(...w)
  return w.map(n=>n*k)
}
const known=new WeakMap()
// Every part in the coordinates of the drawing: its outline, its box and the body that carries it.
export function anatomy(mech){
  if(known.has(mech))return known.get(mech)
  const carrier={base:'pelvis'},joints=Object.fromEntries(BODIES.map(([body,joint])=>[joint,body]))
  const home=joint=>carrier[joint]??=joints[joint]??home(mech.joints[joint].parent??'base')
  const pieces={}
  for(const {unit,m} of design(mech,true)){
    const low=[0,1,2].map(i=>m.verts.reduce((a,v)=>min(a,v[i]),Infinity)),high=[0,1,2].map(i=>m.verts.reduce((a,v)=>max(a,v[i]),-Infinity))
    const size=low.map((n,i)=>high[i]-n)
    ;(pieces[unit]??=[]).push({verts:m.verts,mid:low.map((n,i)=>(n+high[i])/2),size,mass:size[0]*size[1]*size[2]+1e-4})
  }
  const parts=Object.entries(mech.parts).map(([name,{joint}])=>{
    const list=pieces[name],mass=list.reduce((n,p)=>n+p.mass,0),mid=[0,1,2].map(i=>list.reduce((n,p)=>n+p.mass*p.mid[i],0)/mass)
    // Spread of the weight about its middle, along each axis.
    const spread=[0,1,2].map(i=>list.reduce((n,p)=>n+p.mass*((p.mid[i]-mid[i])**2+p.size[i]**2/12),0)/mass)
    return {name,body:home(joint),points:outline(list.flatMap(p=>p.verts)),mass,mid,spread,zone:Object.values(mech.zones).find(z=>z.parts.includes(name))?.name}
  })
  known.set(mech,parts)
  return parts
}

// Plain numbers throughout, because this runs a thousand times a second.
class Rigid{
  constructor(name){
    this.name=name;this.kind=kind(name)
    this.x=this.y=this.z=0;this.qx=this.qy=this.qz=0;this.qw=1
    this.vx=this.vy=this.vz=0;this.wx=this.wy=this.wz=0
    this.px=this.py=this.pz=0;this.ox=this.oy=this.oz=0;this.ow=1
    this.quiet=0
  }
  // Rotates a vector of the body into the world. The result is in `out`.
  out(x,y,z,out){
    const {qx,qy,qz,qw}=this,tx=2*(qy*z-qz*y),ty=2*(qz*x-qx*z),tz=2*(qx*y-qy*x)
    out[0]=x+qw*tx+qy*tz-qz*ty;out[1]=y+qw*ty+qz*tx-qx*tz;out[2]=z+qw*tz+qx*ty-qy*tx
  }
  in(x,y,z,out){
    const qx=-this.qx,qy=-this.qy,qz=-this.qz,{qw}=this,tx=2*(qy*z-qz*y),ty=2*(qz*x-qx*z),tz=2*(qx*y-qy*x)
    out[0]=x+qw*tx+qy*tz-qz*ty;out[1]=y+qw*ty+qz*tx-qx*tz;out[2]=z+qw*tz+qx*ty-qy*tx
  }
  // The turn that an angular push gives.
  yield(x,y,z,out){
    this.in(x,y,z,out)
    const [a,b,c]=out,i=this.lag
    this.out(i[0]*a+i[1]*b+i[2]*c,i[1]*a+i[3]*b+i[4]*c,i[2]*a+i[4]*b+i[5]*c,out)
  }
  turn(x,y,z){
    const {qx,qy,qz,qw}=this
    this.qx+=.5*(x*qw+y*qz-z*qy);this.qy+=.5*(y*qw+z*qx-x*qz);this.qz+=.5*(z*qw+x*qy-y*qx);this.qw+=.5*(-x*qx-y*qy-z*qz)
    const n=1/hypot(this.qx,this.qy,this.qz,this.qw)
    this.qx*=n;this.qy*=n;this.qz*=n;this.qw*=n
  }
}

const a=[0,0,0],b=[0,0,0],c=[0,0,0],d=[0,0,0],e=[0,0,0],rel=[0,0,0,1]
// How easily a point of a body moves along a direction.
function ease(o,rx,ry,rz,nx,ny,nz){
  const cx=ry*nz-rz*ny,cy=rz*nx-rx*nz,cz=rx*ny-ry*nx
  o.yield(cx,cy,cz,e)
  return o.light+cx*e[0]+cy*e[1]+cz*e[2]
}
function nudge(o,rx,ry,rz,px,py,pz){
  o.x+=px*o.light;o.y+=py*o.light;o.z+=pz*o.light
  o.yield(ry*pz-rz*py,rz*px-rx*pz,rx*py-ry*px,e);o.turn(e[0],e[1],e[2])
}
function kick(o,rx,ry,rz,px,py,pz){
  o.vx+=px*o.light;o.vy+=py*o.light;o.vz+=pz*o.light
  o.yield(ry*pz-rz*py,rz*px-rx*pz,rx*py-ry*px,e);o.wx+=e[0];o.wy+=e[1];o.wz+=e[2]
}
// Rotation of o as seen from p, as a rotation vector in the frame of p.
function between(p,o,out){
  const px=-p.qx,py=-p.qy,pz=-p.qz,pw=p.qw,{qx,qy,qz,qw}=o
  let x=pw*qx+px*qw+py*qz-pz*qy,y=pw*qy-px*qz+py*qw+pz*qx,z=pw*qz+px*qy-py*qx+pz*qw,w=pw*qw-px*qx-py*qy-pz*qz
  if(w<0){x=-x;y=-y;z=-z;w=-w}
  rel[0]=x;rel[1]=y;rel[2]=z;rel[3]=w
  const s=hypot(x,y,z),k=s>1e-9?2*atan2(s,w)/s:2
  out[0]=x*k;out[1]=y*k;out[2]=z*k
}
// The turn that still leads from `rel` to the rotation vector (x,y,z), in the frame of the parent. A
// plain difference of the two vectors points elsewhere once a joint is bent far.
function towards(x,y,z,out){
  const n=hypot(x,y,z),k=n>1e-9?sin(n/2)/n:.5,gx=x*k,gy=y*k,gz=z*k,gw=cos(n/2),[ax,ay,az,aw]=rel
  let u=-gw*ax+gx*aw-gy*az+gz*ay,v=-gw*ay+gx*az+gy*aw-gz*ax,w=-gw*az-gx*ay+gy*ax+gz*aw,q=gw*aw+gx*ax+gy*ay+gz*az
  if(q<0){u=-u;v=-v;w=-w;q=-q}
  const s=hypot(u,v,w),m=s>1e-9?2*atan2(s,q)/s:2
  out[0]=u*m;out[1]=v*m;out[2]=w*m
}
const spare=new Quaternion(),other=new Quaternion(),spot=new Vector3(),arm=new Vector3(),UP=new Vector3(0,1,0)
export const vectorOf=(q,out=[0,0,0])=>{
  const s=q.w<0?-1:1,n=hypot(q.x,q.y,q.z),k=n>1e-9?2*atan2(n,s*q.w)/n*s:2*s
  out[0]=q.x*k;out[1]=q.y*k;out[2]=q.z*k
  return out
}

export class Ragdoll{
  constructor(mech){
    this.mech=mech;this.bodies=BODIES.map(([name])=>new Rigid(name))
    this.by=Object.fromEntries(this.bodies.map(o=>[o.name,o]))
    this.scale=mech.height/13.5
    this.links=BODIES.filter(([,,p])=>p).map(([name,joint,parent])=>{
      const at=mech.joints[joint].at,s=side(name)==='R'?-1:1,r=REACH[kind(name)]
      const flip=([lo,hi]=[-.03,.03])=>s<0?[-hi,-lo]:[lo,hi]
      return {name,joint,child:this.by[name],parent:this.by[parent],at,low:[r.x[0],flip(r.y)[0],flip(r.z)[0]],high:[r.x[1],flip(r.y)[1],flip(r.z)[1]],hinge:r.y?null:hinge(mech,joint),
        goal:[0,0,0],odd:[0,0,0],last:[0,0,0],strength:1,rate:4,torque:MUSCLE[kind(name)],ra:[0,0,0],rb:[0,0,0]}
    })
    this.link=Object.fromEntries(this.links.map(l=>[l.name,l]))
    this.strikes=[]
    this.build(new Set())
  }
  // Weight, resistance to turning, outline and thickness of every body. `gone` holds zones that broke off.
  build(gone){
    const {mech}=this,parts=anatomy(mech).filter(p=>!gone.has(p.zone))
    let total=0
    const carried=Object.fromEntries(this.bodies.map(o=>[o.name,parts.filter(p=>p.body===o.name)]))
    for(const o of this.bodies){
      const list=[...carried[o.name]]
      // A stump keeps a little weight of its own, so that nothing divides by zero.
      const own=mech.joints[BODIES.find(([n])=>n===o.name)[1]].at
      if(!list.length)list.push({points:[own],spread:[.02,.02,.02],mid:own,mass:.05})
      o.mass=list.reduce((n,l)=>n+l.mass,0)
      o.rest=[0,1,2].map(i=>list.reduce((n,l)=>n+l.mass*l.mid[i],0)/o.mass)
      o.list=list;total+=o.mass
    }
    const whole=TONNES*mech.chassis.mass
    this.mass=whole
    // A gun is a tube, not a block: what an arm carries stays below a ninth of the machine.
    for(const o of this.bodies)if(o.kind==='fore'&&o.mass>total/9){total-=o.mass-total/9;o.mass=total/9}
    for(const o of this.bodies){
      // Limbs are never lighter than a fiftieth of the machine: a feather between two weights shakes.
      const m=max(whole*.02,o.mass/total*whole),k=m/o.mass,t=[0,0,0,0,0,0]
      for(const {spread:[u,v,w],mid,mass} of o.list){
        const n=mass*k,[x,y,z]=mid.map((v,i)=>v-o.rest[i])
        t[0]+=n*(v+w+y*y+z*z);t[3]+=n*(u+w+x*x+z*z);t[5]+=n*(u+v+x*x+y*y)
        t[1]-=n*x*y;t[2]-=n*x*z;t[4]-=n*y*z
      }
      const floor=m*.35;t[0]+=floor;t[3]+=floor;t[5]+=floor
      const [xx,xy,xz,yy,yz,zz]=t,det=xx*(yy*zz-yz*yz)-xy*(xy*zz-yz*xz)+xz*(xy*yz-yy*xz)
      o.lag=[yy*zz-yz*yz,xz*yz-xy*zz,xy*yz-xz*yy,xx*zz-xz*xz,xy*xz-xx*yz,xx*yy-xy*xy].map(n=>n/det)
      o.mass=m;o.light=1/m
      o.all=o.list.flatMap(l=>l.points).map(p=>p.map((n,i)=>n-o.rest[i]))
      o.points=outline(o.all);o.reach=max(...o.points.map(p=>hypot(...p)))
      delete o.list
    }
    for(const l of this.links){l.ra=l.at.map((n,i)=>n-l.parent.rest[i]);l.rb=l.at.map((n,i)=>n-l.child.rest[i])}
    // A capsule along each limb, for limbs that must not pass through each other.
    const J=mech.joints,mid=(p,q)=>p.map((n,i)=>(n+q[i])/2)
    const bone={pelvis:s=>[offsetX(J['hip.L'].at,.55),offsetX(J['hip.R'].at,.55),.8],chest:()=>[mid(J.chest.at,J.neck.at),J.neck.at,1.35]}
    for(const s of ['L','R'])Object.assign(bone,{
      ['thigh.'+s]:()=>[J['hip.'+s].at,J['knee.'+s].at,.6],['shin.'+s]:()=>[J['knee.'+s].at,J['ankle.'+s].at,.6],
      ['foot.'+s]:()=>{const [x,,z]=J['ankle.'+s].at;return [[x,.45,z-.7],[x,.45,z+1.3],.5]},
      ['fore.'+s]:()=>[J['elbow.'+s].at,J['wrist.'+s].at,.5]
    })
    this.pairs=APART.map(([p,q])=>{
      const make=n=>{const o=this.by[n],[u,v,r]=bone[n]();return {o,u:u.map((k,i)=>k-o.rest[i]),v:v.map((k,i)=>k-o.rest[i]),r:r*this.scale}}
      const A=make(p),B=make(q)
      return {A,B}
    })
  }
  // Take over from a drive: its pose now, and its speed from the pose one tick ago when there is one.
  start(drive,{gone=new Set(),dt=1/120}={}){
    this.build(gone)
    const {yaw,pos,joints}=drive,turn=spare.setFromAxisAngle(UP,yaw)
    for(const [name,joint] of BODIES){
      const o=this.by[name],{p,q}=joints[joint],at=this.mech.joints[joint].at
      other.copy(turn).multiply(q)
      spot.fromArray(o.rest).sub(arm.fromArray(at)).applyQuaternion(q).add(p).applyQuaternion(turn).add(pos)
      o.x=spot.x;o.y=spot.y;o.z=spot.z;o.qx=other.x;o.qy=other.y;o.qz=other.z;o.qw=other.w
      o.vx=o.vy=o.vz=o.wx=o.wy=o.wz=0;o.quiet=0
    }
    for(const l of this.links){
      between(l.parent,l.child,l.goal);l.last=[...l.goal];l.strength=1;l.rate=4
      // A walking leg is solved without a true hinge. What is left over fades in half a second.
      if(l.hinge){const by=l.goal.reduce((n,v,i)=>n+v*l.hinge[i],0);l.odd=l.goal.map((v,i)=>v-by*l.hinge[i])}
    }
    this.age=0;this.still=0;this.thick=0;this.tick=0;this.asleep=false;this.strikes.length=0
    // Two bodies that overlap in the pose they start from may stay as deep as they are.
    for(const p of this.pairs)p.slack=max(0,p.A.r+p.B.r-this.span(p))
  }
  // Give a body a push at a world position, in tonne metres a second.
  push(name,at,by){
    const o=this.by[name]
    kick(o,at[0]-o.x,at[1]-o.y,at[2]-o.z,...by)
  }
  // Move everything at once, for whatever pushes the mech along the ground.
  shift(x,z){for(const o of this.bodies){o.x+=x;o.z+=z}}
  // The closest points of the two capsules of a pair. Leaves the offsets in c and d and the direction in a.
  span({A,B}){
    const p=A.o,q=B.o
    p.out(...A.u,a);const ux=p.x+a[0],uy=p.y+a[1],uz=p.z+a[2]
    p.out(...A.v,a);const dx=p.x+a[0]-ux,dy=p.y+a[1]-uy,dz=p.z+a[2]-uz
    q.out(...B.u,a);const sx=q.x+a[0],sy=q.y+a[1],sz=q.z+a[2]
    q.out(...B.v,a);const ex=q.x+a[0]-sx,ey=q.y+a[1]-sy,ez=q.z+a[2]-sz
    const rx=ux-sx,ry=uy-sy,rz=uz-sz,A1=dx*dx+dy*dy+dz*dz,E=ex*ex+ey*ey+ez*ez,F=ex*rx+ey*ry+ez*rz,C=dx*rx+dy*ry+dz*rz,B1=dx*ex+dy*ey+dz*ez,D=A1*E-B1*B1
    let s=D>1e-6?min(1,max(0,(B1*F-C*E)/D)):0,t=(B1*s+F)/E
    if(t<0){t=0;s=min(1,max(0,-C/A1))}else if(t>1){t=1;s=min(1,max(0,(B1-C)/A1))}
    const X=ux+dx*s,Y=uy+dy*s,Z=uz+dz*s,x=sx+ex*t,y=sy+ey*t,z=sz+ez*t
    c[0]=X-p.x;c[1]=Y-p.y;c[2]=Z-p.z;d[0]=x-q.x;d[1]=y-q.y;d[2]=z-q.z
    const gx=X-x,gy=Y-y,gz=Z-z,gap=hypot(gx,gy,gz)
    if(gap>1e-6){a[0]=gx/gap;a[1]=gy/gap;a[2]=gz/gap}else{a[0]=1;a[1]=a[2]=0}
    return gap
  }
  // One tick. `solids` are what the battle collides with, `limit` the radius of the arena.
  step(dt,{solids=[],limit=Infinity,gravity=GRAVITY}={}){
    this.strikes.length=0
    if(this.asleep)return
    const h=dt/SUBSTEPS
    this.age+=dt;this.odd=max(0,1-this.age*2)
    let cx=0,cz=0
    for(const o of this.bodies){cx+=o.x*o.mass;cz+=o.z*o.mass;o.quiet=max(0,o.quiet-dt)}
    cx/=this.mass;cz/=this.mass
    const wide=this.mech.height*.9
    this.near=solids.filter(s=>hypot(s.x-cx,s.z-cz)<wide+(s.shape==='box'?hypot(s.half[0],s.half[2]):s.r))
    this.edge=hypot(cx,cz)>limit-wide?limit:0
    // The outline is coarse. Now and then add the point that really is the lowest in this pose.
    this.bodies.forEach((o,i)=>{if((this.tick+i)%13===0&&o.y<o.reach+.3)this.probe(o)})
    this.tick++
    for(let k=0;k<SUBSTEPS;k++)this.substep(h,gravity)
    let heat=0
    for(const o of this.bodies)heat+=o.mass*(o.vx*o.vx+o.vy*o.vy+o.vz*o.vz)+o.mass*.6*(o.wx*o.wx+o.wy*o.wy+o.wz*o.wz)
    this.speed=sqrt(heat/this.mass)
    this.still=this.speed<.16?this.still+dt:0
  }
  probe(o){
    o.in(0,-1,0,a)
    const depth=p=>p[0]*a[0]+p[1]*a[1]+p[2]*a[2]
    let deep=.02+o.points.reduce((n,p)=>max(n,depth(p)),-Infinity),found=null
    for(const p of o.all){const n=depth(p);if(n>deep){deep=n;found=p}}
    if(found)o.points.push(found)
  }
  substep(h,gravity){
    const {bodies,links}=this,drag=exp(-(.12+this.thick)*h),calm=exp(-(.5+this.thick*1.5)*h)
    for(const l of links)this.motor(l,h,gravity)
    for(const o of bodies){
      o.vy-=gravity*h
      o.vx*=drag;o.vy*=drag;o.vz*=drag;o.wx*=calm;o.wy*=calm;o.wz*=calm
      o.px=o.x;o.py=o.y;o.pz=o.z;o.ox=o.qx;o.oy=o.qy;o.oz=o.qz;o.ow=o.qw
      o.x+=o.vx*h;o.y+=o.vy*h;o.z+=o.vz*h
      o.turn(o.wx*h,o.wy*h,o.wz*h)
    }
    this.count=0
    for(let i=links.length-1;i>=0;i--){this.limit(links[i],h);this.hold(links[i])}
    for(const p of this.pairs)this.part(p,h)
    for(const o of bodies)this.ground(o,h)
    for(const l of links)this.hold(l)
    for(const o of bodies){
      o.vx=(o.x-o.px)/h;o.vy=(o.y-o.py)/h;o.vz=(o.z-o.pz)/h
      const {ox,oy,oz,ow,qx,qy,qz,qw}=o,s=qw*ow+qx*ox+qy*oy+qz*oz<0?-2/h:2/h
      o.wx=s*(-qw*ox+qx*ow-qy*oz+qz*oy);o.wy=s*(-qw*oy+qx*oz+qy*ow-qz*ox);o.wz=s*(-qw*oz-qx*oy+qy*ox+qz*ow)
    }
    this.rub(h)
  }
  // The motor of a joint pulls towards its goal, and brakes, with no more than its torque.
  motor({parent:p,child:o,goal,strength,rate,torque},h,gravity){
    between(p,o,a);towards(goal[0],goal[1],goal[2],a)
    let x,y,z
    p.out(a[0],a[1],a[2],b)
    const lift=strength>0?rate:0
    x=b[0]*lift-(o.wx-p.wx);y=b[1]*lift-(o.wy-p.wy);z=b[2]*lift-(o.wz-p.wz)
    const n=hypot(x,y,z)
    if(n<1e-9)return
    x/=n;y/=n;z/=n
    p.yield(x,y,z,c);o.yield(x,y,z,d)
    const give=x*(c[0]+d[0])+y*(c[1]+d[1])+z*(c[2]+d[2])
    // Friction stays when the power is gone.
    const most=this.mass*gravity*this.scale*torque*(strength+.035)*h,by=min(n/give,most)
    o.wx+=d[0]*by;o.wy+=d[1]*by;o.wz+=d[2]*by;p.wx-=c[0]*by;p.wy-=c[1]*by;p.wz-=c[2]*by
  }
  limit(link,h){
    const {parent:p,child:o,low,high,hinge:u,odd,last}=link
    between(p,o,a)
    let x=0,y=0,z=0
    if(u){
      // The axis of the hinge as the child has it, against where the parent wants it.
      const [qx,qy,qz,qw]=rel,[ux,uy,uz]=u,tx=2*(qy*uz-qz*uy),ty=2*(qz*ux-qx*uz),tz=2*(qx*uy-qy*ux)
      const vx=ux+qw*tx+qy*tz-qz*ty,vy=uy+qw*ty+qz*tx-qx*tz,vz=uz+qw*tz+qx*ty-qy*tx
      const k=this.odd,wx=ux+k*(odd[1]*uz-odd[2]*uy),wy=uy+k*(odd[2]*ux-odd[0]*uz),wz=uz+k*(odd[0]*uy-odd[1]*ux)
      const by=2*atan2(qx*ux+qy*uy+qz*uz,qw),off=min(high[0],max(low[0],by))-by
      x=vy*wz-vz*wy+off*ux;y=vz*wx-vx*wz+off*uy;z=vx*wy-vy*wx+off*uz
    }else{
      // Past half a turn the vector jumps to the other side. Stay on the side it came from.
      const n=hypot(a[0],a[1],a[2])
      if(n>2&&a[0]*last[0]+a[1]*last[1]+a[2]*last[2]<0){const k=1-2*PI/n;a[0]*=k;a[1]*=k;a[2]*=k}
      last[0]=a[0];last[1]=a[1];last[2]=a[2]
      const gx=min(high[0],max(low[0],a[0])),gy=min(high[1],max(low[1],a[1])),gz=min(high[2],max(low[2],a[2]))
      if(gx===a[0]&&gy===a[1]&&gz===a[2])return
      towards(gx,gy,gz,b);x=b[0];y=b[1];z=b[2]
    }
    const n=hypot(x,y,z)
    if(n<1e-6)return
    p.out(x/n,y/n,z/n,b)
    x=b[0];y=b[1];z=b[2]
    // A correction turns into speed. So it takes away what comes in and little more, or the body would
    // throw itself about.
    const into=max(0,(p.wx-o.wx)*x+(p.wy-o.wy)*y+(p.wz-o.wz)*z)
    p.yield(x,y,z,c);o.yield(x,y,z,d)
    const by=min(n,(1.2+into)*h)/(x*(c[0]+d[0])+y*(c[1]+d[1])+z*(c[2]+d[2]))
    o.turn(d[0]*by,d[1]*by,d[2]*by);p.turn(-c[0]*by,-c[1]*by,-c[2]*by)
  }
  // Two bodies share the point of their joint.
  hold({parent:p,child:o,ra,rb}){
    p.out(ra[0],ra[1],ra[2],a);o.out(rb[0],rb[1],rb[2],b)
    let x=o.x+b[0]-p.x-a[0],y=o.y+b[1]-p.y-a[1],z=o.z+b[2]-p.z-a[2]
    const n=hypot(x,y,z)
    if(n<1e-7)return
    x/=n;y/=n;z/=n
    const by=n/(ease(p,a[0],a[1],a[2],x,y,z)+ease(o,b[0],b[1],b[2],x,y,z))
    nudge(p,a[0],a[1],a[2],x*by,y*by,z*by);nudge(o,b[0],b[1],b[2],-x*by,-y*by,-z*by)
  }
  part(pair,h){
    const {A,B}=pair,p=A.o,q=B.o,far=A.r+B.r-pair.slack
    if(hypot(p.x-q.x,p.y-q.y,p.z-q.z)>p.reach+q.reach)return
    const gap=this.span(pair),deep=far-gap
    pair.slack=max(0,min(pair.slack,A.r+B.r-gap))
    if(deep<=0)return
    const [x,y,z]=a,[rx,ry,rz]=c,[sx,sy,sz]=d
    const into=max(0,(q.vx-p.vx)*x+(q.vy-p.vy)*y+(q.vz-p.vz)*z)
    const by=min(deep,(.6+into)*h)/(ease(p,rx,ry,rz,x,y,z)+ease(q,sx,sy,sz,x,y,z))
    nudge(p,rx,ry,rz,x*by,y*by,z*by);nudge(q,sx,sy,sz,-x*by,-y*by,-z*by)
  }
  // Keep the outline of a body above the floor, out of the cover and inside the wall.
  ground(o,h){
    const {points}=o
    if(o.y>o.reach+.5&&!this.near.length&&!this.edge)return
    for(let i=0;i<points.length;i++){
      const p=points[i]
      o.out(p[0],p[1],p[2],a)
      const x=o.x+a[0],y=o.y+a[1],z=o.z+a[2]
      if(y<SLOP)this.touch(o,p,0,1,0,SLOP-y,h)
      if(this.edge){const far=hypot(x,z);if(far>this.edge)this.touch(o,p,-x/far,0,-z/far,far-this.edge,h)}
      for(const s of this.near){
        if(y>=s.height)continue
        const n=inside(s,x,y,z)
        if(n)this.touch(o,p,n[0],n[1],n[2],n[3],h)
      }
    }
  }
  touch(o,p,nx,ny,nz,deep,h){
    o.out(p[0],p[1],p[2],a)
    const [rx,ry,rz]=a
    // How fast it came in, for the noise it makes.
    const ux=o.vx+o.wy*rz-o.wz*ry,uy=o.vy+o.wz*rx-o.wx*rz,uz=o.vz+o.wx*ry-o.wy*rx,into=-(ux*nx+uy*ny+uz*nz)
    const by=min(deep,(.8+max(0,into))*h)/ease(o,rx,ry,rz,nx,ny,nz)
    nudge(o,rx,ry,rz,nx*by,ny*by,nz*by)
    // Static friction: hold the point where it was, as far as the load allows.
    o.out(p[0],p[1],p[2],a)
    const qx=o.qx,qy=o.qy,qz=o.qz,qw=o.qw
    o.qx=o.ox;o.qy=o.oy;o.qz=o.oz;o.qw=o.ow;o.out(p[0],p[1],p[2],b);o.qx=qx;o.qy=qy;o.qz=qz;o.qw=qw
    let tx=o.x+a[0]-o.px-b[0],ty=o.y+a[1]-o.py-b[1],tz=o.z+a[2]-o.pz-b[2]
    const along=tx*nx+ty*ny+tz*nz
    tx-=along*nx;ty-=along*ny;tz-=along*nz
    const slip=hypot(tx,ty,tz)
    if(slip>1e-7){
      tx/=slip;ty/=slip;tz/=slip
      const back=slip/ease(o,a[0],a[1],a[2],tx,ty,tz)
      if(back<GRIP*by){nudge(o,a[0],a[1],a[2],-tx*back,-ty*back,-tz*back)}
    }
    const row=this.touches??=[],t=row[this.count]??={}
    t.o=o;t.p=p;t.nx=nx;t.ny=ny;t.nz=nz;t.load=by;t.into=into;this.count++
  }
  // Sliding friction and the little bounce that tonnes of steel have.
  rub(h){
    for(let i=0;i<this.count;i++){
      const {o,p,nx,ny,nz,load,into}=this.touches[i]
      o.out(p[0],p[1],p[2],a)
      const rx=a[0],ry=a[1],rz=a[2]
      let x=o.vx+o.wy*rz-o.wz*ry,y=o.vy+o.wz*rx-o.wx*rz,z=o.vz+o.wx*ry-o.wy*rx
      const vn=x*nx+y*ny+z*nz
      x-=vn*nx;y-=vn*ny;z-=vn*nz
      const slip=hypot(x,y,z)
      if(slip>1e-6){
        x/=slip;y/=slip;z/=slip
        const by=min(slip/ease(o,rx,ry,rz,x,y,z),GRIP*.8*load/h)
        kick(o,rx,ry,rz,-x*by,-y*by,-z*by)
      }
      const want=into>1.2?BOUNCE*into:0
      // Taking a point out of the floor must not throw it into the air.
      const by=(want-vn)/ease(o,rx,ry,rz,nx,ny,nz)
      if(vn>want||want)kick(o,rx,ry,rz,nx*by,ny*by,nz*by)
      if(into>1.6&&!o.quiet){
        o.quiet=.35
        this.strikes.push({body:o.name,at:[o.x+rx,o.y+ry,o.z+rz],speed:into,normal:[nx,ny,nz]})
      }
    }
  }
  // Where a joint is in the world now, and how its body is turned.
  joint(name,at=new Vector3(),turn=new Quaternion()){
    const [body,joint]=BODIES.find(b=>b[1]===name),o=this.by[body],p=this.mech.joints[joint].at
    o.out(p[0]-o.rest[0],p[1]-o.rest[1],p[2]-o.rest[2],a)
    return {at:at.set(o.x+a[0],o.y+a[1],o.z+a[2]),turn:turn.set(o.qx,o.qy,o.qz,o.qw)}
  }
  // The turn of a joint against its parent, as in a blueprint.
  local(name,out=new Quaternion()){
    const {parent:p,child:o}=this.link[name]
    return out.set(-p.qx,-p.qy,-p.qz,p.qw).multiply(other.set(o.qx,o.qy,o.qz,o.qw))
  }
}
const offsetX=([x,y,z],by)=>[x-Math.sign(x)*by,y,z]
const face=[0,0,0,0]
// The shortest way out of a piece of cover for a point inside it: normal and depth, or null.
function inside(s,x,y,z){
  const top=s.height-y,px=x-s.x,pz=z-s.z
  if(s.shape!=='box'){
    const r=hypot(px,pz),deep=s.r-r
    if(deep<=0)return null
    if(top<deep){face[0]=face[2]=0;face[1]=1;face[3]=top}
    else{face[0]=r?px/r:1;face[1]=0;face[2]=r?pz/r:0;face[3]=deep}
    return face
  }
  const n=sin(s.yaw),k=cos(s.yaw),u=px*k-pz*n,v=px*n+pz*k,du=s.half[0]-abs(u),dv=s.half[2]-abs(v)
  if(du<=0||dv<=0)return null
  if(top<du&&top<dv){face[0]=face[2]=0;face[1]=1;face[3]=top}
  else if(du<dv){const w=u<0?-1:1;face[0]=w*k;face[1]=0;face[2]=-w*n;face[3]=du}
  else{const w=v<0?-1:1;face[0]=w*n;face[1]=0;face[2]=w*k;face[3]=dv}
  return face
}
