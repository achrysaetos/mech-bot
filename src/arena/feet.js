// How a rival pilot walks: which way to go for the plan it has, and the one sharp step aside when
// something heavy comes in. `p` is the pilot of autopilot.js.
import {Vector3} from 'three'
import {wrap} from '../mech/drive.js'
import {clearance} from './paths.js'
import {STEP, BANDS, big, girth, guns, yields} from './gunnery.js'

const {PI,min,max,abs,hypot,exp,sin,cos,atan2}=Math
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),mix=(a,b,u)=>a+(b-a)*u
const COMPASS=Array.from({length:16},(_,i)=>i*PI/8)
const GEARS={still:0,walk:1,run:2}
const SOON=.95                           // seconds ahead that it judges a course
const DASH=.5                            // seconds of one dodge
export const bearing=(from,to)=>atan2(to.x-from.x,to.z-from.z)
export const flat=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// Where a mech is after `time` seconds when it goes for the velocity `want`. A heavy one needs a while.
export function coast({pos,vel},{thrust=Infinity,boostThrust=thrust,brake=Infinity,walk},want,gear,time){
  const dv=want.clone().sub(vel).setY(0),speed=dv.length()
  const push=gear===2?boostThrust:vel.length()>1.15*walk?brake:thrust,late=min(time,speed/push)
  return pos.clone().addScaledVector(vel,time).setY(0).addScaledVector(dv,speed?time-late+late*late*push/speed/2:0)
}

// Weigh 16 directions at two speeds, and standing still. It keeps a course for a while, so that a
// person can read it.
export function steer(p,{at=null,pace='walk',band=[20,60],care=.5,side=0,show=1,step=false},s){
  const {f,foe,battle,match,mind}=p,{drive,mech}=f,{chassis:c}=mech,{pos}=drive,slow=drive.limp.speed
  const fast=f.heat>86?min(1,GEARS[pace]):GEARS[pace],left=at?flat(at,pos):0
  const mine=yields(f,foe,p.sway*1.4,true),theirs=yields(foe,f,.022,false),peak=max(1,...mine,...theirs)
  const value=Array.from(mine,(m,i)=>(m-care*theirs[i])/peak-.7*min(1.5,max(band[0]-i*STEP,i*STEP-band[1],0)/12))
  const contact=c.radius+foe.mech.chassis.radius
  let ideal=0
  for(let i=0;i<BANDS;i++)if(value[i]>value[ideal]+1e-6)ideal=i
  p.ideal=max(contact,ideal*STEP)
  const goal=at||((show>0&&!s.seen||s.d>p.ideal+10)&&mind.pos)
  const lane=goal&&p.paths.next(pos,goal).at,along=lane&&bearing(pos,lane)
  // One step out of cover is a burst of the thrusters that ends where it should stand.
  const skid=(drive.vel.length()**2)/2/(c.brake??Infinity),haste=step?left>skid+2.5:left>14
  const others=battle.fighters.filter(e=>e.alive&&e!==f),edge=match.ring-c.radius
  const {solids}=battle,falling=battle.falling||[]
  const judge=(way,gear)=>{
    const speed=gear===0?0:(gear===2?c.boost:c.walk)*slow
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
      if(gear===2)score-=.1+f.heat*.004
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
    for(const q of battle.fields){
      if(q.team===f.team||drive.altitude>1.2)continue
      const near=min(flat(q.at,to),hypot(q.at.x-(to.x+pos.x)/2,q.at.z-(to.z+pos.z)/2))-q.radius-c.radius*.6
      if(near<1.5)score-=.55*p.skill*min(1,(1.5-near)/2)
    }
    // A tower is coming down. Nothing else matters under it.
    for(const t of falling)if(strip(t,to.x,to.z)<c.radius+1)score-=2
    return score
  }
  if(p.detour>0){p.detour--;return}
  const settled=battle.time-p.since,now={score:p.gear<=fast?judge(p.way,p.gear)+.45*exp(-settled/1.6):-Infinity,way:p.way,gear:p.gear}
  let best=now
  const weigh=(way,gear)=>{const score=judge(way,gear)+(p.random()-.5)*mix(.2,.04,p.skill);if(score>best.score)best={score,way,gear}}
  weigh(p.way,0)
  for(const way of COMPASS)for(let gear=1;gear<=(c.boost>c.walk*1.05?fast:min(1,fast));gear++)weigh(way,gear)
  const moving=drive.vel.length(),held=(f.braceState?.level||0)>.05||!!f.swap
  p.stuck=p.gear&&f.stun<=0&&!f.open&&!held&&moving<c.walk*slow*.18?p.stuck+1:0
  if(p.stuck>9){p.stuck=0;p.detour=7;best={way:p.random()*PI*2,gear:1};p.side*=-1}
  if(best!==now){
    if(best.gear!==p.gear||abs(wrap(best.way-p.way))>.5)p.since=battle.time
    p.way=best.way;p.gear=best.gear
  }
  p.hop=!!c.jump&&moving>3&&battle.fields.some(q=>q.team!==f.team&&flat(q.at,pos)<q.radius+c.radius+2.5)
}
// Metres from a point to the ground that a falling piece will cover.
function strip({from,to,width},x,z){
  const dx=to[0]-from[0],dz=to[1]-from[1],u=clamp(((x-from[0])*dx+(z-from[1])*dz)/max(1e-6,dx*dx+dz*dz),0,1)
  return hypot(x-from[0]-dx*u,z-from[1]-dz*u)-width/2
}

// The way that something heavy flies which is about to strike here, once there was time to see it.
function danger(p){
  const {f,battle,react}=p,{pos,vel}=f.drive,size=girth(f.mech),eye=p.eye(pos)
  for(const s of battle.shots){
    if(battle.fighters[s.who].team===f.team||!big(s.spec)||s.spec.range-s.left<react*s.spec.speed||!p.sees(eye,s.at))continue
    const away=s.at.clone().sub(pos).setY(0),rush=s.vel.clone().setY(0).sub(vel)
    const t=clamp(-away.dot(rush)/max(1,rush.lengthSq()),0,1.2),miss=away.addScaledVector(rush,t).length()
    if(t>.1&&miss<size+s.spec.splash*.8+.6)return atan2(s.vel.x,s.vel.z)
  }
  for(const e of battle.fighters){
    if(!e.alive||e.team===f.team||!(e===p.foe?p.mind.seen&&p.mind.view>react:p.sees(eye,e.centre)&&battle.sees(eye,e)))continue
    for(const w of guns(e)){
      if(w.phase!=='windup'||!big(w.spec)||w.clock>.3||w.spec.windup-w.clock<react)continue
      const {at,dir}=e.drive.bore(w.spec.mounts[0]),to=f.centre.sub(at),d=to.length()
      if(d<w.spec.range&&dir.angleTo(to)*d<size*2)return atan2(to.x,to.z)
    }
  }
  return null
}
// One sharp step aside, mostly to the same side. Then it takes a few seconds to gather itself, and a
// second shot in that time will find it.
export function dodge(p){
  const {f,battle}=p,{time}=battle,{pos}=f.drive,c=f.mech.chassis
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
  if(side)p.dash={way:from-side*PI/2,until:time+DASH}
}
