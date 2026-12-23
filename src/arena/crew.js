// The break between two rounds. Each mech stands in its corner, and its crew does one job on it.
// The healthier mech's crew starts first, so the one that is hurt more sees that job and answers it.
// No browser. It runs inside the match: same seed and same choices, same break.
//   waits   the other crew has not started yet
//   picks   the pilot chooses. After a while the crew takes the best job itself
//   works   the job is being done
//   done    the mech is ready for the next round
import {cycle, punch} from './gunnery.js'
import {family} from '../combat/support.js'
import {classOf} from '../combat/classes.js'

export const BREAK={
  length:20,           // seconds
  first:7.5,second:12.5,     // when the first and the second crew stop waiting for their pilot
  think:2.6,           // how long a computer pilot looks before it chooses
  work:5,              // how long a job takes
  broken:.5,           // a part below this share of its armour can be patched too, before it is lost
  last:3               // the countdown at the end
}
// What the crew cannot weld: the core, support boxes and bricks, and any gun but the mech's own.
const sealed=(f,{name,vital})=>vital||/^brick\d+$/.test(name)||f.support.some(s=>s.id===name)||!!f.hand&&name in f.mech.hand.guns&&!hangs(f,name)
const low=z=>z.hp<z.max*BREAK.broken
// Its own gun can be patched while the arm holds it, and hung back on an empty one. An arm that needs a patch itself brings it along.
const hangs=(f,zone)=>{
  const arm=f.zones[f.mech.hand.zone],{gun}=f.hand
  return zone===f.hand.home&&!arm.lost&&(gun?gun.id===zone:!low(arm))
}
const empty=(f,zone)=>!!f.hand&&zone===f.mech.hand.zone&&!f.hand.gun
// The guns that work again when this zone does. An empty right arm gets its own gun back.
export const gunsOf=(f,zone)=>empty(f,zone)?[f.hand.home]:f.mech.zones[zone].weapons
// Off the mech altogether: shot away, or a gun of its own that it does not hold any more.
export const gone=(f,zone)=>f.zones[zone].lost||zone===f.hand?.home&&!f.hand.gun
// A patch brings something back that does not work now.
export const returns=(f,zone)=>gone(f,zone)||empty(f,zone)
const fire=w=>punch(w)*w.burst/cycle(w)
// The gun in its hand and the share of its counted shots that is left, or null if it needs none.
const spent=f=>{
  const gun=f.hand?.gun,full=gun&&f.mech.hand.guns[gun.id].shots
  return full&&gun.shots<full?{gun:gun.id,left:gun.shots/full}:null
}

// Every job that would change something on this mech:
//   {id, kind:'patch', zone}   {id, kind:'rearm', load}   {id, kind:'refit', drop, take}
export function jobsFor(f){
  const parts=Object.values(f.zones).filter(z=>!sealed(f,z)&&(gone(f,z.name)||low(z)))
  const jobs=parts.sort((a,b)=>returns(f,b.name)-returns(f,a.name)||worth(f,b.name)-worth(f,a.name)).map(z=>({id:'patch:'+z.name,kind:'patch',zone:z.name}))
  // `load` is the gun from the crane that gets its shots back too, or null.
  if(f.support.some(s=>s.left<s.full&&!s.lost)||spent(f))jobs.push({id:'rearm',kind:'rearm',load:spent(f)?.gun??null})
  if(f.spare)for(const s of f.support)jobs.push({id:'refit:'+s.id,kind:'refit',drop:s.id,take:f.spare})
  return jobs
}
// How much a mech misses a part, from 0 to 1: its share of the guns, or what a leg does for it.
function worth(f,zone){
  const {lost}=f.mech.zones[zone],all=Object.values(f.weapons).reduce((sum,w)=>w.held===false&&w.id!==f.hand.home?sum:sum+fire(w.spec),0)||1
  const guns=gunsOf(f,zone).reduce((sum,id)=>sum+fire(f.mech.weapons[id]),0)/all
  return Math.min(1,.3+guns*1.1+(lost.speed?.35:0))
}
// What each system is good against, as a share of the damage that a round brought.
const ANSWERS={
  interceptor:s=>family(s)==='explosive',
  bricks:s=>family(s)!=='stream',
  smoke:s=>family(s)==='stream'
}
// The job that the chief of the crew would take, or null if none of them is worth it. `seen` is what Ledger.seen() returns. A pilot gets it
// with two more fields: `chief`, this advice, and `answer`, the job that the other crew is doing already.
export function advise(f,jobs,seen){
  const total=Object.values(seen.taken).reduce((a,b)=>a+b,0)||1,guns=seen.rival.weapons
  // A tower or a slab that came down did damage as well, and no system answers those.
  const against=id=>Object.entries(seen.taken).reduce((sum,[w,n])=>sum+(guns[w]&&ANSWERS[id]?.(guns[w].spec)?n:0),0)/total
  const rate={
    patch:({zone})=>worth(f,zone)*(returns(f,zone)?1:.45),
    // It fills nothing that was shot off.
    rearm:()=>(1-(spent(f)?.left??1))*.5+f.support.reduce((sum,s)=>sum+(s.lost?0:(1-s.left/s.full)*(.1+.3*against(s.id))),0),
    refit:({drop,take})=>{const old=f.support.find(s=>s.id===drop);return .1+.45*against(take)-(.1+.45*against(drop))*(old.lost?0:.3+.7*old.left/old.full)}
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
  // `gun` is the id of its own gun, if that came back with the part.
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
    const f=this.match.battle.fighters[c.who],gun=this.do(f,c.job)
    // The crew of an engineer has done a second job by then: whatever the chief thinks is worth most now.
    const also=classOf(f)==='engineer'?advise(f,jobsFor(f).filter(j=>j.kind!=='refit'),this.match.ledger.seen(c.who)):null
    if(also){this.do(f,also);c.also=also}
    this.enter(c,'done');this.tell(c,'done',{...gun&&{gun},...also&&{also}})
  }
  // One job on one mech. Returns the id of its own gun, if that came back.
  do(f,{kind,zone,drop,take,load}){
    const {battle}=this.match
    let gun=null
    if(kind==='patch'){
      const home=f.hand?.home,empty=f.hand&&!f.hand.gun
      if(!(empty&&zone===home))f.mend(zone,1)
      if(empty&&(zone===home||zone===f.mech.hand.zone)){
        gun=home
        // Its own gun, if the crane took that along, or else a new one.
        if(battle.rehang(f))f.mend(home,1);else battle.rearm(f)
      }
    }else if(kind==='rearm'){
      f.rearm()
      if(load)battle.reload(f)
    }else f.refit(drop,take)
    return gun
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
