// The break between two rounds. Each mech stands in its corner, and its crew does one job on it.
// The healthier mech's crew starts first, so the one that is hurt more sees that job and answers it.
// No browser. It runs inside the match: same seed and same choices, same break.
//   waits   the other crew has not started yet
//   picks   the pilot chooses. After a while the crew takes the best job itself
//   works   the job is being done
//   done    the mech is ready for the next round
import {cycle, punch} from './gunnery.js'
import {zonesOf} from '../combat/support.js'

export const BREAK={
  length:20,           // seconds
  first:7.5,second:12.5,     // when the first and the second crew stop waiting for their pilot
  think:2.6,           // how long a computer pilot looks before it chooses
  work:5,              // how long a job takes
  broken:.5,           // a part below this share of its health can be patched before it is lost
  last:3               // the countdown at the end
}
// What the crew cannot weld: gear that is loaded, and any gun but the mech's own. The frame of the core stays as it
// is too, but the armour on it and the machinery inside can be changed.
// The gun of the other hand needs the arm that holds it.
// Bricks and plates over the hull come back with the gear, all together, and so do the drones.
const geared=(f,name)=>!!f.mech.zones[name].over||f.support.some(s=>zonesOf(f.mech,s.id).includes(name))
// What went with a limb that broke off, and comes back with it, such as the belt of a gun.
const tied=(f,zone)=>f.zones[zone].lost?Object.values(f.mech.zones).filter(z=>z.on===zone&&f.zones[z.name].lost&&!geared(f,z.name)).map(z=>z.name):[]
const adrift=(f,{on})=>!!on&&f.zones[on].lost&&f.mech.zones[on].sheds
export const sealed=(f,{name})=>geared(f,name)||adrift(f,f.mech.zones[name])||name===f.mech.other?.home&&f.zones[f.mech.other.zone].lost||!!f.hand&&name in f.mech.hand.guns&&!hangs(f,name)
const low=z=>!z.vital&&z.hp<z.max*BREAK.broken
const FAILING=2            // the stage of machinery from which on a crew looks after it, see combat/wear.js
// What is wrong with a part, the worst first: {work}, the machinery that is failing, {side}, the side that lies open,
// or {} for one that is badly shot up or gone.
function causeOf(f,z){
  if(gone(f,z.name))return {}
  const [work]=f.inside(z.name).filter(w=>w.stage>=FAILING).sort((a,b)=>b.wear*need(f,b)-a.wear*need(f,a))
  if(work)return {work:work.id}
  const side=!low(z)&&z.plate&&['front','side','rear','top'].find(s=>z.whole[s]&&!z.plate[s])
  return side?{side}:{}
}
// Its own gun can be patched while the arm holds it, and hung back on an empty one. An arm that needs a patch itself brings it along.
const hangs=(f,zone)=>{
  const arm=f.zones[f.mech.hand.zone],{gun}=f.hand
  return zone===f.hand.home&&!arm.lost&&(gun?gun.id===zone:!low(arm))
}
// The hand has lost its own gun.
const bare=f=>!!f.hand?.home&&!f.hand.gun
const empty=(f,zone)=>bare(f)&&zone===f.mech.hand.zone
// The gun that went with the other arm.
const along=(f,zone)=>{const {other}=f.mech;return other?.home&&zone===other.zone&&f.zones[other.home].lost?other.home:null}
// The guns that work again when this zone does. An empty arm gets its own gun back.
export const gunsOf=(f,zone)=>empty(f,zone)?[f.hand.home]:along(f,zone)?[along(f,zone)]:f.mech.zones[zone].weapons
// All that is hung on again when this zone is patched.
export const comes=(f,zone)=>[...new Set([zone,...empty(f,zone)||bare(f)&&zone===f.hand.home?[f.hand.home]:[],...along(f,zone)?[along(f,zone)]:[],...tied(f,zone)])]
// Off the mech altogether: shot away, or a gun of its own that it does not hold any more.
export const gone=(f,zone)=>f.zones[zone].lost||zone===f.hand?.home&&!f.hand.gun
// A patch brings something back that does not work now.
export const returns=(f,zone)=>gone(f,zone)||empty(f,zone)
const fire=w=>punch(w)*w.burst/cycle(w)
// The gun in its hand and the share of its counted shots that is left, or null if it needs none.
const spent=f=>{
  const gun=f.hand?.gun,full=gun?.full
  return full&&gun.shots<full?{gun:gun.id,left:gun.shots/full}:null
}

