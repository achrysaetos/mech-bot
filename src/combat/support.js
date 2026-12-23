// Smoke, reactive bricks and the interceptor. A mech carries two of the three as boxes on its body.
// Their charges last until the crew re-arms them. Interface reference: src/combat/README.md
import {Vector3, MathUtils} from 'three'
import {turned, wrap} from '../mech/drive.js'
import {cast} from './shapes.js'
import {CLASS} from './classes.js'

const vector=(...v)=>new Vector3(...v),{clamp}=MathUtils,TAU=Math.PI*2
export const SYSTEMS={
  smoke:{name:'Smoke canisters',full:3,text:'Each canister hides you for nine seconds, as long as your machine runs cool.'},
  bricks:{name:'Reactive bricks',full:4,text:'Each brick blows outward and eats one big shot or one volley of rockets. Light guns knock them off.'},
  interceptor:{name:'Interceptor',full:8,text:'Shoots down rockets, missiles and shells. One round takes those that fly close together. A big salvo empties it.'},
  flush:{name:'Coolant flush',full:2,text:'Dumps half of your heat at once. Two flushes, so save them for the moment they think you are done.'},
  mines:{name:'Mine rack',full:3,text:'Drops a mine behind you. Whoever chases you round a corner finds it.'},
  sounder:{name:'Sounder',full:3,text:'Hears where they are through walls and smoke for seven seconds. Your missiles hear it too.'}
}
// Some systems have more in them in the hands of an engineer.
const fullOf=(f,id)=>f.mech.fit?.class==='engineer'?Math.ceil(SYSTEMS[id].full*CLASS.engineer.more):SYSTEMS[id].full
export const CLOUD={radius:14,life:9,form:.45,fade:2,high:5}
const THICK=7                      // metres of full smoke that hide a mech
const GLOW=55,FLASH=.5             // heat, and seconds after a shot, that show through smoke
const BIG=30,SPARK=5               // damage that makes a shot big, and that sets off a brick when it explodes
const LEAK=.15,MOST=200            // the share of it that goes on into the hull, and the most that a brick can stop
const COVER=2.4,HOLD=1             // metres around a brick that it guards, and seconds in which its blast still stops the rest of a volley
const BURST=6                      // metres around a stopped shot in which the rest of its volley goes down too
const TRACK=70,REACH=24,WIDE=9     // metres: follows a threat, fires at it, and counts a near miss as one
const SLEW=14,SERVO=44,ALIGNED=.12,BEAT=.12 // rad/s, 1/s, rad and s between two rounds
const LATE=.07,LAST=.03            // seconds it needs to settle on a new threat, and before a shot passes to hit it at all
const THIN=.25                     // seconds of its life that a cloud loses for each metre of an explosion inside it

const flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
const spent=(battle,f,s)=>{if(!s.left)battle.emit('empty',{who:f.id,system:s.id})}

export const bricksOf=mech=>Object.keys(mech.zones).filter(n=>/^brick\d+$/.test(n))
// Zones that a system stands on. A box has one, the bricks have one each.
export const zonesOf=(mech,id)=>id==='bricks'?bricksOf(mech):[id]
// Where a part hangs: the joint, and the place in its frame.
const placeOf=(mech,zone)=>{const {joint,at}=mech.hit.find(v=>v.zone===zone);return [joint,at]}
// What a shot counts as. A blueprint can say so itself with `family`.
export const family=s=>s.family||(s.kind==='missile'||s.kind==='shell'&&s.splash>0?'explosive':s.damage>=BIG?'big':'stream')
// What sets off a brick: anything that explodes, and one big shot (half of that is enough for one heavy round).
const heavy=(s,damage)=>{const kind=s&&family(s);return kind==='explosive'&&damage>=SPARK||kind==='big'&&damage>=BIG/2}
// The siege tube's rocket wears a steel nose that these small rounds bounce off.
const catchable=s=>!s.armoured&&['missile','shell'].includes(s.kind)&&!s.throws&&!s.returns&&family(s)==='explosive'

