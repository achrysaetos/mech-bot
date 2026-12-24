// What each gun is worth: seconds to beat a rival that stands still or walks across the line of fire, at three distances.
//   npm run guns -- [gun,gun] [--on=kestrel] [--foe=broadside] [--wear=...] [--left] [--seeds=1]   '-' is a rival still standing after a minute
// The gun fires alone and is aimed well: straight at the middle of the rival, ahead of it by the flight of the shot. It rests
// only when it is too hot, so this is what the numbers allow. What a pilot makes of it is in tools/rivals.mjs.
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Battle} from '../src/combat/battle.js'
import {ITEMS} from '../src/armory/index.js'
import {read} from '../src/armory/loadout.js'
import {loadMech} from './mechs.mjs'

const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const FAR=[25,60,110],LONG=60,OWN={rotary:'broadside',rail:'longreach',howitzers:'thunderhead',smg:'stiletto'}
const middle=list=>list.sort((a,b)=>a-b)[list.length>>1]

async function trial({gun,far,walk,seed}){
  const item=ITEMS[gun],id=OWN[gun]??flags.on??'kestrel',place=item.slot==='hand'?flags.left?'left':'right':item.slot
  const given=await loadMech(id),mech=given.wear({...given.loadout,...flags.wear?read(flags.wear):{},...OWN[gun]?{}:{[place]:gun}}),foe=await loadMech(flags.foe??'broadside')
  const battle=new Battle({seed,arena:{radius:400},fighters:[{mech,at:[0,0]},{mech:foe,at:[0,far],yaw:Math.PI}]}),[me,it]=battle.fighters
  const own=Object.values(mech.weapons).filter(w=>(w.item??w.id.replace(/[RL]$/,'s'))===gun&&(item.slot!=='hand'||OWN[gun]||w.hand===(flags.left?'L':'R'))),main=own.find(w=>!w.stance)??own[0]
  if(!main)throw Error(gun+' is not on '+id)
  let hot=0,fired=0,dealt=0
  for(let i=0;i<LONG*120;i++){
    me.drive.pos.set(0,0,0);it.drive.pos.z=far
    const at=it.centre,ahead=main.speed?at.distanceTo(me.centre)/main.speed:0
    at.addScaledVector(it.drive.vel,ahead)
    // It turns round every three seconds, as somebody would who is being shot at.
    const side=walk?(Math.floor(i/360)%2?1:-1)*(i<180?0:1):0
    for(const e of battle.step([{aim:at.toArray(),target:1,[main.slot]:!me.overheated},{side,aim:me.centre.toArray()}])){
      if(e.type==='hit'&&e.who===1){dealt+=e.damage}
      if(e.type==='fire'&&e.who===0)fired++
    }
    if(me.overheated)hot++
    if(!it.alive)return {time:i/120,hot:hot/(i+1),fired,dealt}
  }
  return {time:Infinity,hot:hot/(LONG*120),fired,dealt}
}
if(isMainThread){
  const ids=(args.find(a=>!a.startsWith('--'))?.split(',')??Object.values(ITEMS).filter(i=>(i.slot==='hand'&&!['shield'].includes(i.id))||i.slot==='shoulders').map(i=>i.id))
  const jobs=ids.flatMap(gun=>FAR.flatMap(far=>[0,1].flatMap(walk=>Array.from({length:+(flags.seeds??1)},(_,i)=>i+1).map(seed=>({gun,far,walk,seed}))))),done=new Map()
  const workers=Array.from({length:Math.min(+(flags.jobs??availableParallelism()),jobs.length)},()=>new Worker(new URL(import.meta.url),{argv:args,workerData:{}}))
  let next=0
  console.log('gun'.padEnd(15)+FAR.flatMap(f=>[f+' m still',f+' m walks']).map(t=>t.padStart(12)).join('')+'     too hot')
  // A gun is told as soon as all its trials are in.
  const show=gun=>{
    const cell=(far,walk)=>{const list=jobs.filter(j=>j.gun===gun&&j.far===far&&j.walk===walk).map(j=>done.get(j)),t=middle(list.map(r=>r.time));return (t<Infinity?t.toFixed(0)+' s':'- '+Math.round(middle(list.map(r=>r.dealt))/LONG)).padStart(12)}
    const all=jobs.filter(j=>j.gun===gun&&j.far===FAR[0]).map(j=>done.get(j).hot)
    console.log(gun.padEnd(15)+FAR.flatMap(f=>[cell(f,0),cell(f,1)]).join('')+(Math.round(100*middle(all))+'%').padStart(12))
  }
  for(const w of workers){
    const give=()=>{if(next<jobs.length){w.job=jobs[next++];w.postMessage(w.job)}else w.terminate()}
    w.on('message',r=>{if(r.error)throw Error(r.error);done.set(w.job,r);const {gun}=w.job;if(jobs.every(j=>j.gun!==gun||done.has(j)))show(gun);give()})
    give()
  }
}else parentPort.on('message',job=>trial(job).then(r=>parentPort.postMessage(r),e=>parentPort.postMessage({error:e.stack})))
