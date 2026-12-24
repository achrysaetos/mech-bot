// How a rival pilot walks: which way to go for the plan it has, and the one sharp step aside when
// something heavy comes in. `p` is the pilot of autopilot.js.
import {Vector3} from 'three'
import {wrap} from '../mech/drive.js'
import {first} from '../combat/shapes.js'
import {clearance} from './paths.js'
import {STEP, BANDS, big, cycle, girth, guns, volley, yields} from './gunnery.js'
import {GIVE, breath} from '../combat/wear.js'
import {leap} from './pilots/gear.js'

const {PI,min,max,abs,hypot,exp,sin,cos,atan2}=Math
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),mix=(a,b,u)=>a+(b-a)*u
const COMPASS=Array.from({length:16},(_,i)=>i*PI/8)
const GEARS={still:0,walk:1,run:2}
const SOON=.95                           // seconds ahead that it judges a course
const DASH=.5                            // seconds of one dodge
const LEAP=1.3                           // seconds to get off the ground with leap jets
const RAIN=1.8                           // seconds before they land in which it runs from lobbed shells
const STARE=.35,BLINK=.2                 // seconds that it bears a loaded gun on it, on top of its reaction, and that this gun may look away
const SIGHT=.1                           // seconds that a shell has to fly on after it was seen, for a step aside
const CHILL=22                           // the most heat at which it spends a jolt on a guess, so that it can still dive
const LIMP=.72                           // share of its walking speed below which it no longer trusts its legs
const HURRY=2.1                          // seconds that the thrusters have to save over walking before it lights them for a way
const CLOSER=6                           // metres to that place at which it lets go of them again
const KEEP=[.6,2.6],STEPS=[.45,1.6]      // how much it likes the course that it has, and the seconds in which that fades. On a step out of cover, less
export const PAUSE=1.6                   // seconds between two bursts of the thrusters at least
const BURN=1.4                           // and that one of them lasts at least
const FITFUL=.45                         // what it costs to cut one short, or to start the next too soon
const SICK=[3,.3]                        // a reactor that carries no burst of this many seconds, and what that takes off the thrusters
export const bearing=(from,to)=>atan2(to.x-from.x,to.z-from.z)
export const flat=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// Metres per second that a mech walks and flies, with its legs and thrusters as they are now.
export const pace=({mech:{chassis:c},strain,drive})=>({walk:c.walk*strain.speed*drive.limp.speed,run:c.boost*strain.boost*drive.limp.speed})
// Where a mech is after `time` seconds when it goes for the velocity `want`. A heavy one needs a while, and one with bad ankles longer.
export function coast({pos,vel,strain},{thrust=Infinity,boostThrust=thrust,brake=Infinity,walk},want,gear,time){
  const dv=want.clone().sub(vel).setY(0),speed=dv.length()
  const push=gear===2?boostThrust:(vel.length()>1.15*walk?brake:thrust)*strain.grip,late=min(time,speed/push)
  return pos.clone().addScaledVector(vel,time).setY(0).addScaledVector(dv,speed?time-late+late*late*push/speed/2:0)
}