// Every job that would change something on this mech:
//   {id, kind:'patch', zone, cause}   {id, kind:'rearm', load}
export function jobsFor(f){
  const jobs=Object.values(f.zones).filter(z=>!sealed(f,z)).map(z=>({id:'patch:'+z.name,kind:'patch',zone:z.name,cause:causeOf(f,z)}))
    .filter(({zone,cause})=>gone(f,zone)||low(f.zones[zone])||cause.work||cause.side)
    .sort((a,b)=>returns(f,b.zone)-returns(f,a.zone)||gain(f,b.zone)-gain(f,a.zone))
  // `load` is the gun from the crane that gets its shots back too, or null.
  if(f.support.some(s=>s.left<s.full&&!s.lost)||spent(f))jobs.push({id:'rearm',kind:'rearm',load:spent(f)?.gun??null})
  return jobs
}
// The share of its fire that comes from these guns.
function share(f,ids){
  const all=Object.values(f.weapons).reduce((sum,w)=>w.held===false&&w.id!==f.hand.home?sum:sum+fire(w.spec),0)||1
  return ids.reduce((sum,id)=>sum+fire(f.mech.weapons[id]),0)/all
}
// How much a mech misses a part that is gone, from 0 to 1: its share of the guns, or what a leg does for it.
const worth=(f,zone)=>Math.min(1,.3+share(f,gunsOf(f,zone))*1.1+(f.mech.zones[zone].lost.speed<1?.35:0))
// How much it misses each piece of machinery once that is dead.
const NEED={hip:.35,knee:.5,ankle:.2,shoulder:.35,elbow:.3,motor:.3,reactor:.6,cooling:.55,thruster:.6,gyro:.35,optics:.3}
const need=(f,{spec})=>spec.weapons?.15+.6*share(f,spec.weapons):NEED[spec.kind]*spec.load
const HOLE=.12             // what an open side is worth, and twice that on the core
// What a patch gives back.
function gain(f,zone){
  if(returns(f,zone))return worth(f,zone)
  const z=f.zones[zone],holes=z.plate?Object.keys(z.plate).filter(s=>z.whole[s]&&!z.plate[s]).length:0
  // A part that is only worn is never missed more than one that is gone, except for the core.
  return Math.min(z.vital?1:worth(f,zone),(low(z)?.45*worth(f,zone):0)+f.inside(zone).reduce((sum,w)=>sum+need(f,w)*(f.strain.k[w.id]??0),0)+holes*HOLE*(z.vital?2:1))
}
// The job that the chief of the crew would take, or null if none of them is worth it. `seen` is what Ledger.seen() returns. A pilot gets it
// with two more fields: `chief`, this advice, and `answer`, the job that the other crew is doing already.
export function advise(f,jobs,seen){
  const total=Object.values(seen.taken).reduce((a,b)=>a+b,0)||1,guns=seen.rival.weapons
  // What an item is good against, as a share of the damage that the round brought. A tower or a slab that came down
  // did damage as well, and nothing answers those.
  const against=({answers})=>Object.entries(seen.taken).reduce((sum,[w,n])=>sum+(guns[w]&&answers?.(guns[w].spec)?n:0),0)/total
  const rate={
    patch:({zone})=>gain(f,zone),
    // It fills nothing that was shot off.
    rearm:()=>(1-(spent(f)?.left??1))*.5+f.support.reduce((sum,s)=>sum+(s.lost||!s.full?0:(1-s.left/s.full)*(.1+.3*against(s.item))),0)
  }
  return jobs.map(job=>[rate[job.kind](job),job]).filter(([value])=>value>.05).sort((a,b)=>b[0]-a[0])[0]?.[1]??null
}

