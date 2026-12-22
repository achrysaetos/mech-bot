// A computer pilot. It watches the battle and answers with the inputs a player would give.
// Nothing here is written for one mech: range, footwork and targets all follow from the
// weapons, the chassis and the damage that the blueprint and the battle report.
import {Vector3} from 'three'
import {TIMESTEP, wrap, loft} from '../mech/drive.js'
import {cast} from '../combat/shapes.js'
import {pathsIn, clearance} from './paths.js'

const {PI,min,max,abs,hypot,exp,sqrt,sin,cos,atan2}=Math
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),mix=(a,b,u)=>a+(b-a)*u,vector=(...v)=>new Vector3(...v)
const THINK=12,LOOK=4                    // ticks between two plans, and between two looks at the triggers
const COMPASS=Array.from({length:16},(_,i)=>i*PI/8)
const STEP=4,BANDS=32                    // the range tables cover 128 m in steps of 4 m
const DODGE=.42                          // how much of its speed a target can use to slip a shot
const HOT=97,LOB=28

// Radius of a mech as a shooter sees it, from its hit volumes.
const girths=new WeakMap()
function girth(mech){
  if(!girths.has(mech)){
    let face=0
    for(const v of mech.hit)face+=v.shape==='box'?4*v.half[1]*(v.half[0]+v.half[2])/2:2*v.r*(hypot(...v.a.map((n,i)=>n-v.b[i]))+v.r*1.6)
    girths.set(mech,sqrt(face*.62/PI))
  }
  return girths.get(mech)
}
// Sideways and vertical limits of a mount: its own bearing plus every joint that can aim it.
function arcOf(mech,mount){
  if(!mount)return {bearing:0,left:0,right:0,ahead:0}
  const m=mech.mounts[mount],arc={bearing:atan2(m.dir[0],m.dir[2]),left:0,right:0,ahead:m.at[2]}
  for(let j=mech.joints[m.joint];j;j=mech.joints[j.parent])if(j.aim){arc.left+=j.aim.yaw[1];arc.right-=j.aim.yaw[0]}
  return arc
}
const leapTime=(s,mech)=>2*s.leap/mech.chassis.gravity
const cycle=s=>s.cooldown+(s.burst-1)*s.gap+(s.windup||0)+(s.kind==='melee'?s.active+s.recover:0)
// Seconds that a shot needs to a point d metres away and h metres up.
function flight(s,d,h=0){
  if(s.kind==='beam')return 0
  if(!s.drop)return d/s.speed
  const line=loft(vector(0,h,max(.1,d)),s)
  return d/(s.speed*line.z/line.length())
}
const share=(size,error)=>clamp((size/max(size,error))**2,0,1)
// Chance that one shot lands on `foe` from d metres, for a pilot whose aim wanders by `sway`.
const CHANCE={
  shell:(s,d,foe,sway)=>d>s.range?0:share(girth(foe)+s.splash*.4,d*(sway+s.spread)+foe.chassis.walk*DODGE*flight(s,d)),
  beam:(s,d,foe,sway)=>d>s.range?0:share(girth(foe),d*(sway+s.spread)),
  missile:(s,d,foe,sway)=>d>s.range*.92||d<6?0:share(girth(foe)+s.splash*.5,d*(sway+s.spread*.3)*.4+foe.chassis.boost*DODGE*d/s.speed/(1+s.homing)),
  melee:(s,d,foe,sway,arc,own)=>d<strikeRange(s,arc,own,foe)?.85:0,
  slam:(s,d,foe,sway,arc,own)=>d<s.splash*.6+foe.chassis.radius+own.chassis.boost*leapTime(s,own)*.8?.5:0,
  mine:(s,d)=>d<s.trigger+18?.22:0,
  ram:(s,d,foe,sway,arc,own)=>d<own.chassis.radius+foe.chassis.radius+4?.6:0
}
// How much of a kit works at arm's length. Such a mech has to walk through fire to use it.
function appetite(table){
  const near=max(...table.slice(0,3)),far=max(...table.slice(6))
  return near/max(.1,near+far)
}
const strikeRange=(s,arc,own,foe)=>max(own.chassis.radius+foe.chassis.radius+.6,max(0,arc.ahead)+s.reach+foe.chassis.radius*.45)
const punch=(s,own)=>s.kind==='ram'?s.damage*max(1,own.chassis.boost*.85-s.min):s.damage+(s.leaves?.dps?s.leaves.dps*min(2,s.leaves.time)*.5:0)

