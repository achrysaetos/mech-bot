// What guns can do, as a pilot reckons it: how likely a shot is to land, how much a mech can hurt
// another at each distance, and whether the trigger is worth pulling now.
import {Vector3} from 'three'
import {loft} from '../mech/drive.js'
import {pull} from '../combat/recoil.js'
import {bent, flaw} from '../combat/wear.js'

const {PI,min,max,hypot,exp,sqrt,sin}=Math
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),vector=(...v)=>new Vector3(...v)
export const STEP=4,BANDS=32             // the range tables cover 128 m in steps of 4 m
const DODGE=.42                          // how much of its speed a target can use to slip a missile
const HOLD=1.4                           // seconds a mech keeps its course, measured over many fights
const SAMPLES=28
const MORTAR=62                          // metres that a mortar throws, with some left for the time in which the pipes turn
export const NEAR=40                     // metres: what lands its shots only inside this is a gun for close quarters

// Radius of a mech as a shooter sees it, from its hit volumes.
const girths=new WeakMap()
export function girth(mech){
  if(!girths.has(mech)){
    let face=0
    for(const v of mech.hit)face+=v.shape==='box'?4*v.half[1]*(v.half[0]+v.half[2])/2:2*v.r*(hypot(...v.a.map((n,i)=>n-v.b[i]))+v.r*1.6)
    girths.set(mech,sqrt(face*.62/PI))
  }
  return girths.get(mech)
}
export const cycle=s=>s.windup+s.cooldown+(s.burst-1)*s.gap
// Stands in for any mech, and for the small things that one shoots at.
export const ANY={hit:[{shape:'capsule',r:4,a:[0,0,0],b:[0,0,0]}],chassis:{boost:16}},SMALL={hit:[{shape:'capsule',r:1.5,a:[0,0,0],b:[0,0,0]}],chassis:{boost:6}}
// Seconds that a shot needs to a point d metres away and h metres up.
export function flight(s,d,h=0){
  if(s.kind==='beam')return 0
  if(!s.drop)return d/s.speed
  const line=loft(vector(0,h,max(.1,d)),s)
  return d/(s.speed*line.z/line.length())
}
// How far ahead of a moving mech to aim, in seconds of its present speed, for a shot that needs t seconds.
export const ahead=t=>HOLD*(1-exp(-t/HOLD))
const share=(size,error)=>clamp((size/max(size,error))**2,0,1)
// Chance that one shot lands on `foe` from d metres, for a pilot whose aim wanders by `sway`. `size` is the
// radius of the part that it is meant for.
export const CHANCE={
  shell(s,d,foe,sway,size=girth(foe)){
    if(d>s.range)return 0
    const t=flight(s,d)
    return share(size+s.splash*.4,d*(sway+s.spread)+foe.chassis.boost*.7*(t-ahead(t)))
  },
  beam:(s,d,foe,sway,size=girth(foe))=>d>s.range?0:share(size,d*(sway+s.spread)),
  missile:(s,d,foe,sway,size=girth(foe))=>d>s.range*.92||d<6?0:share(size+s.splash*.5,d*(sway+s.spread*.3)*.4+foe.chassis.boost*DODGE*d/s.speed/(1+s.homing))
}
// Damage of one shot, and of the fire that it may leave behind.
export const punch=s=>s.damage*(s.pellets||1)+(s.leaves?.dps?(s.leaves.chance??1)*s.leaves.dps*min(2,s.leaves.time)*.5:0)
// Metres at which a gun still lands half of its shots on this mech, for a good pilot. The range alone says little: a
// shotgun carries far and is worth nothing out there. What is no gun, such as a drone, bites nowhere.
const bites=new WeakMap()
export function bite(s,foe=null){
  const mech=foe??ANY
  if(!bites.has(s))bites.set(s,new Map())
  const known=bites.get(s)
  if(!known.has(mech)){
    let d=0
    for(let at=8;CHANCE[s.kind]&&at<=s.range;at+=2)if(CHANCE[s.kind](s,at,mech,.022)>=.5)d=at
    known.set(mech,d)
  }
  return known.get(mech)
}
// Goes over a wall.
export const lobs=s=>!!s.lob||s.drop>=20&&s.splash>=3
// Metres that such a gun reaches. A mortar throws less far than its shells fly.
export const throws=w=>w.mark===undefined?w.spec.range*.95:MORTAR
// A grenade bounces on past the place where it lands. `bank` is where to aim it so that it ends at `to`, or null when
// nothing brings it there.
const bounce=(f,spec)=>f.mech.items.find(row=>row.id===spec.item)?.item.foresee
export function bank(battle,f,{spec},to){
  const {at}=f.drive.bore(spec.mounts[0]),foresee=bounce(f,spec);let best=null,near=spec.splash*.7
  if(foresee)for(const k of [1,.85,.72,.6,.5,.4]){
    const aim=to.clone().lerp(at,1-k).setY(.3),{who,end}=foresee(battle,f,spec,at,loft(aim.clone().sub(at),spec).normalize(),{dt:1/30}),miss=who===null?hypot(end.x-to.x,end.z-to.z):0
    if(miss<near){near=miss;best=aim}
  }
  return best
}
// Whether a shell that is lobbed from here comes down at `to`, over all that stands between.
export function clears(battle,f,{spec},to){
  if(bounce(f,spec))return !!bank(battle,f,{spec},to)
  const {at}=f.drive.bore(spec.mounts[0]),d=hypot(to.x-at.x,to.z-at.z),out=loft(to.clone().sub(at),spec).setLength(spec.speed),beat=flight(spec,d,to.y-at.y)/SAMPLES
  for(let i=0;i<SAMPLES;i++){
    const step=out.clone().multiplyScalar(beat);step.y-=spec.drop*beat*beat/2
    const {t,who}=battle.trace(at,step,spec.radius,f)
    if(t<=1)return who!==null||at.addScaledVector(step,t).distanceTo(to)<spec.splash*.7
    at.add(step);out.y-=spec.drop*beat
  }
  return true
}
// Damage of one pull of the trigger.
export const volley=s=>punch(s)*s.burst
// Damage per second that a fighter's guns do to concrete.
export const tunnel=f=>max(1,guns(f).reduce((sum,{spec:s})=>sum+volley(s)*(s.breach||1)*(s.splash>3?1.5:1)/cycle(s),0))
// A gun that hurts enough to be saved for the right moment, and to be feared.
export const big=s=>volley(s)>=60||s.damage>=35
// Weapons that still work and that a pilot can use: guns, beams and missiles. A gun that is stuck is none.
export const guns=f=>Object.values(f.weapons).filter(w=>!w.disabled&&!w.jam&&w.held!==false&&w.shots!==0&&CHANCE[w.spec.kind])
// What wear does to a gun, as a pilot reckons it: radians that its shots stray, and the share of its fire that is left.
export function worn(f,{spec}){
  const {spread,bend,slow,punch}=flaw(f,spec),time=cycle(spec)
  return {stray:spread+(bend?hypot(...bend)*.6:0),left:punch*time/(time+spec.cooldown*(slow-1))}
}
// Damage per second that a gun lands on something of this size, `d` metres away.
export const lands=(f,w,d,foe,sway,size)=>{const {stray,left}=worn(f,w);return volley(w.spec)/cycle(w.spec)*left*CHANCE[w.spec.kind](w.spec,d,foe,sway+stray,size)}

