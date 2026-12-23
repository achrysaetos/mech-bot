// The rules of a match and the computer pilots, without a browser. Covers every mech folder.
import assert from 'node:assert/strict'
import {Match, RULES} from '../src/arena/match.js'
import {grounds, stations} from '../src/arena/grounds.js'
import {clearance} from '../src/arena/paths.js'
import {governor} from '../src/arena/governor.js'
import {mechIds, loadMech} from './mechs.mjs'

const mechs=await Promise.all(mechIds().map(loadMech)),kestrel=mechs.find(m=>m.id==='kestrel')
const run=(match,seconds=420,each=()=>{})=>{for(let i=0;i<seconds*120&&match.phase!=='over';i++)each(match.step(),match);return match}
const levels=[{skill:.35},{skill:.9}],single={rounds:{duel:null}}

// Frame times for a card that needs `pixels` ms for a full picture on top of `fixed` ms.
const settle=(fixed,pixels,screen=1000/60)=>{const g=governor();for(let i=0;i<2000;i++)g.frame(Math.max(screen,fixed+pixels*g.scale**2));return g.scale}
assert.equal(settle(4,10),1,'a fast card keeps every pixel')
assert.ok(settle(4,24)<.9&&settle(4,24)>.6,'a slow card draws fewer pixels')
assert.equal(settle(4,10,1000/30),1,'a 30 Hz screen keeps every pixel')
const jerky=governor();for(let i=0;i<2000;i++)jerky.frame(i%400?1000/60:215)
assert.equal(jerky.scale,1,'a hitch now and then keeps every pixel')

for(const ground of grounds){
  const solids=new Match({entries:[{mech:kestrel},{mech:kestrel}],ground}).battle.solids
  for(let n=2;n<=16;n++)for(const teams of [Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>i%2)]){
    const at=stations(ground,teams).map(s=>s.at)
    at.forEach(([x,z],i)=>{
      assert.ok(Math.hypot(x,z)<ground.radius-6,'a start is outside the arena')
      for(const s of solids)assert.ok(clearance(s,x,z)>5,`start ${i} of ${n} stands in the scenery`)
      for(const [u,v] of at.slice(0,i))assert.ok(Math.hypot(x-u,z-v)>11,`${n} starts are too close together`)
    })
  }
}
console.log('Starting places keep clear of scenery and each other')

const cast=Array.from({length:Math.max(6,mechs.length)},(_,i)=>({mech:mechs[i%mechs.length]}))
const trail=m=>JSON.stringify([m.battle.snapshot(),m.tally,m.standings])
const [one,two]=[0,1].map(()=>run(new Match({entries:cast,seed:11})))
assert.equal(trail(one),trail(two),'the same seed must give the same fight')
assert.deepEqual(one.tally.map(t=>t.place).sort((a,b)=>a-b),cast.map((_,i)=>i+1))
assert.equal(one.winner,one.battle.fighters[one.standings[0]].team)
assert.ok(one.tally.every(t=>t.landed<=t.fired))
console.log(`A brawl of ${cast.length} ends after ${one.battle.time.toFixed(0)} s, and the same way twice`)

// Nobody moves: the closing ring has to end it.
const still=run(new Match({entries:[{mech:kestrel,pilot:'player'},{mech:kestrel,pilot:'player'},{mech:kestrel,pilot:'player'}],rules:{limit:{brawl:3}}}))
assert.equal(still.phase,'over')
assert.ok(still.battle.time<RULES.countdown+3+RULES.closing+1)
assert.ok(still.tally.every(t=>t.dealt===0&&t.downs===0))
assert.equal(still.winner,null,'mechs that the ring kills at the same moment draw')
const wide=new Match({entries:still.entries,rules:{limit:{brawl:3}}}),[mid,out]=wide.battle.fighters
mid.drive.pos.set(20,0,0)
run(wide,RULES.countdown+3+RULES.closing*.5)
assert.ok(mid.health===1&&out.health<1,'the ring burns only what stands outside it')

// A mech without weapons is counted out, and whoever shot it last gets the knockout.
const bare=new Match({entries:[{mech:kestrel,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:2})
run(bare,RULES.countdown+1)
for(const w of Object.values(bare.battle.fighters[1].weapons))w.disabled=true
bare.record({type:'hit',who:1,by:0,damage:1,weapon:'pike',shot:0,time:bare.battle.time})
let fall=null
run(bare,RULES.count+2,events=>fall??=events.find(e=>e.type==='down'))
assert.equal(fall?.who,1);assert.ok(fall.unarmed&&!fall.ring);assert.equal(fall.by,0);assert.equal(bare.tally[0].downs,1)
assert.equal(bare.winner,bare.battle.fighters[0].team)
console.log('The ring and the count both end a match')

for(const mech of mechs){
  const used=new Set()
  const m=run(new Match({entries:[{mech,pilot:{skill:.65}},{mech:kestrel,pilot:'player'}],seed:5,rules:single}),RULES.countdown+RULES.limit.duel,events=>events.forEach(e=>e.type==='fire'&&used.add(e.weapon)))
  assert.equal(m.winner,m.battle.fighters[0].team,mech.id+' cannot beat a target that stands still before the ring closes')
  assert.deepEqual(Object.keys(mech.weapons).filter(id=>!used.has(id)),[],mech.id+' never fires these weapons')
  assert.equal(m.tally[0].downs,1)
  console.log(mech.id,'beats a still target in',m.battle.time.toFixed(0),'s')
}
const uneven=run(new Match({entries:[0,1,1].map(team=>({mech:kestrel,team})),seed:3}))
assert.equal(uneven.mode,'teams');assert.equal(uneven.winner,1,'two against one')
let better=0,looks=0,inside=0,jammed=0
const bouts=16
for(let i=0;i<bouts;i++){
  const mech=mechs[i%mechs.length]
  const m=run(new Match({entries:[{mech,pilot:levels[i%2]},{mech,pilot:levels[1-i%2]}],seed:30+i}),420,(_,m)=>{
    if(m.battle.tick%30||m.phase==='ready')return
    for(const p of m.pilots){
      const {pos}=p.f.drive;if(!p.f.alive)continue
      looks++;jammed+=p.detour>0
      inside+=Math.hypot(pos.x,pos.z)>m.ground.radius-p.f.mech.chassis.radius-.5
    }
  })
  better+=m.winner===(i%2?0:1)
}
assert.ok(better>=bouts*.8,`the better pilot won only ${better} of ${bouts}`)
assert.ok(jammed/looks<.03,'pilots get stuck');assert.ok(inside/looks<.1,'pilots hug the wall')
console.log(`The better pilot wins ${better} of ${bouts}. Stuck ${(jammed/looks*100).toFixed(1)}%, at the wall ${(inside/looks*100).toFixed(1)}% of the time`)
