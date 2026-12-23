// How a mech gets up. It starts from the pose that it lies in, whatever that is, and goes through a
// few poses that its own body makes sense of: gather the legs, sit or push up, one knee, stand.
// Feet and hands stay where they are put, and the hips travel over them.
import {Motion, SIDES, vector, log} from './motion.js'

const {max,min,atan2}=Math

// Which way a body lies: back, front, side or up (sitting or on its knees).
export function lying(pose,m){
  const chest=pose.hips.turn.clone().multiply(pose.chest),ahead=vector(0,0,1).applyQuaternion(chest),along=vector(0,1,0).applyQuaternion(chest)
  const way=along.y>.62&&pose.hips.at.y>.7*m.kneel?'up':ahead.y>.3?'back':ahead.y<-.3?'front':'side'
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
  // Lower or raise the kneeling pose until its knee touches. The knee plate of each mech is another size.
  for(let i=0;i<4;i++){
    const pose=new Motion(figure,{at:vector(),yaw:0}).at(0,kneeling(m)).sample(0)
    m.kneel+=pose.hips.at.y-m.kneel-figure.lowest(['knee.R',...figure.between.filter(b=>b.to==='knee.R').map(b=>b.name)])
  }
  return m
}

// On one knee, in the frame on the floor. `down` is the side of the knee on the floor, `z` the place
// of the hips. Most ways up come through here, and so does a mech that is beaten to its knee. The arms:
//   hand    'L', 'R' or 'both': on the floor
//   guard   'L' or 'R': held up in front of the chest, with the shield that it carries
//   press   the free hand pushes on the raised knee
export function kneeling(m,{down='R',x=0,z=0,bow=.3,hand=null,guard=null,press=false}={}){
  const s=down==='L'?1:-1,up=down==='L'?'R':'L'
  const keys={hips:[x+s*.12*m.size,m.kneel,z],lean:[.16,-s*.12,-s*.05],chest:[bow,s*.1,s*.03],head:[-.1,0,0],
    ['foot.'+down]:[x+s*m.hip*1.15,m.ankle*1.25,z-m.l2*.9],['sole.'+down]:[1.02,0,0],['knee.'+down]:[0,-.55,.85],
    ['foot.'+up]:[x-s*m.foot,m.ankle,z+m.l1*.8],['sole.'+up]:[0,-s*.12,0],['knee.'+up]:[-s*.12,.2,1]}
  for(const side of SIDES){
    const k=side==='L'?1:-1,rest=side!==hand&&hand!=='both'
    keys['hand.'+side]=rest?[x+k*m.shoulder*1.12,m.kneel*.9,z+m.l1*.75]:[x+k*m.shoulder*1.02,.8*m.size,z+m.l1*.95]
    keys['elbow.'+side]=[k*.7,rest?-.1:.25,-1]
    keys['plant.'+side]=[rest?0:1,0,0]
    if(rest&&press&&side===up)Object.assign(keys,{['hand.'+side]:[x+k*m.foot*1.05,m.ankle+m.l2+.75*m.size,z+m.l1*.62],['elbow.'+side]:[k*1,.35,-.5]})
    if(rest&&guard===side)Object.assign(keys,{['hand.'+side]:[x+k*m.shoulder*.5,m.kneel+m.girdle*.42,z+m.reach*.72],['elbow.'+side]:[k*1,-.25,-.1]})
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
// `prop` is the arm that stays on the floor for longest, `guard` the one that stays up in front.
export function standUp(motion,m,stand,t,{down='R',x=0,z=0,long=1.3,front=null,prop=null,guard=null,press=false}={}){
  const up=down==='L'?'R':'L',s=down==='L'?1:-1,foot=front??vector(x-s*m.foot,m.ankle,z+m.l1*.8),end=foot.z-stand.foot[up].at.z,side=foot.x-stand.foot[up].at.x
  const goal=standing(motion,stand,side,end),a=t+long*.16,b=t+long*.5,c=t+long*.78,d=t+long
  // Weight goes over the front foot first, then that leg lifts everything, then the other foot comes in.
  motion.at(a,{hips:[side-s*.25*m.size,m.kneel,z+m.l1*.3],lean:[.42,-s*.1,s*.04],chest:[.3,0,0],head:[-.3,0,0]})
  motion.at(b,{hips:[side-s*.3*m.size,m.kneel+(m.tall-m.kneel)*.55,end-.18*m.l1],lean:[.34,0,s*.05]})
  motion.at(b,{['foot.'+down]:[side+s*m.foot*.9,m.ankle+.35*m.size,z-.25*m.l1],['sole.'+down]:[.55,0,0],['knee.'+down]:[0,-.1,1]})
  for(const n of SIDES){
    const k=n==='L'?1:-1,free=n!==prop&&n!==guard&&!(press&&n===up)
    if(free)motion.at(b,{['hand.'+n]:[side+k*m.shoulder*1.3,m.tall*.75,end+m.l1*.55],['plant.'+n]:[0,0,0]})
    if(n===prop)motion.at(b,{['hand.'+n]:[side+k*m.shoulder*1.15,m.kneel*.75,z+m.l1*1.15],['plant.'+n]:[1,0,0]},'soft')
    if(n===guard)motion.at(c,{['hand.'+n]:[side+k*m.shoulder*.6,m.tall+m.girdle*.4,end+m.reach*.7],['elbow.'+n]:[k,-.25,-.1]})
    if(press&&n===up&&n!==prop&&n!==guard)motion.at(b,{['hand.'+n]:[side+k*m.foot*1.05,m.ankle+m.l2+.85*m.size,end+m.l1*.5]},'soft')
  }
  motion.at(c,{['foot.'+down]:goal['foot.'+down].clone(),['sole.'+down]:goal['sole.'+down]},'hit')
  motion.at(c,{hips:vector(side-s*.08*m.size,m.tall+.02,end+.05*m.l1),lean:[.05,0,0],chest:[-.06,0,0],head:[.05,0,0]})
  motion.mark(c,'plant',{side:down})
  delete goal['foot.'+down];delete goal['sole.'+down]
  motion.at(d,goal,'soft')
  motion.end={at:motion.origin.clone().add(vector(side,0,end).applyQuaternion(motion.turn)),yaw:motion.yaw}
  return d
}
// The ways up. Each gets the motion with its first pose at 0 and returns when the mech is on its feet.
// `way` is how it lies, `sit` how high its hips are when it does.
const mirror=f=>{for(const side of SIDES)f(side,side==='L'?1:-1)}

// Legs in, up on the arms, one knee, stand. `heaves` 2 needs a second try: the first one falls back.
function knee(motion,m,stand,{way,lie,bed,sit,T,down,hold,heaves=1,prop=null,guard=null,press=false,quick=1,gun=null}){
  const up=down==='L'?'R':'L',s=down==='L'?1:-1
  // A long gun stays on the floor in front, and that arm pushes on it from behind.
  const shove=(side,k)=>side===gun?{['hand.'+side]:[k*m.shoulder*1.25,1.1*m.size,m.girdle*.75+m.reach*.5],['elbow.'+side]:[k*.6,.35,-1],['plant.'+side]:[1,0,0]}:null
  // On its back it keeps the gun in front of the body, and the other arm does the work.
  const carry=(side,k,high,ahead)=>side===gun?{['hand.'+side]:[k*m.shoulder*1.3,high,ahead],['elbow.'+side]:[k*.7,-.35,-1],['plant.'+side]:[0,0,0]}:null
  let t=0,z=0
  if(way==='back'){
    const foot=m.l1*1.08
    z=foot-m.l1*.8
    // The feet come in and the head comes up.
    t=.6*T
    mirror((side,k)=>{
      const late=side===down?.12*T:0
      motion.at(t*.5+late,{['foot.'+side]:[k*m.foot,m.ankle+.7*m.size,foot+.35*m.l1]})
      motion.at(t+late,{['foot.'+side]:[k*m.foot,m.ankle,foot],['sole.'+side]:[0,k*.12,0],['knee.'+side]:[k*.1,.9,.6]},'hit')
      motion.mark(t+late,'plant',{side})
      motion.at(t,carry(side,k,sit+.3*m.girdle,-.1*m.girdle)??{['hand.'+side]:[k*m.shoulder*1.4,.6*m.size,-m.girdle*.55],['elbow.'+side]:[k*.8,.2,-1],['plant.'+side]:[1,0,0]})
    })
    motion.at(t,{...bed,head:[.45,0,0]})
    if(heaves>1){
      // Half way up, it hangs there, and drops.
      motion.at(t+.42*T,{hips:[0,sit*1.02,.05*m.l1],lean:[lie*.6,s*.05,0],chest:[.62,s*.12,0],head:[.35,0,0]})
      motion.at(t+.62*T,{lean:[lie*.58,s*.03,0],chest:[.6,s*.06,0],head:[.3,0,0]},'soft')
      motion.at(t+.98*T,{...bed,head:[-.2,0,0]},'hit').mark(t+.98*T,'back')
      motion.at(t+1.2*T,{...bed,head:[.4,0,0]},'soft')
      t+=1.2*T
    }
    // Up on the arms to sit.
    motion.at(t+.75*T,{hips:[0,sit*1.05,.12*m.l1],lean:[max(lie*.5,-.42),0,0],chest:[.55,s*.1,0],head:[.1,0,0]})
    mirror((side,k)=>motion.at(t+.75*T,{...carry(side,k,sit+.5*m.girdle,.45*m.reach)??{['hand.'+side]:[k*m.shoulder*1.35,.6*m.size,-m.girdle*.62],['plant.'+side]:[1,0,0]},['foot.'+side]:[k*m.foot,m.ankle,foot]}))
    // Over the feet, and one leg folds away under the hips.
    motion.at(t+1.35*T,{hips:[0,m.kneel*1.04,z-.05*m.l1],lean:[.28,0,0],['foot.'+down]:[s*m.hip*1.2,m.ankle+.45*m.size,z-.1*m.l1],['sole.'+down]:[.8,0,0],['knee.'+down]:[s*.2,.1,1]})
    t+=1.7*T
  }else if(way==='up'){
    t=.8*T
  }else{
    // Hands beside the chest.
    t=.6*T
    mirror((side,k)=>{
      motion.at(t,shove(side,k)??{['hand.'+side]:[k*m.shoulder*1.35,.6*m.size,m.girdle*.72],['elbow.'+side]:[k*.75,.9,-.45],['plant.'+side]:[1,0,0]})
      motion.at(t*1.4,{['foot.'+side]:[k*m.foot*.8,m.ankle*1.25,-(m.l1+m.l2)*.97],['sole.'+side]:[1.2,0,0],['knee.'+side]:[k*.15,-1,.35]})
    })
    motion.at(t,{...bed,head:[-.35,0,0]})
    if(heaves>1){
      motion.at(t+.45*T,{hips:[0,max(sit,.3*m.kneel),-.05*m.l1],lean:[lie*.8,0,0],chest:[-.12,0,0],head:[-.45,0,0]})
      motion.at(t+.62*T,{lean:[lie*.78,s*.05,0],chest:[-.1,0,0]},'soft')
      motion.at(t+.98*T,{...bed,head:[.1,0,0]},'hit').mark(t+.98*T,'chest')
      motion.at(t+1.2*T,{...bed,head:[-.2,0,0]},'soft')
      t+=1.2*T
    }
    // Push the chest off the floor, then the knees come under.
    t+=.8*T
    motion.at(t,{hips:[0,max(sit,.5*m.kneel),-.1*m.l1],lean:[min(.92,lie*.8),0,0],chest:[-.05,0,0],head:[-.4,0,0]})
    mirror((side,k)=>motion.at(t,shove(side,k)??{['hand.'+side]:[k*m.shoulder*1.25,.6*m.size,m.girdle*.78],['plant.'+side]:[1,0,0],['elbow.'+side]:[k*.8,.3,-.6],['foot.'+side]:[k*m.foot*.8,m.ankle*1.25,-(m.l1+m.l2)*.97]}))
    z=.05*m.l1
    motion.at(t+.45*T,{hips:[0,m.kneel*1.02,z-.1*m.l1],lean:[.6,0,0],['foot.'+up]:[-s*m.foot*1.15,m.ankle+.6*m.size,z-.1*m.l1],['sole.'+up]:[.35,0,0],['knee.'+up]:[-s*.35,.1,1]})
    t+=.85*T
  }
  const arms={hand:prop??down,guard,press}
  motion.at(t,kneeling(m,{down,z,...arms}),'hit').mark(t,'knee',{side:down})
  t+=hold*T
  motion.at(t,kneeling(m,{down,z,...arms,bow:.24}),'soft')
  return standUp(motion,m,stand,t,{down,z,long:1.35*T*quick,prop,guard,press})
}

// Both arms swing over and hit the ground in front, and it stands up between them like an ape.
function fists(motion,m,stand,{way,sit,T,hold}){
  const mid=(stand.foot.L.at.z+stand.foot.R.at.z)/2,home=(side,z)=>stand.foot[side].at.clone().add(vector(0,0,z-mid))
  let t=0,z=0
  const feet=(side,k,at,ease)=>motion.at(at,{['foot.'+side]:home(side,z),['sole.'+side]:log(stand.foot[side].turn),['knee.'+side]:[k*.35,.5,.8]},ease)
  if(way==='back'){
    z=m.l1*1.02
    t=.55*T
    mirror((side,k)=>{
      const late=side==='R'?.1*T:0
      motion.at(t*.5+late,{['foot.'+side]:home(side,z+.3*m.l1).setY(m.ankle+.7*m.size)})
      feet(side,k,t+late,'hit');motion.mark(t+late,'plant',{side})
      // The arms go up over the head to swing.
      motion.at(t,{['hand.'+side]:[k*m.shoulder*1.25,sit+m.reach*.55,-m.girdle*.9],['elbow.'+side]:[k*1,-.1,-.4],['plant.'+side]:[0,0,0]})
      motion.at(t+.38*T,{['hand.'+side]:[k*m.shoulder*1.2,sit+m.girdle*1.15,m.reach*.5]})
    })
    motion.at(t,{hips:[0,sit,0],lean:[-1.32,0,0],chest:[.1,0,0],head:[.35,0,0]})
    motion.at(t+.38*T,{hips:[0,sit*1.08,.2*m.l1],lean:[-.45,0,0],chest:[.4,0,0],head:[.1,0,0]})
    t+=.8*T
  }else{
    t=.55*T
    if(way!=='up'){
      mirror((side,k)=>motion.at(t,{['hand.'+side]:[k*m.shoulder*1.35,.6*m.size,m.girdle*.72],['elbow.'+side]:[k*.9,.7,-.4],['plant.'+side]:[1,0,0]}))
      motion.at(t,{hips:[0,sit,0],lean:[1.4,0,0],chest:[.1,0,0],head:[-.4,0,0]})
      // One push throws the hips up, and both legs come in under them.
      motion.at(t+.5*T,{hips:[0,m.kneel*1.1,-.35*m.l1],lean:[1.12,0,0],chest:[-.1,0,0],head:[-.5,0,0]})
      z=.1*m.l1;t+=.95*T
    }else{t=.7*T;z=.1*m.l1}
    mirror((side,k)=>{
      const late=side==='R'?0:-.22*T,from=home(side,z-.6*m.l1).setY(m.ankle+.6*m.size)
      motion.at(t+late-.2*T,{['foot.'+side]:from,['sole.'+side]:[.5,0,0],['knee.'+side]:[k*.4,.1,1]})
      feet(side,k,t+late,'hit');motion.mark(t+late,'plant',{side})
    })
  }
  const ground=way==='back'?z+.95*m.l1:z+m.l1*.95
  mirror((side,k)=>{
    motion.at(t,{['hand.'+side]:[k*m.shoulder*1.12,.6*m.size,ground],['elbow.'+side]:[k*1,.1,-.45],['plant.'+side]:[1,0,0]},'hit').mark(t,'hand',{side,on:true})
    feet(side,k,t,'soft')
  })
  const low={hips:[0,m.kneel*1.16,z-.42*m.l1],lean:[.86,0,0],chest:[.22,0,0],head:[-.35,0,0]}
  motion.at(t,low)
  // It waits there on all fours, looks up, and pushes off.
  motion.at(t+.2*T,{...low,hips:[0,m.kneel*1.08,z-.38*m.l1],head:[-.1,0,0]})
  motion.at(t+(.2+hold)*T,{...low,head:[-.62,0,0]},'soft')
  t+=(.2+hold)*T
  mirror((side,k)=>{
    feet(side,k,t+.42*T,'soft')
    motion.at(t+.3*T,{['hand.'+side]:[k*m.shoulder*1.12,.6*m.size,ground],['plant.'+side]:[1,0,0]},'go')
    motion.at(t+.62*T,{['hand.'+side]:[k*m.shoulder*1.7,m.tall*.72,z+.75*m.l1],['elbow.'+side]:[k*1,-.1,-.6],['plant.'+side]:[0,0,0]})
  })
  motion.at(t+.42*T,{hips:[0,m.tall*.88,z-.3*m.l1],lean:[.72,0,0],chest:[.12,0,0],head:[-.5,0,0]})
  motion.at(t+.78*T,{hips:[0,m.tall+.02,z+.04*m.l1],lean:[-.06,0,0],chest:[-.14,0,0],head:[-.05,0,0]})
  return finish(motion,m,stand,t+1.15*T,0,z-mid)
}

// Knees to the chest, a kick, and the thrusters throw it onto its feet.
function kip(motion,m,stand,{way,sit,T,down}){
  const mid=(stand.foot.L.at.z+stand.foot.R.at.z)/2,s=down==='L'?1:-1,back=way==='back',z=back?m.l1*1.25:m.l1*.25
  const home=side=>stand.foot[side].at.clone().add(vector((side==='L'?1:-1)*.12*m.size,0,z-mid))
  let t=.36*T
  if(back){
    mirror((side,k)=>{
      motion.at(t,{['foot.'+side]:[k*m.foot*.8,sit+m.l1*1.2,.2*m.l1],['sole.'+side]:[-1.5,0,0],['knee.'+side]:[k*.35,.2,-1],
        ['hand.'+side]:[k*m.shoulder*1.3,.6*m.size,-m.girdle*.95],['elbow.'+side]:[k*.9,.5,-.4],['plant.'+side]:[1,0,0]})
      motion.at(t+.2*T,{['foot.'+side]:[k*m.foot,m.tall*.8,z+m.l1*.75],['sole.'+side]:[-1.1,0,0],['knee.'+side]:[k*.2,1,.2],['hand.'+side]:[k*m.shoulder*1.4,.7*m.size,-m.girdle*.7],['plant.'+side]:[1,0,0]})
    })
    motion.at(t,{hips:[0,sit+.3*m.l1,-.12*m.l1],lean:[-1.95,0,0],chest:[.35,0,0],head:[.55,0,0]})
    motion.at(t+.2*T,{hips:[0,sit+.95*m.l1,.45*m.l1],lean:[-1.45,0,0],chest:[-.2,0,0],head:[.35,0,0]})
  }else{
    t=.4*T
    mirror((side,k)=>{
      motion.at(t,{['hand.'+side]:[k*m.shoulder*1.3,.6*m.size,m.girdle*.75],['elbow.'+side]:[k*.9,.8,-.4],['plant.'+side]:[1,0,0]})
      motion.at(t+.24*T,{['foot.'+side]:[k*m.foot,m.ankle+m.l2*.7,z-1.1*m.l1],['sole.'+side]:[.9,0,0],['knee.'+side]:[k*.3,-.1,1],['plant.'+side]:[.4,0,0]})
    })
    motion.at(t,{hips:[0,max(sit,.3*m.kneel),0],lean:[1.4,0,0],chest:[.1,0,0],head:[-.4,0,0]})
    motion.at(t+.24*T,{hips:[0,m.tall*.72,z-.3*m.l1],lean:[1,0,0],chest:[-.1,0,0],head:[-.5,0,0]})
  }
  motion.burst=[t+.06*T,t+.56*T]
  // Through the air, feet first.
  const fly=t+(back?.42:.4)*T,land=t+.62*T
  mirror((side,k)=>{
    motion.at(fly,{['foot.'+side]:home(side).add(vector(0,m.tall*.24,.12*m.l1)),['sole.'+side]:[-.2,0,0],['knee.'+side]:[k*.2,.3,1],
      ['hand.'+side]:[k*m.shoulder*1.75,m.tall*.95,z+.25*m.reach],['elbow.'+side]:[k*1,-.2,-.5],['plant.'+side]:[0,0,0]})
    motion.at(land,{['foot.'+side]:home(side),['sole.'+side]:log(stand.foot[side].turn),['knee.'+side]:[k*.35,.35,1]},'hit').mark(land,'plant',{side})
  })
  motion.at(fly,{hips:[0,m.tall*.98,z-.12*m.l1],lean:[back?-.25:.55,0,0],chest:[.25,0,0],head:[-.1,0,0]})
  // Lands low, one hand down.
  const floor=down==='L'?'L':'R',other=floor==='L'?'R':'L'
  motion.at(land+.16*T,{hips:[s*.05,m.kneel*.98,z-.22*m.l1],lean:[.55,-s*.18,0],chest:[.3,-s*.12,0],head:[-.45,s*.15,0],
    ['hand.'+floor]:[s*m.shoulder*.9,.6*m.size,z+.75*m.l1],['elbow.'+floor]:[s*.9,.2,-.6],['plant.'+floor]:[1,0,0],
    ['hand.'+other]:[-s*m.shoulder*2,m.kneel*1.5,z-.35*m.reach],['elbow.'+other]:[-s*1,.2,.1]})
  motion.at(land+.3*T,{hips:[s*.05,m.kneel*1.02,z-.2*m.l1],lean:[.5,-s*.16,0],chest:[.28,-s*.1,0],head:[-.5,s*.15,0],['plant.'+floor]:[1,0,0]},'soft')
  mirror(side=>motion.at(land+.5*T,{['foot.'+side]:home(side)},'soft'))
  return finish(motion,m,stand,land+.8*T,0,z-mid)
}
const WAYS={knee,fists,kip}

// The last keys: the pose that it stands in.
function finish(motion,m,stand,t,x,z){
  motion.at(t,standing(motion,stand,x,z),'soft')
  motion.end={at:motion.origin.clone().add(vector(x,0,z).applyQuaternion(motion.turn)),yaw:motion.yaw}
  return t
}

// Up from wherever the body lies, in the manner `style`. Returns the motion.
export function getUp(figure,pose,stand,{style='knee',down='R',tempo=1,hold=.25,...more}={}){
  const m=measure(figure,stand),{way,yaw}=lying(pose,m),motion=new Motion(figure,{at:pose.hips.at,yaw}).from(pose)
  motion.way=way
  // What it carries may keep it from lying flat.
  const lie=min(1.42,max(-1.28,motion.tracks.lean.keys[0].v.x))
  WAYS[style](motion,m,stand,{...more,way,lie:way==='back'?min(-.55,lie):max(.7,lie),bed:Object.fromEntries(['hips','lean','chest'].map(n=>[n,motion.tracks[n].keys[0].v.clone()])),sit:max(motion.tracks.hips.keys[0].v.y,.2*m.l1),T:tempo,down,hold})
  return motion
}