export class Autopilot{
  // skill: 0 to 1, how steady and quick. nerve: 0 to 1, how little it minds being shot at.
  constructor(match,id,{skill=.7,nerve=.6,seed=1}={}){
    const battle=match.battle,f=battle.fighters[id]
    Object.assign(this,{match,battle,f,id,skill,nerve,seed:(seed*2654435761)>>>0})
    this.sway=mix(.045,.008,skill)
    this.arcs=Object.fromEntries(Object.values(f.mech.weapons).map(w=>[w.id,arcOf(f.mech,w.mounts[0])]))
    this.tick=id*5%THINK
    this.foe=null;this.spot=vector();this.drift=vector();this.wobble=[0,0];this.grudge={}
    this.way=0;this.gear=0;this.flip=this.random()<.5?1:-1;this.stuck=0;this.detour=0;this.quiet=0;this.hop=false
    this.pull={};this.gun=null;this.lead=0;this.mark=null
    for(let i=0;i<5;i++)this.random()
    this.paths=pathsIn(match.ground,battle.solids,f.mech.chassis.radius)
  }
  random(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    return this.seed/4294967296
  }
  normal(){return (this.random()+this.random()+this.random()-1.5)*2}
  // Without a weapon that can fire: too hot, or resting on the ground after a flight.
  get spent(){
    const {f}=this
    return f.overheated||f.drive.holds||!!f.mech.chassis.flight&&f.drive.fuel<.08
  }
  get leap(){return Object.values(this.f.weapons).find(w=>w.spec.kind==='slam'&&(w.phase==='windup'||w.phase==='active'))}
  get kit(){return Object.values(this.f.weapons).filter(w=>!w.disabled)}

  // Damage per second that a fighter can expect to do at each distance, as a table of BANDS.
  // `now` leaves out weapons that will not be ready again soon.
  yields(f,foe,sway,now){
    const kit=Object.values(f.weapons).filter(w=>!w.disabled),arcs=f===this.f?this.arcs:null
    const heat=kit.reduce((sum,w)=>sum+w.spec.heat/cycle(w.spec),0),rest=min(1,f.mech.cooling/max(.1,heat))
    const table=new Float64Array(BANDS)
    for(const w of kit){
      const {spec}=w,arc=arcs?.[w.id]||arcOf(f.mech,spec.mounts[0]),rate=punch(spec,f.mech)*spec.burst/cycle(spec)*(spec.heat?rest:1)
      const soon=now?clamp(1.25-(w.clock-1)/3,.15,1):1
      for(let i=0;i<BANDS;i++)table[i]+=rate*soon*CHANCE[spec.kind](spec,i*STEP,foe.mech,sway,arc,f.mech)
    }
    return table
  }
  sees(from,to){
    const step=to.clone().sub(from)
    return !this.battle.solids.some(s=>cast(from,step,s,.25,1)<1)
  }
  distance(e){return hypot(e.drive.pos.x-this.f.drive.pos.x,e.drive.pos.z-this.f.drive.pos.z)}
  eye(p,f=this.f){return vector(p.x,f.drive.altitude+f.mech.height*.7,p.z)}