// One carried system. The zones of the fighter say whether it is still there.
class System{
  constructor(f,id,{left,on=true}={}){
    Object.assign(this,{id,name:SYSTEMS[id].name,zone:id==='bricks'?null:id,full:id==='bricks'?bricksOf(f.mech).length:fullOf(f,id),clock:0,speed:{},goal:{},jolt:0,bend:0})
    Object.defineProperty(this,'f',{value:f})
    this.rounds=left??this.full
    if(id==='interceptor')this.on=on
  }
  get lost(){return !!this.zone&&this.f.zones[this.zone].lost}
  get left(){return this.zone?this.lost?0:this.rounds:bricksOf(this.f.mech).filter(n=>!this.f.zones[n].lost).length}
}
// Put systems on a fighter: ids, or the entries of an earlier fighter with what they had left. A system that
// is on it already and is handed in again stays as it is.
export function fit(f,list){
  const {mech}=f,stays=(list||[]).filter(s=>s.f===f),chosen=(list||[]).filter(s=>s.f!==f).map(s=>typeof s==='string'?{id:s}:{id:s.id,left:s.left,lost:s.lost,on:s.on})
  for(const {id} of chosen)if(!mech.support?.fits.includes(id))throw Error(mech.id+' has no place for '+id)
  for(const id of mech.support?.fits||[])if(!stays.some(s=>s.id===id))for(const name of zonesOf(mech,id))delete f.zones[name]
  for(const {id,left,lost} of chosen)zonesOf(mech,id).forEach((name,i)=>{
    f.zones[name]=f.whole(name)
    if(lost||id==='bricks'&&i>=(left??Infinity))Object.assign(f.zones[name],{hp:0,lost:true})
  })
  f.support=(list||[]).map(s=>s.f===f?s:new System(f,s.id||s,chosen.find(c=>c.id===(s.id||s))))
  f.touch()
}
// Full charges. A box that was shot off stays off, a brick is a charge itself.
export function rearm(f){
  for(const s of f.support){
    s.rounds=s.full;s.clock=0
    if(s.id==='bricks')for(const name of bricksOf(f.mech))f.zones[name]=f.whole(name)
  }
  f.touch()
}

// ---- Smoke ----
// How dense a cloud is, from 0 to 1.
export const density=c=>Math.min(1,(c.life-c.left)/CLOUD.form,c.left/CLOUD.fade)
// Metres of full smoke on the line between two points.
export function haze(clouds,from,to){
  const way=to.clone().sub(from),length=way.length()
  let sum=0
  for(const c of clouds){
    const rel=from.clone().sub(c.at);rel.y-=CLOUD.high
    const b=length?rel.dot(way)/length:0,root=b*b-rel.lengthSq()+c.radius**2
    if(root<=0)continue
    sum+=Math.max(0,Math.min(length,-b+Math.sqrt(root))-Math.max(0,-b-Math.sqrt(root)))*density(c)
  }
  return sum
}
const eye=f=>f.middle.setY(f.drive.altitude+f.mech.height*.6)
function pop(battle,f,s){
  s.rounds--;s.clock=1;s.jolt=9
  // It leaves the last tube that is still full.
  const {drive,mech}=f,tube='canister'+s.rounds,{at:from,dir}=mech.mounts[tube]?drive.muzzle(tube):{at:eye(f),dir:vector(0,1,0)}
  const {radius,life}=CLOUD,cloud={id:++battle.count,who:f.id,at:f.drive.pos.clone().setY(0),radius,life,left:life}
  battle.clouds.push(cloud)
  battle.emit('smoke',{who:f.id,cloud:cloud.id,at:flat(cloud.at),from:flat(from),dir:flat(dir),radius,life,left:s.left})
  spent(battle,f,s)
}

