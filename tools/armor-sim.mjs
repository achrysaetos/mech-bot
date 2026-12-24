// What armor is worth: every mech with nothing, heavy armor or reactive armor over its hull, against every rival with its stock
// loadout and no armor. Without a browser.
//   node tools/armor-sim.mjs [seeds=3] [--mechs=kestrel,stiletto] [--foes=broadside] [--armor=none,heavy] [--skill=.65] [--from=1, the first seed] [--whole]
// It plays the first round, 60 seconds, and prints how much of its core each side lost. That says more after few fights than who
// won. --whole plays the duel to its end and prints the wins too, at four times the time.
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {weigh, tidy} from '../src/armory/loadout.js'
import {mechIds, loadMech} from './mechs.mjs'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('='))),[seeds=3]=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const CAP=120*420
// Whoever is too heavy leaves the gear on its hip at home, then what is on its back.
export function packed(mech,armor){
  const loadout={...tidy(mech,{}),armor}
  for(const slot of ['hip','back','left'])if(weigh(mech,loadout).over)loadout[slot]=null
  return mech.wear(loadout)
}
const core=f=>{const z=Object.values(f.zones).filter(z=>z.vital);return 1-z.reduce((s,z)=>s+z.hp,0)/z.reduce((s,z)=>s+z.max,0)}
function play(mech,foe,armor,seed,skill,whole){
  const entries=[{mech:packed(mech,armor),pilot:{skill}},{mech:packed(foe,null),pilot:{skill}}],match=new Match({entries,seed}),[f,o]=match.battle.fighters
  let ticks=0,off=0,stopped=0,skips=0
  while(match.phase!=='over'&&(whole||match.phase!=='bell')&&ticks++<CAP)for(const e of match.step())if(e.who===0){off+=e.type==='zone'&&!e.along&&!!f.mech.zones[e.zone].over;stopped+=e.type==='brick';skips+=e.type==='glance'}
  return {mine:core(f),theirs:core(o),won:match.winner===f.team?1:match.winner===null?.5:0,seconds:match.fought,off,stopped,skips}
}
if(!isMainThread){
  const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)])))
  parentPort.on('message',({mech,foe,armor,seed,skill,whole})=>parentPort.postMessage({mech,foe,armor,...play(mechs[mech],mechs[foe],armor,seed,skill,whole)}))
}else{
  const mine=flags.mechs?.split(',')??mechIds(),foes=flags.foes?.split(',')??mechIds(),from=+(flags.from??1),jobs=[],rows=[],ARMOR=(flags.armor?.split(',')??['none','heavy','bricks']).map(a=>a==='none'?null:a)
  for(let seed=from;seed<from+ +seeds;seed++)for(const mech of mine)for(const foe of foes)for(const armor of ARMOR)jobs.push({mech,foe,armor,seed,skill:+(flags.skill??.65),whole:'whole' in flags})
  await Promise.all(Array.from({length:Math.min(availableParallelism(),jobs.length)},()=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url)),next=()=>{const job=jobs.shift();job?w.postMessage(job):w.terminate().then(done)}
    w.on('error',fail);w.on('message',row=>{rows.push(row);if('live' in flags)console.error(JSON.stringify(row));next()});next()
  })))
  const mean=(list,k)=>list.reduce((s,r)=>s+r[k],0)/(list.length||1)
  const pc=n=>(100*n).toFixed(0).padStart(3)+'%'
  const line=(name,of)=>console.log(name.padEnd(14)+ARMOR.map(a=>{const l=of.filter(r=>r.armor===a);return `${(a??'none').padEnd(7)}${pc(mean(l,'mine'))} lost,${pc(mean(l,'theirs'))} dealt, ${'whole' in flags?pc(mean(l,'won'))+' won, ':''}${a?`${mean(l,a==='heavy'?'skips':'stopped').toFixed(1)} ${a==='heavy'?'skipped':'blew'}, ${mean(l,'off').toFixed(1)} shot off`:''}`.padEnd(66)}).join('| '))
  for(const m of mine)line(m,rows.filter(r=>r.mech===m))
  console.log('against');for(const m of foes)line('  '+m,rows.filter(r=>r.foe===m))
  line('all',rows)
}
