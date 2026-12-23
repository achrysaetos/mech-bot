// How much cover breaks in whole fights between computer pilots, and what it does to the fight.
//   node tools/cover-sim.mjs [rounds] [--mechs=a,b] [--skill=.65] [--brawl]
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {KINDS} from '../src/combat/cover.js'
import {mechIds, loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]})),rounds=+(process.argv.slice(2).find(a=>!a.startsWith('--'))||1)
const load=({mechs})=>Promise.all((mechs?.split(',')??mechIds()).map(loadMech)),add=(o,k,n=1)=>o[k]=(o[k]||0)+n
function play(mechs,seed,{skill=.65}={}){
  const match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:+skill}})),seed}),{battle}=match,out={blocks:{},cause:{},events:{},ends:[],stuck:0,ticks:0,ram:{},hurt:{},ms:0}
  const touched=new Map(),full=new Map(),still=battle.fighters.map(()=>({t:0,x:0,z:0}))
  const note=()=>{for(const p of battle.cover)if(!p.fell&&!full.has(p.id))full.set(p.id,p.first)}
  const report=()=>{
    const stage=new Set((match.ground.stages?.[match.round-1]??match.ground).solids.map(s=>s.id))
    const by=Object.fromEntries(Object.keys(KINDS).map(k=>[k,[0,0]]));let hit=0,first=0
    for(const [id,n] of full){if(!stage.has(id))continue;const p=battle.cover.find(o=>o.id===id),left=p?p.standing:0,kind=id.split('-')[0].replace(/\d+$/,'');const b=by[kinds.get(id)];b[0]+=n-left;b[1]+=n;if(touched.has(id)){hit+=n-left;first+=n}}
    out.ends.push({round:match.round,time:match.fought,lost:hit/(first||1),touched:[...touched.keys()].filter(id=>stage.has(id)).length,all:[...full.keys()].filter(id=>stage.has(id)).length,by,gone:[...full].filter(([id])=>stage.has(id)&&!battle.cover.some(p=>p.id===id&&p.left>.12)).length,down:battle.cover.filter(p=>p.fell).length})
  }
  const kinds=new Map(match.ground.pieces.map(p=>[p.id,p.kind]));note()
  const t0=performance.now()
  while(match.phase!=='over'&&out.ticks++<120*420){
    for(const e of match.step()){
      if(e.type==='impact'&&kinds.has(e.piece?.replace?.('-down',''))&&KINDS[kinds.get(e.piece.replace('-down',''))])add(out.events,'impact')
      if(['crumble','drop','topple','crash','crack'].includes(e.type)){add(out.events,e.type);if(e.piece)touched.set(e.piece.replace('-down',''),1)}
      if(e.type==='crumble')add(out.cause,e.cause??'?',e.count)
      if(e.type==='hit'&&(e.weapon==='tower'||e.weapon==='slab'||e.cause==='tower'))add(out.hurt,e.weapon??e.cause,e.damage)
      if(e.type==='phase'&&(e.phase==='bell'||e.phase==='over'))report()
      if(e.type==='restage')note()
    }
    if(out.ticks%120===0&&match.phase==='fight')battle.fighters.forEach((f,i)=>{const s=still[i],{x,z}=f.drive.pos;if(f.alive&&!f.stun&&Math.hypot(x-s.x,z-s.z)<.6)s.t++;else{if(s.t>=6)out.stuck+=s.t;s.t=0}s.x=x;s.z=z})
  }
  if(match.phase!=='over')report()
  out.ms=(performance.now()-t0)/out.ticks
  out.won=battle.fighters.findIndex(f=>f.team===match.winner);out.time=match.fought
  return out
}
if(!isMainThread){
  const mechs=await load(workerData)
  parentPort.on('message',({pick,seed})=>parentPort.postMessage({pick,...play(pick.map(i=>mechs[i]),seed,workerData)}))
}else{
  const mechs=await load(flags),all=mechs.map((_,i)=>i),jobs=[]
  if(flags.brawl)for(let r=0;r<rounds;r++)jobs.push({pick:all,seed:r+1})
  else for(const a of all)for(const b of all)if(a<b)for(let r=0;r<rounds;r++)jobs.push({pick:r%2?[a,b]:[b,a],seed:1+r+a*97+b*1009})
  const results=[],t0=performance.now()
  await Promise.all(Array.from({length:Math.min(availableParallelism(),jobs.length)},()=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:flags}),next=()=>jobs.length?w.postMessage(jobs.pop()):w.terminate().then(done)
    w.on('message',m=>{results.push(m);next()});w.on('error',fail);next()
  })))
  console.log(results.length,'fights in',((performance.now()-t0)/1000).toFixed(0),'s')
  const pc=n=>Math.round(n*100)+'%',mean=l=>l.reduce((a,b)=>a+b,0)/(l.length||1)
  console.table(results.sort((a,b)=>a.pick[0]-b.pick[0]||a.pick[1]-b.pick[1]).map(r=>{const e=r.ends.at(-1);return {who:r.pick.map(i=>mechs[i].id.slice(0,5)).join(' '),won:mechs[r.pick[r.won]]?.id.slice(0,5),s:Math.round(r.time),rounds:r.ends.length,touched:e.touched+'/'+e.all,'their loss':pc(e.lost),
    all:pc(Object.values(e.by).reduce((s,[a])=>s+a,0)/Object.values(e.by).reduce((s,[,b])=>s+b,0)),gone:e.gone,towers:r.events.topple||0,slabs:r.events.drop||0,hits:r.events.impact||0,cause:Object.entries(r.cause).map(([k,v])=>k+' '+v).join(' '),hurt:Object.entries(r.hurt).map(([k,v])=>k+' '+Math.round(v)).join(' '),stuck:r.stuck,us:Math.round(r.ms*1000)}}))
  for(const kind of Object.keys(KINDS))console.log(kind.padEnd(8),pc(mean(results.map(r=>{const [a,b]=r.ends.at(-1).by[kind];return a/(b||1)}))),'of its blocks lost at the end')
  console.log('by round:',[1,2,3].map(n=>{const l=results.map(r=>r.ends.filter(e=>e.round===n).at(-1)).filter(Boolean);return l.length+' fights '+pc(mean(l.map(e=>e.lost)))+' of touched, '+mean(l.map(e=>e.gone)).toFixed(1)+' pieces gone, '+mean(l.map(e=>e.down)).toFixed(1)+' towers lie'}).join(' | '))
}
