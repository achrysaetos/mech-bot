// A rival pilot. It sees what a person in that seat would see, settles on a plan that suits its
// machine, says so, holds it for a few seconds, and answers with the inputs a player would give.
// What each mech plans is in pilots/, with what it does with its own gear (gear.js) and about yours (answers.js). What
// guns can do is in gunnery.js.
import {Vector3} from 'three'
import {TIMESTEP, wrap} from '../mech/drive.js'
import {HEAT} from '../combat/heat.js'
import {cast} from '../combat/shapes.js'
import {returns} from './crew.js'
import {clearance, pathsIn} from './paths.js'
import {corner} from './corners.js'
import {PAUSE, bearing, called, dodge, flat, guard, shields, steer} from './feet.js'
import {STEP, BANDS, CHANCE, SMALL, WORTH, ahead, bank, big, flight, guns, loaded, lobs, skips, throws, topples, tunnel, volley, worn, yields} from './gunnery.js'
import {bare, pick, spot} from './marks.js'
import {breath, flaw} from '../combat/wear.js'
import {greet, heed, prey, read} from './pilots/answers.js'
import {OWN, PRESS, SLOW, ahead as doorstep, ripe} from './pilots/gear.js'
import {WILD} from '../armory/items/overdrive/rules.js'
import {playbook} from './pilots/index.js'

const {PI,min,max,abs,hypot,exp,sqrt,sin,cos,atan2}=Math
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),mix=(a,b,u)=>a+(b-a)*u,vector=(...v)=>new Vector3(...v)
const HAND=6,WANDER=Math.sqrt(1+2.2/HAND) // how fast the hand comes after the eye, 1/s, and how much further the eye wanders so that the hand strays as far as it should
const THINK=12,LOOK=4                    // ticks between two thoughts, and between two looks at the target and the triggers
const HOT=97
const FADE=.8                            // seconds that a pilot trusts the course of a target it lost
const RUMOUR=4                           // seconds until it hears roughly where a lost target went
const GLANCE=.4                          // seconds out of sight after which it has to find the target again
const SURE=1                             // seconds that it holds on to a corner it has found, before it looks again
const BESIDE=10                          // metres from a piece of cover at which it is a step away
const BEHIND=16                          // metres from a piece of cover at which it still hides somebody
const HAUNT=14                           // metres round the place where a target went out of sight before
const CLOSE=8                            // metres to the closing ring at which it drops everything and walks in
const HOLD=.45                           // the share of a long burn that it reckons with before it pulls
const BOTH=20                            // metres at which a shotgun is worth both barrels
const STRAY=4                            // m/s that a target may stray from its course and still be on it
const COOKED=84,RUN=3                    // heat at which it ends its own overdrive, and the seconds that it wants from it
const TAP=.1                             // seconds that it holds down the button of an item

// A rack can come down inside a piece of cover, where nobody can get at it.
const buried=({solids},{at:[x,z]})=>solids.some(s=>s.rack===undefined&&clearance(s,x,z)<0)

// Is a solid too far to the side of a line to touch it? Pilots look along thousands of lines.
function aside(s,{x,z},{x:u,z:w}){
  const p=s.x-x,q=s.z-z,t=clamp((p*u+q*w)/(u*u+w*w||1),0,1),r=(s.half?hypot(s.half[0],s.half[2]):s.r)+.3
  return (p-u*t)**2+(q-w*t)**2>r*r
}