// Damage per second that a fighter can expect to do at each distance, as a table of BANDS.
// `now` leaves out weapons that will not be ready again soon.
export function yields(f,foe,sway,now){
  const kit=guns(f)
  const heat=kit.reduce((sum,w)=>sum+w.spec.heat/cycle(w.spec),0),rest=min(1,f.mech.cooling*f.strain.cooling/f.strain.heat/max(.1,heat))
  const table=new Float64Array(BANDS)
  for(const w of kit){
    const {spec}=w,{stray,left}=worn(f,w),rate=volley(spec)/cycle(spec)*left*(spec.heat?rest:1)
    const soon=now?clamp(1.25-(w.clock-1)/3,.15,1):1
    for(let i=0;i<BANDS;i++)table[i]+=rate*soon*CHANCE[spec.kind](spec,i*STEP,foe.mech,sway+stray)
  }
  return table
}
// Share of its firepower that a fighter can bring to bear within `soon` seconds, 0 to 1.
export function loaded(f,soon=1.3){
  let all=0,ready=0
  if(f.overheated||f.venting||f.open||f.swap&&f.swap.phase!=='wake')return 0
  for(const w of guns(f)){
    // A gun that charges this long threatens nobody until it does.
    if(w.phase!=='windup'&&w.spec.windup>=soon)continue
    const n=volley(w.spec)*(big(w.spec)?1:.5)
    all+=n
    if((w.phase==='ready'?w.clock+w.spec.windup:w.phase==='windup'?w.clock:w.spec.cooldown)<soon)ready+=n
  }
  return all?ready/all:0
}