// Weigh 16 directions at two speeds, and standing still. It keeps a course for a while, so that a
// person can read it.
export function steer(p,{at=null,pace:gait='walk',band=[20,60],care=.5,side=0,show=1,step=false,leap:leaps},s){
  const {f,foe,battle,match,mind}=p,{drive,mech}=f,{chassis:c}=mech,{pos}=drive,go=pace(f),{strain}=f
  // With bad legs it flies where it would have walked. A burst that has just begun it finishes, also when the new plan walks.
  const lit=p.gear===2,early=!step&&battle.time-p.lit<(lit?BURN:PAUSE),limps=strain.speed*f.wounds.speed<LIMP&&f.heat<55
  const wish=f.heat>86?min(1,GEARS[gait]):gait==='walk'&&(limps||lit&&early)?2:GEARS[gait],fast=go.run>go.walk*1.05?wish:min(1,wish),left=at?flat(at,pos):0
  const mine=yields(f,foe,p.sway*1.4,true),theirs=yields(foe,f,.022,false),peak=max(1,...mine,...theirs)
  const value=Array.from(mine,(m,i)=>(m-care*theirs[i])/peak-.7*min(1.5,max(band[0]-i*STEP,i*STEP-band[1],0)/12))
  const contact=c.radius+foe.mech.chassis.radius
  let ideal=0
  for(let i=0;i<BANDS;i++)if(value[i]>value[ideal]+1e-6)ideal=i
  p.ideal=max(contact,ideal*STEP)
  const goal=at||((show>0&&!s.seen||s.d>p.ideal+10)&&mind.pos)
  const lane=goal&&p.paths.next(pos,goal).at,along=lane&&bearing(pos,lane)
  // One step out of cover is a burst of the thrusters that ends where it should stand.
  const skid=(drive.vel.length()**2)/2/((c.brake??Infinity)*strain.grip),haste=step?left>skid+2.5:lit?left>skid+CLOSER:left*(1/go.walk-1/go.run)>HURRY
  const others=battle.fighters.filter(e=>e.alive&&e!==f),edge=match.ring-c.radius
  const {solids}=battle,falling=battle.falling||[],hazards=[...battle.fields.filter(q=>!q.arm&&harms(q,f)),...rain(p)]
  const judge=(way,gear)=>{
    const speed=gear===0?0:gear===2?go.run:go.walk
    const stride=new Vector3(sin(way),0,cos(way)).multiplyScalar(speed*(gear===1?mix(1,c.strafe,abs(sin(way-drive.yaw))):1))
    const to=coast(drive,c,stride,gear,SOON),d=flat(to,mind.pos)
    let score=0
    if(at){
      if(gear)score+=left<2.5?-.4:1.1*cos(way-along)*min(1,left/8)
      if(gear===2)score+=haste?.25:-.4
      if(show<0&&gear&&!p.sees(p.eye(to),p.eye(mind.pos,foe)))score+=.3
    }else{
      score+=value[clamp(Math.round(d/STEP),0,BANDS-1)]-abs(d-p.ideal)*.011
      score+=p.sees(p.eye(to),p.eye(mind.pos,foe))?.22*show:-.25*show
      if(lane&&gear)score+=.45*cos(way-along)
      if(gear)score+=side*sin(way-s.to)*min(1,speed/8)*(d<p.ideal*1.6?1:.3)
      // Bad legs speak for the thrusters, bad thrusters for the legs.
      if(gear===2)score-=.1+f.heat*.004+.35*(strain.speed-strain.boost)
    }
    const out=to.length()-edge+3
    if(out>0)score-=.25*out+(to.length()>pos.length()?.3:0)
    if(gear)for(const s of solids){
      if(drive.altitude>=s.height)continue
      for(const k of [.45,1]){
        const gap=clearance(s,mix(pos.x,to.x,k),mix(pos.z,to.z,k))-c.radius
        if(gap<1.2)score-=.5*min(1.4,(1.2-gap)/1.6)*(k<1?1.3:.8)
      }
    }
    for(const e of others){
      const gap=flat(e===foe?mind.pos:e.drive.pos,to)-c.radius-e.mech.chassis.radius
      if(gap<3)score-=.12*(3-gap)/3*(e===foe?1:2)
    }
    if(drive.altitude<=1.2)for(const q of hazards){
      const near=min(flat(q.at,to),hypot(q.at.x-(to.x+pos.x)/2,q.at.z-(to.z+pos.z)/2))-q.radius-c.radius*.6
      if(near<1.5)score-=.55*p.skill*min(1,(1.5-near)/2)
    }
    // A tower is coming down. Nothing else matters under it.
    for(const t of falling)if(strip(t,to.x,to.z)<c.radius+1)score-=2
    return score
  }
  if(p.detour>0){p.detour--;return}
  // Every short burst rocks the whole mech, and nobody can read where it wants to go.
  const sick=breath(f)<SICK[0]&&!step?SICK[1]*p.skill:0,fitful=early?FITFUL:0
  const settled=battle.time-p.since,[keep,fades]=step?STEPS:KEEP,now={score:p.gear<=fast?judge(p.way,p.gear)-(p.gear===2?sick:0)+keep*exp(-settled/fades):-Infinity,way:p.way,gear:p.gear}
  let best=now
  const weigh=(way,gear)=>{const score=judge(way,gear)+(p.random()-.5)*mix(.2,.04,p.skill)-(gear===2!==lit?fitful:0)-(gear===2?sick:0);if(score>best.score)best={score,way,gear}}
  weigh(p.way,0)
  for(const way of COMPASS)for(let gear=1;gear<=fast;gear++)weigh(way,gear)
  const moving=drive.vel.length(),held=(f.braceState?.level||0)>.05||!!f.swap
  p.stuck=p.gear&&f.stun<=0&&!f.open&&!held&&moving<go.walk*.18?p.stuck+1:0
  if(p.stuck>9){p.stuck=0;p.detour=7;best={way:p.random()*PI*2,gear:1};p.side*=-1}
  if(best!==now){
    if(best.gear!==p.gear||abs(wrap(best.way-p.way))>.5)p.since=battle.time
    p.way=best.way;p.gear=best.gear
    if(lit!==(p.gear===2))p.lit=battle.time
  }
  p.hop=!!c.jump&&sure(f)&&moving>3&&battle.fields.some(q=>q.kind!=='charge'&&harms(q,f)&&flat(q.at,pos)<q.radius+c.radius+2.5)
  // Up there it can still steer a little, so it comes down on whoever moves on.
  if(p.dash?.leap&&at)Object.assign(p.dash,{way:bearing(pos,at),to:at.clone()})
  const over=!p.dash&&(leaps||gait==='run'&&!step)?leap(p,at,leaps):null
  if(over!==null)p.dash={way:over,since:battle.time,until:battle.time+LEAP,leap:true,to:at.clone()}
}
// Fire on the floor burns everybody. Anything else that lies there leaves its own side alone. What sticks to the
// mech itself comes along wherever it runs.
const harms=(q,f)=>(q.kind==='fire'||q.team!==f.team)&&q.on?.who!==f.id
// Where shells that were lobbed come down next: {at, radius}. It has to see them for a moment first.
function rain(p){
  const {f,battle,react}=p
  return called(p).concat(battle.shots.filter(s=>!s.spent&&s.spec.drop&&s.spec.splash>=3&&battle.fighters[s.who].team!==f.team&&s.spec.range-s.left>react*s.spec.speed).flatMap(({at,vel,spec})=>{
    const t=(vel.y+Math.sqrt(vel.y**2+2*spec.drop*max(0,at.y)))/spec.drop
    return t<RAIN?[{at:at.clone().addScaledVector(vel,t).setY(0),radius:max(spec.splash*.7,spec.leaves?.radius??0)}]:[]
  }))
}
// The spots that the mortars of the other side have called, once it has seen that they did.
export const called=({f,battle,react})=>(battle.marks??[]).filter(m=>m.team!==f.team&&battle.time>m.since+react&&battle.time<m.until).map(({at,radius})=>({at:at.isVector3?at:new Vector3(...at),radius}))
// Whether its knees would hold when it lands.
const sure=({strain:{k}})=>max(k['knee.L']??0,k['knee.R']??0)<GIVE

