// How Longreach kneels for its charged shot, as numbers from 0 to 1 that the joints follow. The whole
// movement hangs on the level of its stance: 0 stands, 1 has the right knee on the floor.
import {MathUtils, Vector3} from 'three'
import {turned} from '../../mech/drive.js'
import {sole} from '../../mech/hull.js'

const {clamp,smoothstep,lerp:mix}=MathUtils
// The part of the level between a and b, eased.
const span=(a,b)=>s=>smoothstep(s.brace,a,b)
// How far the foot of the kneeling leg stands on its toes, in radians.
export const HEEL=.95
// How far the calf spade can run down along the shin, in metres.
export const RUN=1.65
const leg=(drive,side)=>drive.legs.find(l=>l.id===side)
// The toes bend back as much as the heel comes up, so they stay flat on the floor. Well clear of it they hang.
const toes=side=>(s,drive)=>{const l=leg(drive,side);return Math.max(0,l.spec.tilt.reduce((sum,[,name,gain])=>sum+gain*(s[name]||0),l.roll))*(1-.7*s.fly*smoothstep(s.lift,.5,1.5))}
// Where the feet go: the left one forward, and then the right one back onto its toes.
export const FEET={L:{at:[1.81,0,2.4],yaw:0,first:true},R:{at:[-1.66,0,-3.1]}}
// How far a foot has got from under its hip to its place in the stance.
const under=new Vector3()
const gone=side=>(s,drive)=>{
  const {sole,home}=leg(drive,side),{at}=FEET[side]
  turned(under.copy(sole).sub(drive.pos),-drive.yaw)
  return clamp((under.z-home.z)/(at[2]-home.z),0,1)*smoothstep(s.brace,0,.15)
}
// How far, up to `far`, a signal can push a part before its lowest point meets the floor. For a joint whose
// parent stands in its new pose already.
function down(drive,part,signal,far){
  const {joint,points}=sole(drive.mech,part),j=drive.mech.joints[joint],{p,q:{x,y,z,w}}=drive.joints[j.parent],{at}=drive.mech.joints[j.parent]
  const up=[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],rise=v=>up[0]*v[0]+up[1]*v[1]+up[2]*v[2]
  const push=[0,0,0],lean=j.turn.find(([axis,name])=>!axis&&name===signal)?.[2]||0
  for(const [axis,name,gain] of j.move)if(name===signal)push[axis]+=gain
  const start=p.y+rise(j.at.map((n,i)=>n-at[i])),sinks=-rise(push)
  if(sinks<=0)return 0
  let go=far
  // It leans while it runs, so the way to the floor takes a few rounds to find.
  for(let round=0;round<4;round++){
    const c=Math.cos(go*lean),d=Math.sin(go*lean),b=up[1]*c+up[2]*d,e=up[2]*c-up[1]*d
    let low=Infinity
    for(let i=0;i<points.length;i+=3)low=Math.min(low,up[0]*points[i]+b*points[i+1]+e*points[i+2])
    go=clamp(go+(start-go*sinks+low)/sinks,0,far)
  }
  return go
}
// What a walking body does with its hips. A kneeling one has them locked between a foot and a knee, so
// only its torso rocks.
const LOOSE=['idle','tread','step','move','land','load']
const hips=axis=>(s,drive)=>-smoothstep(s.brace,.5,1)*drive.mech.joints.base.move.reduce((sum,[a,name,gain])=>a===axis&&(axis!==1||LOOSE.includes(name))?sum+gain*(s[name]||0):sum,0)
export const kneeling={
  // Cloak and coils fill once the knee is down. The heat of the shot leaves while it sits and stands up.
  charge:s=>s['raise.overcharge']||0,
  hot:s=>s['recoil.overcharge']||0,
  // The rails warm with every shot. The charge heats them before the shot, and they are the last to cool.
  rails:s=>Math.max(.45*(s['recoil.rail']||0),.6*s.charge,.7*s.hot**.25),
  radiators:s=>Math.max(.2*(s['recoil.rail']||0),.45*s.charge,.59*s.hot**.25,.6*(s.vent||0)),
  // It sits in its own steam while the cloak lets the heat out.
  steam:s=>smoothstep(s.hot,.05,.35),
  // The kick of the charged shot is over long before the heat is.
  jolt:s=>Math.max(s.hot**9,.7*(s['recoil.rail']||0)),
  // The cloak: a third open for a plain shot, half open once the knee is down, wide open to charge and to cool.
  cloak:s=>Math.max(.4*(s['raise.rail']||0),.5*smoothstep(s.brace,.5,1),smoothstep(s.charge,0,.6),smoothstep(s.hot,0,.35),s.vent||0),
  // It sits into its knees to aim a plain shot.
  ready:s=>s['raise.rail']||0,
  // While it changes guns it goes down evenly and keeps the arm out, because the rack follows the arm by
  // the level of the stance alone.
  // The left foot steps out, the body sinks, and the right foot lands behind it on its toes.
  lead:gone('L'),rear:gone('R'),
  sink:s=>mix(.14*smoothstep(s.brace,0,.3)+smoothstep(s.brace,.12,.96)*(.21+.65*Math.min(s.lead,s.rear)),s.brace,s.swap||0),
  still:hips(1),stillX:hips(0),stillZ:hips(2),square:s=>-smoothstep(s.brace,.5,1),tiltX:s=>s.square*(.075*s.kickZ+.05*s.surge),tiltZ:s=>-s.square*(.075*s.kickX+.04*s.slew),
  // The rifle comes up to the shoulder on the way down, and the pocket closes behind it.
  port:s=>smoothstep(s.brace,.1,.72)*(1-(s.swap||0)),pocket:s=>smoothstep(s.brace,.7,.98)*(1-(s.swap||0)),
  // The shoe of the knee lock runs out to meet the floor.
  lock:span(.4,.8),
  // Last of all the spade behind the left heel runs down until it meets the floor, and follows it while the
  // leg gives under the kick.
  dig:(s,drive)=>{
    const want=smoothstep(s.brace,.8,.99)*s.lead*(1-(s.swap||0))
    return want?()=>down(drive,'spade.L','dig',want):0
  },
  toeL:toes('L'),toeR:toes('R')
}
