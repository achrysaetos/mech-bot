// How a mech gets up. It starts from the pose that it lies in, whatever that is, and goes through a
// few poses that its own body makes sense of: gather the legs, sit or push up, one knee, stand.
// Feet and hands stay where they are put, and the hips travel over them.
import {Motion, SIDES, vector, log} from './motion.js'

const {max,min,atan2}=Math

// Which way a body lies: back, front, side or up (sitting or on its knees).
export function lying(pose){
  const chest=pose.hips.turn.clone().multiply(pose.chest),ahead=vector(0,0,1).applyQuaternion(chest),along=vector(0,1,0).applyQuaternion(chest)
  const way=along.y>.62?'up':ahead.y>.3?'back':ahead.y<-.3?'front':'side'
  const flat=v=>v.setY(0).normalize()
  // It ends up looking the way it would without turning on the spot.
  const to=way==='back'?flat(along.negate()):way==='front'?flat(along):way==='up'?flat(ahead):flat(flat(along).add(flat(ahead).multiplyScalar(.8)))
  return {way,yaw:atan2(to.x,to.z)}
}

// Measures of a body that the poses below are made of.
const measures=new WeakMap()
export function measure(figure,stand){
  if(!measures.has(figure))measures.set(figure,take(figure,stand))
  return measures.get(figure)
}
function take(figure,stand){
  const {at,legs,arms}=figure,[l1,l2]=[legs.L.l1,legs.L.l2],reach=arms.L.l1+arms.L.l2
  const bulk=max(...figure.points['knee.L'].map(p=>p.z),.5)
  const m={l1,l2,reach,hip:at['hip.L'].x,foot:at['ankle.L'].x,ankle:at['ankle.L'].y,shoulder:at['shoulder.L'].x,neck:at.neck.y-figure.middle.y,girdle:at['shoulder.L'].y-figure.middle.y,
    kneel:l1*.96+min(1.15,bulk*.9),tall:stand.hips.at.y,size:figure.middle.y/5.5}
  // Lower the kneeling pose until its knee touches. The knee plate of each mech is another size.
  for(let i=0;i<4;i++){
    const pose=new Motion(figure,{at:vector(),yaw:0}).at(0,kneeling(m)).sample(0)
    m.kneel+=pose.hips.at.y-m.kneel-max(0,figure.lowest(['knee.R']))
  }
  return m
}

// On one knee, in the frame on the floor. `down` is the side of the knee on the floor, `z` the place
// of the hips. Every way up comes through here, and so does a mech that is beaten to its knee.
export function kneeling(m,{down='R',x=0,z=0,bow=.3,hand=null}={}){
  const s=down==='L'?1:-1,up=down==='L'?'R':'L'
  const keys={hips:[x+s*.12*m.size,m.kneel,z],lean:[.16,-s*.12,-s*.05],chest:[bow,s*.1,s*.03],head:[-.1,0,0],
    ['foot.'+down]:[x+s*m.hip*1.15,m.ankle*1.25,z-m.l2*.9],['sole.'+down]:[1.02,0,0],['knee.'+down]:[0,-.55,.85],
    ['foot.'+up]:[x-s*m.foot,m.ankle,z+m.l1*.8],['sole.'+up]:[0,-s*.12,0],['knee.'+up]:[-s*.12,.2,1]}
  for(const side of SIDES){
    const k=side==='L'?1:-1,rest=side!==hand
    keys['hand.'+side]=rest?[x+k*m.shoulder*1.12,m.kneel*.9,z+m.l1*.75]:[x+k*m.shoulder*1.02,.8*m.size,z+m.l1*.95]
    keys['elbow.'+side]=[k*.7,rest?-.1:.25,-1]
    keys['plant.'+side]=[rest?0:1,0,0]
  }
  return keys
}
const standing=(motion,stand,x,z)=>{
  // `stand` was read at the origin, looking along z.
  const shift=v=>v.clone().add(vector(x,0,z))
  const keys={hips:shift(stand.hips.at),lean:log(stand.hips.turn),chest:log(stand.chest),head:log(stand.head)}
  for(const s of SIDES)Object.assign(keys,{['foot.'+s]:shift(stand.foot[s].at),['sole.'+s]:log(stand.foot[s].turn),['knee.'+s]:stand.foot[s].knee.clone(),
    ['hand.'+s]:shift(stand.hand[s].at),['elbow.'+s]:stand.hand[s].elbow.clone(),['plant.'+s]:[0,0,0]})
  return keys
}
// From one knee to the feet, in `long` seconds. `front` is where the other foot stands. Returns when it stands.
export function standUp(motion,m,stand,t,{down='R',x=0,z=0,long=1.3,front=null}={}){
  const up=down==='L'?'R':'L',s=down==='L'?1:-1,foot=front??vector(x-s*m.foot,m.ankle,z+m.l1*.8),end=foot.z-stand.foot[up].at.z,side=foot.x-stand.foot[up].at.x
  const goal=standing(motion,stand,side,end),a=t+long*.16,b=t+long*.5,c=t+long*.78,d=t+long
  // Weight goes over the front foot first, then that leg lifts everything, then the other foot comes in.
  motion.at(a,{hips:[side-s*.25*m.size,m.kneel,z+m.l1*.3],lean:[.42,-s*.1,s*.04],chest:[.3,0,0],head:[-.3,0,0]})
  motion.at(b,{hips:[side-s*.3*m.size,m.kneel+(m.tall-m.kneel)*.55,end-.18*m.l1],lean:[.34,0,s*.05]})
  motion.at(b,{['foot.'+down]:[side+s*m.foot*.9,m.ankle+.35*m.size,z-.25*m.l1],['sole.'+down]:[.55,0,0],['knee.'+down]:[0,-.1,1]})
  motion.at(b,{'hand.L':[side+m.shoulder*1.3,m.tall*.75,end+m.l1*.55],'hand.R':[side-m.shoulder*1.3,m.tall*.75,end+m.l1*.55],'plant.L':[0,0,0],'plant.R':[0,0,0]})
  motion.at(c,{['foot.'+down]:goal['foot.'+down].clone(),['sole.'+down]:goal['sole.'+down]},'hit')
  motion.at(c,{hips:vector(side-s*.08*m.size,m.tall+.02,end+.05*m.l1),lean:[.05,0,0],chest:[-.06,0,0],head:[.05,0,0]})
  motion.mark(c,'plant',{side:down})
  delete goal['foot.'+down];delete goal['sole.'+down]
  motion.at(d,goal,'soft')
  motion.end={at:motion.origin.clone().add(vector(side,0,end).applyQuaternion(motion.turn)),yaw:motion.yaw}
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