// Metres from a point to the ground that a falling piece will cover.
function strip({from,to,width},x,z){
  const dx=to[0]-from[0],dz=to[1]-from[1],u=clamp(((x-from[0])*dx+(z-from[1])*dz)/max(1e-6,dx*dx+dz*dz),0,1)
  return hypot(x-from[0]-dx*u,z-from[1]-dz*u)-width/2
}

// The way that something heavy flies which is about to strike here, once there was time to see it. With side thrusters
// also the way that a loaded heavy gun points.
function danger(p){
  const {f,battle,react}=p,{pos,vel}=f.drive,size=girth(f.mech),eye=p.eye(pos)
  for(const s of battle.shots){
    if(battle.fighters[s.who].team===f.team||!big(s.spec)||s.spec.range-s.left<react*s.spec.speed||!p.sees(eye,s.at))continue
    const away=s.at.clone().sub(pos).setY(0),rush=s.vel.clone().setY(0).sub(vel)
    const t=clamp(-away.dot(rush)/max(1,rush.lengthSq()),0,1.2),miss=away.addScaledVector(rush,t).length()
    if(t>SIGHT&&miss<size+s.spec.splash*.8+.6)return atan2(s.vel.x,s.vel.z)
  }
  for(const e of battle.fighters){
    if(!e.alive||e.team===f.team||!(e===p.foe?p.mind.seen&&p.mind.view>react:p.sees(eye,e.centre)&&battle.sees(eye,e)))continue
    for(const w of guns(e)){
      if(w.phase!=='windup'||!big(w.spec)||w.clock>.3||w.spec.windup-w.clock<react)continue
      const {at,dir}=e.drive.bore(w.spec.mounts[0]),to=f.centre.sub(at),d=to.length()
      if(d<w.spec.range&&dir.angleTo(to)*d<size*2)return atan2(to.x,to.z)
    }
  }
  return stared(p,size)
}
// A heavy cannon gives no warning, and close by nobody sees its shell in time. With side thrusters it does not wait for
// that shot: a loaded gun which has pointed at it for a moment is enough. So whoever holds the aim and waits can shoot
// after the jolt.
function stared(p,size){
  const {f,foe,battle,react}=p,{time}=battle,jets=f.system?.('sidejets')
  if(!jets||jets.lost||jets.clock||f.heat>CHILL||p.charging||!foe?.alive||!p.mind.seen||foe.overheated||foe.venting||foe.open||foe.stun>0||foe.swap)return null
  const gun=guns(foe).find(({spec,phase,clock})=>{
    if(!big(spec)||spec.lob||spec.kind!=='shell'||spec.windup>=react||phase!=='ready'||clock)return false
    const {at,dir}=foe.drive.bore(spec.mounts[0]),to=f.centre.sub(at),d=to.length()
    return d<min(spec.range,spec.speed*(react+SIGHT))&&dir.angleTo(to)*d<size*1.2
  })
  if(!gun)return null
  // The barrel may leave it for a blink, but no longer.
  if(p.stare?.foe!==foe||time-p.stare.last>BLINK)p.stare={foe,since:time}
  p.stare.last=time
  if(time-p.stare.since<STARE+react)return null
  p.stare=null
  const to=f.centre.sub(foe.drive.pos)
  return atan2(to.x,to.z)
}
// One sharp step aside, mostly to the same side. Then it takes a few seconds to gather itself, and a
// second shot in that time will find it.
export function dodge(p){
  const {f,battle}=p,{time}=battle,{pos}=f.drive,c=f.mech.chassis
  if(p.dash?.leap&&f.drive.altitude>1)p.dash.until=time+.2
  if(p.dash&&time>p.dash.until)p.dash=null
  if(p.dash||p.orders.firm||time<p.nerve||f.overheated||f.heat>88)return
  const from=danger(p)
  if(from===null)return
  const free=side=>{
    const way=from-side*PI/2,x=pos.x+sin(way)*9,z=pos.z+cos(way)*9
    return hypot(x,z)<p.match.ring-c.radius&&battle.solids.every(s=>clearance(s,x,z)>c.radius&&clearance(s,(x+pos.x)/2,(z+pos.z)/2)>c.radius)
  }
  // Back behind its cover if it came from there.
  const {home}=p.orders,habit=home?(sin(from-bearing(pos,home))>0?1:-1):p.random()<.75?p.book.side:-p.book.side,side=[habit,-habit].find(free)
  p.nerve=time+mix(4.5,2.6,p.skill)
  if(side)p.dash={way:from-side*PI/2,since:time,until:time+DASH}
}