// Is the shot worth its heat: in range, in line and not into a wall? `aim` holds what the pilot
// believes: {spot, drift, lead, sway, flat, goal, through, off, banked}. `goal` is the middle of the target, `through` says
// that a wall that breaks may stand in the way, `off` how far this barrel throws its shots to the left and up, and
// `banked` that a grenade should bounce to the goal.
export const WORTH={
  shell(battle,f,foe,w,{spot,drift,lead,sway,flat,goal,through,off,banked}){
    const {spec}=w,mount=spec.mounts[w.turn%spec.mounts.length],{at,dir}=f.drive.bore(mount)
    // A mortar says where it will land.
    if(w.mark)return hypot(w.mark[0]-spot.x,w.mark[2]-spot.z)<=spec.splash
    if(!spec.drop&&CHANCE[spec.kind](spec,flat,foe.mech,sway)<.12)return false
    // Follow the shot that would leave now, and see how close it passes to where the target will be.
    const out=bent(battle.line(f,spec,at,dir,mount),off),foresee=bounce(f,spec)
    if(banked&&foresee){const {who,end}=foresee(battle,f,spec,at,out,{dt:1/30});return who===foe.id||who===null&&hypot(end.x-goal.x,end.z-goal.z)<spec.splash*.8}
    // A grenade that does not touch the mech bounces on past it.
    const pace=spec.kind==='beam'?1e4:spec.speed,reach=girth(foe.mech)*.8+(foresee?0:spec.splash*.55)
    const centre=spot.clone().addScaledVector(drift,-lead),last=spec.drop?flight(spec,flat,centre.y-at.y)*1.2:spec.range/pace,beat=last/SAMPLES,s=at.clone()
    let near=Infinity,when=0,path=0
    for(let i=1;i<=SAMPLES&&path<spec.range;i++){
      const t=beat*i,was=s.clone()
      s.copy(at).addScaledVector(out,pace*t);s.y-=spec.drop*t*t/2;path+=s.distanceTo(was)
      const gap=s.clone().sub(centre).addScaledVector(drift,-ahead(t)).length()-s.distanceTo(was)*.5
      if(gap<near){near=gap;when=t}
      if(s.y<-1)break
    }
    if(near>reach)return false
    if(spec.drop){
      const clear=min(14,flat*.4),{t,who}=battle.trace(at,out.multiplyScalar(clear),spec.radius,f)
      return t>1||through&&who===null&&t*clear>spec.splash&&battle.barrier(at,spot,spec.radius)?.hp<Infinity
    }
    const hit=battle.trace(at,out.multiplyScalar(pace*when),spec.radius,f)
    return hit.who!==null||hit.t>1||(1-hit.t)*pace*when<spec.splash*.7||through&&battle.barrier(at,spot,spec.radius)?.hp<Infinity
  },
  beam:(...given)=>WORTH.shell(...given),
  // Fly it in thought. Tubes may point straight up, and a missile that turns late needs the room.
  missile(battle,f,foe,w,{drift,goal,through}){
    const {spec}=w,mount=spec.mounts[w.turn%spec.mounts.length],{at,dir}=f.drive.bore(mount),mark=goal.clone()
    if(mark.distanceTo(at)>spec.range*.85)return false
    const beat=.05,vel=battle.line(f,spec,at,dir,mount).multiplyScalar(spec.speed),reach=girth(foe.mech)*.7+spec.splash*.5
    for(let left=spec.range;left>0;left-=spec.speed*beat){
      const want=mark.addScaledVector(drift,beat).clone().sub(at)
      if(want.length()<reach+spec.speed*beat*.5)return true
      const off=vel.angleTo(want),turn=min(off,spec.homing*beat)
      vel.setLength(sin(off-turn)).addScaledVector(want.normalize(),sin(turn)+1e-6).setLength(spec.speed)
      const step=vel.clone().multiplyScalar(beat),hit=battle.trace(at,step,spec.radius,f)
      if(hit.t<=1)return hit.who===foe.id||through&&hit.who===null&&battle.barrier(at,goal,spec.radius)?.hp<Infinity
      at.add(step)
    }
    return false
  }
}
// Whether the trigger would fire another gun than this one now. A shot with `stance` waits until the mech is in its
// stance, and there it goes off before the plain one on the same trigger. A stance can keep a hand busy (`rests`).
export function skips(f,{spec}){
  const {set}=f.drive.stand
  if(spec.place&&set&&f.mech.brace.rests===spec.place)return true
  return spec.stance?!set:set&&Object.values(f.weapons).some(o=>o.spec.stance&&o.spec.slot===spec.slot&&!o.disabled&&o.phase==='ready'&&!o.clock)
}
// Whether the guns that one trigger fires, with those that are going off already, would throw the shooter
// on its back. One that no stance can hold, with the knees and the gyro as they are now, is worth the fall once
// it stands as firmly as it can. With `tap` only the first row goes off.
export function topples(f,group,tap=false){
  const {stand}=f.drive,firm=f.mech.brace?.start==='hold'?stand.firm:stand.bears(0)
  if(stand.limit>=firm-.01&&pull(f,group,{best:true,tap})>1)return false
  return pull(f,[...new Set([...group,...guns(f).filter(w=>w.phase!=='ready')])],{tap})>1
}