  // Who to fight: whoever is quickest to bring down from here, weighed against old scores.
  choose(){
    const foes=this.battle.fighters.filter(e=>e.alive&&e.team!==this.f.team)
    let best=0,pick=null
    for(const e of foes){
      const d=this.distance(e),table=this.yields(this.f,e,this.sway*1.5)
      let reach=0
      for(let i=0;i<BANDS;i++)reach=max(reach,table[i]/(1+abs(i*STEP-d)/22))
      const core=Object.values(e.zones).find(z=>z.vital)
      const rivals=this.match.pilots.filter(p=>p&&p!==this&&p.foe===e&&p.f.alive).length
      let score=(reach+.5)/sqrt(core.hp+60)/(1+d/60)*(this.sees(this.eye(this.f.drive.pos),e.centre)?1.35:1)
      score*=(1+(this.grudge[e.id]||0)/140)*(e===this.foe?1.45:1)*.72**rivals
      if(score>best){best=score;pick=e}
    }
    for(const k in this.grudge)this.grudge[k]*=.8
    if(pick!==this.foe){this.foe=pick;this.mark=null;if(pick)this.drift.copy(pick.drive.vel)}
  }
  // Which part of the target to shoot at: the core, or a limb worth more than the time it costs.
  look(){
    const {foe,f}=this,from=this.gun?f.drive.muzzle(this.gun.spec.mounts[0]).at:this.eye(f.drive.pos)
    let best=-1
    this.mark=null
    for(const v of foe.volumes){
      const zone=foe.zones[v.zone],plan=foe.mech.zones[v.zone]
      if(zone.lost&&!zone.vital)continue
      const at=v.shape==='box'?v.at:v.a.clone().lerp(v.b,.5),size=v.shape==='box'?max(v.half[0],v.half[2])*2+v.half[1]:v.r*2+v.a.distanceTo(v.b)*.5
      const gain=zone.vital?1.5+(1-foe.health)*2:(plan.weapons.length*.7+(plan.lost.speed?.4:.1))*this.skill
      const score=(gain/(zone.hp+50)*100*sqrt(size)+this.random()*.35)*(this.sees(from,at)?1:.12)*(v===this.last?1.2:1)
      if(score>best){best=score;this.mark=at.clone().sub(foe.drive.pos);this.mark.y-=foe.drive.altitude;this.seen=score>.2}
    }
  }
  // A ram only works with a run-up. Go where the way to the target is free, line up, run
  // through it, drive on and turn round far away.
  //   line -> run -> clear -> line
  charge(ram){
    const {f,foe}=this,{drive,mech}=f,{chassis:c}=mech,{pos}=drive,run=this.run??={phase:'line',time:0}
    const at=foe.drive.pos.clone().addScaledVector(this.drift,min(1.2,this.distance(foe)/c.boost)),d=hypot(at.x-pos.x,at.z-pos.z),way=atan2(at.x-pos.x,at.z-pos.z)
    const runway=max(20,c.boost*1.15),off=abs(wrap(way-drive.yaw)),free=d<runway*2.4&&this.clear(pos,at)
    const swap=phase=>{run.phase=phase;run.time=0;run.from=null}
    run.time+=THINK*TIMESTEP
    if(run.phase==='line'){
      const ready=free&&(d>runway*.6||run.time>6)
      if(ready)run.from=null
      else if(!run.from||!this.clear(run.from,at)||run.time>8)run.from=this.standoff(at,runway)
      if(ready&&ram.clock<.4)if(off<.3)swap('run');else{Object.assign(this,{gear:0,back:false,line:true});return true}
    }else if(run.phase==='run'&&(ram.clock>.4||run.time>4.5||off>1.4))swap('clear')
    else if(run.phase==='clear'&&(d>runway||run.time>1.4))swap('line')
    if(run.phase==='run'){Object.assign(this,{way,gear:2,back:false,line:true});return true}
    return false
  }
  clear(a,b){return this.f.drive.altitude>14||this.paths.open(a,b)}
  // The nearest place with a free run-up to `at`.
  standoff(at,runway){
    const {pos}=this.f.drive,edge=this.match.ring-this.f.mech.chassis.radius-3
    let best=null,least=Infinity
    for(const way of COMPASS)for(const r of [runway*.8,runway*1.3]){
      const p=vector(at.x+sin(way)*r,0,at.z+cos(way)*r)
      if(p.length()>edge||!this.paths.open(p,at)||this.battle.solids.some(s=>clearance(s,p.x,p.z)<this.paths.radius+1))continue
      // The far side of the target costs extra, because the target is in the way.
      const length=this.paths.next(pos,p).length+(1-cos(way-atan2(pos.x-at.x,pos.z-at.z)))*9
      if(length<least){least=length;best=p}
    }
    return best
  }
  think(){
    const {f,battle}=this,{drive,mech}=f
    if(--this.review<=0||!this.review||!this.foe?.alive){this.review=5;this.choose()}
    if(!this.foe){this.gear=0;return}
    this.gun=this.kit.filter(w=>!['mine','ram','melee','slam'].includes(w.spec.kind))
      .map(w=>[punch(w.spec,mech)*w.spec.burst*CHANCE[w.spec.kind](w.spec,this.distance(this.foe),this.foe.mech,this.sway)/(.25+w.clock),w])
      .sort((a,b)=>b[0]-a[0])[0]?.[1]||null
    this.look()
    const ram=this.kit.find(w=>w.spec.kind==='ram')
    if(this.leap)this.pounce(this.leap)
    else if(!ram||f.stun>0||!this.charge(ram))this.steerPlan(ram)
  }
  // Land on the target: fly to where it will be when the leap comes down.
  pounce(w){
    const {drive}=this.f,left=w.clock+(w.phase==='windup'?leapTime(w.spec,this.f.mech):0)
    const to=this.foe.drive.pos.clone().addScaledVector(this.drift,left*.7).sub(drive.pos).setY(0)
    Object.assign(this,{way:atan2(to.x,to.z),gear:to.length()<2?0:2,back:false,line:true})
  }
  // Weigh 16 directions at two speeds, and standing still, a second ahead.
  steerPlan(ram){
    const {f,foe,battle,match}=this,{drive,mech}=f,{chassis:c}=mech,{pos}=drive
    const slow=drive.limp.speed*(f.slow?.factor??1)
    const mine=this.yields(f,foe,this.sway*1.4,true),theirs=this.yields(foe,f,.022,false)
    // The longer nothing happens, the bolder it gets, so two careful pilots still meet.
    this.quiet=this.touched?0:this.quiet+THINK*TIMESTEP;this.touched=false
    const patience=exp(-max(0,this.quiet-3)/5)
    const care=(1.3-this.nerve)*(1.25-appetite(this.yields(f,foe,this.sway*1.4)))*patience*(1+.7*(1-f.health))*(this.spent?2.2:1)
    const peak=max(1,...mine,...theirs),value=Array.from(mine,(m,i)=>(m-care*theirs[i])/peak)
    // Fight at the distance the mech was designed for, as long as it still has a weapon for it.
    const [near,far]=mech.pilot?.range||[0,Infinity],home=mine.filter((_,i)=>i*STEP>=near-STEP/2&&i*STEP<=far+STEP/2)
    if(max(...home)>max(...mine)*.25)for(let i=0;i<BANDS;i++)value[i]-=.7*min(1,max(near-i*STEP,i*STEP-far,0)/12)
    const contact=c.cruise?0:c.radius+foe.mech.chassis.radius
    let ideal=0
    for(let i=0;i<BANDS;i++)if(value[i]>value[ideal]+1e-6)ideal=i
    this.ideal=max(contact,ideal*STEP)
    // Between two runs it wants room, and it keeps rolling the way it was going.
    if(ram)this.ideal=max(20,c.boost*1.3)
    const rolling=ram&&this.run.phase==='clear'
    // Where to go: the start of a run-up, or nearer to a target that is too far off or out of sight.
    const hidden=!this.sees(this.eye(pos),foe.centre),excess=this.distance(foe)-this.ideal
    const goal=ram?!rolling&&this.run.from:(hidden?!this.spent&&care<1.6:excess>0)&&foe.drive.pos
    const lane=goal&&this.distance({drive:{pos:goal}})>4?drive.altitude<14?this.paths.next(pos,goal).at:goal:null
    const along=lane&&atan2(lane.x-pos.x,lane.z-pos.z),urge=ram?.8:hidden?.45:.4*min(1,excess/16)
    const at=foe.drive.pos.clone().addScaledVector(this.drift,.7)
    const shots=battle.shots.filter(s=>battle.fighters[s.who].team!==f.team&&s.at.distanceTo(pos)<70)
    const others=battle.fighters.filter(e=>e.alive&&e!==f)
    for(const e of others)for(const w of Object.values(e.weapons))if(e.team!==f.team&&w.spec.kind==='ram'&&!w.disabled&&w.clock<.3&&e.drive.boost>.5)
      shots.push({at:e.drive.pos.clone(),vel:e.drive.vel.clone(),spec:{splash:e.mech.chassis.radius,damage:30}})
    const bearing=this.arcs[(this.gun||this.kit[0])?.id]
    const free=c.strafe>.25,edge=match.ring-c.radius
    const range=d=>value[clamp(Math.round(d/STEP),0,BANDS-1)]-abs(d-this.ideal)*.011
    let best={score:-Infinity}
    const judge=(way,gear)=>{
      const speed=gear===0?0:(gear===2?c.boost:c.walk)*slow
      const dir=vector(sin(way),0,cos(way))
      let run=.95,back=false
      if(!free&&gear){
        // A hull that cannot sidestep has to come round first, or back away.
        const off=abs(wrap(way-drive.yaw));back=off>1.95
        run=max(.12,run-(back?PI-off:off)/max(.3,c.turn*drive.limp.turn)*.8)
      }
      const stride=dir.clone().multiplyScalar(speed*(free&&gear===1?mix(1,c.strafe,abs(sin(way-drive.yaw))):1))
      const p=pos.clone().addScaledVector(stride,run),to=at.clone().sub(p).setY(0),d=to.length()
      let score=range(d)
      const line=this.sees(this.eye(p),foe.centre)
      score+=line?.22:(this.spent||care>1.6?.3:-.25*(2-patience))
      if(gear)score+=.2*abs(sin(way-atan2(at.x-pos.x,at.z-pos.z)))*min(1,speed/8)*(d<this.ideal*1.6?1:.3)
      if(gear)score+=.12*cos(way-this.way)*(this.gear?1:.4)
      if(gear===2)score-=rolling||ram&&lane?-.1:.13
      if(rolling&&gear)score+=.5*cos(way-drive.yaw)
      if(lane&&gear)score+=urge*cos(way-along)
      if(gear&&this.flip*sin(way-atan2(at.x-pos.x,at.z-pos.z))>0)score+=.07
      if(!free&&bearing&&gear){
        const hull=back?way+PI:way,aim=wrap(atan2(to.x,to.z)-hull-bearing.bearing)
        score-=.35*min(1,max(0,aim-bearing.left,-aim-bearing.right)/1.2)
      }
      const out=p.length()-edge+3
      if(out>0)score-=.25*out+(p.length()>pos.length()?.3:0)
      if(gear)for(const s of battle.solids){
        if(drive.altitude>=s.height)continue
        for(const k of [.45,1]){
          const gap=clearance(s,mix(pos.x,p.x,k),mix(pos.z,p.z,k))-c.radius
          if(gap<1.2)score-=.5*min(1.4,(1.2-gap)/1.6)*(k<1?1.3:.8)
        }
      }
      for(const e of others){
        if(e===foe&&this.ideal<contact+4)continue
        const gap=hypot(e.drive.pos.x-p.x,e.drive.pos.z-p.z)-c.radius-e.mech.chassis.radius
        if(gap<3)score-=.12*(3-gap)/3*(e===foe?1:2)
      }
      for(const q of battle.fields){
        if(q.team===f.team||drive.altitude>1.2)continue
        const near=min(hypot(q.at.x-p.x,q.at.z-p.z),hypot(q.at.x-(p.x+pos.x)/2,q.at.z-(p.z+pos.z)/2))-q.radius-c.radius*.6
        if(near<1.5)score-=.55*this.skill*min(1,(1.5-near)/2)
      }
      for(const s of shots){
        // Where the shot passes, seen from a mech that moves this way.
        const away=s.at.clone().sub(pos).setY(0),rush=s.vel.clone().setY(0).sub(stride)
        const t=clamp(-away.dot(rush)/max(1,rush.lengthSq()),0,1.6),miss=away.addScaledVector(rush,t).length()
        const reach=girth(mech)+s.spec.splash*.8+.8
        if(t>.08&&miss<reach)score-=.55*this.skill*min(1,s.spec.damage/45)*(1-miss/reach*.6)
      }
      score+=(this.random()-.5)*mix(.3,.06,this.skill)
      if(score>best.score)best={score,way,gear,back,line}
    }
    if(this.detour>0){this.detour--;return}
    judge(0,0)
    for(const way of COMPASS)for(const gear of c.boost>c.walk*1.05?[1,2]:[1])judge(way,gear)
    const moving=drive.vel.length()
    this.stuck=this.gear&&f.stun<=0&&moving<c.walk*slow*.18?this.stuck+1:0
    if(this.stuck>9){this.stuck=0;this.detour=7;best={way:this.random()*PI*2,gear:1,back:false};this.flip*=-1}
    if(this.random()<.025)this.flip*=-1
    Object.assign(this,{way:best.way,gear:best.gear,back:best.back,line:best.line})
    const pool=battle.fields.some(q=>q.team!==f.team&&hypot(q.at.x-pos.x,q.at.z-pos.z)<q.radius+c.radius+2.5)
    const heavy=shots.some(s=>s.spec.damage+s.spec.splash*6>30&&s.at.distanceTo(pos)/s.vel.length()<.5&&s.vel.clone().normalize().dot(pos.clone().sub(s.at).setY(0).normalize())>.93)
    this.hop=c.cruise?this.random()<.3||this.distance(foe)<contact+7:!!c.jump&&(pool&&moving>3||heavy&&this.random()<this.skill*.45||this.random()<.006)
  }
  step(){
    const {f,battle}=this,{drive,mech}=f,{chassis:c}=mech,dt=TIMESTEP
    for(const e of battle.events)if(e.type==='hit'&&(e.who===f.id||e.by===f.id)){
      this.touched=true
      if(e.who===f.id&&e.by!==f.id){this.grudge[e.by]=(this.grudge[e.by]||0)+e.damage;this.wobble[0]+=this.normal()*.004*min(4,e.damage/12)}
    }
    if(this.tick++%THINK===0)this.think()
    const {foe}=this
    if(!foe?.alive)return {forward:0}
    const {pos}=drive,target=foe.drive
    // It only learns the target's speed with a delay, so a sudden turn makes it miss.
    this.drift.lerp(target.vel,1-exp(-dt/mix(.42,.1,this.skill)))
    const base=vector(target.pos.x,target.altitude,target.pos.z).add(this.mark||vector(0,foe.mech.height*.5,0))
    const flat=hypot(base.x-pos.x,base.z-pos.z),{gun}=this
    const lead=gun?flight(gun.spec,flat,base.y-pos.y)*(gun.spec.kind==='missile'?.4:1):0
    this.lead=lead;base.addScaledVector(this.drift,lead)
    if(target.altitude>.1&&!foe.mech.chassis.cruise)base.y=max(1,base.y+target.vy*lead*.7)
    const shake=this.sway*(1+.7*drive.boost+min(1,abs(drive.angular)*.4)+(f.stun>0?2:0))
    for(const i of [0,1])this.wobble[i]+=-this.wobble[i]*dt*2.2+shake*this.normal()*sqrt(dt*4.4)
    const across=vector(base.z-pos.z,0,pos.x-base.x).normalize()
    this.spot.copy(base).addScaledVector(across,this.wobble[0]*flat);this.spot.y=max(.4,this.spot.y+this.wobble[1]*flat*.6)

    const input={forward:0,side:0,steer:0,boost:this.gear===2,jump:this.hop,aim:this.spot.toArray(),target:foe.id}
    const arc=this.arcs[(gun||this.kit[0])?.id],bearing=atan2(this.spot.x-pos.x,this.spot.z-pos.z)
    const local=wrap(this.way-drive.yaw),free=c.strafe>.25
    // Face the target when a weapon can use it, or the way ahead on a long march.
    const march=this.gear&&flat>this.ideal*1.5+18&&!this.kit.some(w=>w.spec.range>flat)
    let want
    if(free||!this.gear)want=march?this.way:bearing-(arc?.bearing||0)
    else want=this.back?this.way+PI:this.way
    input.steer=clamp(wrap(want-drive.yaw)*3.4/c.turn,-1,1)
    if(this.gear){
      if(free){input.forward=cos(local);input.side=sin(local)}
      else input.forward=(this.back?-1:1)*max(.2,cos(this.back?wrap(local+PI):local))
    }
    if(this.tick%LOOK===0)this.trigger(flat)
    return Object.assign(input,this.pull)
  }
  // Pull a trigger only when the shot is worth its heat: in range, in line and not into a wall.
  trigger(flat){
    const {f,foe,battle}=this,{drive,mech}=f,pull=this.pull={primary:false,secondary:false,special:false}
    if(this.spent||f.stun>0)return
    const ready=this.kit.filter(w=>w.phase==='ready'&&w.clock===0&&w.spec.kind!=='ram')
    const thrift=w=>punch(w.spec,mech)*w.spec.burst/max(1,w.spec.heat)
    const best=max(0,...this.kit.map(thrift))
    for(const w of ready){
      const {spec}=w,limit=foe.health<.12||thrift(w)>best*.55?HOT:HOT-22
      if(f.heat+spec.heat>limit&&spec.heat>0)continue
      if(this.TEST[spec.kind].call(this,w,flat))pull[spec.slot]=true
    }
  }
  TEST={
    shell(w,flat){
      const {spec}=w,{f,foe,battle}=this,{at,dir}=f.drive.muzzle(spec.mounts[w.turn%spec.mounts.length])
      if(CHANCE[spec.kind](spec,flat,foe.mech,this.sway)<.12)return false
      // Follow the shot that would leave now, and see how close it passes to where the target will be.
      const out=battle.line(f,{...spec,spread:0},at,dir),pace=spec.kind==='beam'?1e4:spec.speed,reach=girth(foe.mech)*.8+spec.splash*.55
      const centre=this.spot.clone().addScaledVector(this.drift,-this.lead),last=spec.drop?flight(spec,flat,centre.y-at.y)*1.2:spec.range/pace,beat=last/LOB,s=at.clone()
      let near=Infinity,when=0,path=0
      for(let i=1;i<=LOB&&path<spec.range;i++){
        const t=beat*i,was=s.clone()
        s.copy(at).addScaledVector(out,pace*t);s.y-=spec.drop*t*t/2;path+=s.distanceTo(was)
        const gap=s.clone().sub(centre).addScaledVector(this.drift,-t).length()-s.distanceTo(was)*.5
        if(gap<near){near=gap;when=t}
        if(s.y<-1)break
      }
      if(near>reach)return false
      if(spec.drop)return battle.trace(at,out.multiplyScalar(min(14,flat*.4)),spec.radius,f).t>1
      const hit=battle.trace(at,out.multiplyScalar(pace*when),spec.radius,f)
      return hit.who!==null||hit.t>1||(1-hit.t)*pace*when<spec.splash*.7
    },
    beam(w,flat){return this.TEST.shell.call(this,w,flat)},
    missile(w,flat){
      const {spec}=w,{at,dir}=this.f.drive.muzzle(spec.mounts[0]),want=this.foe.centre.sub(at),d=want.length()
      if(d>spec.range*.85||d<9)return false
      return abs(wrap(atan2(want.x,want.z)-atan2(dir.x,dir.z)))<.35+spec.homing*.22&&(this.sees(at,this.foe.centre)||this.random()<.004)
    },
    melee(w,flat){
      const {spec}=w,{drive,mech}=this.f,arc=this.arcs[w.id],t=spec.windup+spec.active*.4
      const to=this.foe.drive.pos.clone().sub(drive.pos).setY(0),d=to.length(),closing=drive.vel.clone().sub(this.drift).dot(to)/max(1,d)
      const off=abs(wrap(atan2(to.x,to.z)-drive.yaw-arc.bearing))
      return max(mech.chassis.radius+this.foe.mech.chassis.radius,d-closing*t)<strikeRange(spec,arc,mech,this.foe.mech)&&off<.6+arc.left&&abs(this.foe.drive.altitude-drive.altitude)<mech.height*.6
    },
    slam(w,flat){
      const {spec}=w,{f,foe}=this,{drive,mech}=f,air=leapTime(spec,mech),to=foe.drive.pos.clone().addScaledVector(this.drift,(spec.windup+air)*.7)
      return hypot(to.x-drive.pos.x,to.z-drive.pos.z)<mech.chassis.boost*drive.limp.speed*air*.85+spec.splash*.35&&foe.drive.altitude<spec.splash*.5&&this.clear(drive.pos,to)
    },
    mine(w,flat){
      const {pos}=this.f.drive
      return flat<w.spec.trigger+24&&!this.battle.fields.some(q=>q.who===this.id&&q.kind==='mine'&&hypot(q.at.x-pos.x,q.at.z-pos.z)<q.radius+3)
    }
  }
}
