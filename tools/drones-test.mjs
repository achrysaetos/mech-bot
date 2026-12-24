// The attack drones in the rules: a trip there and back, and everything that can go wrong on it. An argument picks
// tests by a part of their name: node tools/drones-test.mjs wall
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {DRUM, LOAD} from '../src/combat/drones.js'
import {rearm} from '../src/combat/support.js'
import {mechIds, loadMech} from './mechs.mjs'

const bare=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)]))),wearing=id=>bare[id].wear({back:'drones'})
// Two mechs that face each other and stand still, unless `walk` moves the second one. `drive` gives what the first pulls.
function meet(id='kestrel',{far=45,solids,foe='longreach',toughness=50,seed=5,walk=null}={}){
  const battle=new Battle({seed,toughness,fighters:[{mech:wearing(id),at:[0,0]},{mech:bare[foe],at:[0,far],yaw:Math.PI}],...solids&&{arena:{radius:75,solids}}}),[f,e]=battle.fighters,s=f.system('drones'),log=[]
  const run=(seconds,input={},each)=>{
    const events=[]
    for(let i=0;i<Math.round(seconds*120);i++){
      const pulled=typeof input==='function'?input(i/120,i):input
      events.push(...battle.step([{aim:e.centre.toArray(),target:1,...pulled},walk?.(battle.time)??{}]))
      if(each?.(i/120)===false)break
    }
    log.push(...events);return events
  }
  const press=()=>run(1/120,{back:true}),stages=(list=log)=>list.filter(x=>x.type==='drone').map(x=>x.n+x.stage)
  const until=(test,most=40)=>{let done=false;const events=run(most,{},()=>!(done=!!test()));assert.ok(done,'it never came to that in '+most+' s');return events}
  return {battle,f,e,s,log,run,press,until,stages}
}
const shots=events=>events.filter(x=>x.type==='fire'&&x.weapon==='drones'),hits=events=>events.filter(x=>x.type==='hit'&&x.weapon==='drones')
const wound=(m,n,amount)=>{const d=m.s.drones[n];m.battle.damage(m.e,m.f,'drone'+n,amount,'rail',d.at.clone(),new Vector3(0,0,-1),{},{})}

