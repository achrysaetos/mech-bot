// The words for damage: every piece of every mech, at every stage, for its pilot and for the rival's gunner. No browser.
import assert from 'node:assert/strict'
import './assets.mjs'
import {loadMech, mechIds} from './mechs.mjs'
const {broken, condition, coreWord, faults, news}=await import('../src/arena/condition.js'),{Battle}=await import('../src/combat/battle.js')

const mechs=await Promise.all(mechIds().map(loadMech)),kestrel=mechs.find(m=>m.id==='kestrel')
const meet=mech=>{const battle=new Battle({seed:1,fighters:[{mech},{mech,at:[0,40],yaw:Math.PI}]});battle.step([]);return [battle,battle.fighters[0]]}
const settle=battle=>battle.step([])
const tests={
  'a whole mech has nothing to say'(){
    for(const m of mechs){const [,f]=meet(m);assert.deepEqual(faults(f),[]);assert.equal(broken(f),'nothing');for(const z in f.zones)assert.equal(condition(f,z),'',m.id+' '+z)}
  },
  'every piece has words of its own at every stage, short ones, and none is left over'(){
    for(const m of mechs)for(const [stage,wear] of [[1,.3],[2,.7],[3,1]]){
      const [battle,f]=meet(m);f.wound(Object.fromEntries(Object.keys(f.works).map(w=>[w,wear])));settle(battle)
      const list=faults(f),pieces=Object.values(f.works).filter(w=>f.zones[w.zone]&&!f.stowed.has(w.zone))
      assert.equal(list.length,pieces.length);assert.ok(list.every(x=>Math.floor(x.stage)===stage||x.stage>=3))
      for(const x of list){assert.ok(!/undefined|null|\*|  /.test(x.text+(x.seen??'')),x.text);assert.ok(x.text.length<52,x.text);assert.equal(!!x.seen,stage>1,x.text)}
      // Two thrusters of one side share their words, everything else can be told apart.
      const seen=list.filter(x=>!/thruster/.test(x.text)).map(x=>x.text);assert.deepEqual(seen.filter((t,i)=>seen.indexOf(t)!==i),[],m.id)
    }
  },
  'left is the left of the mech, and a bent barrel shoots where the words say'(){
    const twin=kestrel.wear({shoulders:'guns'}),[battle,f]=meet(twin);f.wound({'knee.L':.7,'barrel.guns':1});f.works['barrel.guns'].bent=[-1,0];settle(battle)
    const text=faults(f).map(x=>x.text);assert.ok(text.includes('Left knee slipping')&&text.includes('Twin guns barrel bent badly, shoots right'))
    assert.ok(f.drive.locate('knee.L',twin.joints['knee.L'].at).x>0,'left is +x for a mech that looks along +z')
    const dir=f.drive.muzzle(f.weapons.guns?.spec.mounts[0]??twin.works['barrel.guns'].mounts[0]).dir,spec=Object.values(f.weapons).find(w=>w.spec.mounts.includes(twin.works['barrel.guns'].mounts[0])).spec
    assert.ok(battle.ask('line',battle.line(f,spec,f.centre,dir.clone()),f,spec,twin.works['barrel.guns'].mounts[0]).x<dir.x-.02)
  },
  'a part under the crosshair: its armour, and the worst thing in it'(){
    const [battle,f]=meet(kestrel);f.wound({'knee.L':.7,'hip.L':.3});f.zones.legL.plate.front=0;settle(battle)
    assert.equal(condition(f,'legL'),'Armour open in front, knee slipping');assert.equal(condition(f,'legR'),'')
    f.zones.legR.plate.rear*=.2;assert.equal(condition(f,'legR'),'Armour cracked')
    f.mend('legL',1);f.mend('legR',1);settle(battle);assert.equal(condition(f,'legL')+condition(f,'legR'),'')
  },
  'the core has a word, and only the last two are calls'(){
    const [,f]=meet(kestrel),z=f.zones.core,at=k=>{z.hp=z.max*k;return [coreWord(f),faults(f).length]}
    assert.deepEqual([1,.6,.4,.1].map(at),[['holds',0],['cracked',0],['breached',1],['going',1]])
  },
  'events: one short line, or none'(){
    const [battle,f]=meet(kestrel.wear({armor:'bricks'})),of=(type,more)=>news({type,who:0,...more},f)
    assert.deepEqual(of('breach',{zone:'core',side:'rear'}),{own:'Back plate gone',seen:'Back plate gone'})
    assert.equal(of('fail',{work:'knee.R',stage:1}),null);assert.deepEqual(of('fail',{work:'knee.R',stage:2}),{seen:'Right knee is going'})
    assert.deepEqual(of('buckle',{leg:'L'}),{own:'Left knee gave way',seen:'Its left knee gave way'})
    assert.equal(of('zone',{zone:'armR'}).own,'Right arm gone');assert.equal(of('zone',{zone:'legL'}).own,'Left leg dead');assert.equal(of('zone',{zone:'brick0'}),null);assert.equal(of('hit',{}),null)
    battle.damage(battle.fighters[1],f,'armR',1e5,'test',f.centre,f.centre.set(0,0,1));assert.match(broken(f),/^right arm/)
  }
}
let failed=0
for(const [name,test] of Object.entries(tests))try{test();console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n'+e.stack)}
process.exit(failed?1:0)
