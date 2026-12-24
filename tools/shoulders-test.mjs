// The mortar, the flak gun and the twin guns: the spot that is marked, shells that burst beside their target, and
// barrels that take turns. An argument picks tests by a part of their name.
import assert from 'node:assert/strict'
import {Battle} from '../src/combat/battle.js'
import {spotted, reaches} from '../src/armory/items/mortars/rules.js'
import {loadMech} from './mechs.mjs'

const [kestrel,stiletto,broadside,thunderhead]=await Promise.all(['kestrel','stiletto','broadside','thunderhead'].map(loadMech))
const flat=([x,,z],[a,,b])=>Math.hypot(x-a,z-b)
// Two mechs that face each other. `mine` and `theirs` give their inputs, `each` looks at the battle after every tick.
function duel(mech,foe,{far=45,seconds=6,solids=[],mine=()=>({}),theirs=()=>({}),each,hold=true,toughness=50}={}){
  const battle=new Battle({seed:5,toughness,arena:{solids},fighters:[{mech,at:[0,0]},{mech:foe,at:[0,far],yaw:Math.PI}]}),[f,e]=battle.fighters,events=[]
  for(let i=0;i<seconds*120;i++){
    if(hold){f.drive.pos.set(0,0,0);e.drive.pos.set(0,0,far)}
    const t=i/120,new_=battle.step([{aim:e.centre.toArray(),target:1,...mine(t,e,f)},{aim:f.centre.toArray(),target:0,...theirs(t,e,f)}])
    events.push(...new_);each?.(battle,t)
  }
  return {battle,f,e,events,of:(type,who)=>events.filter(x=>x.type===type&&(who===undefined||x.who===who))}
}
const slid=(drive,mech,joint)=>{const {parent,at}=mech.joints[joint];return drive.locate(joint,at).distanceTo(drive.locate(parent,at))}
const turn=({drive,mech},[x,,z])=>{const off=Math.atan2(x-drive.pos.x,z-drive.pos.z)-drive.yaw;return Math.max(-1,Math.min(1,Math.atan2(Math.sin(off),Math.cos(off))*3.4/mech.chassis.turn))}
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
  'a crosshair ahead of a mech that runs marks that place, and not one far behind it'(){
    const [m,slot]=wears(kestrel,'mortars'),{of}=duel(m,stiletto,{far:45,hold:false,seconds:3,theirs:()=>({side:1,boost:true}),mine:(t,e)=>({aim:e.centre.clone().addScaledVector(e.drive.vel,1.2).toArray(),[slot]:t>1})}),[mark]=of('mark',0)
    assert.ok(mark);const {battle,f,e}=duel(m,stiletto,{far:45,seconds:.1});e.drive.vel.set(24,0,0)
    const aim=e.centre.clone().addScaledVector(e.drive.vel,1.2).toArray();assert.ok(flat(spotted(battle,f,f.weapons.mortars.spec,aim),aim)<.1)
  },
  'an enemy close behind a wall does not pull the mark onto the wall'(){
    const [m,slot]=wears(kestrel,'mortars'),wall={at:[0,28],size:[20,9.4,5]}
    const {of}=duel(m,stiletto,{far:36,solids:[wall],seconds:4,mine:t=>({aim:[0,6,25.5],[slot]:t<.3})}),[mark]=of('mark',0)
    assert.ok(mark.at[2]>31,'the mark is at '+mark.at);assert.ok(of('hit',1).length)
  },
  'no spot is called before the pipes point there, and then every bomb goes there'(){
    for(const mech of [kestrel,broadside,stiletto]){
      const [m,slot]=wears(mech,'mortars'),spot=[8,0,-45]
      const {of}=duel(m,thunderhead,{seconds:7,mine:(t,e,f)=>({aim:t<.5?[0,0,45]:spot,steer:t<.5?0:turn(f,spot),[slot]:t>.5&&t<.7})}),[mark]=of('mark',0),hits=of('impact',0)
      assert.ok(mark,mech.id+' never calls it');assert.equal(hits.length,6);for(const h of hits)assert.ok(flat(h.at,spot)<mark.radius,`${mech.id}: ${flat(h.at,spot).toFixed(1)} m off`)
      assert.ok(Math.abs(mark.time+mark.left-hits[0].time)<.15)
    }
  },
  'a mark lies there until its last bomb is down, and goes when the salvo is called off'(){
    const [m,slot]=wears(kestrel,'mortars'),lie=[],last=[]
    for(const stun of [0,1]){
      const {of}=duel(m,thunderhead,{seconds:6,mine:t=>({[slot]:t<.3}),each:(b,t)=>{const [f]=b.fighters;if(stun&&f.weapons.mortars.called)f.stun=.5;if(b.marks.length)lie[stun]=t}})
      last[stun]=of('impact',0).at(-1)?.time
    }
    assert.ok(Math.abs(lie[0]-last[0])<.05);assert.equal(last[1],undefined);assert.ok(lie[1]<1,'it lies there for '+lie[1])
  },
  'a pipe goes down with each bomb, and all six are up again when it is loaded'(){
    const [m,slot]=wears(kestrel,'mortars'),rest=m.joints['mortars:pipe0'].at,low=[]
    // How far each pipe has slid down into its block.
    const {f,of}=duel(m,thunderhead,{seconds:12,mine:t=>({[slot]:t<.3}),each:b=>{const {drive}=b.fighters[0];low.push([0,1,2,3,4,5].map(i=>slid(drive,m,'mortars:pipe'+i)))}})
    const deepest=[0,1,2,3,4,5].map(i=>Math.max(...low.map(row=>row[i]))),first=[0,1,2,3,4,5].map(i=>low.findIndex(row=>row[i]>.3))
    assert.equal(of('fire',0).length,6);assert.equal(new Set(of('fire',0).map(e=>e.mount)).size,6,'every pipe has one bomb')
    assert.ok(deepest.every(d=>d>.5),'a pipe stays up: '+deepest.map(d=>d.toFixed(2)));assert.deepEqual([...first].sort((a,b)=>a-b),first,'they do not go down in turn')
    assert.ok(low.slice(Math.round(10*120)).every(row=>row.every(d=>d<.01))&&rest,'a pipe is still down');assert.equal(f.weapons.mortars.turn,0)
  },
  'a salvo that a jam cuts short costs the whole reload'(){
    const [m,slot]=wears(kestrel,'mortars')
    const {of}=duel(m,thunderhead,{seconds:12,mine:()=>({[slot]:true}),each:b=>{
      const w=b.fighters[0].weapons.mortars
      if(w.phase==='firing'&&w.left===3&&!w.stuck){w.stuck=true;w.jam={left:1.6,time:1.6};w.phase='ready';w.left=0}
    }}),shots=of('fire',0).map(e=>e.time)
    assert.ok(shots.length>3);assert.ok(shots[3]-shots[2]>9,`it fires again after ${(shots[3]-shots[2]).toFixed(1)} s`);assert.equal(of('fire',0)[3].mount,'mortars.1')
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
  'a low wall covers the legs from flak, and not what stands above it'(){
    const [m,slot]=wears(kestrel,'flak'),{of}=duel(m,thunderhead,{solids:[{at:[5.5,45],size:[1.5,6.8,16]}],mine:(t,e)=>({aim:[e.centre.x+8.5,e.centre.y+2,e.centre.z],[slot]:t>1})})
    assert.ok(of('flak').some(e=>e.met==='mech'));assert.ok(of('hit',1).length)
  },
  'a shield that splinters break no longer carries the stance'(){
    const [m,slot]=wears(stiletto,'flak')
    const {e}=duel(m,kestrel,{seconds:4,theirs:()=>({[kestrel.brace.slot]:true}),mine:(t,e)=>({aim:[e.centre.x+(t>2.4?-7:7),e.centre.y,e.centre.z],[slot]:t>1}),each:b=>{const z=b.fighters[1].zones.shield;if(z&&!z.lost)z.hp=Math.min(z.hp,.01)}})
    assert.ok(e.zones.shield.lost,'nothing broke it');assert.ok(e.drive.stand.gone.has('shield'))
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
    const [m,slot]=wears(kestrel,'flak'),leap=(foe,seconds=4)=>duel(m,foe,{seconds,theirs:t=>({jump:t>1.5&&t<1.8,boost:t>1.5}),mine:(t,e)=>({[slot]:t>1.5&&t<3&&e.drive.altitude>.9})})
    const alone=duel(m,stiletto,{seconds:4,theirs:t=>({jump:t>1.5&&t<1.8})}),light=leap(stiletto),heavy=leap(thunderhead)
    assert.equal(alone.of('fall').length,0);assert.equal(light.of('swat',1).length,1)
    assert.ok(light.of('land',1)[0].time<alone.of('land',1)[0].time,'it does not come down any sooner')
    assert.equal(light.of('fall',1)[0]?.kind,'flat');assert.equal(leap(stiletto,14).of('stagger',1).length,0,'it stumbles on its own once it is up again')
    assert.equal(heavy.of('fall',1).length,0);assert.ok(heavy.of('stagger',1).length)
    assert.equal(duel(m,stiletto,{mine:()=>({[slot]:true}),seconds:4}).of('swat').length,0,'on the ground it only hurts')
  },
  'flak takes attack drones out of the air, and spares the mech that sent them'(){
    const [m,slot]=wears(kestrel,'flak'),foe=thunderhead.wear({back:'drones'});let first=null
    const {of,e}=duel(m,foe,{far:60,seconds:20,toughness:2.5,theirs:t=>({back:t<.1}),mine:(t,e,f)=>{
      const [d]=first?.battle.drones.filter(d=>d.at.distanceTo(e.middle)>20)??[];if(!d)return {}
      return {aim:d.at.clone().addScaledVector(d.vel,d.at.distanceTo(f.centre)/f.weapons.flak.spec.speed).toArray(),steer:turn(f,d.at.toArray()),[slot]:true}
    },each:battle=>{first??={battle}}})
    assert.ok(of('flak').some(b=>b.met==='drone'));assert.ok(e.zones.drone0.lost&&e.zones.drone1.lost,'they still fly')
    const met=new Set(of('flak').filter(b=>b.met==='drone').map(b=>b.shot)),hits=of('hit',1).filter(h=>met.has(h.shot))
    assert.ok(hits.length&&hits.every(h=>/^drone/.test(h.struck)),'splinters reached the mech as well')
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
