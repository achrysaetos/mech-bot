// What a crane gun is worth: duels of two equal mechs with equal pilots, of which only one may fetch crane guns.
// 50% wins would mean that fetching changes nothing.
//   node tools/swap-sim.mjs [rounds]        each mech, with the guns that its pilot likes
//   --guns=craneBreach,craneCutter         each mech with each of these, and a pilot who always wants it
//   --try='{"craneBreach":{"damage":18}}'    other numbers for the weapon of a gun
//   --mechs=a,b   --skill=.65   --out=file  one line of JSON for each duel
import {appendFileSync} from 'node:fs'
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {crane} from '../src/arsenal/index.js'
import {mechIds, loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const rounds=+(process.argv.slice(2).find(a=>!a.startsWith('--'))??20),CAP=120*420,KEEN=.8
const NONE=Object.fromEntries(Object.values(crane).map(g=>[g.like,0]))
// Whether an event is about a gun that the crane brought.
const lent=(battle,e)=>!!crane[battle.fighters[e.type==='hit'?e.by:e.who]?.weapons[e.weapon]?.spec.item]
function play(mech,{gun,seed,fetcher},skill){
  const match=new Match({entries:[0,1].map(()=>({mech,pilot:{skill},...gun&&{call:gun}})),seed}),{battle}=match
  const rows=[0,1].map(()=>({dealt:0,crane:0,shots:0,near:0,held:0,taken:0,cut:0,stunned:0}))
  match.pilots.forEach((p,i)=>{p.book={...p.book,likes:i===fetcher?gun?{...NONE,[crane[gun].like]:KEEN}:p.book.likes:NONE}})
  let ticks=0
  while(match.phase!=='over'&&ticks++<CAP){
    for(const e of match.step()){
      const row=rows[e.type==='hit'?e.by:e.who]
      if(e.type==='hit'&&row&&e.by!==e.who){row.dealt+=e.damage;if(lent(battle,e))row.crane+=e.damage}
      if(e.type==='fire'&&lent(battle,e)){row.shots++;row.near+=battle.fighters[0].drive.pos.distanceTo(battle.fighters[1].drive.pos)}
      if(e.type==='swap'&&e.stage==='ready'&&lent(battle,e))row.taken++
      if(e.type==='swap'&&e.stage==='cut')row.cut++
    }
    if(match.phase==='fight'||match.phase==='overtime')battle.fighters.forEach((f,i)=>{rows[i].held+=!!crane[f.weapons[f.hand?.gun?.id]?.spec.item];rows[i].stunned+=f.stun>0})
  }
  return {mech:mech.id,gun:gun??'liked',seed,seconds:match.fought,won:match.winner===null||match.phase!=='over'?.5:+(match.winner===battle.fighters[fetcher].team),with:rows[fetcher],without:rows[1-fetcher]}
}
for(const [id,change] of Object.entries(JSON.parse(isMainThread?flags.try??'{}':workerData.change)))Object.assign(crane[id].weapon,change)
if(!isMainThread){
  const mechs=Object.fromEntries((await Promise.all(workerData.ids.map(loadMech))).map(m=>[m.id,m]))
  parentPort.on('message',job=>parentPort.postMessage(play(mechs[job.mech],job,workerData.skill)))
}else{
  const ids=flags.mechs?.split(',')??mechIds(),guns=flags.guns?.split(',')??[null],jobs=[],results=[]
  for(let r=0;r<rounds;r++)for(const mech of ids)for(const gun of guns)jobs.push({mech,gun,seed:1+r*7+ids.indexOf(mech)*1009,fetcher:r%2})
  jobs.reverse()
  await Promise.all(Array.from({length:Math.min(availableParallelism(),jobs.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{ids,skill:+(flags.skill??.65),change:flags.try??'{}'}})
    const next=()=>jobs.length?worker.postMessage(jobs.pop()):worker.terminate().then(done)
    worker.on('message',m=>{results.push(m);if(flags.out)appendFileSync(flags.out,JSON.stringify(m)+'\n');next()});worker.on('error',fail);next()
  })))
  const mean=(rows,f)=>rows.reduce((sum,r)=>sum+f(r),0)/rows.length
  console.table(Object.fromEntries(ids.flatMap(mech=>guns.map(gun=>{
    const rows=results.filter(r=>r.mech===mech&&r.gun===(gun??'liked')),n=rows.length,win=mean(rows,r=>r.won)
    return [`${mech} ${gun??''}`,{duels:n,'win %':Math.round(win*100),'±':Math.round(Math.sqrt(win*(1-win)/n)*196),taken:+mean(rows,r=>r.with.taken).toFixed(1),cut:+mean(rows,r=>r.with.cut).toFixed(1),
      'held s':Math.round(mean(rows,r=>r.with.held/120)),shots:Math.round(mean(rows,r=>r.with.shots)),'at m':Math.round(mean(rows,r=>r.with.near)/mean(rows,r=>r.with.shots)),'crane damage':Math.round(mean(rows,r=>r.with.crane)),'all damage':Math.round(mean(rows,r=>r.with.dealt)),'without':Math.round(mean(rows,r=>r.without.dealt)),seconds:Math.round(mean(rows,r=>r.seconds))}]
  }))))
}
