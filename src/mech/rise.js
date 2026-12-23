// How a mech gets up. It starts from the pose that it lies in, whatever that is, and goes through a
// few poses that its own body makes sense of: gather the legs, sit or push up, one knee, stand.
// Feet and hands stay where they are put, and the hips travel over them.
import {Vector3, Quaternion} from 'three'
import {blank} from './figure.js'

const {PI,sin,cos,min,max,hypot,atan2,abs}=Math
const UP=new Vector3(0,1,0),SIDES=['L','R'],vector=(...v)=>new Vector3(...v)
export const wrapped=a=>atan2(sin(a),cos(a))
export function log(q,out=vector()){
  const s=q.w<0?-1:1,n=hypot(q.x,q.y,q.z),k=n>1e-9?2*atan2(n,s*q.w)/n*s:2*s
  return out.set(q.x*k,q.y*k,q.z*k)
}
export function turnOf(v,out=new Quaternion()){
  const a=hypot(v.x,v.y,v.z),k=a>1e-9?sin(a/2)/a:.5
  return out.set(v.x*k,v.y*k,v.z*k,cos(a/2))
}

// A value that runs through keys. It passes a key without stopping, unless the key says so:
//   soft  comes to rest there      hit  arrives at speed and stops dead      go  leaves at speed
export class Track{
  constructor(){this.keys=[]}
  key(t,v,ease='flow'){
    const list=this.keys,last=list.at(-1)
    if(last&&t<=last.t+1e-4)list.pop()
    list.push({t,v:v.clone(),ease});this.ready=false
    return this
  }
  prepare(){
    const {keys}=this,slope=(a,b,i)=>(b.v.getComponent(i)-a.v.getComponent(i))/(b.t-a.t)
    keys.forEach((k,n)=>{
      k.in=vector();k.out=vector()
      const a=keys[n-1],b=keys[n+1]
      for(let i=0;i<3;i++){
        const before=a?slope(a,k,i):0,after=b?slope(k,b,i):0
        if(k.ease==='hit')k.in.setComponent(i,before*2.2)
        else if(k.ease==='go')k.out.setComponent(i,after*2.2)
        else if(k.ease==='flow'&&before*after>0){
          const h=k.t-a.t,g=b.t-k.t,m=(h+g)*3/((h+2*g)/before+(2*h+g)/after)
          k.in.setComponent(i,m);k.out.setComponent(i,m)
        }
      }
    })
    this.ready=true
  }
  at(t,out){
    if(!this.ready)this.prepare()
    const {keys}=this
    if(t<=keys[0].t)return out.copy(keys[0].v)
    let n=keys.length-1
    if(t>=keys[n].t)return out.copy(keys[n].v)
    while(keys[n-1].t>t)n--
    const a=keys[n-1],b=keys[n],h=b.t-a.t,u=(t-a.t)/h,u2=u*u,u3=u2*u
    const p=2*u3-3*u2+1,q=u3-2*u2+u,r=3*u2-2*u3,s=u3-u2
    return out.set(...[0,1,2].map(i=>p*a.v.getComponent(i)+q*h*a.out.getComponent(i)+r*b.v.getComponent(i)+s*h*b.in.getComponent(i)))
  }
}

// Which way a body lies: back, front, side or up (sitting or on its knees).
export function lying(pose){
  const chest=pose.hips.turn.clone().multiply(pose.chest),ahead=vector(0,0,1).applyQuaternion(chest),along=vector(0,1,0).applyQuaternion(chest)
  const way=along.y>.62?'up':ahead.y>.3?'back':ahead.y<-.3?'front':'side'
  const flat=v=>v.setY(0).normalize()
  // It ends up looking the way it would without turning on the spot.
  const to=way==='back'?flat(along.negate()):way==='front'?flat(along):way==='up'?flat(ahead):flat(flat(along).add(flat(ahead).multiplyScalar(.8)))
  return {way,yaw:atan2(to.x,to.z)}
}

