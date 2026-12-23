// The mortar, the flak gun and the twin guns: the spot that is marked, shells that burst beside their target, and
// barrels that take turns. An argument picks tests by a part of their name.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {spotted, reaches} from '../src/armory/items/mortars/rules.js'
import {loadMech} from './mechs.mjs'

const [kestrel,stiletto,broadside,thunderhead]=await Promise.all(['kestrel','stiletto','broadside','thunderhead'].map(loadMech))
const flat=([x,,z],[a,,b])=>Math.hypot(x-a,z-b)
// Two mechs that face each other. `mine` and `theirs` give their inputs, `each` looks at the battle after every tick.
function duel(mech,foe,{far=45,seconds=6,solids=[],mine=()=>({}),theirs=()=>({}),each,hold=true}={}){
  const battle=new Battle({seed:5,toughness:50,arena:{solids},fighters:[{mech,at:[0,0]},{mech:foe,at:[0,far],yaw:Math.PI}]}),[f,e]=battle.fighters,events=[]
  for(let i=0;i<seconds*120;i++){
    if(hold){f.drive.pos.set(0,0,0);e.drive.pos.set(0,0,far)}
    const t=i/120,new_=battle.step([{aim:e.centre.toArray(),target:1,...mine(t,e,f)},{aim:f.centre.toArray(),target:0,...theirs(t,e,f)}])
    events.push(...new_);each?.(battle,t)
  }
  return {battle,f,e,events,of:(type,who)=>events.filter(x=>x.type===type&&(who===undefined||x.who===who))}
}
const slid=(drive,mech,joint)=>{const {parent,at}=mech.joints[joint];return drive.locate(joint,at).distanceTo(drive.locate(parent,at))}
const wears=(mech,id)=>{const m=mech.wear({shoulders:id});return [m,m.weapons[id].slot]}

