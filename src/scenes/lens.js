// The camera of a scene. A shot is where the camera stands, what it looks at and how it moves in
// between. Points are {x,y,z} arrays in the frame of an actor: metres for a mech of Kestrel's size,
// +z ahead of it, +x to its left. The frame is taken when the shot begins, or followed with `ride`.
import {MathUtils, Ray, Vector3} from 'three'
import {cast} from '../combat/shapes.js'
import {wrap} from '../mech/drive.js'

const {clamp,lerp,degToRad,radToDeg,mapLinear}=MathUtils,{sin,cos,tan,atan,atan2,abs,sign,hypot,min,max,exp}=Math
export const WIDE=2.39                // the shape of the picture between the black bars
const NARROW=1.15                     // how much of it an upright phone still shows
const UP=new Vector3(0,1,0),FLOOR=.45,EASE={
  line:k=>k,
  soft:k=>k*k*(3-2*k),
  out:k=>1-(1-k)**3,
  in:k=>k*k*k
}
const TURNS=[.35,-.35,.7,-.7,1.1,-1.1,1.6,-1.6]
const turned=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
// The same shot seen in a mirror.
export const flip=s=>{
  const turn=v=>Array.isArray(v)?Array.isArray(v[0])?v.map(turn):[-v[0],v[1],v[2]]:v
  return {...s,from:turn(s.from),look:turn(s.look),roll:Array.isArray(s.roll)?s.roll.map(r=>-r):-(s.roll??0)}
}
const pair=v=>Array.isArray(v)&&typeof v[0]!=='number'?v:[v,v],range=v=>Array.isArray(v)?v:[v,v]
const wave=(t,k)=>.55*sin(t*(1.1+k*.37)+k*5)+.3*sin(t*(2.3+k*.53)+k*11)+.15*sin(t*(4.9+k*.71)+k*3)

export function lens({ground}){
  let match=null,players=[],shot=null,clock=0,fresh=true
  const at=new Vector3(),to=new Vector3(),want=new Vector3(),aim=new Vector3(),spare=new Vector3(),from=new Vector3(),hit=new Vector3(),line=new Ray(),out={at:[0,0,0],to:[0,0,0],fov:40,roll:0,cut:false}
  const frameOf=a=>typeof a==='function'?a():a.frame()
  // A point of the shot in the world.
  const point=(p,frame,target)=>typeof p==='function'?target.copy(p()):target.fromArray(p).multiplyScalar(frame.size).applyAxisAngle(UP,frame.yaw).add(frame.at)
  // Is the way from a point to another free of cover?
  function clear(a,b,wide=.5){
    spare.copy(b).sub(a)
    return !match.battle.solids.some(s=>cast(a,spare,s,wide,1)<1)
  }
  function inside(p){return hypot(p.x,p.z)<ground.radius+4&&!match.battle.solids.some(s=>p.y<s.height+.6&&cast(p,spare.set(0,-60,0),s,.6,1)<1)}
  // Parts of a wreck lie anywhere. `wrecks` are boxes with the way into the frame of each.
  const far=(p,q,{box,into})=>{
    from.copy(p).applyMatrix4(into);line.direction.copy(q).applyMatrix4(into).sub(from)
    const length=line.direction.length();line.origin.copy(from);line.direction.divideScalar(length||1)
    return box.distanceToPoint(from)<1?-1:line.intersectBox(box,hit)?hit.distanceTo(from)-length:1
  }
  // How many things stand between a shot and what it shows, at its first and its last place.
  function faults(s,wrecks){
    const frame=frameOf(s.of),[p0,p1]=pair(s.from),[q0,q1]=pair(s.look),seen=[].concat(s.sees??[])
    let count=0
    for(const [p,q] of [[p0,q0],[p1,q1]]){
      const eye=point(p,frame,new Vector3()),goals=[point(q,frame,new Vector3()),...seen.map(a=>a.heart(new Vector3()))]
      if(!inside(eye))count+=20
      for(const goal of goals){
        if(!clear(eye,goal))count+=8
        for(const w of wrecks){const over=far(eye,goal,w);if(over<0)count+=over===-1?12:1}
      }
    }
    return count
  }
  return {
    // `actors` are those whose wrecks may lie about; a break has none.
    reset(m,actors=[]){match=m;shot=null;players=actors},
    // {of, from:[a,b], look:[a,b], fov:[a,b], time, ease, ride, hand, roll, lag, sees, on, real, round, land}
    // The first shot with a clear view is taken. If there is none, the first one goes round the actor,
    // unless `round` is false, and the clearest wins.
    // After a shot with `land` the camera flies on, for so many seconds, to where the player's own view begins.
    // `on` is the actor that an upright screen keeps in the picture, the first of `sees` if it is left out.
    // `fov` is the angle that the picture between the bars shows from top to bottom.
    cut(...shots){
      const round=shots[0].round===false?[]:TURNS.map(a=>({...shots[0],from:pair(shots[0].from).map(p=>typeof p==='function'?p:turned(p,a))}))
      const wrecks=players.flatMap(a=>a.debris())
      let next=null,least=Infinity
      for(const s of [...shots,...round]){const n=faults(s,wrecks);if(n<least){least=n;next=s}if(!n)break}
      shot={time:3,ease:'soft',hand:.12,roll:0,lag:.12,...next};shot.frame=frameOf(shot.of);clock=0;fresh=true
      return shot
    },
    get shot(){return shot},
    // `world` seconds have passed in the fight, `dt` on the clock on the wall.
    update(world,dt){if(shot)clock+=shot.real?dt:world},
    picture(){
      if(!shot)return null
      const k=EASE[shot.ease](clamp(clock/shot.time,0,1)),frame=shot.ride?frameOf(shot.of):shot.frame
      const [a,b]=pair(shot.from),[c,d]=pair(shot.look),[f,g]=range(shot.fov??36)
      point(a,frame,at).lerp(point(b,frame,want),k)
      point(c,frame,aim).lerp(point(d,frame,want),k)
      fresh?to.copy(aim):to.lerp(aim,1-exp(-.016/max(.001,shot.lag)))
      at.y=max(FLOOR,at.y)
      // An upright screen would have to show far too much sky to hold the whole width. A mech is tall, so
      // the sides may go, and the lens turns until the one that the shot is about is well inside.
      const aspect=innerWidth/innerHeight,held=clamp(mapLinear(aspect,.5,1.5,NARROW,WIDE),NARROW,WIDE),open=2*atan(tan(degToRad(lerp(f,g,k))/2)/min(1,aspect/held))
      const about=shot.on??[].concat(shot.sees??[])[0]
      if(held<WIDE&&about){
        about.heart(spare);const off=wrap(atan2(spare.x-at.x,spare.z-at.z)-atan2(to.x-at.x,to.z-at.z)),free=.35*atan(tan(open/2)*aspect)
        if(abs(off)>free)spare.copy(to).sub(at).applyAxisAngle(UP,off-sign(off)*free).add(at)
        else spare.copy(to)
      }else spare.copy(to)
      // A person holds this camera, a little.
      const reach=at.distanceTo(spare)*degToRad(1)*shot.hand
      out.at=at.toArray();out.to=[spare.x+wave(clock,1)*reach,spare.y+wave(clock,2)*reach,spare.z+wave(clock,3)*reach]
      out.fov=radToDeg(open);out.roll=lerp(...range(shot.roll),k);out.cut=fresh;out.land=shot.land;fresh=false
      return out
    }
  }
}