export class Autopilot{
  // skill: 0 to 1, how steady, how quick and how sharp.
  constructor(match,id,{skill=.65,seed=1}={}){
    const battle=match.battle,f=battle.fighters[id]
    Object.assign(this,{match,battle,f,id,skill,seed:(seed*2654435761)>>>0})
    this.sway=mix(.12,.008,skill);this.react=mix(.6,.2,skill);this.book=playbook(f.mech)
    this.tick=id*5%THINK;this.core=max(...Object.values(f.zones).filter(z=>z.vital).map(z=>z.max))
    this.foe=null;this.review=0;this.mind={pos:vector(),vel:vector(),den:vector(),camps:0,hid:false,yaw:0,chest:0,y:0,seen:false,view:0,lost:0,met:false,dug:false,trend:vector(),steady:0}
    this.spot=vector();this.drift=vector();this.wobble=[0,0];this.point=[0,0];this.grudge={};this.pain=0
    this.way=0;this.gear=0;this.since=this.lit=0;this.stuck=0;this.detour=0;this.hop=false;this.dash=null;this.nerve=0
    this.pull={};this.gun=null;this.lead=0
    // The part that it shoots at, when it looks for a better one, and when it last saw this one (marks.js).
    this.mark=null;this.part=null;this.eyes=this.shown=0;this.taste={}
    // What its own damage makes it do: how much of it lies open and how far it turns its hips away (feet.js), how far
    // each bent gun shoots beside the mark, as far as it has found out, and whether it lets a sick reactor rest.
    this.bared=this.cant=0;this.shields=shields(f);this.learnt={};this.rest=0
    this.plan=null;this.at=null;this.news=null;this.said=null;this.nook=null;this.left=null;this.mood={};this.orders={};this.noticed=0;this.threat=1;this.spent=0;this.heard=0;this.vent=false;this.puff=0;this.press={}
    // What it shoots at instead of the mech, where it throws a charge, and what it has said about the rival's gear.
    this.prey=this.toss=null;this.tossed=0;this.told=new Set()
    for(let i=0;i<5;i++)this.random()
    this.side=this.random()<.5?1:-1
  }
  random(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    return this.seed/4294967296
  }
  normal(){return (this.random()+this.random()+this.random()-1.5)*2}
  get kit(){return guns(this.f)}
  get paths(){return pathsIn(this.battle,this.f.mech.chassis.radius)}
  sees(from,to){
    const step=to.clone().sub(from)
    return !this.battle.solids.some(s=>!aside(s,from,step)&&cast(from,step,s,.25,1)<1)
  }
  // Seconds of fire that would open the wall between it and where it believes the target is. 0 is a free
  // line, Infinity is steel.
  wall(){
    const {f,foe,mind,battle}=this,wall=battle.barrier?.(this.eye(f.drive.pos),vector(mind.pos.x,foe.mech.height*.4,mind.pos.z))
    return wall?wall.hp/tunnel(f):0
  }
  distance(e){return flat(e.drive.pos,this.f.drive.pos)}
  charges(id){return this.f.system?.(id)?.left||0}
  // The gun that somebody else left it, and whether the hand misses its own.
  get borrowed(){const {hand}=this.f;return hand?.gun&&hand.gun.id!==hand.home?hand.gun:null}
  get armed(){const {f}=this;return !!f.hand&&!f.zones[f.mech.hand.zone].lost}
  get bare(){return this.armed&&!!this.f.hand.own&&!this.f.hand.gun&&!this.f.swap}
  eye(p,f=this.f){return vector(p.x,f.drive.altitude+f.mech.height*.7,p.z)}