// One motion of the whole body: a set of tracks in a frame on the floor.
export class Motion{
  constructor(figure,{at,yaw}){
    this.figure=figure;this.origin=at.clone().setY(0);this.yaw=yaw;this.turn=new Quaternion().setFromAxisAngle(UP,yaw);this.back=this.turn.clone().invert()
    this.tracks={};this.marks=[];this.length=0;this.pose=blank()
  }
  key(name,t,v,ease){
    (this.tracks[name]??=new Track()).key(t,v.isVector3?v:vector(...v),ease)
    this.length=max(this.length,t)
    return this
  }
  // Add keys for several tracks at one time: {hips:[x,y,z], lean:[x,y,z], 'foot.L':[...], ...}
  at(t,keys,ease){
    for(const [name,v] of Object.entries(keys)){
      const own=Array.isArray(v)&&typeof v[3]==='string'
      this.key(name,t,own?v.slice(0,3):v,own?v[3]:ease)
    }
    return this
  }
  mark(t,name,detail={}){this.marks.push({t,name,...detail});return this}
  inside(v){return v.clone().sub(this.origin).applyQuaternion(this.back)}
  // The keys of a pose in the world, to begin with.
  from(pose,t=0){
    const way=v=>v.clone().applyQuaternion(this.back),turn=q=>log(this.back.clone().multiply(q))
    const keys={hips:this.inside(pose.hips.at),lean:turn(pose.hips.turn),chest:log(pose.chest),head:log(pose.head)}
    for(const s of SIDES)Object.assign(keys,{['foot.'+s]:this.inside(pose.foot[s].at),['sole.'+s]:turn(pose.foot[s].turn),['knee.'+s]:way(pose.foot[s].knee),
      ['hand.'+s]:this.inside(pose.hand[s].at),['elbow.'+s]:way(pose.hand[s].elbow)})
    return this.at(t,keys,'soft')
  }
  // The body at time t. Hands with `plant` reach for the floor with whatever they hold.
  sample(t){
    const {pose,figure,tracks,origin,turn}=this,v=this.spot??=vector()
    const get=name=>tracks[name].at(t,v)
    pose.hips.at.copy(get('hips')).applyQuaternion(turn).add(origin)
    turnOf(get('lean'),pose.hips.turn).premultiply(turn)
    turnOf(get('chest'),pose.chest);turnOf(get('head'),pose.head)
    for(const s of SIDES){
      const foot=pose.foot[s],hand=pose.hand[s]
      foot.at.copy(get('foot.'+s)).applyQuaternion(turn).add(origin)
      turnOf(get('sole.'+s),foot.turn).premultiply(turn)
      foot.knee.copy(get('knee.'+s)).applyQuaternion(turn).normalize()
      hand.at.copy(get('hand.'+s)).applyQuaternion(turn).add(origin)
      hand.elbow.copy(get('elbow.'+s)).applyQuaternion(turn).normalize()
      hand.plant=tracks['plant.'+s]?tracks['plant.'+s].at(t,v).x:0
    }
    figure.settle(pose)
    return pose
  }
}

// Measures of a body that the poses below are made of.
export function measure(figure,stand){
  const {at,legs,arms}=figure,[l1,l2]=[legs.L.l1,legs.L.l2],reach=arms.L.l1+arms.L.l2
  const bulk=max(...figure.points['knee.L'].map(p=>p.z),.5)
  return {l1,l2,reach,hip:at['hip.L'].x,foot:at['ankle.L'].x,ankle:at['ankle.L'].y,shoulder:at['shoulder.L'].x,neck:at.neck.y-figure.middle.y,girdle:at['shoulder.L'].y-figure.middle.y,
    kneel:l1*.96+min(1.15,bulk*.9),tall:stand.hips.at.y,size:figure.middle.y/5.5}
}

