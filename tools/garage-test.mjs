// What the garage remembers, without a browser: choices, won guns, old and broken saves, the next fight.
import assert from 'node:assert/strict'
import {loadMech, mechIds} from './mechs.mjs'
import {RIVALS} from '../src/arena/rivals.js'
import {gunNamed} from '../src/arsenal/index.js'
import {Match} from '../src/arena/match.js'
import {SYSTEMS} from '../src/combat/support.js'
import {load, tidy} from '../src/armory/fit.js'
import {callsOf, fitsOf, garageBook, parse, setupOf, sheetOf, stock} from '../src/garage/save.js'
import {BAYS, BERTHS, BLOCKS, START, beside, clear} from '../src/garage/plan.js'

const mechs=await Promise.all(mechIds().map(loadMech)),guns=stock(mechs),known={mechs,guns,systems:SYSTEMS,rivals:RIVALS}
const shelf=(text=null)=>({text,getItem(){return this.text},setItem(_,v){this.text=v}})
const ids=mechs.map(m=>m.id),home=Object.values(guns).filter(g=>g.home)

assert.equal(home.length,5,'one gun to win from each mech');for(const g of Object.values(guns))assert.ok(g.good&&g.cost&&BAYS[g.id],g.id+' has no words or no place on the wall')
assert.equal(mechs.length,5);assert.ok(BERTHS.length>=mechs.length)
assert.deepEqual(RIVALS.map(r=>r.mech).sort(),[...ids].sort(),'one rival for each mech')
for(const r of RIVALS){
  const mech=mechs.find(m=>m.id===r.mech)
  assert.ok(guns[r.call],r.id+' asks for a gun that exists')
  for(const s of [...r.fit.support,r.fit.spare])assert.ok(mech.support.seats.includes(s),r.id+' carries '+s+', which '+mech.id+' cannot')
  assert.equal(load(mech,tidy(mech,r.fit)).over,0,r.id+' is too heavy')
}
// Anything may be in the browser's storage. The state is always complete and possible.
for(const text of [null,'','{','null','[]','7','{"mech":"palisade","won":"all","fits":3,"record":{"won":-2}}',
  '{"mech":"kestrel","won":["breach","nothing","rail","rail","__proto__"],"rival":"constructor","fits":{"kestrel":{"support":["bricks","bricks"],"call":"rotaryR"},"stiletto":{"support":["bricks","smoke"]}}}']){
  const s=parse(text,known)
  assert.ok(ids.includes(s.mech));assert.ok(RIVALS.some(r=>r.id===s.rival));assert.ok(s.record.won>=0&&s.record.lost>=0)
  for(const g of s.won)assert.ok(guns[g].home)
  for(const m of mechs){
    const {support,call}=s.fits[m.id]
    assert.equal(new Set(support).size,2,m.id+' carries two different systems');for(const id of support)assert.ok(fitsOf(m,known).includes(id))
    assert.ok(callsOf(m,s.won,known).includes(call))
  }
}
assert.deepEqual(parse('{"won":["rail","rail","breach"]}',known).won,['rail'])

// Choices last until the next visit.
const store=shelf(),a=garageBook(store,known)
a.change({mech:'thunderhead',rival:'wren'});a.ask('siege')
const free=fitsOf(mechs.find(m=>m.id==='thunderhead'),known).find(id=>!a.state.fits.thunderhead.support.includes(id))
if(free){const [,second]=a.state.fits.thunderhead.support;a.carry(free);assert.deepEqual(a.state.fits.thunderhead.support,[second,free])}
const b=garageBook(store,known)
assert.deepEqual(b.state,a.state)
const setup=setupOf(b.state,known)
assert.equal(setup.entries[0].id,'thunderhead');assert.equal(setup.entries[0].pilot,'player');assert.equal(setup.entries[0].call,'siege')
assert.equal(setup.entries[1].id,'stiletto');assert.equal(setup.entries[1].rival,'wren');assert.ok(setup.entrance)

// A won gun hangs on the wall once, and can be asked for by every mech but the one it was built for.
const gun=home.find(g=>g.home==='stiletto').id
assert.equal(b.settle({won:true,rival:'wren',prize:gun}),gun)
assert.equal(b.settle({won:true,rival:'wren',prize:gun}),null,'the same gun is not new twice')
assert.equal(b.settle({won:false,rival:'wren',prize:'rail'}),null,'a lost fight wins nothing')
assert.equal(b.settle({won:null,prize:'rail'}),null);assert.equal(b.settle({won:true,prize:'breach'}),null,'a crane gun is no prize')
assert.deepEqual(b.state.record,{won:3,lost:1});assert.deepEqual(b.state.beaten,['wren'])
assert.ok(sheetOf(b.state,known).guns.some(g=>g.id===gun&&g.won))
b.change({mech:'stiletto'});assert.ok(!sheetOf(b.state,known).guns.some(g=>g.id===gun))
assert.throws(()=>garageBook({getItem(){return null},setItem(){}},{...known,mechs:[]}))
garageBook({getItem(){throw Error('blocked')},setItem(){throw Error('full')}},known).change({mech:'kestrel'})

// Every pair can fight as the garage sends it, and a gun that was won comes down on the crane.
for(const m of mechs)for(const r of RIVALS){
  const s=parse(JSON.stringify({mech:m.id,rival:r.id,won:home.map(g=>g.id),fits:{[m.id]:{call:home.find(g=>g.home!==m.id).id}}}),known)
  const entries=setupOf(s,known).entries.map(e=>({...e,mech:mechs.find(q=>q.id===e.id),loan:gunNamed(e.call,mechs)})),match=new Match({entries,seed:3})
  if(r!==RIVALS.find(q=>q.mech!==m.id))continue
  while(match.battle.time<9&&!match.battle.racks.length)match.step()
  assert.ok(match.battle.racks.some(q=>q.gun.id===s.fits[m.id].call),m.id+' does not get the '+s.fits[m.id].call+' that it asked for')
}

// The places where the walk to a mech ends can be stood on, and nobody ends up inside a block.
for(const p of [START.at,...BERTHS.map(b=>{const [x,,z]=beside(b,-2,0,12.5);return [x,z]})])assert.deepEqual(clear(p),p)
let at=START.at,far=0
for(let i=0;i<40000;i++){
  const way=Math.sin(i*.0007)*9+Math.sin(i*.0131)*2
  at=clear([at[0]+Math.sin(way)*.12,at[1]+Math.cos(way)*.12]);far=Math.max(far,Math.abs(at[0]))
  assert.ok(!BLOCKS.some(([x0,z0,x1,z1])=>at[0]>x0&&at[0]<x1&&at[1]>z0&&at[1]<z1),'walked into a block at '+at)
}
assert.ok(far>8,'the walk never left the aisle')
console.log('Garage: choices, saves, prizes and walking checked')