// ---- How it stands ----
const CANTS=[0,.5,-.5,.8,-.8,1.15,-1.15,1.5,-1.5,1.9,-1.9] // radians that its hips may look past the target
const TWIST=.05                          // what each of those radians costs: it walks slower sideways
const MINDS=[[/^leg/,.7],[/^arm/,.45],[/^head/,.3],[/./,.35]] // how much it minds a hole in a part. A hole in the core counts 1
const FIRE=1.2                           // and what all its guns together are worth, for those that would not reach the target
const CUTS=2                             // how much worse an open limb is in front of a beam that cuts
const ROUND=16                            // directions from which it checks what its shield covers
// How far a gun swings to both sides of the hips. Missiles find the way by themselves.
function swing({joints,mounts},{spec}){
  if(spec.homing>=1)return [-PI,PI]
  let lo=-spec.gimbal,hi=spec.gimbal
  for(let n=mounts[spec.mounts[0]].joint;n;n=joints[n].parent){const [a,b]=joints[n].aim?.yaw??[0,0];lo+=a;hi+=b}
  return [lo,hi]
}
// Which plate that is bolted on hangs before a part, seen from all round it: {zone:[name or null, ...]}, the first from
// its front and then on to its left. A plate can hang anywhere, so the pilot looks at its own mech before the fight.
export function shields(f){
  const {volumes,drive}=f,plates=Object.values(f.mech.zones).filter(z=>z.bolted).map(z=>z.name),rows={}
  if(plates.length)for(const zone of Object.keys(f.crowd)){
    const works=f.inside(zone).map(w=>drive.locate(w.spec.joint,w.spec.at))
    rows[zone]=Array.from({length:ROUND},(_,k)=>{
      const way=drive.yaw+k*2*PI/ROUND,out=new Vector3(sin(way),0,cos(way)).multiplyScalar(7)
      const met=works.map(at=>first(at.clone().add(out),out.clone().negate(),volumes,.1,1)?.zone)
      return plates.find(name=>met.filter(zone=>zone===name).length>works.length/2)??null
    })
  }
  return rows
}
// How far its hips look past the target, + to its own left, so that what lies open on it looks away. While its
// guns load, it may turn further than they reach.
export function guard(p,s){
  const {f,skill}=p,{mech,zones}=f,[left,right]=mech.joints.chest?.aim?.yaw??[0,0]
  const open=(c,limb=1)=>{
    let sum=0
    for(const z of Object.values(zones)){
      if(z.lost||!z.plate||f.stowed.has(z.name))continue
      // The chest follows the target as far as it can, and what hangs on it goes along.
      const off=f.upper.has(z.name)?c+clamp(-c,left,right):c,k=cos(off),side=k>.5?'front':k<-.5?'rear':'side'
      const guarded=zones[p.shields[z.name]?.[(Math.round(-off/2/PI*ROUND)+ROUND)%ROUND]]
      if(z.plate[side]>0||guarded&&!guarded.lost)continue
      // Side on, the body hides the limb behind it.
      const far=/^(arm|leg)/.test(z.name)&&(z.name.at(-1)==='L'?1:-1)*sin(off)>.85
      sum+=(z.vital?1:limb*MINDS.find(([name])=>name.test(z.name))[1])*(far?.4:1)
    }
    return sum
  }
  p.bared=min(1,open(p.cant))
  if(!s.met||s.lost>2||f.overheated&&s.d>70)return 0
  const kit=p.kit.map(w=>[w,volley(w.spec)/cycle(w.spec),...swing(mech,w)]),all=kit.reduce((sum,[,n])=>sum+n,0)||1,quiet=f.overheated||p.vent
  const limb=guns(p.foe).some(w=>w.spec.cut)?CUTS:1
  let best=Infinity,pick=0
  for(const c of CANTS){
    let idle=0
    // A gun that is still loading when the mech has turned there and back misses nothing.
    if(!quiet)for(const [w,n,lo,hi] of kit){const over=max(-c-hi,c+lo);if(over>.1&&!(w.phase==='ready'&&w.clock>2*over/mech.chassis.turn+.5))idle+=n/all}
    // All its holes together count no more than one in the core, so they never outweigh all its guns.
    const cost=min(1,open(c,limb))*mix(.2,1,skill)+idle*FIRE+abs(c)*TWIST-(c===p.cant?.09:0)
    if(cost<best){best=cost;pick=c}
  }
  return pick
}
