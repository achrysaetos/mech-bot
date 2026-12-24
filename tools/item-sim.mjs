// What every item of a place is worth in a fight between computer pilots. Without a browser.
//   node tools/item-sim.mjs hand|shoulders|back|hip|armor [seeds=2] [--items=pike,siege] [--mechs=kestrel] [--foes=wren,brandt] [--from=1] [--skill=.65] [--whole]
// Each mech that has the place free wears one item there and else what its class comes with, against the five rivals in
// their own loadouts. It plays the first round, 60 seconds. `net` is the share of a core that it deals minus the share that
// it loses, with one standard error. The pilot decides how well an item is used, so a low number says that
// the item is weak or that the pilot does not know it. tools/guns.mjs says what a gun does by itself.
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {RIVALS} from '../src/arena/rivals.js'
import {ITEMS} from '../src/armory/index.js'
import {weigh, tidy} from '../src/armory/loadout.js'
import {mechIds, loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('='))),[place='hand',seeds=2]=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const CAP=120*420
// Where a mech can choose, and nothing where all it has in that place is its own.
const OPEN={hand:{kestrel:'right',thunderhead:'left',longreach:'left',broadside:'left'},shoulders:{kestrel:1,longreach:1,stiletto:1,broadside:1}}
const spot=mech=>{const p=OPEN[place]?OPEN[place][mech]:place;return p===1?place:p}
// Whoever is too heavy leaves at home what the test is not about.
function packed(mech,at,item){
  const loadout={...tidy(mech,{}),[at]:item}
  for(const slot of ['hip','back','armor','left','shoulders'])if(slot!==at&&!ITEMS[loadout[slot]]?.only&&weigh(mech,loadout).over)loadout[slot]=null
  if(weigh(mech,loadout).over)throw Error(mech.id+' cannot carry '+item)
  return mech.wear(loadout)
}
const core=f=>{const z=Object.values(f.zones).filter(z=>z.vital);return 1-z.reduce((s,z)=>s+z.hp,0)/z.reduce((s,z)=>s+z.max,0)}
function play(mech,foe,rival,{at,item,seed,skill,whole}){
  const entries=[{mech:packed(mech,at,item),pilot:{skill}},{mech:foe.wear(rival.loadout),pilot:{...rival,skill}}],match=new Match({entries,seed}),[f,o]=match.battle.fighters
  let ticks=0,fired=0,hits=0
  while(match.phase!=='over'&&(whole||match.phase!=='bell')&&ticks++<CAP)for(const e of match.step()){
    if(e.type==='fire'&&e.who===0&&f.weapons[e.weapon]?.spec.item===item)fired++
    if(e.type==='hit'&&e.by===0&&f.weapons[e.weapon]?.spec.item===item)hits+=e.damage
  }
  return {mine:core(f),theirs:core(o),won:match.winner===f.team?1:match.winner===null?.5:0,fired,hits}
}
if(!isMainThread){
  const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)])))
  parentPort.on('message',job=>{const rival=RIVALS.find(r=>r.id===job.foe);parentPort.postMessage({...job,...play(mechs[job.mech],mechs[rival.mech],rival,job)})})
}else{
  const mine=(flags.mechs?.split(',')??mechIds()).filter(spot),foes=flags.foes?.split(',')??RIVALS.map(r=>r.id),from=+(flags.from??1),jobs=[],rows=[]
  const items=flags.items?.split(',')??[...Object.values(ITEMS).filter(i=>i.slot===place&&!i.only).map(i=>i.id),...place==='hand'?[]:['none']]
  for(let seed=from;seed<from+ +seeds;seed++)for(const mech of mine)for(const foe of foes)for(const item of items)jobs.push({mech,foe,at:spot(mech),item:item==='none'?null:item,seed,skill:+(flags.skill??.65),whole:'whole' in flags})
  const all=jobs.length
  await Promise.all(Array.from({length:Math.min(+(flags.jobs??availableParallelism()),jobs.length)},()=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url)),next=()=>{const job=jobs.shift();job?w.postMessage(job):w.terminate().then(done)}
    w.on('error',fail);w.on('message',row=>{rows.push(row);if('live' in flags&&rows.length%20===0)console.error(rows.length+' of '+all);next()});next()
  })))
  const mean=(list,f)=>list.reduce((s,r)=>s+f(r),0)/(list.length||1),pc=n=>(100*n).toFixed(0).padStart(4)+'%',net=r=>r.theirs-r.mine
  console.log(`${place}, ${rows.length} ${'whole' in flags?'duels':'first rounds'}`);console.log('item'.padEnd(15)+'  net      deals loses  shots  its hits  '+('whole' in flags?'won   ':'')+mine.map(m=>m.slice(0,6).padStart(7)).join(''))
  const table=items.map(i=>{const l=rows.filter(r=>r.item===(i==='none'?null:i)),n=mean(l,net);return {i,l,n,e:Math.sqrt(mean(l,r=>(net(r)-n)**2)/l.length)}}).sort((a,b)=>b.n-a.n)
  for(const {i,l,n,e} of table)console.log(i.padEnd(15)+pc(n)+' ±'+(100*e).toFixed(0).padStart(2)+pc(mean(l,r=>r.theirs)).padStart(8)+pc(mean(l,r=>r.mine)).padStart(6)+mean(l,r=>r.fired).toFixed(0).padStart(7)+mean(l,r=>r.hits).toFixed(0).padStart(10)+'  '+('whole' in flags?pc(mean(l,r=>r.won))+' ':'')+mine.map(m=>pc(mean(l.filter(r=>r.mech===m),net)).padStart(7)).join(''))
}
