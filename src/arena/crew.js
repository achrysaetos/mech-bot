// The break between two rounds. Each mech stands in its corner, and its crew does one job on it.
// The healthier mech's crew starts first, so the one that is hurt more sees that job and answers it.
// No browser. It runs inside the match: same seed and same choices, same break.
//   waits   the other crew has not started yet
//   picks   the pilot chooses. After a while the crew takes the best job itself
//   works   the job is being done
//   done    the mech is ready for the next round
import {cycle, punch} from './autopilot.js'
import {family} from '../combat/support.js'

export const BREAK={
  length:20,           // seconds
  first:7.5,second:12.5,     // when the first and the second crew stop waiting for their pilot
  think:2.6,           // how long a computer pilot looks before it chooses
  work:5,              // how long a job takes
  share:.6,            // of its armour, that a patched part comes back with
  broken:.35,          // a part below this share of its armour can be patched too, before it is lost
  last:3               // the countdown at the end
}
// Bricks and support boxes are replaced by re-arming or refitting, not by welding.
const gear=(f,zone)=>/^brick\d+$/.test(zone)||!!f.support.some(s=>s.id===zone)
const worn=(f,z)=>{
  if(z.vital||gear(f,z.name))return false
  const {hand,mech}=f,bad=z.lost||z.hp<z.max*BREAK.broken
  if(!mech.hand?.guns[z.name])return bad
  // An empty hand gets its own gun back. Nobody has spares for the guns of the crane.
  return z.name===hand.home&&(hand.gun?hand.gun.id===z.name&&bad:!f.zones[mech.hand.zone].lost)
}
const fire=w=>punch(w)*w.burst/cycle(w)

// Every job that would change something on this mech:
//   {id, kind:'patch', zone}   {id, kind:'rearm'}   {id, kind:'refit', drop, take}
export function jobsFor(f){
  const parts=Object.values(f.zones).filter(z=>worn(f,z))
  const jobs=parts.sort((a,b)=>b.lost-a.lost||worth(f,b.name)-worth(f,a.name)).map(z=>({id:'patch:'+z.name,kind:'patch',zone:z.name}))
  if(f.support.some(s=>s.left<s.full&&!s.lost))jobs.push({id:'rearm',kind:'rearm'})
  if(f.spare)for(const s of f.support)jobs.push({id:'refit:'+s.id,kind:'refit',drop:s.id,take:f.spare})
  return jobs
}
// The guns it can fight with: an arm counts with the one it holds, or its own while it is empty.
const guns=f=>{
  const {hand,mech}=f,mine=hand&&(hand.gun?.id??hand.home)
  return Object.values(mech.weapons).filter(w=>!mech.hand?.guns[w.id]||w.id===mine)
}
// How much a mech misses a part, from 0 to 1: its share of the guns, or what a leg does for it.
function worth(f,zone){
  const {weapons,lost}=f.mech.zones[zone],own=guns(f),all=own.reduce((sum,w)=>sum+fire(w),0)||1,arm=zone===f.mech.hand?.zone
  const share=own.filter(w=>weapons.includes(w.id)||arm&&f.mech.hand.guns[w.id]).reduce((sum,w)=>sum+fire(w),0)/all
  return Math.min(1,.12+share*1.3+(lost.speed?.4:0))
}
// What each system is good against, as a share of the damage that a round brought.
const ANSWERS={
  interceptor:s=>family(s)==='explosive',
  bricks:s=>family(s)==='big',
  smoke:s=>family(s)==='stream'
}
// The job that the chief of the crew would take, or null if none of them is worth it. `seen` is what Ledger.seen() returns. A pilot gets it
// with two more fields: `chief`, this advice, and `answer`, the job that the other crew is doing already.
export function advise(f,jobs,seen){
  const total=Object.values(seen.taken).reduce((a,b)=>a+b,0)||1,against=id=>Object.entries(seen.taken).reduce((sum,[w,n])=>sum+(ANSWERS[id](seen.rival.weapons[w].spec)?n:0),0)/total
  const rate={
    patch:({zone})=>worth(f,zone)*(f.zones[zone].lost?1:.45),
    rearm:()=>f.support.reduce((sum,s)=>sum+(1-s.left/s.full)*(.2+.4*against(s.id)),0),
    refit:({drop,take})=>{const old=f.support.find(s=>s.id===drop);return .2+.7*against(take)-(.2+.7*against(drop))*(old.lost?0:.3+.7*old.left/old.full)}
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
  tell(c,stage){
    const {kind,id,...job}=c.job
    this.match.battle.emit('crew',{who:c.who,stage,job:kind,...job,at:this.match.battle.fighters[c.who].drive.pos.toArray()})
  }
  // Without a job the mech goes on as it is.
  start(c,job){
    c.job=job;this.enter(c,job?'works':'done')
    if(job)this.tell(c,'start')
  }
  finish(c){
    const {battle}=this.match,f=battle.fighters[c.who],{kind,zone,drop,take}=c.job
    if(kind==='patch'){
      f.mend(zone,BREAK.share)
      // The gun on that arm may lie in a rack by now. The crew has another one like it.
      if(/^arm/.test(zone)||f.mech.zones[zone].weapons.includes(f.hand?.home))battle.rearm?.(f)
    }else kind==='rearm'?f.rearm():f.refit(drop,take)
    this.enter(c,'done');this.tell(c,'done')
  }
  step(dt){
    this.time+=dt
    const [lead]=this.order
    for(const c of this.order){
      const pilot=this.match.pilots[c.who]
      if(c.phase==='waits'&&(c===lead||lead.phase==='works'||lead.phase==='done'))this.enter(c,c.jobs.length?'picks':'done')
      if(c.phase==='picks'&&(this.time>=this.deadline(c)||pilot&&this.time>=c.since+BREAK.think))
        this.start(c,pilot?.job(c.jobs,{...this.match.ledger.seen(c.who),chief:c.chief,answer:c===lead?null:lead.job})??c.chief)
      if(c.phase==='works'&&this.time>=c.since+BREAK.work)this.finish(c)
    }
  }
}
