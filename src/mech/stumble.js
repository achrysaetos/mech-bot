// What a mech does when a push is more than its stance can take: it catches itself with a few quick
// steps, goes down on one knee, or sinks onto both. Each is one motion from the pose of that moment.
// The feet decide where the body goes, and the body comes after them.
import {Motion, SIDES, vector, turnOf} from './motion.js'
import {measure, kneeling, standUp} from './rise.js'

const {min,max,abs,hypot,cos,sin}=Math
// Lean towards a direction on the floor, as a turn.
const lean=(x,z,by,twist=0)=>[z*by,twist,-x*by]
const opposite={L:'R',R:'L'}
function begin(figure,pose,{at,yaw,x,z}){
  const motion=new Motion(figure,{at,yaw}).from(pose,0,'go'),k=cos(yaw),n=sin(yaw)
  // The push as the mech feels it: x to its left, z ahead.
  return {motion,x:x*k-z*n,z:x*n+z*k}
}
const planted=(stand,s,x,z,lift=0)=>({['foot.'+s]:stand.foot[s].at.clone().add(vector(x,lift,z)),['sole.'+s]:[0,0,0],['knee.'+s]:stand.foot[s].knee.clone()})

// Catch steps. `far` is how many metres the push carries it, `power` how hard it was hit, `lame` the
// side that cannot be trusted.
export function stagger(figure,pose,stand,{at,yaw,x:px,z:pz,far=1.5,power=1.2,twist=0,tempo=1,lame=null}){
  const m=measure(figure,stand),{motion,x,z}=begin(figure,pose,{at,yaw,x:px,z:pz}),{size}=m
  const p=min(1.6,power),count=far<1.2*size?1:far<2.6*size?2:3,parts=[[1],[.62,1],[.48,.82,1]][count-1]
  // The foot on the side it falls to goes first, or else the one that is furthest behind.
  const behind=s=>pose.foot[s].at.clone().sub(at).dot(vector(px,0,pz)),first=lame?opposite[lame]:abs(x)>.55?(x>0?'L':'R'):behind('L')<behind('R')?'L':'R'
  const goal=(s,share)=>stand.foot[s].at.clone().add(vector(x*far*share,0,z*far*share))
  const pace=(.3+.05*min(3,far/count/size))*tempo
  let t=0,foot=first
  const from={L:motion.inside(pose.foot.L.at),R:motion.inside(pose.foot.R.at)},hips=(share,y,t,ease)=>motion.key('hips',t,stand.hips.at.clone().add(vector(x*far*share,y*size,z*far*share)),ease)
  hips(.12,-.05,.12*tempo);motion.at(.14*tempo,{lean:lean(x,z,.13*p,twist*.4),chest:lean(x,z,.2*p,twist),head:lean(x,z,-.16*p,-twist*.5)})
  const swing=(s,share,long,wide)=>{
    const to=goal(s,share).add(vector(x*wide,0,z*wide)),mid=from[s].clone().lerp(to,.55).setY(m.ankle+(.35+.2*hypot(to.x-from[s].x,to.z-from[s].z)/size)*size)
    motion.at(t,{['foot.'+s]:from[s].clone(),['sole.'+s]:[0,0,0],['knee.'+s]:stand.foot[s].knee.clone()},'soft')
    motion.at(t+long*.5,{['foot.'+s]:mid,['sole.'+s]:[.3*(z<0?-1:1)*abs(z),0,-.12*x]})
    motion.at(t+long,{['foot.'+s]:to,['sole.'+s]:[0,0,0]},'hit').mark(t+long,'plant',{side:s})
    from[s]=to
  }
  parts.forEach((share,i)=>{
    const late=i/count,long=pace*(1-.1*i)*(foot===lame?.8:1),last=i===count-1
    // Each foot lands beyond the body to brake it, less so every time.
    swing(foot,share,long,(last?.25:.7)*size)
    t+=long
    hips(share*.8-(last?0:.08),-(.42-.12*i)*p*(foot===lame?1.5:1),t);hips(share*.94,-(.62-.2*i)*p,t+.13*tempo)
    motion.at(t,{lean:lean(x,z,(.15-.07*i)*p,twist*.3*(1-late)),chest:lean(x,z,(.06-.1*i)*p,twist*.5*(1-late)),head:lean(x,z,.1*p*(1-late))})
    t+=.05*tempo;foot=opposite[foot]
  })
  // The other foot closes in, and the body rights itself with one last sway.
  const long=pace*1.15
  swing(foot,1,long,0);t+=long
  hips(1.03,-.22*p,t);motion.at(t,{lean:lean(x,z,-.05*p),chest:lean(x,z,-.09*p,-twist*.15),head:lean(x,z,.04)})
  const end=t+.4*tempo
  motion.at(end-.1*tempo,{...planted(stand,first,x*far,z*far)},'soft')
  motion.at(end,{hips:stand.hips.at.clone().add(vector(x*far,0,z*far)),lean:[0,0,0],chest:[0,0,0],head:[0,0,0]},'soft')
  motion.end={at:at.clone().setY(0).add(vector(px*far,0,pz*far)),yaw}
  motion.feet=true
  return motion
}