const tests={
  'six bombs land on the marked spot, wherever the pilot looks by then'(){
    const [m,slot]=wears(kestrel,'mortars'),spot=[12,0,40]
    const {of,f}=duel(m,thunderhead,{far:70,mine:t=>({aim:t<.6?spot:[-40,6,10],[slot]:t>.4&&t<.6})}),[mark]=of('mark',0),hits=of('impact',0)
    assert.equal(of('mark',0).length,1);assert.ok(flat(mark.at,spot)<.01);assert.equal(hits.length,6)
    for(const h of hits)assert.ok(flat(h.at,spot)<2.7+2,'a bomb came down '+flat(h.at,spot).toFixed(1)+' m off')
    assert.ok(flat(hits[0].at,spot)<2,'the first one belongs in the middle')
    assert.ok(Math.abs(mark.time+mark.left-hits[0].time)<.12,`it said ${mark.left} s and took ${(hits[0].time-mark.time).toFixed(2)}`)
    assert.equal(f.weapons.mortars.spec.burst,mark.shells)
  },
  'a crosshair on a wall marks the floor behind it, and the bombs go over'(){
    const [m,slot]=wears(kestrel,'mortars'),wall={at:[0,28],size:[30,9,2]}
    const {of}=duel(m,thunderhead,{far:50,solids:[wall],seconds:4,mine:t=>({aim:[0,5,27],[slot]:t<.3})}),[mark]=of('mark',0)
    assert.ok(mark.at[2]>30,'the mark is in front of the wall');assert.ok(of('impact',0).length===6&&of('impact',0).every(h=>h.at[2]>30))
  },
  'a mech is marked at its feet, and no mark lies out of reach or on the mortar itself'(){
    const [m]=wears(kestrel,'mortars'),{battle,f,e}=duel(m,thunderhead,{seconds:.1}),{spec}=f.weapons.mortars,at=aim=>spotted(battle,f,spec,aim)
    assert.ok(flat(at(e.centre.toArray()),e.drive.pos.toArray())<1)
    assert.ok(Math.hypot(...at([0,0,3]))>=10.9);assert.ok(Math.hypot(...at([0,0,400]))<=reaches(spec)+.01);assert.equal(at(null),null)
  },
  'a pipe goes down with each bomb, and all six are up again when it is loaded'(){
    const [m,slot]=wears(kestrel,'mortars'),rest=m.joints['mortars:pipe0'].at,low=[]
    // How far each pipe has slid down into its block.
    const {f,of}=duel(m,thunderhead,{seconds:12,mine:t=>({[slot]:t<.3}),each:b=>{const {drive}=b.fighters[0];low.push([0,1,2,3,4,5].map(i=>slid(drive,m,'mortars:pipe'+i)))}})
    const deepest=[0,1,2,3,4,5].map(i=>Math.max(...low.map(row=>row[i]))),first=[0,1,2,3,4,5].map(i=>low.findIndex(row=>row[i]>.3))
    assert.equal(of('fire',0).length,6);assert.equal(new Set(of('fire',0).map(e=>e.mount)).size,6,'every pipe has one bomb')
    assert.ok(deepest.every(d=>d>.5),'a pipe stays up: '+deepest.map(d=>d.toFixed(2)));assert.deepEqual([...first].sort((a,b)=>a-b),first,'they do not go down in turn')
    assert.ok(low.at(-1).every(d=>d<.01)&&rest,'a pipe is still down');assert.equal(f.weapons.mortars.turn,0)
  },
  'a flak shell that would miss bursts beside its target, and one that hits does more'(){
    const [m,slot]=wears(kestrel,'flak'),run=off=>duel(m,thunderhead,{mine:(t,e)=>({aim:[e.centre.x+off,e.centre.y,e.centre.z],[slot]:t>1})})
    const hurt=r=>r.of('hit',1).reduce((n,h)=>n+h.damage,0),on=run(0),by=run(8.5),off=run(20)
    assert.ok(on.of('flak').every(e=>e.met==='hull'),'aimed at the middle, it hits')
    const beside=by.of('flak').filter(e=>e.met==='mech');assert.ok(beside.length>=by.of('flak').length*.5,'only '+beside.length+' burst beside it')
    assert.ok(hurt(on)>1.3*hurt(by)&&hurt(by)>0,`${hurt(on)} for hits, ${hurt(by)} beside`);assert.equal(hurt(off),0);assert.ok(off.of('flak').some(e=>e.met==='end'),'it does not burst at the end of its range')
  },
  'splinters do not go through a wall'(){
    const [m,slot]=wears(kestrel,'flak'),{of}=duel(m,thunderhead,{solids:[{at:[0,38],size:[24,16,2]}],mine:()=>({[slot]:true})})
    assert.ok(of('flak').length>4&&of('flak').every(e=>e.met==='cover'));assert.equal(of('hit',1).length,0)
  },
  'flak clears rockets and guided missiles out of the air'(){
    const [m,slot]=wears(kestrel,'flak')
    for(const [foe,id] of [[broadside,'rockets'],[kestrel,'rack']]){
      const fires={[foe.weapons[id].slot]:true},far=70,seconds=8,alone=duel(m,foe,{far,seconds,theirs:()=>fires}),met=duel(m,foe,{far,seconds,theirs:()=>fires,mine:()=>({[slot]:true})})
      const [a,b]=[alone,met].map(r=>r.of('hit',0).filter(h=>h.weapon===id).length),caught=met.of('flak').flatMap(e=>e.shots)
      assert.ok(a>4&&b<a*.6,`${id}: ${b} of ${a} came through`);assert.ok(caught.length&&caught.every(s=>s.who===1))
      for(const s of caught)assert.ok(met.of('fade').some(e=>e.shot===s.shot),'a stopped shot flies on')
    }
  },
  'a mech that is caught in a leap is thrown down, a light one harder than a heavy one'(){
    const [m,slot]=wears(kestrel,'flak'),leap=foe=>duel(m,foe,{seconds:4,theirs:t=>({jump:t>1.5&&t<1.8,boost:t>1.5}),mine:(t,e)=>({[slot]:t>1.5&&e.drive.altitude>.9})})
    const alone=duel(m,stiletto,{seconds:4,theirs:t=>({jump:t>1.5&&t<1.8})}),light=leap(stiletto),heavy=leap(thunderhead)
    assert.equal(alone.of('fall').length,0);assert.equal(light.of('swat',1).length,1)
    assert.ok(light.of('land',1)[0].time<alone.of('land',1)[0].time,'it does not come down any sooner')
    assert.equal(light.of('fall',1)[0]?.kind,'flat');assert.equal(heavy.of('fall',1).length,0);assert.ok(heavy.of('stagger',1).length)
    assert.equal(duel(m,stiletto,{mine:()=>({[slot]:true}),seconds:4}).of('swat').length,0,'on the ground it only hurts')
  },
  'a drone in the air is struck on its own'(){
    const [m,slot]=wears(kestrel,'flak'),zone=Object.keys(thunderhead.zones).find(z=>z.startsWith('arm'))
    const {of}=duel(m,thunderhead,{far:60,seconds:4,mine:t=>({aim:[0,30,40],[slot]:t>1}),each:b=>{b.drones=[{who:1,team:b.fighters[1].team,zone,at:new Vector3(2.5,30,40),vel:new Vector3(),r:1.7}]}})
    assert.ok(of('flak').some(e=>e.met==='drone'));const hits=of('hit',1);assert.ok(hits.length&&hits.every(h=>h.struck===zone))
  },
  'the barrels of the twin guns take turns'(){
    const [m,slot]=wears(broadside,'guns'),back=[0,0]
    const {of}=duel(m,thunderhead,{seconds:3,mine:()=>({[slot]:true}),each:b=>[0,1].forEach(i=>back[i]=Math.max(back[i],b.fighters[0].drive.cues['shot'+i+'.guns']??0))})
    const mounts=of('fire',0).filter(e=>e.weapon==='guns').map(e=>e.mount);assert.ok(mounts.length>=4);mounts.forEach((n,i)=>assert.equal(n,'guns.'+(i%2+1)));assert.deepEqual(back.map(n=>n>.8),[true,true])
  }
}
let failed=0
for(const [name,run] of Object.entries(tests).filter(([n])=>process.argv.slice(2).every(a=>n.includes(a)))){
  try{run();console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n     '+e.message.split('\n')[0])}
}
process.exitCode=failed?1:0
