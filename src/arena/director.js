// The camera of the arena. It works like a broadcast crew: it keeps a ledger of who hurts whom,
// picks the best picture of that, holds it for a while and then cuts. A shot only says where to
// stand. Springs carry the camera there, and it is always aimed from where it really is.
import * as T from 'three'
import {cast} from '../combat/shapes.js'
import {clearance} from './paths.js'
import {peep} from '../render/peep.js'
import {grounds} from './grounds.js'
import {Tremor} from './tremor.js'

const {sin,cos,tan,asin,atan,atan2,hypot,abs,min,max,exp,sqrt,sign,round,PI}=Math
const {clamp,lerp:mix,smoothstep}=T.MathUtils,deg=PI/180,TAU=PI*2
const wrap=a=>atan2(sin(a),cos(a))
const AXES=['x','y','z'],SPANS=[34,48,66,88]        // metres of floor under sharp shadows
const WALL=grounds[0].radius+5,TOP=60,FLOOR=1.4           // where the camera may be
const NARROW=16,WIDE=50                  // the lenses, in degrees across the short side
const SLOW=.25,REST=8,IDLE=6             // speed of a knockout, seconds between two, seconds until the director takes back
const CRANE=.55                          // seconds that the player's camera takes from one view to the other
const LOOSE=30                           // the widest lens of a long shot
const HARD=2.4                           // a view that costs more than this is no good

const PAIRS=['duel','long','follow'],PAIR=new Set(PAIRS)   // shots of two mechs
const FIXED=new Set(['sweep','meet','low','down'])  // shots that do not travel with their fighters
const FAR={rays:1},FRESH={rays:2,wide:1.3},SOON={rays:2,wide:.8,ahead:1} // how closely to look, see seen()

// How much the camera sways, as if somebody held it.
const HAND={wide:.25,duel:.5,long:.8,follow:1,low:1.2,down:1,hero:.5,sweep:.3,meet:.8}

// max: longest hold in seconds. fov: the lens. glide and turn: how heavy the camera is.
// give: how far the boom may shorten with the wall behind it. orbit: how far it goes round.
const SHOTS={
  wide:{max:6,fov:40,glide:1.2,turn:1.6,drift:.05},
  duel:{max:9,fov:34,glide:.55,turn:.9,drift:.03},
  long:{max:8,fov:18,glide:.9,turn:1.3,drift:.012},
  follow:{max:9,fov:44,glide:.32,turn:.7,drift:0},
  low:{max:6.5,fov:46,glide:.8,turn:1,drift:0},
  down:{max:3,fov:36,glide:.7,turn:1,drift:.1,orbit:[.3]},
  hero:{max:Infinity,fov:36,glide:.8,turn:1.2,drift:.12,orbit:[-.6,.6]},
  free:{max:Infinity,fov:42,glide:.3,turn:.18,drift:0},
  chase:{max:Infinity,fov:52,glide:.2,turn:.42,drift:0},
  sweep:{max:Infinity,fov:46,glide:.2,turn:1,drift:0},
  meet:{max:Infinity,fov:40,glide:.5,turn:1,drift:.12}
}

// Critically damped, exact for any step. It trails a steadily moving goal by t seconds.
class Spring{
  constructor(){this.x=this.v=0}
  set(x,v=0){this.x=x;this.v=v}
  to(goal,t,dt){
    const w=2/t,e=this.x-goal,k=(this.v+w*e)*dt,f=exp(-w*dt)
    this.v=(this.v-w*k)*f;this.x=goal+(e+k)*f
  }
  turn(goal,t,dt){this.to(this.x+wrap(goal-this.x),t,dt)}
}

// Half width of a mech as seen from the side, and the radius that holds all of it.
function build(mech){
  let x=0,z=0,r=mech.chassis.radius
  const add=(px,pz,hx,hz)=>{x=max(x,abs(px)+hx);z=max(z,abs(pz)+hz);r=max(r,hypot(px,pz)+hypot(hx,hz))}
  for(const v of mech.hit)v.shape==='box'?add(v.at[0],v.at[2],v.half[0],v.half[2]):[v.a,v.b].forEach(p=>add(p[0],p[2],v.r*.7,v.r*.7))
  return {w:max(mech.chassis.radius,(x+z)/2),r}
}