// Down to one knee, and up again unless `stay`. `hold` is how long it needs before it can rise.
export function drop(figure,pose,stand,{at,yaw,x:px,z:pz,far=1.5,power=2.2,twist=0,tempo=1,down=null,hand='down',hold=.35,long=1.25,stay=false}){
  const m=measure(figure,stand),{motion,x,z}=begin(figure,pose,{at,yaw,x:px,z:pz}),{size,l1}=m,p=min(1.4,power/2)
  const foot={L:motion.inside(pose.foot.L.at),R:motion.inside(pose.foot.R.at)},sole=n=>[0,motion.tracks['sole.'+n].keys[0].v.y,0]
  // The leg that gives way: the one asked for, the one on the side of the push, or the one behind.
  down??=abs(x)>.6?(x>0?'L':'R'):foot.L.z<foot.R.z?'L':'R'
  const up=opposite[down],s=down==='L'?1:-1
  // Thrown back it keeps the front foot where it stands. Thrown forward it catches itself on that foot.
  const back=z<.25,place=back?min(foot[up].z-.8*l1,z*far*.8):max(foot[up].z-.8*l1,z*far+.35*l1),side=x*far
  const knee=kneeling(m,{down,z:place,x:side,hand:hand==='down'?down:hand==='up'?up:null})
  const stepT=.34*tempo,kneeT=.72*tempo,T=tempo,step=back?down:up,move=abs(knee['foot.'+up][2]-foot[up].z)+abs(knee['foot.'+up][0]-foot[up].x)>.5*size
  // Struck: chest first, the head stays behind.
  motion.at(.13*T,{chest:lean(x,z,.26*p,twist),head:lean(x,z,-.22*p,-twist*.6),lean:lean(x,z,.1*p,twist*.3),hips:stand.hips.at.clone().add(vector(side*.15,-.1*size,place*.12))})
  const to=n=>vector(...knee['foot.'+n])
  // A foot in the air comes down first.
  if(foot[up].y>m.ankle){foot[up].y=m.ankle;motion.at(stepT*.6,{['foot.'+up]:foot[up],['sole.'+up]:sole(up)},'hit')}
  // One foot goes where it is thrown.
  if(step===down){
    motion.at(stepT*.5,{['foot.'+down]:foot[down].clone().lerp(to(down),.5).setY(m.ankle+.7*size),['sole.'+down]:[.35,0,0]})
    motion.at(stepT,{['foot.'+down]:to(down).add(vector(0,.15*size,.1*l1)),['sole.'+down]:[.75,0,0],['knee.'+down]:[s*.1,-.1,1]},'hit')
    if(move){motion.at(stepT*1.05,{['foot.'+up]:foot[up],['sole.'+up]:sole(up)},'soft');motion.at(stepT*1.4,{['foot.'+up]:foot[up].clone().lerp(to(up),.5).setY(m.ankle+.35*size)});motion.at(kneeT*.92,{['foot.'+up]:to(up),['sole.'+up]:knee['sole.'+up],['knee.'+up]:knee['knee.'+up]},'hit')}
  }else{
    motion.at(stepT*.5,{['foot.'+up]:foot[up].clone().lerp(to(up),.5).setY(m.ankle+.8*size),['sole.'+up]:[-.25,0,0]})
    motion.at(stepT,{['foot.'+up]:to(up),['sole.'+up]:[0,-s*.12,0],['knee.'+up]:knee['knee.'+up]},'hit')
    motion.at(stepT,{['foot.'+down]:foot[down].clone().add(vector(0,.15*size,0)),['sole.'+down]:[.45,0,0]})
  }
  motion.mark(stepT,'plant',{side:step})
  motion.at(stepT,{hips:stand.hips.at.clone().add(vector(side*.7,0,0)).setZ(place*.72).setY(m.kneel+(m.tall-m.kneel)*.68),lean:lean(x,z,.12*p,twist*.3),chest:lean(x,z,.1*p,twist*.6),head:[.12,0,0]})
  // The arms go out for balance, then one comes down hard.
  for(const n of SIDES){const k=n==='L'?1:-1;motion.at(stepT,{['hand.'+n]:[side*.8+k*m.shoulder*1.75,m.tall*.8,place+.5*m.reach*(back?1:.6)],['elbow.'+n]:[k*.9,-.3,-.5],['plant.'+n]:[0,0,0]})}
  const {hips,chest,head,...rest}=knee,arms={},legs={}
  for(const [k,v] of Object.entries(rest))(/^(hand|elbow|plant)/.test(k)?arms:legs)[k]=v
  if(!move||step===down)delete legs['foot.'+up],delete legs['sole.'+up],delete legs['knee.'+up]
  if(!move)Object.assign(legs,{['foot.'+up]:foot[up],['sole.'+up]:sole(up),['knee.'+up]:knee['knee.'+up]})
  motion.at(kneeT,{hips,chest:[chest[0]-.12,twist*.3,0],head:[-.05,0,0],...legs},'hit').mark(kneeT,'knee',{side:down})
  motion.at(kneeT*1.12,arms,'hit').mark(kneeT*1.12,'hand',{side:hand==='down'?down:up,on:!!hand})
  // It goes on down after the knee has stopped: the back bends and the head drops.
  motion.at(kneeT+.26*T,{hips:[hips[0],hips[1],hips[2]+.06*l1],chest:[chest[0]+.24,twist*.15,s*.05],head:[.32,0,0]})
  const rest0=kneeT+.42*T,rise=rest0+hold*T
  motion.at(rest0,{hips,chest:[chest[0]+.18,0,s*.03],head:[.26,0,0],...arms},'soft')
  if(stay){
    motion.at(rise,{hips:[hips[0],hips[1],hips[2]],chest:[chest[0]+.2,0,s*.04],head:[.3,0,0]},'soft')
    motion.end={at:at.clone(),yaw}
    return motion
  }
  // First the head comes up, then the rest.
  motion.at(rise-.08*T,{chest:[chest[0]+.08,0,0],head:[-.3,0,0]})
  motion.at(rise,{hips,...arms,...legs,['foot.'+up]:motion.tracks['foot.'+up].keys.at(-1).v.clone()},'soft')
  standUp(motion,m,stand,rise,{down,z:place,x:side,long:long*T,front:motion.tracks['foot.'+up].keys.at(-1).v.clone()})
  return motion
}