  // ---- What it knows ----
  // Who to fight: whoever is quickest to bring down from here, weighed against old scores.
  choose(){
    // Nobody looks round for another one with a big gun about to go off, or with a gun half in the hand.
    if(this.foe?.alive&&(this.f.swap||this.charging))return
    const foes=this.battle.fighters.filter(e=>e.alive&&e.team!==this.f.team)
    let best=0,pick=null
    for(const e of foes){
      const d=this.distance(e),table=yields(this.f,e,this.sway*1.5)
      let reach=0
      for(let i=0;i<BANDS;i++)reach=max(reach,table[i]/(1+abs(i*STEP-d)/22))
      const rivals=this.match.pilots.filter(p=>p&&p!==this&&p.foe===e&&p.f.alive).length
      let score=(reach+.5)/sqrt(e.health+.15)/(1+d/150)*(this.sees(this.eye(this.f.drive.pos),e.centre)?1.35:1)
      score*=(1+(this.grudge[e.id]||0)/140)*(e===this.foe?1.45:1)*.55**rivals
      if(score>best){best=score;pick=e}
    }
    for(const k in this.grudge)this.grudge[k]*=.8
    if(pick===this.foe)return
    this.foe=pick;this.part=null;this.eyes=0;this.taste={};this.noticed=this.spent=0;this.threat=1;this.heard=this.battle.time
    if(!this.book.plans[this.plan?.id]?.own)this.plan=this.nook=null
    if(!pick)return
    const {mind}=this,{pos}=pick.drive
    const yaw=bearing(pos,this.f.drive.pos);Object.assign(mind,{lost:0,view:0,met:false,dug:false,camps:0,yaw,chest:yaw})
    mind.pos.copy(pos);mind.vel.set(0,0,0);this.watch(0);this.drift.copy(mind.vel)
  }
  // Follow the target by eye. Out of sight, it only guesses on from where the target was last seen.
  watch(dt){
    const {mind,foe,f,battle}=this,{pos,vel,yaw,altitude}=foe.drive
    if(this.tick%LOOK===0||!dt){
      const eye=this.eye(f.drive.pos)
      mind.seen=this.sees(eye,foe.centre)&&battle.sees(eye,foe)
    }
    if(mind.seen){
      mind.view=mind.lost>GLANCE?0:mind.view+dt
      mind.pos.copy(pos);mind.vel.copy(vel);const {x,z}=foe.fore('core');Object.assign(mind,{yaw,chest:atan2(x,z),y:altitude,lost:0,met:true,dug:foe.braceState?.level>.5})
      if(vel.distanceTo(mind.trend)>STRAY){mind.trend.copy(vel);mind.steady=0}else mind.steady+=dt
      return
    }
    if(!mind.lost){
      // Did the target step behind something, or was it me? Behind the same piece again means it fights from there.
      mind.hid=battle.solids.some(s=>clearance(s,mind.pos.x,mind.pos.z)<BEHIND)&&!battle.solids.some(s=>clearance(s,f.drive.pos.x,f.drive.pos.z)<BESIDE&&!aside(s,f.drive.pos,mind.pos.clone().sub(f.drive.pos)))
      if(mind.hid){mind.camps=flat(mind.den,mind.pos)<HAUNT?mind.camps+1:1;mind.den.copy(mind.pos)}
    }
    mind.lost+=dt;mind.y=0
    mind.pos.addScaledVector(mind.vel,dt);mind.vel.multiplyScalar(exp(-dt/FADE))
    // A machine this size is heard, more or less.
    if(mind.lost>RUMOUR)mind.pos.lerp(pos,1-exp(-dt/1.5))
  }
  // The fight in a few numbers. Every plan is judged by these.
  survey(){
    const {f,foe,mind}=this,{pos,yaw}=f.drive,d=flat(mind.pos,pos),to=bearing(pos,mind.pos)
    const weak=foe.overheated||foe.venting||foe.open||foe.stun>0||foe.swap||loaded(foe)<.35
    this.noticed=weak&&mind.seen?this.noticed+THINK*TIMESTEP:0
    // It takes a moment to notice that the target has fired its guns empty.
    const full=loaded(foe)
    if(mind.seen){
      this.spent=full<this.threat?this.spent+THINK*TIMESTEP:0
      if(full>this.threat||this.spent>=this.react){this.threat=full;this.spent=0}
    }
    const near=mind.pos.clone().sub(pos).setY(0),closing=d?f.drive.vel.clone().sub(mind.vel).dot(near)/d:0
    const heavy=this.kit.filter(w=>big(w.spec)),alpha=heavy.reduce((sum,w)=>sum+volley(w.spec),0)
    return this.s={
      d,to,soon:max(0,d-closing*1.2),                         // metres now, and in about a second
      seen:mind.seen,lost:mind.lost,met:mind.met,
      still:mind.vel.length()<2.5,steady:mind.steady,         // seconds that it has kept its course
      lame:max(0,1-(.6*foe.strain.boost+.4*foe.strain.speed)*foe.wounds.speed), // how much of its running and walking the target has lost
      dug:mind.dug,                                           // it was in its stance when last seen
      hid:mind.lost>0&&mind.hid,                              // it went behind something, and not I
      camps:flat(mind.den,mind.pos)<HAUNT*1.5?mind.camps:0,   // how often it has gone out of sight just there
      open:this.noticed>=this.react,                          // the target cannot hit back just now, and it was noticed
      behind:abs(wrap(bearing(mind.pos,pos)-mind.yaw)),  // how far round the target I am: 0 in front, PI behind
      beside:abs(wrap(to-yaw)),                               // how far off my own nose the target is
      there:this.at?flat(this.at,pos):Infinity,               // metres to the place that the plan chose
      heat:f.heat,hot:f.overheated,health:f.health,edge:f.health-foe.health,pain:this.pain,
      cool:!this.battle.glows?.(f)&&f.heat<40,                // smoke would hide it
      threat:this.threat,                                     // how much of the target's firepower is ready
      calm:this.battle.time-this.heard,                       // seconds since the target last fired
      legs:min(1,f.strain.speed*f.wounds.speed),jets:min(1,f.strain.boost*f.wounds.speed), // what its own legs and thrusters have left
      bare:this.bared,                                        // how much of its own hull lies open to the target
      ready:alpha?heavy.reduce((sum,w)=>sum+(w.phase==='ready'&&!w.clock?volley(w.spec):0),0)/alpha:0,
      ...read(this)                                           // what the target carries and has in the air, see pilots/answers.js
    }
  }
  // The rack worth walking to: what it holds, how far it is for me, and how much sooner I get there.
  rack(){
    const {f,mind,book,battle}=this,{hand}=f
    if(!this.armed)return null
    // With its own gun bent or stuck, or none at all, any other one is worth the walk.
    const own=f.weapons[hand.home],{stray,left}=own?worn(f,own):{stray:0,left:0},ruin=1-left*min(1,.02/max(.02,stray))
    let best=null
    for(const r of battle.racks||[]){
      const name=r.gun?.id??r.spare?.id,id=f.mech.hand.takes[name],at=vector(r.at[0],0,r.at[1]),d=flat(at,f.drive.pos)
      if(!id||r.phase==='called'&&id!==hand.home||r.phase==='leaving'||r.phase==='gone'||r.taker!=null&&r.taker!==f.id||hypot(...r.at)>this.match.ring-4||buried(battle,r))continue
      const worth=id===hand.home?this.bare?1:0:this.borrowed?0:(book.likes?.[f.mech.weapons[id].like]??.5)+.6*ruin
      const ahead=flat(at,mind.pos)-d,score=worth-d/160+min(.2,ahead/150)
      if(worth&&(!best||score>best.score))best={id,at,d,ahead,worth,score,own:id===hand.home}
    }
    return best
  }
  // The corner that it could fight from now, see corners.js.
  post(near,far){
    const {time}=this.battle
    if(!(time<this.nooks?.until&&this.nooks.near===near))this.nooks={near,until:time+SURE,pick:corner(this,near,far)}
    return this.nooks.pick
  }
  // The best place to stand. `rate` gets {at, d, walk, line, wall}: metres to the target and to me,
  // whether the target can be seen from there, and whether something solid covers the back.
  seek(rate){
    const {mind,f,match}=this,{pos}=f.drive,limit=this.edge-2,foe=this.eye(mind.pos,this.foe)
    let best=-Infinity,pick=null
    for(const at of this.paths.places){
      if(hypot(at.x,at.z)>limit)continue
      const pilot=this,back=at.clone().sub(mind.pos).setY(0).setLength(13),score=rate({
        at,d:flat(at,mind.pos),walk:flat(at,pos),
        // What it can see from where it stands, it knows. Elsewhere it has to guess.
        get line(){return flat(at,pos)<6?mind.seen:pilot.sees(pilot.eye(at),foe)},
        get wall(){return hypot(at.x+back.x,at.z+back.z)>match.ground.radius||!pilot.sees(at.clone().setY(3),at.clone().add(back).setY(3))}
      })+this.random()*.1
      if(score>best){best=score;pick=at}
    }
    return pick
  }