// On one knee, in the frame on the floor. `down` is the side of the knee on the floor, `z` the place
// of the hips. Every way up comes through here, and so does a mech that is beaten to its knee.
export function kneeling(m,{down='R',z=0,bow=.3,hand=null}={}){
  const s=down==='L'?1:-1,up=down==='L'?'R':'L'
  const keys={hips:[s*.12*m.size,m.kneel,z],lean:[.16,-s*.12,-s*.05],chest:[bow,s*.1,s*.03],head:[-.1,0,0],
    ['foot.'+down]:[s*m.hip*1.15,m.ankle*1.25,z-m.l2*.9],['sole.'+down]:[1.02,0,0],['knee.'+down]:[0,-.55,.85],
    ['foot.'+up]:[-s*m.foot,m.ankle,z+m.l1*.8],['sole.'+up]:[0,-s*.12,0],['knee.'+up]:[-s*.12,.2,1]}
  for(const side of SIDES){
    const k=side==='L'?1:-1,rest=side!==hand
    keys['hand.'+side]=rest?[k*m.shoulder*1.12,m.kneel*.9,z+m.l1*.75]:[k*m.shoulder*1.02,.8*m.size,z+m.l1*.95]
    keys['elbow.'+side]=[k*.7,rest?-.1:.25,-1]
    keys['plant.'+side]=[rest?0:1,0,0]
  }
  return keys
}
const standing=(motion,stand,z)=>{
  // `stand` was read at the origin, looking along z.
  const shift=v=>v.clone().add(vector(0,0,z))
  const keys={hips:shift(stand.hips.at),lean:log(stand.hips.turn),chest:log(stand.chest),head:log(stand.head)}
  for(const s of SIDES)Object.assign(keys,{['foot.'+s]:shift(stand.foot[s].at),['sole.'+s]:log(stand.foot[s].turn),['knee.'+s]:stand.foot[s].knee.clone(),
    ['hand.'+s]:shift(stand.hand[s].at),['elbow.'+s]:stand.hand[s].elbow.clone(),['plant.'+s]:[0,0,0]})
  return keys
}
// From one knee to the feet, in `long` seconds. Returns when it stands.
export function standUp(motion,m,stand,t,{down='R',z=0,long=1.3}={}){
  const up=down==='L'?'R':'L',s=down==='L'?1:-1,foot=z+m.l1*.8,end=foot-stand.foot[up].at.z,goal=standing(motion,stand,end)
  const a=t+long*.16,b=t+long*.5,c=t+long*.78,d=t+long
  // Weight goes over the front foot first, then that leg lifts everything, then the other foot comes in.
  motion.at(a,{hips:[-s*.25*m.size,m.kneel*1.0,z+m.l1*.3],lean:[.42,-s*.1,s*.04],chest:[.3,0,0],head:[-.3,0,0]})
  motion.at(b,{hips:[-s*.3*m.size,m.kneel+(m.tall-m.kneel)*.55,end-.18*m.l1],lean:[.34,0,s*.05]})
  motion.at(b,{['foot.'+down]:[s*m.foot*.9,m.ankle+.35*m.size,z-.25*m.l1],['sole.'+down]:[.55,0,0],['knee.'+down]:[0,-.1,1]})
  motion.at(b,{'hand.L':[m.shoulder*1.3,m.tall*.75,end+m.l1*.55],'hand.R':[-m.shoulder*1.3,m.tall*.75,end+m.l1*.55],'plant.L':[0,0,0],'plant.R':[0,0,0]})
  motion.at(c,{['foot.'+down]:goal['foot.'+down].clone(),['sole.'+down]:goal['sole.'+down]},'hit')
  motion.at(c,{hips:vector(-s*.08*m.size,m.tall+.02,end+.05*m.l1),lean:[.05,0,0],chest:[-.06,0,0],head:[.05,0,0]})
  motion.mark(c,'plant',{side:down})
  delete goal['foot.'+down];delete goal['sole.'+down]
  motion.at(d,goal,'soft')
  motion.end={at:motion.origin.clone().add(vector(0,0,end).applyQuaternion(motion.turn)),yaw:motion.yaw}
  return d
}
// Up from wherever the body lies. Returns the motion.
export function getUp(figure,pose,stand,{down='R',tempo=1,hold=.25}={}){
  const {way,yaw}=lying(pose),m=measure(figure,stand),motion=new Motion(figure,{at:pose.hips.at,yaw}).from(pose),up=down==='L'?'R':'L',T=tempo
  motion.way=way
  const low=motion.tracks.hips.keys[0].v.y,sit=max(low,.2*m.l1)
  let t=0,z=0
  const s=down==='L'?1:-1
  if(way==='back'){
    const foot=m.l1*1.08
    z=foot-m.l1*.8
    // The feet come in and the head comes up.
    t=.6*T
    for(const side of SIDES){
      const k=side==='L'?1:-1,late=side===down?.12*T:0
      motion.at(t*.5+late,{['foot.'+side]:[k*m.foot,m.ankle+.7*m.size,foot+.35*m.l1]})
      motion.at(t+late,{['foot.'+side]:[k*m.foot,m.ankle,foot],['sole.'+side]:[0,k*.12,0],['knee.'+side]:[k*.1,.9,.6]},'hit')
      motion.mark(t+late,'plant',{side})
      motion.at(t,{['hand.'+side]:[k*m.shoulder*1.4,.6*m.size,-m.girdle*.55],['elbow.'+side]:[k*.8,.2,-1],['plant.'+side]:[1,0,0]})
    }
    motion.at(t,{hips:[0,sit,0],lean:[-1.28,0,0],chest:[.35,0,0],head:[.45,0,0]})
    // Up on the arms to sit.
    t=1.35*T
    motion.at(t,{hips:[0,sit*1.05,.12*m.l1],lean:[-.42,0,0],chest:[.55,s*.1,0],head:[.1,0,0]})
    for(const side of SIDES)motion.at(t,{['hand.'+side]:[(side==='L'?1:-1)*m.shoulder*1.35,.6*m.size,-m.girdle*.62],['plant.'+side]:[1,0,0]})
    // Over the feet, and one leg folds away under the hips.
    const u=1.95*T
    motion.at(u,{hips:[0,m.kneel*1.04,z-.05*m.l1],lean:[.28,0,0],['foot.'+down]:[s*m.hip*1.2,m.ankle+.45*m.size,z-.1*m.l1],['sole.'+down]:[.8,0,0],['knee.'+down]:[s*.2,.1,1]})
    t=2.3*T
  }else if(way==='up'){
    t=.8*T
  }else{
    // Hands beside the chest.
    t=.6*T
    for(const side of SIDES){
      const k=side==='L'?1:-1
      motion.at(t,{['hand.'+side]:[k*m.shoulder*1.35,.6*m.size,m.girdle*.72],['elbow.'+side]:[k*.75,.9,-.45],['plant.'+side]:[1,0,0]})
      motion.at(t*1.4,{['foot.'+side]:[k*m.foot*.8,m.ankle*1.25,-(m.l1+m.l2)*.82],['sole.'+side]:[1.2,0,0],['knee.'+side]:[k*.15,-1,.35]})
    }
    motion.at(t,{hips:[0,sit,0],lean:[1.42,0,0],chest:[.1,0,0],head:[-.35,0,0]})
    // Push the chest off the floor, then the knees come under.
    t=1.4*T
    motion.at(t,{hips:[0,max(sit,.5*m.kneel),-.1*m.l1],lean:[.92,0,0],chest:[-.05,0,0],head:[-.4,0,0]})
    for(const side of SIDES)motion.at(t,{['hand.'+side]:[(side==='L'?1:-1)*m.shoulder*1.25,.6*m.size,m.girdle*.78],['plant.'+side]:[1,0,0],['elbow.'+side]:[(side==='L'?1:-1)*.8,.3,-.6]})
    z=.05*m.l1
    const u=1.85*T
    motion.at(u,{hips:[0,m.kneel*1.02,z-.1*m.l1],lean:[.6,0,0],['foot.'+up]:[-s*m.foot*1.15,m.ankle+.6*m.size,z-.1*m.l1],['sole.'+up]:[.35,0,0],['knee.'+up]:[-s*.35,.1,1]})
    t=2.25*T
  }
  motion.at(t,kneeling(m,{down,z,hand:down}),'hit');motion.mark(t,'knee',{side:down})
  t+=hold*T
  motion.at(t,kneeling(m,{down,z,hand:down,bow:.24}),'soft')
  standUp(motion,m,stand,t,{down,z,long:1.35*T})
  return motion
}
