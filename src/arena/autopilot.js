// A computer pilot. It watches the battle and answers with the inputs a player would give.
// Nothing here is written for one mech: range, footwork and targets all follow from the
// weapons, the chassis and the damage that the blueprint and the battle report.
import {Vector3} from 'three'
import {TIMESTEP, wrap, loft} from '../mech/drive.js'
import {cast} from '../combat/shapes.js'
import {pathsIn, clearance} from './paths.js'
import {family} from '../combat/battle.js'

const {PI,min,max,abs,hypot,exp,sqrt,sin,cos,atan2}=Math
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),mix=(a,b,u)=>a+(b-a)*u,vector=(...v)=>new Vector3(...v)
const THINK=12,LOOK=4                    // ticks between two plans, and between two looks at the triggers
const COMPASS=Array.from({length:16},(_,i)=>i*PI/8)
const STEP=4,BANDS=32                    // the range tables cover 128 m in steps of 4 m
const DODGE=.42                          // how much of its speed a target can use to slip a missile
const HOLD=1.4                           // seconds a mech keeps its course, measured over many fights
const HOT=97,SAMPLES=28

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
export const cycle=s=>s.windup+s.cooldown+(s.burst-1)*s.gap
// Seconds that a shot needs to a point d metres away and h metres up.
function flight(s,d,h=0){
  if(s.kind==='beam')return 0
  if(!s.drop)return d/s.speed
  const line=loft(vector(0,h,max(.1,d)),s)
  return d/(s.speed*line.z/line.length())
}
// How far ahead of a moving mech to aim, in seconds of its present speed, for a shot that needs t seconds.
const ahead=t=>HOLD*(1-exp(-t/HOLD))
const share=(size,error)=>clamp((size/max(size,error))**2,0,1)
// Chance that one shot lands on `foe` from d metres, for a pilot whose aim wanders by `sway`.
const CHANCE={
  shell(s,d,foe,sway){
    if(d>s.range)return 0
    const t=flight(s,d)
    return share(girth(foe)+s.splash*.4,d*(sway+s.spread)+foe.chassis.boost*.7*(t-ahead(t)))
  },
  beam:(s,d,foe,sway)=>d>s.range?0:share(girth(foe),d*(sway+s.spread)),
  missile:(s,d,foe,sway)=>d>s.range*.92||d<6?0:share(girth(foe)+s.splash*.5,d*(sway+s.spread*.3)*.4+foe.chassis.boost*DODGE*d/s.speed/(1+s.homing))
}
// Damage of one shot, and of the fire that it may leave behind.
export const punch=s=>s.damage+(s.leaves?.dps?(s.leaves.chance??1)*s.leaves.dps*min(2,s.leaves.time)*.5:0)
// Weapons that still work and that a pilot can use: guns, beams and missiles.
const guns=f=>Object.values(f.weapons).filter(w=>!w.disabled&&CHANCE[w.spec.kind])