// smoke(from,to) says how much of a point is lost in the smoke on the way, from 0 to 1.
export function director({canvas}){
  const camera=new T.PerspectiveCamera(SHOTS.wide.fov,1,.5,4000),focus=new T.Vector3()
  camera.rotation.order='YXZ'
  const calm=matchMedia('(prefers-reduced-motion:reduce)')
  let match=null,tracks=[],heat=null,shot=null,seed=1,aspect=1,span=60,pace=1,watch=null
  let clock=0,followed=null,idle=0,beat=0,lately=[],wideAt=0,knock={age:Infinity,hold:0},guest=null,visiting=false,landing=null,early=false,jump=true
  let smoke=null
  const tremor=new Tremor()

  // The rig: where the camera is, where it looks, how wide, and how far obstacles have pushed it,
  // first in good time and then, close up, at once.
  const springs=()=>({x:new Spring(),y:new Spring(),z:new Spring()}),at=springs(),shove=springs(),slip=springs()
  const yaw=new Spring(),pitch=new Spring(),lens=new Spring(),round_=new Spring(),rise=new Spring()
  const goal={at:new T.Vector3(),lead:new T.Vector3(),lens:.4},sights=[]
  const view={yaw:0,pitch:0,need:0},spot=new T.Vector3(),ray=new T.Vector3(),mark=new T.Vector3(),centre=new T.Vector3(),trial=new T.Vector3(),way=new T.Vector3(),later=new T.Vector3()

  const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  // Half tangents of a lens. A tall screen may open further, because its width is what runs out.
  const stretch=()=>aspect<1?min(1.3,1/aspect):1
  const half=fov=>tan(fov*deg/2)*stretch()
  const living=()=>tracks.filter(t=>t.f.alive)
  const foes=(a,b)=>a.f.team!==b.f.team
  const flat=(a,b)=>hypot(a.at.x-b.at.x,a.at.z-b.at.z)
  const bearing=(a,b)=>atan2(b.at.x-a.at.x,b.at.z-a.at.z)
  const apart=(a,b)=>flat(a,b)-a.w-b.w

  // ---- What can be seen ----
  function blocked(from,to,wide){
    ray.copy(to).sub(from)
    for(const s of match.battle.solids)if(cast(from,ray,s,wide,1)<1)return true
    return false
  }
  // Share of a fighter that smoke covers.
  const veiled=(from,t,tv)=>smoke?smoke(from,mark.copy(t.at).setY(t.at.y+t.top*.55),tv):0
  // Share of a fighter that stands behind the others, all of them taken as flat boards.
  function behind(from,t){
    const x=t.at.x-from.x,z=t.at.z-from.z,d=max(1,hypot(x,z)),w=t.w/d,foot=(t.at.y-from.y)/d,tall=t.top/d
    let share=0
    for(const o of tracks){
      const ox=o.at.x-from.x,oz=o.at.z-from.z,e=max(1,hypot(ox,oz)),low=(o.at.y-from.y)/e
      if(e>=d||ox*x+oz*z<0)continue
      const across=w+o.w/e-abs(ox*z-oz*x)/(e*d)
      if(across>0)share+=min(1,across/w/2)*clamp((min(foot+tall,low+o.top/e)-max(foot,low))/tall,0,1)
    }
    return min(1,share)
  }
  // Share of a fighter that shows from a point, now or `ahead` seconds from now. `wide` is the
  // radius of the gap to look through.
  function seen(from,t,{rays=3,wide=.2,ahead=0}={}){
    let n=0
    for(let i=0;i<rays;i++){
      mark.copy(t.at).addScaledVector(t.vel,ahead);mark.y+=t.top*(.25+.7*(i+.5)/rays)
      if(!blocked(from,mark,wide))n++
    }
    // The camera turns with a pair, so only the scenery can be foreseen.
    return n/rays*(ahead?1:1-behind(from,t))
  }
  // Where to point from `from` to centre the cast, and the half tangent that holds all of it.
  // `ahead` seconds from now, to make up for the springs that trail.
  function gaze(from,actors,ahead=0){
    centre.set(0,0,0)
    for(const {t,low} of actors){centre.add(t.at);centre.y+=t.top*(1+low)/2}
    centre.divideScalar(actors.length).sub(from)
    view.yaw=atan2(centre.x,centre.z);view.pitch=atan2(centre.y,hypot(centre.x,centre.z))
    for(let pass=0;pass<3;pass++){
      const sy=sin(view.yaw),cy=cos(view.yaw),sp=sin(view.pitch),cp=cos(view.pitch)
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
      for(const {t,low} of actors)for(let i=0;i<2;i++){
        const k=i?1:low,dx=t.at.x-from.x+ahead*(t.vel.x*pace-at.x.v),dy=t.at.y+t.top*k-from.y,dz=t.at.z-from.z+ahead*(t.vel.z*pace-at.z.v)
        const f=dx*sy+dz*cy,z=max(1.5,f*cp+dy*sp),x=(dz*sy-dx*cy)/z,y=(dy*cp-f*sp)/z
        x0=min(x0,x-t.w/z);x1=max(x1,x+t.w/z);y0=min(y0,y);y1=max(y1,y)
      }
      view.need=max((y1-y0)/2/.8,max(-x0,x1)/aspect/.88)
      // A little high and to the right where the lens has room to spare, because the interface lies
      // along the foot of the picture and, on a broad screen, down its left side.
      const spare=max(0,half(WIDE)-view.need),right=aspect>1.3?min(spare*aspect,.07):0
      if(pass<2){view.yaw-=atan((x0+x1)/2-right);view.pitch=clamp(view.pitch+atan((y0+y1)/2-min(spare,.03)),-1.45,1.2)}
    }
    return view
  }

  // Is its middle in the picture that gaze() found, through a lens of this half tangent?
  function framed(from,t,tv){
    const dx=t.at.x-from.x,dy=t.at.y+t.top*.5-from.y,dz=t.at.z-from.z,sy=sin(view.yaw),cy=cos(view.yaw),sp=sin(view.pitch),cp=cos(view.pitch)
    const f=dx*sy+dz*cy,z=f*cp+dy*sp
    return z>1&&abs(dz*sy-dx*cy)<z*tv*aspect&&abs(dy*cp-f*sp)<z*tv
  }

  // Share of the picture that gaze() found which is lost to scenery in front of the cast.
  function clutter(from,tv,depth){
    const sy=sin(view.yaw),cy=cos(view.yaw),tilt=tan(view.pitch)
    let share=0
    for(const s of match.battle.solids){
      const dx=s.x-from.x,dz=s.z-from.z,c=cos(s.yaw),n=sin(s.yaw),[u,v]=s.shape==='box'?[s.half[0],s.half[2]]:[s.r*.7,s.r*.7]
      let x0=Infinity,x1=-Infinity,near=Infinity
      for(const [a,b] of [[u,v],[u,-v],[-u,v],[-u,-v]]){
        const x=dx+a*c+b*n,z=dz-a*n+b*c,f=x*sy+z*cy,at=(z*sy-x*cy)/max(1,f)
        near=min(near,f);x0=min(x0,at);x1=max(x1,at)
      }
      if(near>depth*.8||near<-u-v)continue
      const across=min(x1,tv*aspect)-max(x0,-tv*aspect),up=min((s.height-from.y)/max(1,near)-tilt,tv)-max(-from.y/max(1,near)-tilt,-tv)
      if(across>0&&up>0)share+=across*up/(4*tv*tv*aspect)
    }
    return share
  }

  // ---- Where to stand ----
  // Where a camera with this heading and lens must be to hold the cast.
  function stand(s,turn,el,to){
    const tv=half(s.fov),th=tv*aspect*.88,sy=sin(turn),cy=cos(turn),sp=sin(-el),cp=cos(el)
    centre.set(0,0,0)
    for(const {t} of s.cast)centre.add(t.at)
    centre.divideScalar(s.cast.length)
    let ax=-Infinity,bx=Infinity,ay=-Infinity,by=Infinity,near=-Infinity
    for(const {t,low} of s.cast)for(const k of [low,1]){
      const dx=t.at.x-centre.x,dy=t.at.y+t.top*k-centre.y,dz=t.at.z-centre.z
      const f=dx*sy+dz*cy,z=f*cp+dy*sp,x=dz*sy-dx*cy,y=dy*cp-f*sp
      ax=max(ax,x+t.w-z*th);bx=min(bx,x-t.w+z*th)
      ay=max(ay,y-z*tv*.8);by=min(by,y+z*tv*.8)
      near=max(near,t.top*1.15+t.w+3-z)
    }
    const d=max((ax-bx)/2/th,(ay-by)/2/tv/.8,near),x=(ax+bx)/2,y=(ay+by)/2
    to.set(-cy*x-sy*sp*y-sy*cp*d,cp*y-sp*d,sy*x-cy*sp*y-cy*cp*d).add(centre)
  }
  // From a point on the floor to the wall, in a direction.
  const room=(from,ux,uz)=>{
    const along=from.x*ux+from.z*uz
    return max(1,sqrt(max(0,WALL*WALL-from.x**2-from.z**2+along*along))-along)
  }
  function place(s,turn,el,to){
    if(s.reach){
      centre.set(0,0,0)
      for(const t of s.hold){centre.add(t.at);centre.y+=t.top*.58}
      centre.divideScalar(s.hold.length)
      const full=s.reach*s.zoom,d=max(full*s.give,min(full,room(centre,-sin(turn),-cos(turn))/cos(el)))
      to.set(centre.x-sin(turn)*cos(el)*d,centre.y+sin(el)*d,centre.z-cos(turn)*cos(el)*d)
    }else stand(s,turn,el,to)
    // What is still too far for the wall goes up instead, to see everybody. A shot of one or two stays
    // low, comes nearer and opens its lens.
    const dx=to.x-centre.x,dz=to.z-centre.z,far=hypot(dx,dz)
    if(far>.01){
      const ux=dx/far,uz=dz/far,most=room(centre,ux,uz)
      if(most<far&&s.kind!=='wide'&&s.kind!=='free')to.sub(centre).multiplyScalar(most/far).add(centre)
      else if(most<far){
        to.y=centre.y+sqrt(max(0,(to.y-centre.y)**2+far*far-most*most))
        to.x=centre.x+ux*most;to.z=centre.z+uz*most
      }
    }
    to.y=clamp(to.y,FLOOR,TOP)
    return to
  }
  // Move a point out of the scenery and the mechs, and keep it over the floor and inside the wall.
  // The rig follows a roomy version that looks ahead, so that the strict one hardly ever has to act.
  function free(p,room,ahead){
    for(let pass=0;pass<3;pass++){
      const {x,y,z}=p
      for(const s of match.battle.solids){
        const up=s.height+.8+room-p.y,reach=.9+room+(s.r??s.half[0]+s.half[2])
        if(up<=0||abs(p.x-s.x)>reach||abs(p.z-s.z)>reach)continue
        const gap=.9+room-clearance(s,p.x,p.z)
        if(gap<=0)continue
        if(up<gap){p.y+=up;continue}
        const e=.05,nx=clearance(s,p.x+e,p.z)-clearance(s,p.x-e,p.z),nz=clearance(s,p.x,p.z+e)-clearance(s,p.x,p.z-e),n=hypot(nx,nz)||1
        p.x+=nx/n*gap;p.z+=nz/n*gap
      }
      for(const t of tracks){
        const up=t.at.y+t.top+.8+room-p.y,dx=p.x-t.at.x-t.vel.x*ahead,dz=p.z-t.at.z-t.vel.z*ahead,d=hypot(dx,dz)||1e-3,gap=t.r+.8+room-d
        if(up<=0||gap<=0||p.y<t.at.y-1.5)continue
        // With the wall behind it there is only one way left, over the top.
        if(up<gap||hypot(p.x+dx/d*gap,p.z+dz/d*gap)>WALL)p.y+=up
        else{p.x+=dx/d*gap;p.z+=dz/d*gap}
      }
      const r=hypot(p.x,p.z)
      if(r>WALL){p.x*=WALL/r;p.z*=WALL/r}
      p.y=clamp(p.y,FLOOR,TOP)
      if(p.x===x&&p.y===y&&p.z===z)break
    }
    return p
  }
  // The speed at which a shot takes the camera along.
  function tow(s,to){
    to.set(0,0,0)
    if(!FIXED.has(s.kind))for(const t of s.hold)to.addScaledVector(t.vel,1/s.hold.length)
    return to
  }
  // How bad a place is for a shot, now and in the next second. Under 1 is a good one.
  // Stops counting at `most`, because looking for clear lines is the dear part.
  function judge(s,p,most=Infinity){
    let cost=0
    const wide=s.kind==='wide',limit=half(WIDE),{x:vx,z:vz}=tow(s,way)
    for(const o of match.battle.solids){
      const gap=min(clearance(o,p.x,p.z),clearance(o,p.x+vx,p.z+vz))
      if(p.y<o.height+1.5&&gap<3)cost+=gap<1.3?4:1.2*(3-gap)/1.7
    }
    for(const t of tracks){
      const x=p.x-t.at.x,z=p.z-t.at.z,ux=t.vel.x-vx,uz=t.vel.z-vz,k=clamp((x*ux+z*uz)/max(.1,ux*ux+uz*uz),0,1.2)
      const gap=hypot(x-ux*k,z-uz*k)-t.r
      if(p.y<t.at.y+t.top+2&&p.y>t.at.y-2&&gap<6)cost+=gap<1.5?4:1.4*(6-gap)/4.5
    }
    const {need}=gaze(p,s.cast),lens=clamp(need,half(s.fov),limit),n=s.cast.length
    cost+=5*max(0,need/limit-1)
    if(s.kind==='long')cost+=4*max(0,need/half(LOOSE)-1)
    if(wide)for(const {t} of s.cast)cost+=framed(p,t,limit)?0:4/n
    else{
      // Giants look like toys from above and from afar. From the height of their hips they look their size.
      cost+=3*max(0,-view.pitch-.09)
      s.cast.forEach(({t},i)=>cost+=2*max(0,(i?.16:.26)-t.top/p.distanceTo(t.at)/2/lens))
    }
    // Two pictures of the same mech from nearly the same place look like a mistake.
    if(shot&&shot!==s&&s.main&&s.main===shot.main&&abs(wrap(view.yaw-yaw.x))<.5)cost+=.7
    if(cost<most)cost+=7*clutter(p,lens,min(...s.cast.map(c=>p.distanceTo(c.t.at))))
    if(cost>=most)return cost
    s.cast.forEach(({t},i)=>cost+=(wide?1/n:i?1:1.6)*veiled(p,t,lens))
    if(cost>=most)return cost
    later.copy(p).addScaledVector(way,SOON.ahead)
    s.cast.forEach(({t},i)=>cost+=wide?3/n*(1-seen(p,t,FAR)):(i?1.6:2.4)*(1-(seen(p,t,FRESH)+seen(later,t,SOON))/2))
    return cost
  }
  function consider(s,turn,el,extra){
    let cost=extra
    // An orbit must not end behind something either.
    for(const da of [0,...SHOTS[s.kind].orbit||[]]){
      if(cost>=s.cost)return false
      cost+=judge(s,place(s,turn+da,el,trial),s.cost-cost)
    }
    if(cost<s.cost)Object.assign(s,{cost,turn,el})
    return s.cost===cost
  }
  function fix(s,extra){
    if(extra>=s.cost)return
    const cost=extra+judge(s,trial,s.cost-extra)
    if(cost<s.cost){s.cost=cost;s.fixed.copy(trial)}
  }
  // How far to step aside from the line between two mechs to see the far one past the near one.
  const aside=({main:a,other:b,reach=a.h*1.3+a.w})=>{
    const range=max(6,flat(a,b))
    return .18+min(60*deg,asin(min(1,(a.w/reach+b.w/(reach+range))*(reach+range)/range)))
  }
  const lift=s=>(1+8*exp(-max(0,apart(s.main,s.other))/14))*deg
  const FIND={
    // Low past one mech of the line-up, with its neighbour beyond, and nothing in the way. The near one
    // is better on the right, because the names lie on the left.
    sweep(s){
      const row=living().sort((p,q)=>atan2(p.at.x,p.at.z)-atan2(q.at.x,q.at.z)),n=row.length
      row.forEach((main,i)=>{
        for(const way of [1,-1])for(const out of [.75,1]){
          const other=row[(i+way+n)%n],trip={main,other,way,out}
          let cost=(1-out)*.5+(way<0?.15:0)+.4*random()
          for(const k of [0,.5,1]){
            along(trip,k,trial)
            const near=min(...match.battle.solids.map(o=>clearance(o,trial.x,trial.z)))
            cost+=(near<2?4:0)+2*(1-seen(trial,main,FRESH))+1.5*(1-seen(trial,other,FRESH))
            aim(trip,k,trial);cost+=3*clutter(trial,half(s.fov),trial.distanceTo(other.at))
          }
          if(cost<s.cost)Object.assign(s,trip,{cost})
        }
      })
      s.cast=[{t:s.main,low:0},{t:s.other,low:0}]
    },
    wide(s){
      const start=random()*TAU,round=()=>{for(let i=0;i<16;i++)for(const el of [7,15,27])consider(s,start+i*TAU/16,el*deg,(el-7)*.02)}
      round()
      if(aspect>=1)return
      // No place inside the arena holds the whole field on a tall screen. Take the best group.
      gaze(place(s,s.turn,s.el,trial),s.cast)
      const group=s.cast.filter(({t})=>framed(trial,t,half(WIDE)))
      if(group.length>1&&group.length<s.cast.length){Object.assign(s,{cast:group,hold:group.map(c=>c.t),cost:Infinity});round()}
    },
    duel(s){
      // Stay on one side of the line between them for as long as the pictures follow each other.
      const line=bearing(s.main,s.other)
      let sides=[1,-1]
      if(shot?.kind==='duel'){
        const shared=[s.main,s.other].find(t=>t===shot.main||t===shot.other)
        if(shared){
          const foe=shared===shot.main?shot.other:shot.main,now=sign(sin(yaw.x-bearing(shared,foe)))||1
          sides=[shared===s.main?now:-now]
        }
      }
      // Far apart or on a tall screen, the view over a shoulder shows both large, and the fire between them.
      const long=aspect<1?1:smoothstep(apart(s.main,s.other),14,40)
      const least=aside(s)/deg
      for(const side of sides)for(const beta of [90,64,116,42,138,least,180-least])for(const el of [-5,4,12,22,34])
        consider(Object.assign(s,{side}),line+side*beta*deg,el*deg,.12*random()+mix(.6-.6*sin(beta*deg),.8*sin(beta*deg),long)+(s.style&&abs(beta-s.style)<30?.5:0))
      s.side=sign(sin(s.turn-line));s.beta=abs(wrap(s.turn-line))
    },
    follow(s){
      for(const side of [1,-1])for(const el of [-5,0,10,22,36])
        consider(s,bearing(s.main,s.other)+side*aside(s),lift(s)+el*deg,.1*random())
      s.side=sign(sin(s.turn-bearing(s.main,s.other)));s.beta=0
    },
    // A long lens from far behind one of them, which brings the other close.
    long(s){
      const line=bearing(s.main,s.other)
      for(const side of [1,-1])for(const beta of [9,15,23,34])for(const el of [0,3,8,15])
        consider(Object.assign(s,{side}),line+side*beta*deg,el*deg,.12*random()+beta*.004)
      s.side=sign(sin(s.turn-line));s.beta=abs(wrap(s.turn-line))
    },
    // A camera on the floor beside the way the mech is going.
    low(s){
      const {main}=s,{w,h}=main,speed=main.vel.length(),face=main.f.drive.yaw
      const ahead=spot.copy(main.vel).multiplyScalar(2.2)
      if(speed>.1)ahead.setLength(min(ahead.length(),26))
      const px=main.at.x+ahead.x,pz=main.at.z+ahead.z,len=ahead.lengthSq()
      const least=w/half(WIDE)/aspect/.8
      for(let i=0;i<16;i++)for(const k of [.95,1.5]){
        const a=i*TAU/16,d=max(h*k,least*k/1.25)+w
        trial.set(main.at.x+ahead.x*.6+sin(a)*d,FLOOR,main.at.z+ahead.z*.6+cos(a)*d)
        if(hypot(trial.x,trial.z)>WALL)continue
        const u=len?clamp(((trial.x-main.at.x)*ahead.x+(trial.z-main.at.z)*ahead.z)/len,0,1):0
        const pass=hypot(trial.x-main.at.x-ahead.x*u,trial.z-main.at.z-ahead.z*u)-main.r
        fix(s,(pass<5?3:0)+.45*(1-cos(atan2(trial.x-px,trial.z-pz)-face))+.15*random())
      }
    },
    // Low in front of a fighter, before a duel.
    meet(s){
      const {main}=s,d=max(main.h*1.2,main.w/half(s.fov)/aspect/.8)+main.w
      for(const a of [30,15,50,0,75,105])for(const side of [s.side,-s.side])for(const k of [1,.8,1.3]){
        const turn=main.f.drive.yaw+side*a*deg
        trial.set(main.at.x+sin(turn)*d*k,FLOOR,main.at.z+cos(turn)*d*k)
        fix(s,abs(a-30)*.008+abs(k-1)+(side===s.side?0:.2))
      }
    },
    down(s){
      const start=random()*TAU,{reach}=s
      let best=reach
      for(const k of [1,.7])for(let i=0;i<12;i++)for(const el of [1,7,15,28]){
        const turn=start+i*TAU/12
        s.reach=reach*k
        if(consider(s,turn,el*deg,(1-k)+(s.other?.35*(1-cos(turn-bearing(s.main,s.other))):0)+.1*random()))best=s.reach
      }
      s.reach=best
    },
    hero(s){
      const start=s.main.f.drive.yaw+PI
      for(let i=0;i<16;i++)for(const el of [-8,-3,5,16])consider(s,start+i*TAU/16,el*deg,.2*(1-cos(i*TAU/16)))
    }
  }

  // ---- What is worth showing ----
  const foeOf=(t,hands)=>{
    const id=t.id===match.player?hands?.target:match.pilots[t.id]?.foe?.id
    return tracks[id]
  }
  // How good a pair is to watch: blows both ways, closeness, and somebody who is about to fall.
  function worth(a,b){
    const n=tracks.length,ab=heat[a.id*n+b.id],ba=heat[b.id*n+a.id]
    const weak=1-min(a.f.health,b.f.health),keen=(a.foe===b)+(b.foe===a)
    return (2.4*(ab+ba)+2*min(ab,ba)+.4*exp(-max(0,apart(a,b))/16)+.12*keen)*(1+.8*weak*weak)
  }
  const suits={
    duel:(a,b)=>1-.5*smoothstep(apart(a,b),30,70),
    long:(a,b)=>.9*smoothstep(apart(a,b),24,50),
    follow:(a,b)=>.25+.75*smoothstep(apart(a,b),10,28),
    low:a=>.35+.35*smoothstep(a.h,9,16)+.25*(a.vel.length()>4)
  }
  function plan(){
    const all=living(),last=lately[0],before=lately[1]
    const taste=kind=>(kind===last?.45:kind===before?.8:1)*mix(.75,1.25,random())
    let best={score:-1}
    const only=followed!==null?tracks[followed]:null
    for(const a of all)for(const b of all){
      if(a===b||!foes(a,b)||only&&a!==only)continue
      // From the side of the one who does the shooting.
      const value=worth(a,b),lead=heat[a.id*tracks.length+b.id]>heat[b.id*tracks.length+a.id]?1.2:1
      for(const kind of [...PAIRS,'low']){
        const score=(value+.05)*lead*suits[kind](a,b)*taste(kind)*(shot?.main===a&&kind!=='duel'&&kind!=='long'?.7:1)
        if(score>best.score)best={score,kind,main:a,other:b}
      }
    }
    // Come back to the whole field when nothing much happens, or after a long time.
    const quiet=(.2+min(2.4,(clock-wideAt)/18))*(all.length>2?1:.8)*taste('wide')
    if(!only&&(quiet>best.score||best.score<0))best={score:quiet,kind:'wide',main:null,other:null}
    return best
  }
  const now=()=>!shot?.main||!shot.other?.f.alive||!shot.main.f.alive?.15:worth(shot.main,shot.other)*suits[shot.kind]?.(shot.main,shot.other)||.15

  // ---- Shots ----
  function make(kind,main=null,other=null,extra={}){
    const spec=SHOTS[kind],s={kind,main,other,give:.45,...spec,age:0,bad:0,cost:Infinity,turn:0,el:.3,zoom:1,push:0,fixed:new T.Vector3(),...extra}
    s.max*=calm.matches?1.8:mix(.8,1,random())
    s.cast=kind==='wide'?living().map(t=>({t,low:0})):kind==='duel'?[{t:main,low:.25},{t:other,low:0}]
      :kind==='follow'||kind==='long'?[{t:main,low:.2},{t:other,low:0}]:[{t:main,low:0}]
    const {h,w}=main||{h:0,w:0},broad=w/half(spec.fov)/aspect
    if(kind==='follow')s.reach=max(h*1.6+w,broad/.5)
    if(kind==='down')s.reach=max(h*2.4+w,broad/.55,18)
    if(kind==='hero')s.reach=max(h*1.6+w,broad/.5)
    s.hold=s.reach?[main]:s.cast.map(c=>c.t)
    return s
  }
  // Put a shot on air. A cut starts at rest in the new place, a swing lets the springs carry over.
  function air(s,swing=false){
    if(s.kind!==lately[0])lately=[s.kind,...lately].slice(0,2)
    if(s.kind==='wide')wideAt=clock
    if(!swing){round_.set(s.turn);rise.set(s.el)}
    s.cut=!swing;s.take=(shot?.take??0)+1;shot=s
  }
  function cut(kind,main,other,extra){
    const s=make(kind,main,other,extra)
    FIND[kind]?.(s)
    air(s)
  }
  // Take the best idea that also gives a clear view.
  function next(){
    const tries=[plan()],{main,other}=tries[0]
    if(main)for(const kind of [...PAIRS,'low'])if(kind!==tries[0].kind)tries.push({kind,main,other})
    if(followed===null&&tries[0].kind!=='wide')tries.push({kind:'wide'})
    let best=null
    for(const {kind,main,other} of tries){
      const s=make(kind,main,other,{style:shot?.kind==='duel'&&shot.main===main?shot.beta/deg:0})
      FIND[kind](s)
      if(!best||s.cost<best.cost)best=s
      if(s.cost<HARD)break
    }
    air(best)
  }
  // Look for a better place near this one while the shot runs.
  function shift(s){
    const {turn,el}=s
    s.cost=judge(s,camera.position)-.3
    for(const da of [0,22,-22,45,-45,70,-70])for(const de of [0,-18,-36,12,24,38]){
      const a=turn+da*deg,line=s.other&&s.beta!==undefined?bearing(s.main,s.other):null
      if(line!==null&&sin(a-line)*s.side<.2)continue
      consider(s,a,clamp(el+de*deg,-5*deg,62*deg),abs(da)*.006)
    }
    if(s.beta!==undefined)s.beta=abs(wrap(s.turn-bearing(s.main,s.other)))
  }

  // ---- What a shot asks of the rig ----
  function ask(s,dt,hands){
    const calmly=calm.matches?.35:1
    tow(s,goal.lead).multiplyScalar(pace)
    if(s.kind==='sweep')return sweep(s)
    if(s.kind==='low'||s.kind==='meet'){
      // Fixed on the floor, creeping sideways a little.
      const side=s.push*(s.kind==='meet'?1.6:.5)*calmly
      goal.at.set(s.fixed.x+cos(yaw.x)*side,s.fixed.y,s.fixed.z-sin(yaw.x)*side)
      gaze(goal.at,s.cast)
      goal.lens=clamp(view.need*1.12,half(NARROW),half(WIDE))
      s.push+=dt
      return
    }
    if(PAIR.has(s.kind)){
      // Lead the turn by what the springs trail, or the far one slips behind the back in front.
      const {main:a,other:b}=s,x=b.at.x-a.at.x,z=b.at.z-a.at.z
      const spin=clamp((z*(b.vel.x-a.vel.x)-x*(b.vel.z-a.vel.z))/max(80,x*x+z*z),-.7,.7)*pace
      const line=bearing(a,b)+spin*(s.turnTime+s.glide),least=s.kind==='long'?7*deg:aside(s)
      // A follow shot keeps to the shoulder, and comes back to it slowly after a step aside. The others may
      // circle a good way before the camera moves.
      const beta=s.kind==='follow'?max(least,s.beta-=.05*dt):clamp(clamp(s.side*wrap(s.turn-line),s.beta-.5,s.beta+.5),least,PI-least)
      s.turn+=clamp(wrap(line+s.side*beta-s.turn),-.9*dt,.9*dt)
    }
    // The last orbit swings to and fro, because what lies further round may be in the way.
    s.turn+=s.drift*calmly*dt*(s.kind==='hero'?cos(s.age/5):1)
    if(s.kind==='down'||s.kind==='hero')s.zoom=max(.8,s.zoom-.03*calmly*dt)
    if(s.cut){round_.set(s.turn);rise.set(s.el)}
    else{round_.turn(s.turn,s.turnTime,dt);rise.to(s.el,s.turnTime,dt)}
    place(s,round_.x,rise.x,goal.at)
    goal.lens=half(s.fov)
  }
  // The way of the opening: up to the first mech and past its shoulder, towards the second.
  function along({main:{at,h},way,out},k,to){
    const r=hypot(at.x,at.z),ux=at.x/r,uz=at.z/r,side=way*h*mix(-1.7,-.5,k),deep=-h*out*mix(1.05,.9,k)
    to.set(at.x+ux*deep+uz*side,h*mix(.16,.3,k),at.z+uz*deep-ux*side)
  }
  // From the first mech over to the second. A tall screen holds one at a time.
  function aim({main,other},k,from){
    const turn=t=>atan2(t.at.x-from.x,t.at.z-from.z),one=turn(main)
    view.yaw=one+wrap(turn(other)-one)*(aspect<1?smoothstep(k,.3,.8):mix(.4,.8,k));view.pitch=.13;view.need=0
  }
  function sweep(s){
    const k=mix(s.age/s.length,smoothstep(s.age,0,s.length),.5)
    along(s,k,goal.at);aim(s,k,goal.at)
    goal.lens=half(s.fov)
  }
  // Over the shoulder of the player, straight along the sight: whatever the crosshair is on, the guns
  // aim at.
  function ride(s,hands,dt){
    const {main}=s,{sight,zoom}=hands
    hands.frame(aspect,main.slim)
    const {eye,rig}=sight,open=tan((rig.fov+6*main.f.drive.boost)*deg/2)/zoom
    // A change of view is one move of the crane, up from the shoulder or down to it.
    // After an entrance it is the last flight of the camera, from where the scene left it.
    if(s.view!==rig.view){
      const fly=s.view===undefined&&landing&&clock-landing.clock<.5?landing:null
      s.moved=s.view===undefined&&!fly?1:0;s.view=rig.view;s.fly=fly?.time??CRANE;landing=null
      s.from=fly?{...fly,at:fly.at.sub(main.at)}:{at:camera.position.clone().sub(main.at),yaw:yaw.x,pitch:pitch.x,lens:lens.x}
    }
    s.moved=min(1,s.moved+dt/s.fly)
    const k=smoothstep(s.moved,0,1),{from}=s
    camera.position.copy(eye)
    if(k<1){camera.position.lerp(ray.copy(from.at).add(main.at),1-k);yaw.set(from.yaw+wrap(sight.yaw-from.yaw)*k);pitch.set(mix(from.pitch,sight.pitch,k));lens.set(mix(from.lens,open,k))}
    else{yaw.set(sight.yaw);pitch.set(sight.pitch);lens.set(open)}
    // The rig sits here too, so that the next shot can swing away from the shoulder.
    for(const c of AXES){at[c].set(camera.position[c],main.vel[c]);shove[c].set(0);slip[c].set(0)}
    peep.peepEye.value.set(camera.position.x,camera.position.y,camera.position.z,1)
    peep.peepMech.value.set(main.f.drive.pos.x,main.f.drive.altitude+main.h*.63,main.f.drive.pos.z,main.h*.62)
    s.other=tracks[sight.lock]??null
    // From the shoulder the way to the crosshair is cleared, from up high the way to the enemy.
    const high=rig.view==='high',{peepLook,peepMech,peepFoe}=peep
    if(high)peepLook.value.set(peepMech.value.x,peepMech.value.y,peepMech.value.z).sub(camera.position).normalize()
    else peepLook.value.copy(sight.dir)
    if(high&&s.other)peepFoe.value.set(s.other.at.x,s.other.at.y+s.other.top*.5,s.other.at.z,s.other.h*.62)
    else peepFoe.value.w=0
    peep.peepCut.value=high?k:1-k
  }

  // ---- Hands on ----
  const drag={x:0,y:0,zoom:1},fingers=new Map()
  let live=false,travel=0
  // The inspector and the pilot page share this canvas, so only listen while the arena is open.
  const rest=()=>{drag.x=drag.y=0;drag.zoom=1}
  const spread=()=>{const [a,b]=fingers.values();return b?hypot(a.x-b.x,a.y-b.y):0}
  canvas.addEventListener('pointerdown',e=>{
    if(!live||document.pointerLockElement)return
    if(!fingers.size)travel=0
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  })
  canvas.addEventListener('pointermove',e=>{
    const p=fingers.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y,before=spread()
    p.x=e.clientX;p.y=e.clientY
    if(before){drag.zoom*=clamp(before/max(1,spread()),.5,2);travel=99;return}
    travel+=hypot(dx,dy)
    if(travel>6){drag.x+=dx;drag.y+=dy}
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>fingers.delete(e.pointerId))
  canvas.addEventListener('wheel',e=>{
    if(!live)return
    e.preventDefault();drag.zoom*=exp(clamp(e.deltaY,-240,240)*.001)
  },{passive:false})
  function handle(dt,playing){
    const turn=-drag.x*3.2/innerHeight,el=drag.y*1.8/innerHeight,{zoom}=drag
    const moved=turn!==0||el!==0||zoom!==1,held=moved||fingers.size>0&&travel>6
    rest()
    idle=held?0:idle+dt
    if(playing)return
    if(!moved)return
    if(shot.kind!=='free'){
      // Take the camera from where it is and hold what it was showing.
      const s=make('free',shot.main||living()[0]),of=followed!==null?[tracks[followed]]:shot.cast.map(c=>c.t)
      s.cast=of.map(t=>({t,low:0}));s.hold=of
      centre.set(0,0,0)
      for(const t of of){centre.add(t.at);centre.y+=t.top*.58}
      ray.copy(camera.position).sub(centre.divideScalar(of.length))
      s.reach=ray.length();s.turn=atan2(-ray.x,-ray.z);s.el=asin(ray.y/s.reach)
      air(s);s.cut=false;round_.set(s.turn);rise.set(s.el)
    }
    shot.turn+=turn;shot.el=clamp(shot.el+el,.02,1.4)
    shot.reach=clamp(shot.reach*zoom,max(...shot.cast.map(c=>c.t.h*1.1+c.t.w)),115)
  }

  // ---- The running order ----
  function opening(){
    const all=living(),u=1-match.clock/match.rules.countdown,length=match.rules.countdown
    if(calm.matches){if(!shot)cut('wide');return}
    if(shot?.kind==='free')return
    if(all.length===2){
      const stage=u<.36?0:u<.72?1:2
      if(shot&&shot.stage===stage)return
      if(stage===2){cut('wide');shot.stage=stage;return}
      cut('meet',all[stage],null,{stage,side:stage?-1:1})
      return
    }
    if(u>.72){
      if(shot?.kind!=='wide')cut('wide')
    }else if(!shot){
      const s=make('sweep',null,null,{length:length*.72})
      FIND.sweep(s);air(s)
    }
  }
  const flying=()=>!!tracks[match.player]?.f.alive&&match.phase!=='break'&&match.phase!=='over'
  function run(dt){
    const player=tracks[match.player],{phase}=match,over=phase==='over'
    // In a break the player sees the crew's work from the front, and can look across at the other corner. So can those who only watch.
    if(phase==='break'&&(player||followed!==null)){
      const main=tracks[followed]??player
      if(shot?.kind!=='hero'||shot.main!==main)cut('hero',main)
      return
    }
    if(player?.f.alive&&!over){
      if(shot?.kind!=='chase'||shot.main!==player)air(make('chase',player))
      return
    }
    if(phase==='ready'){opening();return}
    if(!shot){over?finale():next();return}
    if(shot.kind==='free'){
      if(followed===null&&idle>IDLE)over?finale():next()
      return
    }
    if(over){
      if(shot.kind!=='hero'&&(shot.kind!=='down'||shot.age>knock.hold+1.8))finale()
      return
    }
    if((beat-=dt)>0)return
    beat=.25
    watchful()
    const least=calm.matches?8:4,only=followed!==null
    if(shot.kind==='down'){
      if(shot.age>(knock.age<4?3.6:2.6)||shot.bad>.4&&shot.age>2)next()
      return
    }
    if(only&&shot.main!==tracks[followed]||shot.age>shot.max||shot.bad>.9&&shot.age>1.5||shot.main&&!shot.main.f.alive&&shot.age>2)return next()
    if(shot.age<least)return
    const idea=plan()
    if(idea.kind!==shot.kind&&idea.score>now()*1.8+.3)next()
  }
  // Is the picture still good? Move a little when something gets in the way, or to come down again.
  function watchful(){
    const s=shot,p=camera.position
    // Will the camera meet anything within the next second?
    trial.set(p.x+at.x.v,p.y+at.y.v,p.z+at.z.v)
    let soon=match.battle.solids.some(o=>trial.y<o.height+.5&&clearance(o,trial.x,trial.z)<.8)||tracks.some(t=>{
      const x=t.at.x+t.vel.x-trial.x,z=t.at.z+t.vel.z-trial.z
      return trial.y<t.at.y+t.top&&trial.y>t.at.y-1&&hypot(x,z)<t.r+.6
    })?1:0,hidden=0
    if(s.main){
      const pair=PAIR.has(s.kind),mine=1-seen(p,s.main),theirs=pair?1-seen(p,s.other):mine
      hidden=max(mine,.8*theirs,3*clutter(p,lens.x,p.distanceTo(s.main.at)),.8*veiled(p,s.main,lens.x));soon=max(soon,1-seen(trial,s.main,SOON),pair?1-seen(trial,s.other,SOON):0)
      // Nothing left to look at: no time for a move.
      if(mine===1&&theirs===1)hidden=4
      // Without its long lens it is no long shot any more.
      if(s.kind==='long'&&lens.x>half(LOOSE)*1.2)hidden=1
      if(s.kind==='low'){
        const d=flat(s.main,{at:p})
        if(d>s.main.h*5+20||d<s.main.r+4)hidden=1
      }
    }
    s.bad=hidden>.5?s.bad+.25*hidden:0
    if((max(hidden,soon)>.4||s.main&&pitch.x<-.45)&&FIND[s.kind]&&s.kind!=='low'&&s.age-(s.shifted??-1)>.7){s.shifted=s.age;shift(s)}
  }
  function finale(){
    const best=tracks[followed??match.standings[0]]
    if(best?.f.alive)cut('hero',best)
    else if(shot?.kind!=='hero')cut('hero',tracks[match.fallen.at(-1)]??tracks[0])
  }
  function knockout(e){
    const victim=tracks[e.who],by=tracks[e.by]??null,last=match.phase==='over'
    const playing=match.player>=0&&match.battle.fighters[match.player].alive&&!last,mine=e.by===match.player&&playing
    const ours=followed===null||e.who===followed
    if(e.who===followed)followed=null
    if(!calm.matches&&(last||e.who===match.player||(playing?mine:ours)&&knock.age>REST))knock={age:0,hold:last?3:mine?.5:1.4}
    if(playing||visiting||!ours||shot?.kind==='free'&&idle<IDLE)return
    if(shot&&shot.age<(shot.kind==='down'?2:1.2)&&!last)return
    // A victim that is already well in the picture and seen from low down gets a swing, everybody else a cut.
    const s=make('down',victim,by),near=camera.position.distanceTo(victim.at)
    ray.copy(victim.at).setY(victim.at.y+victim.top*.5).sub(camera.position)
    const turn=atan2(ray.x,ray.z),el=max(6*deg,-atan2(ray.y,hypot(ray.x,ray.z))),big=victim.h/near/2/lens.x
    if(shot&&el<.3&&abs(wrap(turn-yaw.x))<.35&&big>.2&&near<s.reach*1.7&&seen(camera.position,victim)>.6){
      Object.assign(s,{turn,el})
      if(seen(place(s,turn+s.drift*3,el,trial),victim,FRESH)>.6&&trial.distanceTo(camera.position)<18){round_.set(turn);rise.set(el);air(s,true);return}
    }
    FIND.down(s);air(s)
  }

  // ---- What the camera feels ----
  // The high camera of a player hangs far from the fight. It feels it from half way down.
  const aloft=()=>shot?.kind==='chase'&&shot.view==='high'
  const strike=(e,how)=>tremor.strike(aloft()?ray.copy(camera.position).lerp(shot.main.at,.5):camera.position,e.at,how)
  const mass=e=>tracks[e.who].f.mech.chassis.mass
  const JOLTS={
    fire(e){
      const s=sqrt(tracks[e.who].f.mech.weapons[e.weapon].damage/38)
      if(s>.7)strike(e,{knock:.05*s*s,rattle:.12*s,reach:6+6*s})
    },
    // The gun of the player pushes the camera back along its aim.
    recoil(e){
      const {f}=tracks[e.who],k=min(1.5,e.share)
      if(e.who!==match.player||k<.02)return
      const {yaw:turn}=f.drive,far=aloft()?.16:.32
      tremor.push(-sin(turn)*k*far,.05*k,-cos(turn)*k*far,.034*k*far);tremor.rattle=min(1,tremor.rattle+.35*k)
    },
    impact:e=>e.splash&&strike(e,{knock:.06+.035*e.splash,rattle:min(1,.3+e.splash*.07),rumble:.03*e.splash,reach:12+4*e.splash}),
    hit:e=>e.damage>12&&strike(e,{knock:min(.3,e.damage/420),rattle:min(.8,e.damage/130),reach:20}),
    zone:e=>strike(e,{knock:.2,rattle:.6,reach:26}),
    down:e=>strike(e,{knock:.35,rattle:1,rumble:.6,reach:55}),
    backblast:e=>strike(e,{knock:.12,rattle:.4,reach:16}),
    step:e=>strike(e,{knock:.024*mass(e),rattle:.07*mass(e),reach:tracks[e.who].h*1.3,floor:true}),
    land:e=>strike(e,{knock:.13*mass(e),rattle:.3*mass(e),rumble:.12*mass(e),reach:22,floor:true}),
    thud:e=>strike(e,{knock:.24*e.load*mass(e),rattle:.75*e.load*mass(e),rumble:.35*e.load*mass(e),reach:12+26*e.load,floor:true}),
    bite:e=>strike(e,{knock:.05*mass(e),rattle:.18*mass(e),reach:18,floor:true}),
    crumble:e=>strike(e,{knock:.02*(e.count||1),rattle:.12*min(4,e.count||1),reach:18}),
    topple:e=>strike(e,{rumble:.35,reach:40,floor:true}),
    crash:e=>strike(e,e.tower?{knock:.6,rattle:1,rumble:1,reach:50,floor:true}:{knock:.08,rattle:.3,reach:20,floor:true})
  }

  // Move the rig: a heavy spring, and a second one for whatever pushes it aside. Returns how far
  // the strict limits had to move the camera on top of that.
  function carry(s,dt,hands){
    s.turnTime=s.kind==='free'&&idle<.3?.14:SHOTS[s.kind].turn
    ask(s,dt,hands)
    for(const c of AXES)s.cut?at[c].set(goal.at[c],goal.lead[c]):at[c].to(goal.at[c]+goal.lead[c]*s.glide,s.glide,dt)
    spot.set(at.x.x,at.y.x,at.z.x);ray.set(at.x.v,at.y.v,at.z.v).multiplyScalar(s.cut?0:.35).add(spot)
    free(trial.copy(ray),1.4,.35)
    for(const c of AXES){
      const push=trial[c]-ray[c]
      s.cut?shove[c].set(push):shove[c].to(push,.25,dt)
      spot[c]+=shove[c].x
    }
    free(trial.copy(spot),0,0)
    for(const c of AXES){
      s.cut?slip[c].set(trial[c]-spot[c]):slip[c].to(trial[c]-spot[c],.1,dt)
      camera.position[c]=spot[c]+slip[c].x
    }
    free(camera.position,-.4,0)
    return spot.distanceTo(camera.position)
  }
  // Fly the camera of any other shot, and aim it from where it is.
  function film(dt,hands){
    peep.peepEye.value.w=0
    // Something hit the camera: a cut hides that better than a jump.
    if(carry(shot,dt,hands)>.5&&shot.age>.8&&FIND[shot.kind]){
      shot.kind==='down'||shot.kind==='hero'?cut(shot.kind,shot.main,shot.other,{age:shot.age}):next()
      carry(shot,dt,hands)
    }
    const s=shot,{cut:fresh}=s
    // Aim from there. The lens opens when the cast no longer fits.
    if(fresh)lens.set(goal.lens)
    if(s.kind!=='sweep')gaze(camera.position,s.cast,fresh?0:.28)
    const open=clamp(max(goal.lens,view.need),half(NARROW),half(WIDE)),aim=s.kind==='sweep'?.1:.28
    if(fresh){lens.set(open);yaw.set(view.yaw);pitch.set(view.pitch)}
    else{lens.to(open,open>lens.x?.35:.8,dt);yaw.turn(view.yaw,aim,dt);pitch.to(view.pitch,aim,dt)}
  }
  function update(dt,m,hands){
    clock+=dt;aspect=innerWidth/innerHeight
    const k=dt*pace
    for(const t of tracks){
      const {drive,alive}=t.f
      t.lift.to(drive.altitude,.25,max(k,1e-5));t.at.set(drive.pos.x,t.lift.x,drive.pos.z)
      t.vel.lerp(ray.set(drive.vel.x,0,drive.vel.z),1-exp(-k*6))
      if(!alive)t.sunk=min(1,t.sunk+k*.8)
      t.r=mix(t.full,max(t.full,t.h*.7),t.sunk);t.w=mix(t.slim,max(t.slim,t.h*.5),t.sunk);t.top=t.h*mix(1,.62,t.sunk)
      t.foe=alive?foeOf(t,hands):null
    }
    const fade=exp(-k/4)
    for(let i=0;i<heat.length;i++)heat[i]*=fade
    knock.age+=dt
    const seen=early?null:guest?.(match,dt),view=seen?.at?seen:null
    pace=view?view.pace??1:knock.age<knock.hold?SLOW:mix(SLOW,1,smoothstep(knock.age,knock.hold,knock.hold+.7))

    const playing=match.player>=0&&tracks[match.player].f.alive&&match.phase!=='over'
    let sway=0,tilt=0
    if(view){
      if(!visiting)shot=null
      visit(view);jump=!visiting||!!view.cut;sway=.6;tilt=(view.roll||0)*deg;watch=followed
    }else{
      if(visiting)shot=null
      if(shot)handle(dt,playing)
      run(dt)
      shot.age+=dt
      if(shot.kind==='chase'&&hands?.sight)ride(shot,hands,dt)
      else{
        film(dt,hands)
        // A heavy crane leans a little into its way.
        sway=HAND[shot.kind]||0;tilt=clamp((at.z.v*sin(yaw.x)-at.x.v*cos(yaw.x))*.0014,-.03,.03)
      }
      jump=shot.cut;shot.cut=false
      shade(shot)
      watch=followed??(playing?match.player:PAIR.has(shot.kind)?shot.main.id:null)
    }
    visiting=!!view
    sights.length=0
    if(!view&&shot.kind==='chase'&&hands?.sight)sights.push(shot.main.f.centre,hands.sight.goal,...hands.sight.foes.map(f=>f.centre))
    const felt=tremor.step(dt*mix(.45,1,pace),yaw.x,calm.matches?0:sway),wide=lens.x*2.6
    camera.fov=2*atan(lens.x)/deg
    camera.rotation.set(pitch.x+felt.pitch*wide,yaw.x+PI+felt.yaw*wide,tilt+felt.roll*wide)
    camera.position.x+=felt.x;camera.position.y=max(.8,camera.position.y+felt.y);camera.position.z+=felt.z
  }
  function fits(need){
    for(const n of SPANS)if(n>=need)return n
    return SPANS.at(-1)
  }
  // Somebody else has the camera: an entrance, a crew break or a finishing blow.
  function visit({at:eye,to,fov=40,focus:near,span:size,land}){
    const put=(v,p)=>Array.isArray(p)?v.fromArray(p):v.copy(p)
    peep.peepEye.value.w=0;rest()
    put(camera.position,eye);put(ray,to).sub(camera.position)
    yaw.set(atan2(ray.x,ray.z));pitch.set(atan2(ray.y,hypot(ray.x,ray.z)));lens.set(half(fov))
    landing=land?{time:land,clock,at:camera.position.clone(),yaw:yaw.x,pitch:pitch.x,lens:lens.x}:null
    if(near)put(focus,near);else put(focus,to)
    focus.setY(0);span=size??fits(ray.length()*.8)
  }
  // Which part of the floor needs sharp shadows. It moves in steps, so that the shadows do not crawl.
  const pair=[]
  function shade(s){
    let actors=pair
    if(s.kind==='chase'){pair[0]=s.main;pair[1]=s.other??s.main}
    else actors=s.shown??=s.kind==='sweep'?living():s.cast.map(c=>c.t)
    centre.set(0,0,0)
    for(const t of actors)centre.add(t.at)
    centre.divideScalar(actors.length).setY(0)
    let need=min(60,hypot(camera.position.x-centre.x,camera.position.z-centre.z)*.8)
    for(const t of actors)need=max(need,hypot(t.at.x-centre.x,t.at.z-centre.z)+t.h*1.3+4)
    const size=fits(need)
    if(size>span||size<span*.6)span=size
    if(hypot(centre.x-focus.x,centre.z-focus.z)>5)focus.set(round(centre.x/4)*4,0,round(centre.z/4)*4)
  }
  return {camera,focus,update,
    enable(value){live=value;fingers.clear();rest()},
    get span(){return span},get pace(){return pace},get watch(){return watch},
    // Whether this picture shows another place than the last one.
    get cut(){return jump},
    get kind(){return visiting?'guest':shot?.kind},
    // fn(match,dt) returns {at,to,fov} while it wants the camera, and null while it does not. It may add pace (the
    // speed of the world), roll in degrees, cut, and focus with span for the sharp shadows. After a view with `land`
    // the camera flies on to the player's own view, in so many seconds.
    guest(fn){guest=fn},
    through(fn){smoke=fn},
    // What the player has to see: the enemy, the crosshair and the own mech. Empty while the camera films by itself.
    sights,
    reset(m){
      match=m;seed=m.seed>>>0;for(let i=0;i<4;i++)random()
      tracks=m.battle.fighters.map(f=>{
        const {w,r}=build(f.mech),t={f,id:f.id,h:f.mech.height,slim:w,w,full:r,r,top:f.mech.height,sunk:0,at:f.drive.pos.clone(),vel:new T.Vector3(),lift:new Spring(),foe:null}
        t.lift.set(f.drive.altitude);t.at.y=t.lift.x
        return t
      })
      heat=new Float32Array(tracks.length**2)
      shot=null;followed=null;lately=[];idle=IDLE;beat=0;wideAt=clock;knock={age:Infinity,hold:0};pace=1;watch=null;visiting=false;tremor.reset()
      early=true;update(0,m);early=false
    },
    event(e){
      if(e.type==='hit'&&e.by!==e.who){
        const core=Object.values(tracks[e.who].f.zones).find(z=>z.vital)
        heat[e.by*tracks.length+e.who]+=e.damage/core.max
      }else if(e.type==='zone'&&e.by!==e.who)heat[e.by*tracks.length+e.who]+=.3
      else if(e.type==='fire'&&tracks[e.who].foe)heat[e.who*tracks.length+tracks[e.who].foe.id]+=.02
      if(!calm.matches)JOLTS[e.type]?.(e)
      if(e.type==='down')knockout(e)
      // Both mechs are in their corners from one moment to the next.
      if(e.type==='phase'){
        if(e.phase==='break')shot=null
        else if(flying())followed=null
      }
    },
    get followed(){return followed},
    // Null lets the director choose. While the player fights, the view stays with the player.
    follow(id){
      if(!match||flying())return
      followed=tracks[id]?.f.alive?id:null
      if(match.phase==='fight'||match.phase==='overtime')next()
      else if(match.phase==='over'&&followed!==null&&shot?.main!==tracks[followed])finale()
    }
  }
}