// ---- Interceptor ----
// Seconds until a shot passes, or null when it will miss by far or is already on its way out.
function threat(s,f,from){
  const rel=s.at.clone().sub(from),v2=s.vel.lengthSq(),t=-rel.dot(s.vel)/v2
  return t>0&&rel.addScaledVector(s.vel,t).length()<WIDE+s.spec.splash*.5?t:null
}
// A motor that has to speed up and brake. While it stays on one threat it moves along with it, so it does
// not lag behind. Returns how far off it still is.
function servo(cues,cue,s,goal,dt,threat){
  const w=threat?SERVO:4,most=threat?SLEW:1.6,off=wrap(goal-(cues[cue]||0)),speed=s.speed[cue]||0,last=s.goal[cue]
  const pace=threat&&last?.id===threat.id?clamp(wrap(goal-last.at)/dt,-most,most):0
  s.goal[cue]={id:threat?.id,at:goal}
  s.speed[cue]=clamp(speed+(off*w*w-(speed-pace)*2*w)*dt,-most,most)
  cues[cue]=((cues[cue]||0)+s.speed[cue]*dt)%TAU
  return wrap(goal-cues[cue])
}
// Whether no wall stands between the turret and a shot. What a wall will stop is not worth a round.
const open=(battle,from,at)=>{const way=at.clone().sub(from);return !battle.solids.some(s=>cast(from,way,s,0,1)<1)}
// The launcher is knocked back by a canister and shakes itself still.
function shake(f,s,dt){
  if(!s.jolt&&!s.bend)return
  s.jolt+=(-s.bend*900-s.jolt*13)*dt;s.bend+=s.jolt*dt
  if(Math.abs(s.jolt)+Math.abs(s.bend)*30<.02)s.jolt=s.bend=0
  f.drive.cues['smoke.recoil']=s.bend
}
function guard(battle,f,s,dt){
  const {cues}=f.drive,mount=f.mech.mounts.interceptor,joint=f.mech.joints[mount.joint],{at:from,dir}=f.drive.muzzle('interceptor')
  let next=null,soon=Infinity
  if(s.on&&s.left)for(const o of battle.shots){
    if(o.spent||o.back||!catchable(o.spec)||battle.fighters[o.who].team===f.team||o.at.distanceTo(from)>TRACK)continue
    const t=threat(o,f,from)
    // What comes in faster than the turret can turn and load is lost. It goes for the one after that.
    if(t===null||t>=soon||t<s.clock+LAST)continue
    const wide=dir.angleTo(o.at.clone().sub(from))
    if((wide<ALIGNED||t>wide/SLEW+LATE)&&open(battle,from,o.at)){soon=t;next=o}
  }
  // The turret turns in the frame of whatever it stands on, and looks ahead when there is nothing to do.
  const base=f.mech.joints[joint.parent].parent,want=next?next.at.clone().sub(from).normalize():null
  if(want)turned(want,-f.drive.yaw).applyQuaternion(f.drive.joints[base].q.clone().invert())
  // It searches from side to side while it is on, and bows its head when it is off or empty.
  const live=s.on&&s.left>0,yaw=want?Math.atan2(want.x,want.z):live?.75*Math.sin(battle.time*.8+f.id*2):0,pitch=want?-Math.asin(clamp(want.y,-1,1)):live?-.12:.42
  const off=servo(cues,'guard.yaw',s,yaw,dt,next),tip=servo(cues,'guard.pitch',s,pitch,dt,next)
  cues['guard.recoil']=Math.max(0,(cues['guard.recoil']||0)-dt/.1)
  // Close to straight up, a wide turn is a small angle.
  if(!next||s.clock||Math.max(Math.abs(off)*Math.cos(pitch),Math.abs(tip))>ALIGNED||next.at.distanceTo(from)>REACH)return
  s.rounds--;s.clock=BEAT;cues['guard.recoil']=1
  // The burst takes the rest of a tight volley along.
  next.spent=true
  const also=battle.shots.filter(o=>!o.spent&&!o.back&&catchable(o.spec)&&o.who===next.who&&o.at.distanceTo(next.at)<BURST)
  for(const o of also)o.spent=true
  battle.emit('intercept',{who:f.id,by:next.who,shot:next.id,also:also.map(o=>({shot:o.id,at:flat(o.at)})),from:flat(from),at:flat(next.at),left:s.left})
  for(const o of [next,...also])battle.emit('fade',{shot:o.id,at:flat(o.at)})
  spent(battle,f,s)
}

