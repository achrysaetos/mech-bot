// Fights without a browser, to balance the roster and watch what the pilots do.
//   node tools/arena-sim.mjs duel [rounds]    every pair, `rounds` times
//   node tools/arena-sim.mjs brawl [rounds]   everybody at once
//   --mechs=a,b,c      only these   --skill=.65   --toughness=3
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {mechIds, loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const [mode='brawl',rounds=mode==='duel'?2:12]=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const WATCH=30,CAP=120*420
const load=({mechs})=>Promise.all((mechs?.split(',')??mechIds()).map(loadMech))
// One fight, and what each pilot did in it.
function play(mechs,seed,{skill=.65,toughness}={}){
  const same={duel:+toughness,teams:+toughness,brawl:+toughness},rules=toughness?{toughness:same,parts:same}:{}
  const match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:+skill}})),seed,rules}),{battle}=match
  const rows=battle.fighters.map(f=>({id:f.mech.id,looks:0,far:0,gears:[0,0,0],speed:0,line:0,hot:0,unarmed:0,dealt:{},shots:{},stunned:0}))
  let ticks=0,overtime=false
  while(match.phase!=='over'&&ticks++<CAP){
    for(const e of match.step()){
      if(e.type==='fire'||e.type==='swing')rows[e.who].shots[e.weapon]=(rows[e.who].shots[e.weapon]||0)+1
      if(e.type==='hit'&&e.by!==e.who)rows[e.by].dealt[e.weapon]=(rows[e.by].dealt[e.weapon]||0)+e.damage
      if(e.type==='phase'&&e.phase==='overtime')overtime=true
    }
    if(ticks%WATCH===0)for(const p of match.pilots)if(p.f.alive&&p.foe){
      const row=rows[p.id]
      row.looks++;row.far+=p.distance(p.foe);row.gears[p.gear]++;row.speed+=p.f.drive.vel.length();row.line+=!!p.sees(p.eye(p.f.drive.pos),p.foe.centre)
      row.hot+=p.f.overheated;row.unarmed+=!p.kit.length;row.stunned+=p.f.stun>0
    }
  }
  rows.forEach((row,i)=>{const t=match.tally[i];Object.assign(row,{won:match.winner===battle.fighters[i].team,place:t.place??mechs.length,downs:t.downs,lasted:t.downAt??battle.time})})
  return {seconds:match.fought,round:match.round,overtime,draw:match.winner===null||match.phase!=='over',rows}
}
if(!isMainThread){
  const mechs=await load(workerData)
  parentPort.on('message',({pick,seed})=>parentPort.postMessage({pick,...play(pick.map(i=>mechs[i]),seed,workerData)}))
}else if(process.argv[1]===import.meta.filename){
  const mechs=await load(flags),jobs=[],every=mechs.map((_,i)=>i)
  if(mechs.length<2)throw Error('A fight needs two mechs. Known: '+mechIds().join(', '))
  if(mode==='duel')for(const a of every)for(const b of every)if(a<b)for(let r=0;r<rounds;r++)jobs.push({pick:r%2?[a,b]:[b,a],seed:1+r+a*97+b*1009})
  if(mode==='brawl')for(let r=0;r<rounds;r++)jobs.push({pick:every,seed:r+1})
  const results=[],t0=performance.now()
  await Promise.all(Array.from({length:Math.min(availableParallelism(),jobs.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:flags,execArgv:process.execArgv})
    const next=()=>jobs.length?worker.postMessage(jobs.pop()):worker.terminate().then(done)
    worker.on('message',m=>{results.push(m);next()});worker.on('error',fail);next()
  })))
  const lengths=results.map(r=>r.seconds).sort((a,b)=>a-b),at=q=>Math.round(lengths[Math.floor(q*(lengths.length-1))])
  console.log(`${results.length} fights in ${((performance.now()-t0)/1000).toFixed(1)} s. They take ${at(0)} / ${at(.25)} / ${at(.5)} / ${at(.75)} / ${at(1)} s of fighting (quartiles). Overtime ${results.filter(r=>r.overtime).length}, draws ${results.filter(r=>r.draw).length}.${mode==='duel'?` They end in round 1, 2, 3: ${[1,2,3].map(n=>Math.round(results.filter(r=>r.round===n).length/results.length*100)+'%').join(', ')}.`:''}`)
  const mean=(rows,f)=>rows.reduce((sum,r)=>sum+f(r),0)/rows.length
  console.table(Object.fromEntries(mechs.map((m,i)=>{
    const rows=results.flatMap(r=>r.rows.filter((_,k)=>r.pick[k]===i)).filter(r=>r.looks),per=k=>+mean(rows,r=>r[k]/r.looks).toFixed(2)
    const sum=key=>rows.reduce((all,r)=>{for(const k in r[key])all[k]=(all[k]||0)+r[key][k]/rows.length;return all},{})
    return [m.id,{win:Math.round(mean(rows,r=>+r.won)*100),place:+mean(rows,r=>r.place).toFixed(1),downs:+mean(rows,r=>r.downs).toFixed(1),lasts:Math.round(mean(rows,r=>r.lasted)),
      far:Math.round(per('far')),mps:per('speed'),still:+mean(rows,r=>r.gears[0]/r.looks).toFixed(2),boost:+mean(rows,r=>r.gears[2]/r.looks).toFixed(2),sight:per('line'),hot:per('hot'),bare:per('unarmed'),stun:per('stunned'),
      damage:Object.entries(sum('dealt')).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${Math.round(v)}/${Math.round(sum('shots')[k]||0)}`).join(', ')}]
  })))
  if(mode==='duel'){
    const grid=mechs.map((m,a)=>[m.id,Object.fromEntries(mechs.map((o,b)=>{
      const met=results.filter(r=>r.pick.includes(a)&&r.pick.includes(b));if(a===b||!met.length)return [o.mark,'']
      return [o.mark,Math.round(met.filter(r=>r.rows[r.pick.indexOf(a)].won).length/met.length*100)]}))])
    console.table(Object.fromEntries(grid))
  }
}