const tests={
  'on every mech they go out, empty their drums into the enemy, come home and load'(){
    for(const id of Object.keys(bare)){
      const m=meet(id);m.press();assert.ok(m.s.on&&!m.s.ready)
      assert.ok(Object.values(m.f.mech.zones).every(z=>z.name==='drones'||!z.weapons.includes('drones')),id+': no other part takes them along when it breaks')
      m.until(()=>m.battle.drones.length===2,3)
      m.until(()=>!m.s.on,35);assert.equal(shots(m.log).length,2*DRUM,id+' brings rounds back')
      assert.ok(hits(m.log).length>1.9*DRUM,`${id}: ${hits(m.log).length} hits on one that stands still`)
      for(const n of [0,1])assert.deepEqual(m.stages().filter(x=>x[0]===''+n&&!/aim/.test(x)),['spin','throw','launch','home','catch','load'].map(x=>n+x),id)
      const wait=m.battle.time;m.until(()=>m.s.ready,LOAD+1);assert.ok(m.battle.time-wait>LOAD-3)
      assert.equal(m.battle.drones.length,0);assert.equal(m.f.aloft.size,0)
      // They lie on the rack as they did before the first trip.
      for(const d of m.s.drones){const {p,q}=m.f.drive.joints[d.hull.name];assert.ok(m.f.drive.locate(d.hull.name,d.hull.at).distanceTo(d.at)<.02);assert.ok(p.length()<40&&Math.abs(q.length()-1)<1e-6)}
    }
  },
  'they shoot at the part that the pilot has pointed at'(){
    for(const zone of ['armR','legL']){
      const m=meet('stiletto'),{mech,drive}=m.e,row=mech.hit.find(v=>v.zone===zone),at=()=>drive.locate(row.joint,row.shape==='box'?row.at:row.a.map((n,i)=>(n+row.b[i])/2)).toArray()
      m.battle.step([{aim:at(),target:1,back:true}]);const events=m.run(18,()=>({aim:at()})),on=hits(events)
      assert.ok(on.filter(x=>x.zone===zone||m.e.mech.zones[x.zone].weapons.length).length>.6*on.length,zone+': '+JSON.stringify(on.map(x=>x.zone)))
      assert.ok(on.filter(x=>x.zone===zone).length>.3*on.length,zone+': '+on.map(x=>x.zone))
    }
  },
  'one can be shot down, and its mech does not feel it'(){
    const m=meet();m.press();m.until(()=>m.s.drones[0].phase==='steady')
    const {health}=m.f,core=m.f.zones.core.hp,jolt=m.f.jolt
    wound(m,0,1e5);const zone=m.battle.events.findLast(x=>x.type==='zone');m.run(1/120)
    assert.equal(zone.zone,'drone0');assert.equal(zone.vel.length,3);assert.equal(m.f.zones.core.hp,core);assert.ok(m.f.jolt<=jolt+1e-9);assert.ok(m.f.health>=health-.1)
    wound(m,0,1e5);assert.equal(m.f.zones.core.hp,core,'a wreck in the air passes damage on')
    const low=m.s.drones[0].at.y;m.run(.8);assert.ok(m.s.drones[0].at.y<low-2,'it falls');m.run(1);assert.equal(m.s.left,1)
    m.until(()=>!m.s.on);m.until(()=>m.s.ready);const before=shots(m.log).length
    m.press();const next=m.until(()=>!m.s.on);assert.equal(shots(next).length,DRUM);assert.ok(before<2*DRUM)
    wound(m,1,1e5);m.run(.1);assert.equal(m.s.left,0);m.press();m.run(3);assert.equal(m.battle.drones.length,0)
  },
  'a shot meets a drone where it flies, and an explosion reaches it alone'(){
    const m=meet();m.press();m.until(()=>m.s.drones[1].phase==='steady');const d=m.s.drones[1],{at}=d,side=new Vector3(0,40,0)
    assert.equal(m.battle.trace(at.clone().add(side),side.clone().multiplyScalar(-1.5),.1,m.e).zone,'drone1')
    const core=m.f.zones.core.hp,hp=m.f.zones.drone1.hp
    assert.ok(m.f.bodies.length===3);m.battle.strike(m.e,{id:'rail',damage:8,splash:6,kind:'shell',shove:9},{t:0,who:null,zone:null},at.clone().add(new Vector3(0,3,0)),new Vector3(0,-1,0),{});m.run(1/120)
    assert.ok(m.f.zones.drone1.hp<hp);assert.equal(m.f.zones.core.hp,core)
  },
  'without the rack there is no way home'(){
    const m=meet();m.press();m.until(()=>m.battle.drones.length===2&&m.s.drones[0].phase==='burst')
    m.battle.damage(m.e,m.f,'drones',9999,'rail',m.f.middle,new Vector3(0,0,1),{},{});m.run(.1);assert.equal(m.battle.drones.length,2,'they fly on')
    m.until(()=>!m.battle.drones.length&&!m.s.on,40);assert.ok(shots(m.log).length>1.9*DRUM);assert.ok(m.f.zones.drone0.lost&&m.f.zones.drone1.lost)
    const n=meet();n.battle.damage(n.e,n.f,'drones',9999,'rail',n.f.middle,new Vector3(0,0,1),{},{});n.run(.1);assert.ok(n.f.zones.drone0.lost&&n.f.zones.drone1.lost,'they go with the rack that they stand on')
  },
  'they fall with their mech'(){
    const m=meet();m.press();m.until(()=>m.battle.drones.length===2);m.battle.damage(m.e,m.f,'core',1e6,'rail',m.f.middle,new Vector3(0,0,1),{},{});const events=m.run(3)
    assert.equal(events.filter(x=>x.type==='zone'&&/^drone\d/.test(x.zone)).length,2);assert.equal(m.battle.drones.length,0);assert.equal(shots(m.run(2)).length,0)
  },
  'a second press calls them home, and a third sends them on'(){
    const m=meet();m.press();m.until(()=>m.s.drones[0].rounds<DRUM-15);m.press();m.until(()=>m.s.drones.every(d=>d.phase==='home'),2);assert.ok(m.s.back)
    m.press();m.run(.1);assert.ok(m.s.drones.every(d=>d.phase!=='home'));assert.ok(!m.s.back)
    m.press();m.until(()=>!m.s.on,12);const fired=shots(m.log).length;assert.ok(fired<2*DRUM)
    // What is still in the drums does not have to be loaded.
    const back=m.battle.time;m.until(()=>m.s.ready,LOAD);assert.ok(m.battle.time-back<LOAD*.8)
  },
  'a wall is something to fly round, and nothing goes through it'(){
    const m=meet('kestrel',{solids:[{id:'wall',at:[0,22],size:[26,9,3]}]});m.press()
    const inside=p=>Math.abs(p.x)<13&&Math.abs(p.z-22)<1.5&&p.y<9
    m.run(25,{},()=>{for(const d of m.battle.drones)assert.ok(!inside(d.at),'inside the wall')})
    const on=hits(m.log).length;assert.ok(on>1.7*DRUM,on+' hits past a wall')
  },
  'they do not see through smoke'(){
    const m=meet();m.press();m.until(()=>m.s.drones[0].phase==='steady')
    m.battle.clouds.push({id:999,who:1,at:m.e.drive.pos.clone(),radius:14,life:60,left:55});m.run(1.2);const dark=m.run(6);assert.equal(shots(dark).length,0)
  },
  'boosters outrun their aim'(){
    const count=walk=>{const m=meet('kestrel',{walk,far:40,foe:'stiletto'});m.press();m.run(14);return hits(m.log).length}
    const still=count(null),boost=count(t=>({side:Math.sin(t*1.9)>0?1:-1,boost:true}))
    assert.ok(boost<still*.6,`${boost} hits against ${still}`)
  },
  'between two rounds they are on the rack, and the crew brings new ones'(){
    const m=meet();m.press();m.until(()=>m.battle.drones.length===2&&m.s.drones[0].phase==='steady');wound(m,0,1e5);m.run(.1)
    m.f.cease();m.run(1.5);assert.equal(shots(m.run(1)).length,0,'they go on after the bell')
    m.battle.restage([]);m.f.station({at:[0,-20],yaw:0});m.run(.1);assert.equal(m.battle.drones.length,0);assert.ok(!m.s.on)
    rearm(m.f);m.run(.1);assert.equal(m.s.left,2);assert.ok(m.s.ready);assert.equal(m.f.zones.drone0.hp,m.f.zones.drone0.max)
    m.press();m.until(()=>m.battle.drones.length===2,4)
  },
  'what an earlier fight has left goes into the next one'(){
    const battle=new Battle({seed:1,fighters:[{mech:wearing('kestrel'),at:[0,0],support:[{id:'drones',left:1}]},{mech:bare.longreach,at:[0,40]}]}),[f]=battle.fighters
    battle.step([]);battle.step([]);assert.equal(f.system('drones').left,1);assert.ok(f.zones.drone1.lost)
  },
  'the same fight twice'(){
    const play=()=>{const m=meet('broadside',{walk:t=>({side:Math.sin(t)})});m.press();m.run(14);return JSON.stringify([m.log,m.battle.drones.map(d=>d.at)])}
    assert.equal(play(),play())
  }
}
const only=process.argv[2];let failed=0
for(const [name,test] of Object.entries(tests)){
  if(only&&!name.includes(only))continue
  try{test();console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n     '+(e.code==='ERR_ASSERTION'?e.message:e.stack).split('\n').slice(0,6).join('\n     '))}
}
process.exitCode=failed?1:0
