// What is one job of the crew worth? Two computer pilots come out of a break with 60% of their core. One of
// them has lost its right arm and all charges, and its crew does one job. Then they fight it out.
//   node tools/crew-lab.mjs [jobs] [times]     as in: node tools/crew-lab.mjs patch,rearm,core 3
// Jobs: patch (the arm), rearm, smoke, bricks or interceptor (the mech wears it, and only that is full), and core (15% more
// of the core, to compare with). Every pair of mechs does each job with the same seed, and does nothing with it
// too, so only the job differs. A fight takes about 15 seconds on one core.
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {mechIds, loadMech} from './mechs.mjs'

const [list='patch,rearm,core',times=2]=process.argv.slice(2),CAP=120*420
const SYSTEMS={smoke:'hip',bricks:'armor',interceptor:'hip'},share=f=>f.zones.core.hp/f.zones.core.max

function play(mechs,seed,job){
  const slot=SYSTEMS[job],loadout=slot&&{...mechs[0].loadout,[slot]:job}
  if(slot&&!mechs[0].wear(loadout).items.some(row=>row.id===job))return null
  const match=new Match({entries:mechs.map((mech,i)=>({mech,loadout:i?undefined:loadout})),seed,rules:{rounds:{duel:[.5,Infinity]}}}),{battle}=match,[f,foe]=battle.fighters
  while(match.phase!=='break')match.step()
  const arm=f.mech.hands.R?.zone??'armR',lose=zone=>battle.damage(foe,f,zone,1e5,'lab',f.centre,f.centre.clone().set(0,0,-1))
  for(const {zones:{core}} of [f,foe])core.hp=core.max*.6
  lose(arm)
  if(job!=='rearm')for(const s of f.support)if(s.id!==job){
    s.rounds=0
    if(s.id==='bricks')for(const zone of Object.keys(f.zones))if(/^brick/.test(zone))lose(zone)
  }
  match.step()
  const {corners}=match.crew,[mine]=corners
  if(job==='patch'){mine.job={id:'patch:'+arm,kind:'patch',zone:arm};match.crew.finish(mine)}
  if(job==='core')f.zones.core.hp+=f.zones.core.max*.15
  for(const c of corners)Object.assign(c,{phase:'done',ready:true})
  const sum={dealt:0,taken:0}
  for(let i=0;i<CAP&&match.phase!=='over';i++)for(const e of match.step())if(e.type==='hit'&&e.by!==e.who)sum[e.by?'taken':'dealt']+=e.damage
  return {won:match.winner===f.team?100:0,core:(share(f)-share(foe))*100,...sum}
}

if(isMainThread){
  const ids=mechIds(),jobs=['none',...list.split(',')],work=[],rows=[]
  for(let k=0;k<+times;k++)for(const a of ids)for(const b of ids)if(a!==b)work.push({pair:[a,b],seed:k*100+ids.indexOf(a)*10+ids.indexOf(b)+5,jobs})
  await Promise.all(Array.from({length:Math.min(availableParallelism(),work.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:'lab'}),next=()=>{const w=work.shift();w?worker.postMessage(w):worker.terminate().then(done)}
    worker.on('error',fail);worker.on('message',row=>{if(row)rows.push(row);next()})
  })))
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,error=a=>Math.sqrt(mean(a.map(x=>(x-mean(a))**2))/(a.length-1))
  console.log('Against no job: more wins in 100, more of the core left at the end in %, damage dealt and taken')
  for(const job of jobs.slice(1)){
    const done=rows.filter(r=>r[job]),gain=key=>{const d=done.map(r=>r[job][key]-r.none[key]);return `${key} ${mean(d).toFixed(0).padStart(4)} ± ${error(d).toFixed(0).padEnd(4)}`}
    console.log(job.padEnd(12),String(done.length).padStart(4),'fights ',['won','core','dealt','taken'].map(gain).join('  '))
  }
}else{
  const mechs=new Map(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)])))
  parentPort.on('message',({pair,seed,jobs})=>parentPort.postMessage(Object.fromEntries(jobs.map(job=>[job,play(pair.map(id=>mechs.get(id)),seed,job)]))))
  parentPort.postMessage(null)
}
