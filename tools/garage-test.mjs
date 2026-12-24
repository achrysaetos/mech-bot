// What the garage remembers, without a browser: choices, won guns, old and broken saves, the next fight.
import assert from 'node:assert/strict'
import {loadMech, mechIds} from './mechs.mjs'
import {RIVALS} from '../src/arena/rivals.js'
import {gunNamed} from '../src/arsenal/index.js'
import {Match} from '../src/arena/match.js'
import {ITEMS} from '../src/armory/index.js'
import {choices, tidy, weigh} from '../src/armory/loadout.js'
import {SLOTS} from '../src/armory/slots.js'
import {phrases} from '../src/garage/matchup.js'
import {callsOf, garageBook, parse, setupOf, sheetOf, stock} from '../src/garage/save.js'
import {Drive} from '../src/mech/drive.js'
import {Fitted} from '../src/garage/fitted.js'
import {BAYS, BERTHS, BLOCKS, START, beside, clear} from '../src/garage/plan.js'

const mechs=await Promise.all(mechIds().map(loadMech)),guns=stock(mechs),known={mechs,guns,rivals:RIVALS}
const shelf=(text=null)=>({text,getItem(){return this.text},setItem(_,v){this.text=v}})
const ids=mechs.map(m=>m.id),home=Object.values(guns).filter(g=>g.home)

assert.equal(home.length,5,'one gun to win from each mech');for(const g of Object.values(guns))assert.ok(g.lines.every(Boolean)&&BAYS[g.id],g.id+' has no words or no place on the wall')
assert.equal(mechs.length,5);assert.ok(BERTHS.length>=mechs.length)
assert.deepEqual(RIVALS.map(r=>r.mech).sort(),[...ids].sort(),'one rival for each mech')
for(const r of RIVALS){
  const mech=mechs.find(m=>m.id===r.mech)
  assert.ok(guns[r.call],r.id+' asks for a gun that exists')
  if(r.loadout)for(const [slot,item] of Object.entries(r.loadout))assert.equal(tidy(mech,r.loadout)[slot],item,`${r.id} carries ${item}, which ${mech.id} cannot`)
  assert.ok(!weigh(mech,r.loadout??{}).over,r.id+' carries too much')
}
// Anything may be in the browser's storage. The state is always complete and possible.
for(const text of [null,'','{','null','[]','7','{"mech":"palisade","won":"all","fits":3,"record":{"won":-2}}',
  '{"mech":"kestrel","won":["breach","nothing","rail","rail","__proto__"],"rival":"constructor","fits":{"kestrel":{"loadout":{"left":"pike","right":null,"back":"constructor","hip":7,"armor":"smoke"},"call":"rotaryR"},"stiletto":{"support":["bricks","smoke"],"loadout":"all"}}}']){
  const s=parse(text,known)
  assert.ok(ids.includes(s.mech));assert.ok(RIVALS.some(r=>r.id===s.rival));assert.ok(s.record.won>=0&&s.record.lost>=0)
  for(const g of s.won)assert.ok(guns[g].home)
  for(const m of mechs){
    const {loadout,call}=s.fits[m.id]
    assert.deepEqual(tidy(m,loadout),loadout);assert.ok(ITEMS[loadout.right],m.id+' has nothing in its right hand')
    assert.ok(callsOf(m,s.won,known).includes(call))
  }
}
assert.deepEqual(parse('{"won":["rail","rail","breach"]}',known).won,['rail'])
assert.deepEqual(parse('{"won":["rotaryR","smgR","rotary"]}',known).won,['rotary','smg'],'guns that an older game stored keep their place')
for(const [old,call] of [['breach','craneBreach'],['cutter','craneCutter'],['siege','craneSiege']])assert.equal(parse(JSON.stringify({fits:{stiletto:{call:old}}}),known).fits.stiletto.call,call,'what an older game asked the crane for')
// What the crane brings is one gun with a few shots, so it must not go by the words of an armory gun with more, or of a pair.
for(const g of Object.values(guns)){assert.ok(g.text&&g.good&&g.cost,g.id+' has no words');assert.ok(!/each hand/i.test(g.text),g.id+' comes alone')}
for(const [call,item] of [['craneBreach','breach'],['craneCutter','cutter'],['craneSiege','siege']])assert.notEqual(guns[call].text,ITEMS[item].text,call)

// Choices last until the next visit.
const store=shelf(),a=garageBook(store,known)
a.change({mech:'thunderhead',rival:'wren'});a.ask('craneSiege')
a.wear('left','breach');a.wear('hip',null);assert.deepEqual([a.state.fits.thunderhead.loadout.left,a.state.fits.thunderhead.loadout.hip],['breach',null])
a.wear('right',null);assert.equal(a.state.fits.thunderhead.loadout.right,'autocannon');a.wear('shoulders','rack');assert.equal(a.state.fits.thunderhead.loadout.shoulders,'howitzers','what makes a class stays')
const b=garageBook(store,known)
assert.deepEqual(b.state,a.state)
const setup=setupOf(b.state,known)
assert.equal(setup.entries[0].id,'thunderhead');assert.equal(setup.entries[0].pilot,'player');assert.equal(setup.entries[0].call,'craneSiege')
assert.deepEqual(setup.entries[0].loadout,a.state.fits.thunderhead.loadout)
assert.equal(setup.entries[1].id,'stiletto');assert.equal(setup.entries[1].rival,'wren');assert.ok(setup.entrance)