export class Crew{
  constructor(match){
    const {battle:{fighters}}=match,whole=f=>Object.values(f.zones).reduce((sum,z)=>sum+z.hp/z.max,0)
    this.match=match;this.time=0
    const order=[...fighters].sort((a,b)=>b.health-a.health||whole(b)-whole(a))
    this.corners=fighters.map(f=>({who:f.id,turn:order.indexOf(f),phase:'waits',since:0,job:null,ready:!!match.pilots[f.id],jobs:jobsFor(f)}))
    for(const c of this.corners)c.chief=advise(fighters[c.who],c.jobs,match.ledger.seen(c.who))
    this.order=order.map(f=>this.corners[f.id])
  }
  // The pilot's choice. It counts only while that crew is waiting for it.
  choose(who,id){
    const c=this.corners[who],job=c?.jobs.find(j=>j.id===id)
    if(!job||c.phase!=='picks')return false
    this.start(c,job)
    return true
  }
  // The pilot does not want to wait. A crew without a job yet takes the one that its chief recommends.
  hurry(who){
    const c=this.corners[who]
    if(c.phase==='picks')this.start(c,c.chief)
    c.ready=true
  }
  get settled(){return this.corners.every(c=>c.phase==='done')}
  // How far the work is, from 0 to 1.
  progress(c){return c.phase==='done'?1:c.phase==='works'?Math.min(1,(this.time-c.since)/BREAK.work):0}
  // When a crew that is waiting for its pilot starts by itself.
  deadline(c){return c.turn?BREAK.second:BREAK.first}
  enter(c,phase){c.phase=phase;c.since=this.time}
  // `back` are the zones that came back as new, the guns and what hangs on the part among them.
  tell(c,stage,extra){
    const {kind,id,...job}=c.job
    this.match.battle.emit('crew',{who:c.who,stage,job:kind,...job,...extra,at:this.match.battle.fighters[c.who].drive.pos.toArray()})
  }
  // Without a job the mech goes on as it is. A pilot can choose between two ticks, when nobody would hear the event, so the next step tells it.
  start(c,job){
    c.job=job;this.enter(c,job?'works':'done')
    c.news=!!job
  }
  finish(c){
    const {battle}=this.match,f=battle.fighters[c.who],{kind,zone,load}=c.job
    let back
    if(kind==='patch'){
      const home=f.hand?.home,empty=bare(f)&&(zone===home||zone===f.mech.hand.zone)
      back=comes(f,zone)
      if(f.zones[zone].vital)f.restore(zone)
      else for(const z of back)if(!(empty&&z===home))f.mend(z,1)
      if(empty){
        // Its own gun, if the crane took that along, or else a new one.
        if(battle.rehang(f))f.mend(home,1);else battle.rearm(f)
      }
    }else{
      f.rearm()
      if(load)battle.reload(f)
    }
    this.enter(c,'done');this.tell(c,'done',back&&{back})
  }
  step(dt){
    this.time+=dt
    const [lead]=this.order
    for(const c of this.order){
      const pilot=this.match.pilots[c.who]
      if(c.phase==='waits'&&(c===lead||lead.phase==='works'||lead.phase==='done'))this.enter(c,c.jobs.length?'picks':'done')
      if(c.phase==='picks'&&(this.time>=this.deadline(c)||pilot&&this.time>=c.since+BREAK.think))
        this.start(c,pilot?.job(c.jobs,{...this.match.ledger.seen(c.who),chief:c.chief,answer:c===lead?null:lead.job})??c.chief)
      if(c.news){c.news=false;this.tell(c,'start')}
      if(c.phase==='works'&&this.time>=c.since+BREAK.work)this.finish(c)
    }
  }
}