// The rules, as a system of the battle. It adds battle.clouds, battle.glows(f) and battle.veiled(from,to).
export const support=battle=>{
  const flash=battle.fighters.map(()=>-Infinity),held=battle.fighters.map(()=>false)
  battle.clouds=[]
  // Whether a machine is hot enough to show through smoke.
  battle.glows=f=>f.heat>GLOW||f.overheated||!!f.venting||battle.time-flash[f.id]<FLASH
  // Whether smoke hides `to` from a fighter or from a point.
  battle.veiled=(from,to)=>battle.clouds.length>0&&!battle.glows(to)&&haze(battle.clouds,from.isVector3?from:eye(from),eye(to))>=THICK
  return {
    sees:(yes,from,e)=>yes&&!battle.veiled(from,e),
    fired(f,w){if(!w.spec.quiet)flash[f.id]=battle.time},
    before(dt){
      for(const f of battle.fighters){
        const {input}=f,press=input.smoke&&!held[f.id]
        held[f.id]=input.smoke
        if(f.alive)for(const s of f.support){
          s.clock=s.clock-dt>1e-6?s.clock-dt:0
          if(s.lost)continue
          if(s.id==='smoke'&&press&&s.left&&!s.clock)pop(battle,f,s)
          if(s.id==='smoke')shake(f,s,dt)
          if(s.id==='interceptor'){
            if(typeof input.guard==='boolean'&&input.guard!==s.on){s.on=input.guard;battle.emit('guard',{who:f.id,on:s.on})}
            guard(battle,f,s,dt)
          }
        }
      }
    },
    // Whatever sets a brick off is a blow on the hull behind it. Light fire only knocks the brick itself about.
    zone:(name,{who,spec,amount})=>/^brick\d+$/.test(name)&&heavy(spec,amount)?Object.values(who.zones).find(z=>z.vital).name:name,
    // A brick on the spot or next to it goes off then, and takes most of the blow with it. Its blast has a second left
    // for the rest of a volley, up to what one brick can stop.
    blow(amount,{by,who,zone,struck,spec,side,at,source}){
      const s=who.system('bricks')
      if(!s||!zone.vital||!heavy(spec,amount/(who.mech.zones[zone.name].armor[side]||1)))return amount
      s.blasts=(s.blasts??[]).filter(b=>battle.time-b.time<HOLD)
      let blast=s.blasts.find(b=>b.left>=amount*(1-LEAK)&&at.distanceTo(who.drive.locate(...b.place))<COVER)
      if(!blast){
        const far=v=>v.zone===struck?0:v.at.distanceTo(at)
        const [near]=who.volumes.filter(v=>/^brick\d+$/.test(v.zone)&&far(v)<COVER).sort((a,b)=>far(a)-far(b))
        if(!near)return amount
        Object.assign(who.zones[near.zone],{hp:0,lost:true});who.touch()
        s.blasts.push(blast={time:battle.time,place:placeOf(who.mech,near.zone),left:MOST*(who.mech.fit?.class==='engineer'?CLASS.engineer.brick:1)})
        battle.emit('brick',{who:who.id,by:by.id,...source,zone:near.zone,at:flat(near.zone===struck?at:near.at),left:s.left})
        spent(battle,who,s)
      }
      const stopped=Math.min(amount*(1-LEAK),blast.left)
      blast.left-=stopped;battle.deed(who.id,'support.bricks','stopped',stopped)
      return amount-stopped
    },
    after(dt){
      for(const c of battle.clouds){
        c.left=Math.max(0,c.left-dt)
        for(const e of battle.events)if(e.type==='impact'&&e.splash&&Math.hypot(...e.at.map((n,i)=>n-c.at.getComponent(i)))<c.radius)c.left=Math.max(0,c.left-e.splash*THIN)
      }
      battle.clouds=battle.clouds.filter(c=>c.left)
    }
  }
}