// The sheet has a row for every place, with everything that fits there. What it says that a choice will weigh is what the
// mech weighs with it, and with too much on it goes out as its class comes.
const rowOf=(sheet,id)=>sheet.rows.find(r=>r.id===id),slotsOf=sheet=>sheet.rows.filter(r=>SLOTS.includes(r.id))
for(const m of mechs){
  const c=garageBook(shelf(),known);c.change({mech:m.id});const first=sheetOf(c.state,known)
  assert.equal(first.weight.over,0,m.id+' is too heavy as it comes');assert.deepEqual(first.rows.map(r=>r.id),[...SLOTS.filter(s=>m.armory.slots[s]),'crane','rival'])
  for(const {id,fixed,choices:all} of first.rows)assert.equal(all.filter(o=>o.on).length,1,m.id+' '+id+(fixed??''))
  for(const {id,fixed,choices:all} of slotsOf(first)){
    assert.equal(!!fixed,!!m.armory.slots[id].fixed);assert.equal(all.length,fixed?1:choices(m,id).length+(id!=='right'))
    for(const o of all){
      if(o.id)assert.ok(o.text&&o.beside&&o.lists.length===2&&o.lists.every(([,,words])=>words.length),o.id+' has no words')
      const d=garageBook(shelf(),known);d.change({mech:m.id});if(!fixed)d.wear(id,o.id)
      const {weight,speed}=sheetOf(d.state,known);assert.deepEqual([o.weight,o.speed],[weight,speed],`${m.id} with ${o.id} does not weigh what the list says`)
      assert.ok(Math.abs(weight.parts.reduce((n,p)=>n+p.mass,0)-Object.values(d.state.fits[m.id].loadout).reduce((n,i)=>n+(ITEMS[i]?.mass??0),0))<1e-9)
    }
  }
  for(const {id,choices:all} of slotsOf(first))c.wear(id,all.reduce((x,y)=>y.weight.tonnes>x.weight.tonnes?y:x).id)
  const heavy=sheetOf(c.state,known);if(heavy.weight.over)assert.deepEqual(setupOf(c.state,known).entries[0].loadout,{});else assert.ok(heavy.weight.tonnes<=heavy.weight.limit)
}

// The marks beside a choice are about the rival that you chose.
const seen=(mech,rival,slot,item)=>{const c=garageBook(shelf(),known);c.change({mech,rival});const {pro,con}=rowOf(sheetOf(c.state,known),slot).choices.find(o=>o.id===item);return [pro,con]}
const said=(text,mech)=>phrases(text,mechs.find(m=>m.id===mech).wear({})).filter(p=>p.hit).map(p=>p.text)
assert.deepEqual(said('hot guns, the shield','kestrel'),['The shield']);assert.deepEqual(said('hot guns, the shield','stiletto'),[]);assert.deepEqual(said('Kestrel’s shield','kestrel'),['Kestrel’s shield'])
assert.deepEqual(said('slow mechs, worn parts','thunderhead'),['Slow mechs']);assert.deepEqual(said('fast mechs, runners','stiletto'),['Fast mechs','Runners']);assert.deepEqual(said('a phrase that nobody knows','kestrel'),[])
assert.deepEqual(said("distance, and your footing",'longreach'),['Distance, and your footing'],'one thing is cut in two')
assert.deepEqual(seen('stiletto','sable','right','smg')[1],true,'a submachine gun is short against a sniper')
assert.deepEqual(rowOf(sheetOf(parse('{"mech":"kestrel","rival":"wren"}',known),known),'rival').choices.map(o=>o.id),RIVALS.map(r=>r.id))
for(const m of mechs)for(const r of RIVALS){
  const all=slotsOf(sheetOf(parse(JSON.stringify({mech:m.id,rival:r.id}),known),known)).flatMap(row=>row.choices)
  assert.ok(all.some(o=>o.pro)&&all.some(o=>o.con),`nothing that ${m.id} can carry is good or bad against ${r.id}`)
}

// A won gun hangs on the wall once, and can be asked for by every mech but the one it was built for.
const gun=home.find(g=>g.home==='stiletto').id
assert.equal(b.settle({won:true,rival:'wren',prize:gun}),gun)
assert.equal(b.settle({won:true,rival:'wren',prize:gun}),null,'the same gun is not new twice')
assert.equal(b.settle({won:false,rival:'wren',prize:'rail'}),null,'a lost fight wins nothing')
assert.equal(b.settle({won:null,prize:'rail'}),null);assert.equal(b.settle({won:true,prize:'craneBreach'}),null,'a crane gun is no prize')
assert.deepEqual(b.state.record,{won:3,lost:1});assert.deepEqual(b.state.beaten,['wren'])
assert.ok(rowOf(sheetOf(b.state,known),'crane').choices.some(g=>g.id===gun&&g.beside==='won'))
b.change({mech:'stiletto'});assert.ok(!rowOf(sheetOf(b.state,known),'crane').choices.some(g=>g.id===gun))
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

// What a mech that sleeps lost and got back hangs where it belongs, also when it was still under way.
{
  const mech=mechs.find(m=>m.id==='broadside'),other=mech.wear(RIVALS.find(r=>r.mech==='broadside').loadout),drive=new Drive(mech),fitted=new Fitted(mech,{detail:'crowd'}),run=t=>{for(;t>0;t-=1/30)fitted.update(1/30,drive)}
  drive.pose();fitted.view.apply(drive)
  const spots=()=>fitted.view.names.map(n=>fitted.view.node(n).position.clone()),was=spots()
  for(const wait of [.2,.45,2]){
    fitted.wear(other);run(wait);fitted.wear(mech,{still:true});run(.05)
    spots().forEach((p,i)=>assert.ok(p.distanceTo(was[i])<.01,fitted.view.names[i]+' hangs '+p.distanceTo(was[i]).toFixed(1)+' m away after '+wait+' s'))
  }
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
