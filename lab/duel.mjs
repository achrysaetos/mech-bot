// node lab/duel.mjs '<json cells>' reps   each cell {name,a:{kit,wits},b:{kit,wits}}
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {Match} from '../src/arena/match.js'
import {loadMech} from '../tools/mechs.mjs'
import {family} from '../src/combat/battle.js'
const ids=['kestrel','broadside','longreach','stiletto','thunderhead']
export const BASE={heat:1.7,boostHeat:10,vent:1.5}
// Fewer, bigger shots: a stand-in until the new arsenal exists.
export function heavier(mech){
  const m=Object.assign(Object.create(Object.getPrototypeOf(mech)),mech);m.weapons={}
  for(const [id,w] of Object.entries(mech.weapons)){
    const big=w.damage>=30
    m.weapons[id]={...w,...(big?{damage:w.damage*2,cooldown:w.cooldown*1.7,windup:Math.max(.7,w.windup),heat:w.heat*1.3}:w.kind==='missile'?{}:{damage:w.damage*.7})}
  }
  return m
}
if(!isMainThread){
  globalThis.SKETCH=BASE
  const mechs=Object.fromEntries(await Promise.all(ids.map(async i=>[i,heavier(await loadMech(i))])))
  parentPort.on('message',({cell,a,b,seed,skill,tough})=>{
    const m=new Match({entries:[{mech:mechs[a],pilot:{skill}},{mech:mechs[b],pilot:{skill}}],seed,rules:{toughness:{duel:tough,teams:1,brawl:1},limit:{duel:200,teams:1,brawl:1}}}),B=m.battle
    ;[cell.a,cell.b].forEach((o,i)=>{B.fighters[i].kit={...(o?.kit||{})};m.pilots[i].wits={vent:'good',...(o?.wits||{})}})
    let hot=[0,0],over=[0,0],big=[0,0]
    while(m.phase!=='over'&&B.tick<120*360)for(const e of m.step()){if(e.type==='overheat')over[e.who]++;if(e.type==='hit'&&e.damage>=.06*Object.values(B.fighters[e.who].zones).find(z=>z.vital).max)big[e.who]++}
    parentPort.postMessage({name:cell.name,a,b,won:m.winner===0?1:m.winner===1?0:.5,t:B.time-3,left:B.fighters[0].health,over,big,used:B.fighters.map(f=>f.used),lost:B.fighters.map(f=>Object.values(f.zones).filter(z=>z.lost&&!z.vital).length)})
  })
}else{
  const cells=JSON.parse(process.argv[2]),reps=+process.argv[3]||4,skill=+process.argv[4]||.65,tough=+process.argv[5]||2.5,jobs=[]
  for(let r=0;r<reps;r++)for(const cell of cells)for(const a of ids)for(const b of ids)jobs.push({cell,a,b,seed:1+r*7919+ids.indexOf(a)*97+ids.indexOf(b)*1009,skill,tough})
  jobs.reverse();const out=[]
  await Promise.all([0,1,2,3].map(()=>new Promise(done=>{const w=new Worker(new URL(import.meta.url));const next=()=>jobs.length?w.postMessage(jobs.pop()):w.terminate().then(done);w.on('message',m=>{out.push(m);next()});w.on('error',e=>{console.error(e);process.exit(1)});next()})))
  const mean=(r,f)=>r.reduce((s,o)=>s+f(o),0)/r.length,T={}
  for(const c of cells){const r=out.filter(o=>o.name===c.name),q=r.map(o=>o.t).sort((a,b)=>a-b)
    T[c.name]={n:r.length,win:Math.round(100*mean(r,o=>o.won)),secs:Math.round(q[q.length>>1]),overA:+mean(r,o=>o.over[0]).toFixed(1),overB:+mean(r,o=>o.over[1]).toFixed(1),bigTaken:+mean(r,o=>o.big[0]).toFixed(1),vents:+mean(r,o=>o.used[0].vents).toFixed(1),smoke:+mean(r,o=>o.used[0].smoke).toFixed(1),aps:+mean(r,o=>o.used[0].aps).toFixed(1),saved:Math.round(mean(r,o=>o.used[0].saved||0)),bricks:+mean(r,o=>o.used[0].plates).toFixed(1),mend:+mean(r,o=>o.used[0].repair).toFixed(1),lost:+mean(r,o=>o.lost[0]).toFixed(1)}
    for(const i of ids)T[c.name][i.slice(0,4)]=Math.round(100*mean(r.filter(o=>o.a===i),o=>o.won))}
  console.table(T)
}