  // ---- What it wants ----
  // Hold a plan until it is done or has run its time, then take the one that suits the moment.
  decide(s){
    const {plans}=this.book,{time}=this.battle,held=this.plan&&plans[this.plan.id],age=this.plan?time-this.plan.since:0
    if(held&&this.charging)return
    const over=!held||age>this.plan.most||held.fail?.(s,this)||age>this.plan.least&&held.done?.(s,this)
    // Some things do not wait for the end of a plan.
    const alarm=Object.entries(plans).find(([id,plan])=>plan.urgent&&id!==this.plan?.id&&plan.want(s,this)>1)
    if(alarm)return this.adopt(alarm[0],s)
    if(!over&&age<this.plan.least)return
    let best=-Infinity,pick=null
    for(const [id,plan] of Object.entries(plans)){
      const fresh=id!==this.plan?.id
      // How it feels about each plan is settled once, or it would change its mind with every thought.
      const mood=this.mood[id]??=1+this.normal()*mix(.3,.06,this.skill)
      const score=plan.want(s,this)*mood*(fresh?1:over?.7:1.3)
      if(score>best){best=score;pick=id}
    }
    if(!over&&pick===this.plan.id)return
    this.adopt(pick,s)
  }
  adopt(id,s){
    const plan=this.book.plans[id],[least,most]=plan.hold,again=this.said===id
    this.at=this.nook=null
    plan.begin?.(s,this)
    // In the first moments of a round it says what it has seen on the other mech.
    const say=this.said===null&&this.foe&&greet(this)||(typeof plan.say==='function'?plan.say(s,this):plan.say)
    this.plan={id,say,since:this.battle.time,least,most:most*(1+this.normal()*.12)}
    this.said=id;this.mood={};this.eyes=0
    if(!again)this.news={plan:id,say}
  }
  // Which part of the target to shoot at, see marks.js. It looks for a better one now and then.
  look(){
    const {foe,f,battle}=this
    this.prey=this.orders.prey?prey(this,this.orders.prey):null
    if(!this.mind.seen){this.mark=null;return}
    // A beam that cuts stays where it is.
    const cutting=this.kit.some(w=>w.spec.cut&&(w.phase==='windup'||w.phase==='firing'))
    if(battle.time>=this.eyes&&!cutting||foe.zones[this.part?.zone]?.lost){
      this.part=pick(this,this.gun?f.drive.bore(this.gun.spec.mounts[0]).at:this.eye(f.drive.pos))
      this.eyes=battle.time+mix(.9,.4,this.skill)
    }
    this.mark=this.part?spot(foe,this.part).sub(foe.drive.pos):null
    if(this.mark)this.mark.y-=foe.drive.altitude
  }
  think(){
    if(--this.review<=0||!this.foe?.alive){this.review=5;this.choose()}
    if(!this.foe){this.gear=0;return}
    this.pain*=.965
    const s=this.survey()
    this.decide(s)
    this.orders=this.flee(this.brief(s))
    // All weapons share one aim point. It belongs to the best gun that the plan may use, and for a moment
    // to a lobbed weapon that is ready, because that one has to aim much further ahead.
    const may=this.kit.filter(w=>this.may(w)),kit=may.length?may:this.kit
    // It keeps its eyes there until the spot is called.
    const lob=this.kit.find(w=>w.spec.lob&&w.phase==='windup'&&!w.called)||this.tick%240<100&&kit.find(w=>w.spec.lob&&s.d<throws(w)&&w.phase==='ready'&&!w.clock)
    this.gun=lob||kit.map(w=>{const {stray,left}=worn(this.f,w);return [volley(w.spec)*left*CHANCE[w.spec.kind](w.spec,s.d,this.foe.mech,this.sway+stray)/(.25+w.clock),w]}).sort((a,b)=>b[0]-a[0])[0]?.[1]||null
    // What bounces is aimed at the place from which it gets behind the wall.
    this.bank=this.orders.blind&&!this.mind.seen&&this.gun?.spec.drop?bank(this.battle,this.f,this.gun,this.mind.pos.clone().setY(.3)):null
    this.look()
    steer(this,this.orders,s)
    this.cant=guard(this,s)
  }
  get charging(){return this.kit.some(w=>big(w.spec)&&w.phase==='windup')}
  // Metres from the middle at which it can still stand. The ring that closes in overtime takes some more.
  get edge(){
    const {match,f}=this,{closing}=match.rules
    return match.ring-f.mech.chassis.radius-(match.phase==='overtime'?CLOSE*match.ground.radius/closing:0)
  }
  // No plan is worth standing in the ring for, or on a spot where bombs are about to land.
  flee(orders){
    const {pos}=this.f.drive,{radius}=this.f.mech.chassis,burnt=this.match.phase==='overtime'&&hypot(pos.x,pos.z)>=this.match.ring-radius-CLOSE
    if(!burnt&&!(orders.pace==='still'&&called(this).some(m=>flat(m.at,pos)<m.radius+radius)))return orders
    return {...orders,at:null,pace:'run',brace:false,firm:false}
  }
  // How well its radiator still keeps up with its reactor, from 1 to about .3. A beginner finds out when it overheats.
  get cool(){const {cooling,heat}=this.f.strain;return mix(1,min(1,cooling/heat),this.skill)}
  // How hot it thinks it is. A beginner misses part of the heat, and overheats.
  get warmth(){return this.f.heat-30*(1-this.skill)**2}
  // What the plan asks of the feet and the hands right now.
  brief(s){return heed(this.book.plans[this.plan.id].orders(s,this),s,this)}