export class Autopilot{
  // skill: 0 to 1, how steady and quick.
  constructor(match,id,{skill=.65,seed=1}={}){
    const battle=match.battle,f=battle.fighters[id]
    Object.assign(this,{match,battle,f,id,skill,seed:(seed*2654435761)>>>0})
    this.sway=mix(.12,.008,skill)
    this.tick=id*5%THINK
    this.foe=null;this.review=0;this.spot=vector();this.drift=vector();this.wobble=[0,0];this.grudge={}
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
  get kit(){return guns(this.f)}

  // Damage per second that a fighter can expect to do at each distance, as a table of BANDS.
  // `now` leaves out weapons that will not be ready again soon.
  yields(f,foe,sway,now){
    const kit=guns(f)
    const heat=kit.reduce((sum,w)=>sum+w.spec.heat/cycle(w.spec),0),rest=min(1,f.mech.cooling/max(.1,heat))
    const table=new Float64Array(BANDS)
    for(const w of kit){
      const {spec}=w,rate=punch(spec)*spec.burst/cycle(spec)*(spec.heat?rest:1)
      const soon=now?clamp(1.25-(w.clock-1)/3,.15,1):1
      for(let i=0;i<BANDS;i++)table[i]+=rate*soon*CHANCE[spec.kind](spec,i*STEP,foe.mech,sway)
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
      const rivals=this.match.pilots.filter(p=>p&&p!==this&&p.foe===e&&p.f.alive).length
      let score=(reach+.5)/sqrt(e.health+.15)/(1+d/150)*(this.sees(this.eye(this.f.drive.pos),e.centre)?1.35:1)
      score*=(1+(this.grudge[e.id]||0)/140)*(e===this.foe?1.45:1)*.55**rivals
      if(score>best){best=score;pick=e}
    }
    for(const k in this.grudge)this.grudge[k]*=.8
    if(pick!==this.foe){this.foe=pick;this.mark=null;if(pick)this.drift.copy(pick.drive.vel)}
  }
  // Which part of the target to shoot at: the core, or a limb worth more than the time it costs.
  look(){
    const {foe,f}=this,from=this.gun?f.drive.muzzle(this.gun.spec.mounts[0]).at:this.eye(f.drive.pos)
    const armed=Object.values(foe.weapons).filter(w=>!w.disabled).length
    let best=-1
    this.mark=null
    for(const v of foe.volumes){
      const zone=foe.zones[v.zone],plan=foe.mech.zones[v.zone]
      if(zone.lost&&!zone.vital)continue
      const at=v.shape==='box'?v.at:v.a.clone().lerp(v.b,.5),size=v.shape==='box'?max(v.half[0],v.half[2])*2+v.half[1]:v.r*2+v.a.distanceTo(v.b)*.5
      // The last weapon stays on: a fight should end with a knockout, not with a disarmed mech.
      const arms=plan.weapons.filter(id=>!foe.weapons[id].disabled).length
      const gain=zone.vital?1.5+(1-foe.health)*2:((arms<armed?arms*.7:0)+(plan.lost.speed?.4:.1))*this.skill
      const score=(gain/(zone.hp+50)*100*sqrt(size)+this.random()*.35)*(this.sees(from,at)?1:.12)
      if(score>best){best=score;this.mark=at.clone().sub(foe.drive.pos);this.mark.y-=foe.drive.altitude}
    }
  }
  think(){
    if(--this.review<=0||!this.foe?.alive){this.review=5;this.choose()}
    if(!this.foe){this.gear=0;return}
    // All weapons share one aim point. It belongs to the best gun, and for a moment to a lobbed
    // weapon that is ready, because that one has to aim much further ahead.
    const lob=this.tick%240<100&&this.kit.find(w=>w.spec.lob&&this.distance(this.foe)<w.spec.range&&(w.phase!=='ready'||!w.clock))
    this.gun=lob||this.kit.map(w=>[punch(w.spec)*w.spec.burst*CHANCE[w.spec.kind](w.spec,this.distance(this.foe),this.foe.mech,this.sway)/(.25+w.clock),w]).sort((a,b)=>b[0]-a[0])[0]?.[1]||null
    this.look()
    this.steerPlan()
  }
  // Weigh 16 directions at two speeds, and standing still, a second ahead.
  steerPlan(){
    const {f,foe,battle,match}=this,{drive,mech}=f,{chassis:c}=mech,{pos}=drive
    const slow=drive.limp.speed
    const mine=this.yields(f,foe,this.sway*1.4,true),theirs=this.yields(foe,f,.022,false)
    // The longer nothing happens, the bolder it gets, so two careful pilots still meet.
    this.quiet=this.touched?0:this.quiet+THINK*TIMESTEP;this.touched=false
    const patience=exp(-max(0,this.quiet-3)/5)
    const care=.525*patience*(1+.7*(1-f.health))*(f.overheated?2.2:1)
    const peak=max(1,...mine,...theirs),value=Array.from(mine,(m,i)=>(m-care*theirs[i])/peak)
    // Fight at the distance the mech was designed for, as long as it still has a weapon for it.
    const [near,far]=mech.pilot?.range||[20,60],home=mine.filter((_,i)=>i*STEP>=near-STEP/2&&i*STEP<=far+STEP/2)
    if(max(...home)>max(...mine)*.25)for(let i=0;i<BANDS;i++)value[i]-=.7*min(1,max(near-i*STEP,i*STEP-far,0)/12)
    const contact=c.radius+foe.mech.chassis.radius
    let ideal=0
    for(let i=0;i<BANDS;i++)if(value[i]>value[ideal]+1e-6)ideal=i
    this.ideal=max(contact,ideal*STEP)
    // Too far off or out of sight: walk there round the scenery instead of feeling for a gap.
    const hidden=!this.sees(this.eye(pos),foe.centre),excess=this.distance(foe)-this.ideal
    const lane=(hidden?!f.overheated&&care<1.6:excess>0)&&this.paths.next(pos,foe.drive.pos).at
    const along=lane&&atan2(lane.x-pos.x,lane.z-pos.z),urge=hidden?.45:.4*min(1,excess/16)
    const at=foe.drive.pos.clone().addScaledVector(this.drift,.7)
    const shots=battle.shots.filter(s=>battle.fighters[s.who].team!==f.team&&s.at.distanceTo(pos)<70)
    const others=battle.fighters.filter(e=>e.alive&&e!==f)
    // Guns that are winding up with this mech in their line.
    const drawn=others.flatMap(e=>e.team===f.team?[]:guns(e).filter(w=>w.phase==='windup').flatMap(w=>{
      const {at,dir}=e.drive.muzzle(w.spec.mounts[0]),to=f.centre.sub(at),d=to.length()
      return d<w.spec.range&&dir.angleTo(to)*d<girth(mech)*2?[{clock:w.clock,from:atan2(to.x,to.z)}]:[]
    }))
    const edge=match.ring-c.radius
    const range=d=>value[clamp(Math.round(d/STEP),0,BANDS-1)]-abs(d-this.ideal)*.011
    let best={score:-Infinity}
    const judge=(way,gear)=>{
      const speed=gear===0?0:(gear===2?c.boost:c.walk)*slow
      const stride=vector(sin(way),0,cos(way)).multiplyScalar(speed*(gear===1?mix(1,c.strafe,abs(sin(way-drive.yaw))):1))
      const p=pos.clone().addScaledVector(stride,.95),to=at.clone().sub(p).setY(0),d=to.length()
      let score=range(d)
      const line=this.sees(this.eye(p),foe.centre)
      score+=line?.22:(f.overheated||care>1.6?.3:-.25*(2-patience))
      if(gear)score+=.2*abs(sin(way-atan2(at.x-pos.x,at.z-pos.z)))*min(1,speed/8)*(d<this.ideal*1.6?1:.3)
      if(gear)score+=.12*cos(way-this.way)*(this.gear?1:.4)
      if(gear===2)score-=.13+(globalThis.SKETCH?.boostHeat?.55*(f.heat/100)**2:0)
      if(lane&&gear)score+=urge*cos(way-along)
      if(gear&&this.flip*sin(way-atan2(at.x-pos.x,at.z-pos.z))>0)score+=.07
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
      for(const q of drawn)score+=.5*this.skill*abs(sin(way-q.from))*min(1,speed/8)
      score+=(this.random()-.5)*mix(.3,.06,this.skill)
      if(score>best.score)best={score,way,gear}
    }
    if(this.detour>0){this.detour--;return}
    judge(0,0)
    for(const way of COMPASS)for(const gear of c.boost>c.walk*1.05?[1,2]:[1])judge(way,gear)
    const moving=drive.vel.length()
    this.stuck=this.gear&&f.stun<=0&&moving<c.walk*slow*.18?this.stuck+1:0
    if(this.stuck>9){this.stuck=0;this.detour=7;best={way:this.random()*PI*2,gear:1};this.flip*=-1}
    if(this.random()<.025)this.flip*=-1
    this.way=best.way;this.gear=best.gear
    const pool=battle.fields.some(q=>q.team!==f.team&&hypot(q.at.x-pos.x,q.at.z-pos.z)<q.radius+c.radius+2.5)
    const heavy=shots.some(s=>s.spec.damage+s.spec.splash*6>30&&s.at.distanceTo(pos)/s.vel.length()<.5&&s.vel.clone().normalize().dot(pos.clone().sub(s.at).setY(0).normalize())>.93)
    this.hop=!!c.jump&&(pool&&moving>3||(heavy||drawn.some(q=>q.clock<.25))&&this.random()<this.skill*.45||this.random()<.015)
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
    const blind=battle.veiled(pos,foe)
    if(!blind||!this.last)this.last={at:target.pos.clone(),vel:target.vel.clone(),t:0}
    else this.last.t+=dt
    this.blind=blind
    const base=blind?this.last.at.clone().addScaledVector(this.last.vel,min(.8,this.last.t)).setY(0).add(vector(0,foe.mech.height*.5,0)):vector(target.pos.x,target.altitude,target.pos.z).add(this.mark||vector(0,foe.mech.height*.5,0))
    if(blind)this.drift.multiplyScalar(1-dt*2)
    const flat=hypot(base.x-pos.x,base.z-pos.z),{gun}=this
    const lead=gun?ahead(flight(gun.spec,flat,base.y-pos.y))*(gun.spec.kind==='missile'?.4:1):0
    this.lead=lead;base.addScaledVector(this.drift,lead)
    if(target.altitude>.1)base.y=max(1,base.y+target.vy*lead*.7)
    // Sketch: aim settles on a target that stays put, and the pilot then goes for a limb.
    const K=globalThis.SKETCH
    this.settled=K?.settle?Math.max(0,Math.min(1,(this.settled||0)+(target.vel.length()<1.5?dt/1.2:-dt*2))):0
    const shake=this.sway*(1-.8*this.settled)*(1+.7*drive.boost+min(1,abs(drive.angular)*.4)+(f.stun>0?2:0))
    for(const i of [0,1])this.wobble[i]+=-this.wobble[i]*dt*2.2+shake*this.normal()*sqrt(dt*4.4)
    const across=vector(base.z-pos.z,0,pos.x-base.x).normalize()
    this.spot.copy(base).addScaledVector(across,this.wobble[0]*flat);this.spot.y=max(.4,this.spot.y+this.wobble[1]*flat*.6)

    const input={forward:0,side:0,steer:0,boost:this.gear===2,jump:this.hop,aim:this.spot.toArray(),target:foe.id}
    const bearing=atan2(this.spot.x-pos.x,this.spot.z-pos.z)
    const local=wrap(this.way-drive.yaw)
    // Face the target when a weapon can use it, or the way ahead on a long march.
    const march=this.gear&&flat>this.ideal*1.5+18&&!this.kit.some(w=>w.spec.range>flat)
    const want=march?this.way:bearing
    input.steer=clamp(wrap(want-drive.yaw)*3.4/c.turn,-1,1)
    if(this.gear){input.forward=cos(local);input.side=sin(local)}
    if(this.tick%LOOK===0)this.trigger(flat)
    return Object.assign(input,this.pull,this.support())
  }
  // Support systems. `wits` says how this pilot uses each one.
  support(){
    const {f,foe,battle,wits={}}=this,k=f.kit||{},out={}
    if(this.tick%6)return this.held||{}
    const heavyUp=Object.values(foe.weapons).some(w=>!w.disabled&&w.phase==='windup'&&w.spec.damage>=30)
    const coming=battle.shots.filter(s=>s.who===foe.id&&!s.spent&&s.at.distanceTo(f.drive.pos)/s.spec.speed<1&&s.vel.dot(f.drive.pos.clone().sub(s.at))>0)
    const threat=heavyUp||coming.some(s=>s.spec.damage>=12)
    const sight=this.sees(this.eye(f.drive.pos),foe.centre)&&!battle.veiled(foe.drive.pos,f)
    const slack=foe.overheated||foe.venting||foe.stun>0||Object.values(foe.weapons).filter(w=>!w.disabled&&w.spec.damage>=30).every(w=>w.clock>1)
    if(wits.vent==='mash')out.vent=f.heat>(f.venting?8:60)
    if(wits.vent==='good')out.vent=f.venting?f.heat>8&&!(threat&&f.heat<60):!threat&&(!sight&&f.heat>30||slack&&f.heat>45||f.heat>78)
    const cloudy=battle.clouds.some(c=>c.at.distanceTo(f.drive.pos)<11&&c.age<8)
    if(k.smoke>0&&!cloudy){
      if(wits.smoke==='mash')out.smoke=true
      if(wits.smoke==='dodge')out.smoke=threat
      if(wits.smoke==='cool')out.smoke=f.heat<40&&foe.heat>58
    }
    if(k.aps>0)out.guard=wits.aps==='on'?true:wits.aps==='good'?(k.aps>4?12:20):false
    if(k.repair>0){const gone=1-f.health
      if(wits.repair==='mash')out.mend=gone>.18
      if(wits.repair==='good')out.mend=gone>.18&&!threat&&(!sight||slack||f.health<.25)}
    return this.held=out
  }
  // Pull a trigger only when the shot is worth its heat: in range, in line and not into a wall.
  trigger(flat){
    const {f,foe}=this,pull=this.pull={primary:false,secondary:false,special:false}
    if(f.overheated||f.stun>0)return
    const ready=this.kit.filter(w=>w.phase==='ready'&&w.clock===0)
    const thrift=w=>punch(w.spec)*w.spec.burst/max(1,w.spec.heat)
    const best=max(0,...this.kit.map(thrift))
    let {heat}=f
    for(const w of ready){
      // One trigger fires every gun in its slot, so it costs the heat of them all.
      if(this.wits?.strip&&foe.kit?.plates>0&&w.spec.damage>=30&&foe.health>.1&&this.kit.some(o=>o.spec.damage<30&&o.spec.range>flat)&&(this.waited=(this.waited||0)+LOOK*TIMESTEP)<6)continue
      if(this.wits?.strip&&w.spec.damage>=30)this.waited=foe.kit?.plates>0?this.waited:0
      if(this.blind&&this.wits?.blind==='hold'&&w.spec.damage*w.spec.burst>=30&&w.spec.splash<5)continue
      const {spec}=w,more=pull[spec.slot]?0:ready.reduce((sum,o)=>sum+(o.spec.slot===spec.slot?o.spec.heat:0),0)
      if(more&&heat+more>(foe.health<.12||thrift(w)>best*.55?HOT:HOT-22))continue
      if(this.TEST[spec.kind].call(this,w,flat)){pull[spec.slot]=true;heat+=more}
    }
  }
  TEST={
    shell(w,flat){
      const {spec}=w,{f,foe,battle}=this,{at,dir}=f.drive.muzzle(spec.mounts[w.turn%spec.mounts.length])
      if(!spec.drop&&CHANCE[spec.kind](spec,flat,foe.mech,this.sway)<.12)return false
      // Follow the shot that would leave now, and see how close it passes to where the target will be.
      const out=battle.line(f,{...spec,spread:0},at,dir),pace=spec.kind==='beam'?1e4:spec.speed,reach=girth(foe.mech)*.8+spec.splash*.55
      const centre=this.spot.clone().addScaledVector(this.drift,-this.lead),last=spec.drop?flight(spec,flat,centre.y-at.y)*1.2:spec.range/pace,beat=last/SAMPLES,s=at.clone()
      let near=Infinity,when=0,path=0
      for(let i=1;i<=SAMPLES&&path<spec.range;i++){
        const t=beat*i,was=s.clone()
        s.copy(at).addScaledVector(out,pace*t);s.y-=spec.drop*t*t/2;path+=s.distanceTo(was)
        const gap=s.clone().sub(centre).addScaledVector(this.drift,-ahead(t)).length()-s.distanceTo(was)*.5
        if(gap<near){near=gap;when=t}
        if(s.y<-1)break
      }
      if(near>reach)return false
      if(spec.drop)return battle.trace(at,out.multiplyScalar(min(14,flat*.4)),spec.radius,f).t>1
      const hit=battle.trace(at,out.multiplyScalar(pace*when),spec.radius,f)
      return hit.who!==null||hit.t>1||(1-hit.t)*pace*when<spec.splash*.7
    },
    beam(w,flat){return this.TEST.shell.call(this,w,flat)},
    // Fly it in thought. Tubes may point straight up, and a missile that turns late needs the room.
    missile(w){
      const {spec}=w,{f,foe,battle}=this,{at,dir}=f.drive.muzzle(spec.mounts[w.turn%spec.mounts.length]),goal=foe.centre
      if(goal.distanceTo(at)>spec.range*.85)return false
      const beat=.05,vel=battle.line(f,{...spec,spread:0},at,dir).multiplyScalar(spec.speed),reach=girth(foe.mech)*.7+spec.splash*.5
      for(let left=spec.range;left>0;left-=spec.speed*beat){
        const want=goal.addScaledVector(this.drift,beat).clone().sub(at)
        if(want.length()<reach+spec.speed*beat*.5)return true
        const off=vel.angleTo(want),turn=min(off,spec.homing*beat)
        vel.setLength(sin(off-turn)).addScaledVector(want.normalize(),sin(turn)+1e-6).setLength(spec.speed)
        const step=vel.clone().multiplyScalar(beat),hit=battle.trace(at,step,spec.radius,f)
        if(hit.t<=1)return hit.who===foe.id
        at.add(step)
      }
      return false
    }
  }
}
