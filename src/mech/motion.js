// Key poses of the whole body: tracks of numbers through time, and the body that they make.
import {Vector3, Quaternion} from 'three'
import {blank} from './figure.js'

const {sin,cos,max,hypot,atan2}=Math
export const UP=new Vector3(0,1,0),SIDES=['L','R'],vector=(...v)=>new Vector3(...v)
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
  from(pose,t=0,ease='soft'){
    const way=v=>v.clone().applyQuaternion(this.back),turn=q=>log(this.back.clone().multiply(q))
    const keys={hips:this.inside(pose.hips.at),lean:turn(pose.hips.turn),chest:log(pose.chest),head:log(pose.head)}
    for(const s of SIDES)Object.assign(keys,{['foot.'+s]:this.inside(pose.foot[s].at),['sole.'+s]:turn(pose.foot[s].turn),['knee.'+s]:way(pose.foot[s].knee),
      ['hand.'+s]:this.inside(pose.hand[s].at),['elbow.'+s]:way(pose.hand[s].elbow)})
    return this.at(t,keys,ease)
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