  // ---- Its hands ----
  step(){
    const {f,battle}=this,{drive,mech}=f,{chassis:c}=mech,dt=TIMESTEP
    for(const e of battle.events)if(e.type==='hit'&&e.who===f.id&&e.by!==f.id){
      this.pain+=e.damage/this.core
      this.grudge[e.by]=(this.grudge[e.by]||0)+e.damage;this.wobble[0]+=this.normal()*.004*min(4,e.damage/12)
    }else if(e.type==='fire'&&e.who===this.foe?.id)this.heard=battle.time
    else if(e.type==='fire'&&e.who===f.id)this.learn(e)
    if(this.foe)this.watch(dt)
    if(this.tick++%THINK===0)this.think()
    const {foe,mind,orders,prey}=this
    if(!foe?.alive)return {forward:0}
    if(this.tick%LOOK===0)dodge(this)
    const {pos}=drive
    // It only learns the target's speed with a delay, so a sudden turn makes it miss. Dim sensors make that longer.
    this.drift.lerp(mind.vel,1-exp(-dt*min(1,f.strain.sight)/mix(.42,.1,this.skill)))
    const marks=this.gun?.mark!==undefined,base=prey?prey.at.clone():this.bank?this.bank.clone():vector(mind.pos.x,mind.y,mind.pos.z).add(this.mark||vector(0,foe.mech.height*(mind.seen?.5:orders.through?.4:.15),0))
    const far=flat(base,pos),{gun}=this
    // What is long in the air goes all the way ahead of somebody who keeps his course.
    const time=gun&&!this.bank?flight(gun.spec,far,base.y-pos.y):0,lead=gun?.spec.lob&&mind.steady>1?time+gun.spec.windup:ahead(time)*(gun?.spec.kind==='missile'?.4:1)
    this.lead=lead;base.addScaledVector(prey?.vel??this.drift,lead)
    if(mind.y>.1&&!prey)base.y=max(1,base.y+foe.drive.vy*lead*.7)
    // The hand is steady on a target that keeps still. One that runs across the view is hard to follow.
    const track=vector(base.z-pos.z,0,pos.x-base.x).normalize().dot(mind.vel.clone().sub(drive.vel))/max(8,far)
    const shake=this.sway*(.5+min(.7,abs(track)*2.5)+.7*drive.boost+min(1,abs(drive.angular)*.4)+(f.stun>0?2:0))*sqrt(f.given?.('spread')??1)
    // Where it means to point wanders at random. The hand comes after it, or the gun would shiver with every tick.
    for(const i of [0,1]){this.wobble[i]+=-this.wobble[i]*dt*2.2+shake*this.normal()*sqrt(dt*4.4);this.point[i]+=(WANDER*this.wobble[i]-this.point[i])*dt*HAND}
    const across=vector(base.z-pos.z,0,pos.x-base.x).normalize()
    // With a bent barrel it aims beside the mark, on the other side.
    const [off,up]=this.off(gun)
    this.spot.copy(base).addScaledVector(across,(this.point[0]-off)*far);this.spot.y=marks&&!prey?.4:max(.4,this.spot.y+(this.point[1]*.6-up)*far)

    const {dash}=this,way=dash?dash.way:this.way,gear=dash?2:this.gear
    const lit=f.lit||drive.boost>=.5,affords=heat=>this.warmth+heat<100
    // A sick reactor cuts the thrusters after a while. A good pilot lets go of them just before. Then it walks for a moment,
    // and only a beginner pushes the button again at once.
    const most=breath(f)-mix(-1,.25,this.skill)
    if(f.cough||f.burn>most)this.rest=battle.time+PAUSE*min(1,1.6*this.skill)
    const input={forward:0,side:0,steer:0,boost:gear===2&&battle.time>this.rest&&(lit||affords(HEAT.boost)),jump:this.hop&&affords(HEAT.jump),aim:this.spot.toArray(),target:mind.seen?foe.id:null}
    const turn=orders.face==='way'&&gear&&!dash?this.way:bearing(pos,this.spot)+(dash?0:this.cant)
    input.steer=clamp(wrap(turn-drive.yaw)*3.4/c.turn,-1,1)
    if(gear){const local=wrap(way-drive.yaw);input.forward=cos(local);input.side=sin(local)}
    // A charge flies to where it aims, and for that moment the guns are quiet.
    if(orders.toss&&this.tossed!==this.plan.since&&this.charges('charges')){this.tossed=this.plan.since;this.toss={at:doorstep(this),until:battle.time+TAP}}
    if(this.toss&&battle.time>this.toss.until)this.toss=null
    if(this.toss){input.aim=this.toss.at.toArray();this.pull={}}
    else if(this.tick%LOOK===0)this.trigger(far)
    return Object.assign(input,this.pull,this.levers(orders,dash))
  }
  // Where this gun throws its shots, to the left and up, as far as the pilot has found out.
  off(gun){return this.learnt[gun?.id]??[0,0]}
  // It sees where its own shots go, and learns that a barrel is bent. Never quite to the end.
  learn({weapon,mount}){
    const {f,skill,learnt}=this,{spec}=f.weapons[weapon],{bend}=flaw(f,spec,mount)
    if(!bend){delete learnt[weapon];return}
    if(!this.mind.seen)return
    const now=this.off({id:weapon}),part=mix(.05,.35,skill)/sqrt(spec.burst)
    learnt[weapon]=now.map((n,i)=>n+(bend[i]*mix(.4,.9,skill)-n)*part)
  }
  // Everything that is neither a foot nor a trigger: the stance, the vents, the gear it wears, and a gun from a rack.
  levers({brace=false,smoke=false,swap=false,blind=false,through=false},dash){
    const {f,battle,mind,plan}=this
    // Open vents are an invitation, so it opens them where nobody is looking. Whoever comes after it finds
    // them open for a moment.
    // A beginner thinks of it late.
    const alone=this.vent?!mind.seen||mind.view<this.react*2:mind.lost>GLANCE
    // On overdrive nothing else cools it, so it stops shooting and opens them just before the reactor trips.
    const cooked=f.system?.('overdrive')?.on&&this.warmth>COOKED
    this.vent=!f.overheated&&(cooked||!blind&&!through&&f.heat>(this.vent?4:mix(60,22,this.skill)*mix(.5,1,this.cool))&&alone)
    // One press for each plan.
    const veil=smoke&&this.puff!==plan.since&&this.charges('smoke')
    if(veil)this.puff=plan.since
    const press={}
    for(const s of f.support){
      const {rest=TAP,when=s.item.pilot}=PRESS[s.id]??{}
      if(s.trigger&&s.left!==0&&(this.press[s.id]??-rest)+rest<battle.time&&(s.id==='smoke'&&veil||when?.(this,s)))this.press[s.id]=battle.time+TAP
      if(battle.time<this.press[s.id])press[s.trigger]=true
    }
    return {...press,brace:!!brace&&!dash,vent:this.vent,swap:!!swap&&!f.swap&&!!battle.offer?.(f)}
  }
  // Does its plan let it fire this gun? What the book lists as `called` is only for a plan that says so on the radio.
  // A gun that wants a plan of its own waits for that.
  may(w){const {fire,call,own}=this.orders;return (call||!this.book.called?.(w))&&(own||!OWN.includes(w.spec.item)&&(!SLOW.includes(w.spec.item)||ripe(this.s)))&&(!fire||fire(w,this))}
  // Pull a trigger only for a gun that the plan allows and a shot that is worth its heat. The guns that
  // the plan is about come first: the others leave enough room for them.
  trigger(far){
    const {f,foe,battle,mind,prey}=this,{main=null,heat:most=75,blind=false,reckless=false,through=false}=this.orders
    // One that no longer gets rid of its heat keeps more of it free.
    // On overdrive they leave it enough for the first seconds.
    const wild=f.system?.('overdrive')?.on?COOKED-WILD.heat*max(0,RUN-(battle.time-(this.press.overdrive??0))):Infinity
    const cap=min(wild,most*mix(.6,1,this.cool))
    const pull=this.pull={}
    // The winch pulls for as long as the button is down.
    const cable=(battle.cables??[]).find(c=>c.who===f.id&&c.phase!=='home')
    if(cable&&f.weapons[cable.weapon])pull[f.weapons[cable.weapon].spec.slot]=true
    if(f.overheated||this.vent||f.stun>0||!prey&&!blind&&!through&&(!mind.seen||mind.view<this.react))return
    const {kit}=this,ready=kit.filter(w=>w.phase==='ready'&&w.clock===0&&!skips(f,w))
    // Rockets go off one row at a time, unless the whole salvo is what its plan announced. A shotgun fires both barrels
    // at whoever stands right in front of it.
    const call=!!this.orders.call,whole=w=>call||!!w.spec.pellets&&far<BOTH&&!topples(f,[w]),price=w=>{const {heat,row,burst,cut}=w.spec;return row&&!whole(w)?heat*(cut?HOLD:row/burst):heat}
    for(const w of kit)if(w.spec.row&&w.phase==='firing'&&whole(w)&&this.may(w))pull[w.spec.slot]=true
    // A beam that is held bites deeper all the time, for as long as it stays on the part that lies bare. It burns plate
    // only while no big gun is there to open that.
    const beam=w=>w.spec.cut&&w.spec.row,opens=w=>big(w.spec)&&w.spec.kind==='shell'&&!lobs(w.spec)&&w.phase==='ready'&&w.clock<1
    const open=!prey&&(bare(this,this.eye(f.drive.pos))||!kit.some(opens))
    for(const w of kit)if(beam(w)&&w.phase!=='ready'&&open&&this.warmth<HOT-6)pull[w.spec.slot]=true
    const thrift=w=>volley(w.spec)/max(1,w.spec.heat),best=max(0,...kit.map(thrift))
    const saved=main?max(0,...kit.map(w=>main(w,this)&&w.clock<1&&w.phase==='ready'?price(w):0)):0
    const aim={spot:this.spot,drift:prey?.vel??this.drift,lead:this.lead,sway:this.sway+(f.spread||0),flat:far,goal:prey?.at??(mind.seen?foe.centre:this.bank?mind.pos:this.spot),through,banked:!!this.bank},target=prey?{id:null,mech:SMALL}:foe
    let heat=this.warmth
    for(const w of main?ready.sort((a,b)=>main(b,this)-main(a,this)):ready){
      // One trigger fires every gun in its slot, so it costs the heat of them all.
      const {spec}=w,group=ready.filter(o=>o.spec.slot===spec.slot),more=pull[spec.slot]?0:group.reduce((sum,o)=>sum+price(o),0)
      // While it looks at the floor for the mortar, the other guns wait.
      if(!this.may(w)||beam(w)&&!open||!prey&&w!==this.gun&&this.gun?.mark!==undefined||!prey&&!mind.seen&&!through&&spec.splash<3||prey&&spec.kind==='missile'||!(reckless&&main?.(w,this))&&topples(f,group,!group.some(whole)))continue
      const top=foe.health<.12?HOT:main?main(w,this)?cap:cap-saved:thrift(w)>best*.55?cap:cap-22
      // A cold machine may always fire.
      if(more&&heat>8&&heat+more>top)continue
      if(WORTH[spec.kind](battle,f,target,w,{...aim,off:this.off(w)})){pull[spec.slot]=true;heat+=more}
    }
  }

  // ---- Between the rounds ----
  // Which of these jobs its crew should do in the break. crew.js describes the jobs and `seen`.
  // Whatever its plans depend on comes first. For the rest it takes the advice of the chief.
  job(jobs,seen){
    const {f}=this,arms=Object.values(f.mech.hands).filter(Boolean).map(h=>[h.zone,h.home])
    // The gun in the hand and the hand itself come back in one job, which may bear either name.
    const wanted=(this.book.needs||[]).flatMap(zone=>arms.find(arm=>arm.includes(zone))??zone).find(zone=>jobs.some(j=>j.zone===zone)&&returns(f,zone))
    return wanted?jobs.find(j=>j.zone===wanted):seen.chief
  }
  // It stands in its corner again, everybody has moved, and so has the cover.
  regroup(){
    this.foe=this.plan=this.nook=this.nooks=this.left=this.said=this.dash=this.mark=this.at=this.prey=this.toss=null;this.vent=this.hop=false;this.pull={}
    this.part=null;this.gear=this.stuck=this.detour=this.nerve=this.pain=this.noticed=this.review=0
    this.drift.set(0,0,0)
  }
}
