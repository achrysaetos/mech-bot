// What breaks in a fight, and when. No browser.
//   node tools/wear-lab.mjs [duels=40] [--mechs=a,b] [--from=1, the first seed] [--skill=.65]
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {STAGES} from '../src/combat/wear.js'
import {mechIds, loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const COUNT=['breach','jam','misfire','stutter','buckle','zone','stagger','fall']
if(isMainThread){
  const many=+(process.argv[2]?.startsWith('--')?40:process.argv[2]??40),ids=flags.mechs?.split(',')??mechIds(),from=+(flags.from??1),jobs=[]
  const pairs=ids.flatMap((a,i)=>ids.slice(i+(ids.length>1)).map(b=>[a,b]))
  for(let i=0;i<many;i++){const [a,b]=pairs[i%pairs.length];jobs.push({entry:i%2?[a,b]:[b,a],seed:from+i,skill:+(flags.skill??.65)})}
  const out=[],workers=Math.min(availableParallelism(),4)
  await Promise.all(Array.from({length:workers},(_,i)=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,j)=>j%workers===i)})
    w.on('message',m=>out.push(m)).on('error',fail).on('exit',done)
  })))
  const mean=list=>list.length?list.reduce((a,b)=>a+b)/list.length:0,per=(n,d=1)=>(n/out.length).toFixed(d)
  console.log(out.length,'duels, mean',mean(out.map(o=>o.time)).toFixed(0),'s, winner left with',(100*mean(out.map(o=>o.left))).toFixed(0)+'% core, ended by',Object.entries(Object.groupBy(out,o=>o.why)).map(([k,v])=>k+' '+v.length).join(', '))
  console.log('for each duel:',COUNT.map(n=>n+' '+per(out.reduce((s,o)=>s+(o.count[n]??0),0))).join(', '))
  const kinds={}
  for(const o of out)for(const m of o.mechs)for(const [kind,stage,first] of m.works){
    const k=kinds[kind]??={all:0,worn:0,failing:0,dead:0,first:[]}
    k.all++;for(let s=1;s<=stage;s++)k[STAGES[s]]++
    if(first)k.first.push(first)
  }
  console.table(Object.fromEntries(Object.entries(kinds).map(([k,v])=>[k,{worn:Math.round(100*v.worn/v.all)+'%',failing:Math.round(100*v.failing/v.all)+'%',dead:Math.round(100*v.dead/v.all)+'%','first at':mean(v.first).toFixed(0)+' s'}])))
  const wins={};for(const o of out)for(const m of o.mechs){const w=wins[m.id]??={duels:0,won:0,dealt:0};w.duels++;w.won+=m.won}
  console.log('wins:',Object.entries(wins).map(([id,w])=>id+' '+Math.round(100*w.won/w.duels)+'%').join(', '))
  // Whether the first one to lose a function also loses the fight: how steep the slope is.
  const led=out.filter(o=>o.first!==null&&o.winner!==null)
  console.log('the mech whose machinery failed first won',Math.round(100*mean(led.map(o=>+(o.first===o.winner))))+'% of',led.length)
}else{
  const mechs={}
  for(const {entry,seed,skill} of workerData){
    for(const id of entry)mechs[id]??=await loadMech(id)
    const m=new Match({entries:entry.map(id=>({mech:mechs[id],pilot:{skill}})),seed}),count={},begun={},most={};let first=null
    while(m.phase!=='over')for(const e of m.step()){
      if(COUNT.includes(e.type))count[e.type]=(count[e.type]??0)+1
      if(e.type==='fail'){const key=e.who+e.work;begun[key]??=m.battle.time;most[key]=Math.max(most[key]??0,e.stage);if(e.stage>=2)first??=e.who}
    }
    const {fighters}=m.battle
    parentPort.postMessage({time:m.battle.time,why:m.why??(m.winner===null?'draw':fighters.some(f=>!f.alive)?'kill':'points'),winner:m.winner,first,count,left:Math.max(...fighters.map(f=>f.health)),
      mechs:fighters.map(f=>({id:f.mech.id,won:+(m.winner===f.team),works:Object.values(f.works).filter(w=>f.zones[w.zone]&&!f.stowed.has(w.zone)).map(w=>[w.spec.kind,f.zones[w.zone].lost?3:most[f.id+w.id]??0,begun[f.id+w.id]])}))})
  }
}
