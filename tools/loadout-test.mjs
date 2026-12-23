// What mechs can carry: the rules of a loadout, and every item in every slot that takes it. An argument picks tests
// by a part of their name, and an item id after it only that item: node tools/loadout-test.mjs works plasma
import assert from 'node:assert/strict'
import {availableParallelism} from 'node:os'
import {Worker, isMainThread, parentPort} from 'node:worker_threads'
import {ITEMS} from '../src/armory/index.js'
import {SLOTS, TAKES} from '../src/armory/slots.js'
import {cargo, choices, fits, read, tidy, weigh} from '../src/armory/loadout.js'
import {Battle} from '../src/combat/battle.js'
import {skips} from '../src/arena/gunnery.js'
import {mechIds, loadMech} from './mechs.mjs'

const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)]))),all=Object.values(mechs)
const {kestrel,thunderhead,longreach,broadside,stiletto}=mechs
// Two mechs that face each other, `far` metres apart, and what happens while the first one pulls these triggers.
function meet(mech,far=30,foe=thunderhead,more={}){
  const battle=new Battle({seed:5,toughness:50,fighters:[{mech,at:[0,0]},{mech:foe,at:[0,far],yaw:Math.PI}],...more}),[f,e]=battle.fighters
  const run=(seconds,input={},each)=>{
    const events=[]
    for(let i=0;i<seconds*120;i++){f.drive.pos.set(0,0,0);e.drive.pos.set(0,0,far);events.push(...battle.step([{aim:e.centre.toArray(),target:1,...typeof input==='function'?input(i/120):input}]));each?.()}
    return events
  }
  return {battle,f,e,run}
}
const mine=(events,type,weapon)=>events.filter(e=>e.type===type&&(e.who===0||e.by===0)&&(!weapon||e.weapon===weapon))
const slots=mech=>SLOTS.flatMap(slot=>choices(mech,slot).map(item=>({slot,item})))

const tests={
  'what makes a class belongs to it alone'(){
    const own={shield:'kestrel',rotary:'broadside',howitzers:'thunderhead',rail:'longreach',smg:'stiletto'}
    for(const [id,home] of Object.entries(own))for(const mech of all){
      const has=SLOTS.filter(slot=>fits(mech,slot,ITEMS[id]))
      assert.equal(has.length>0,mech.id===home,`${id} on ${mech.id}`)
      if(mech.id===home)assert.ok(SLOTS.some(s=>mech.armory.slots[s]?.fixed&&mech.armory.stock[s]===id),id+' can be taken off')
    }
  },
  'a loadout keeps what fits and drops the rest'(){
    assert.deepEqual(tidy(kestrel,{left:'pike',right:null,shoulders:'nothing',hip:null}),{...kestrel.armory.stock,hip:null})
    assert.deepEqual(tidy(kestrel,{back:'gunrack',spare:'breach'}),{...kestrel.armory.stock,back:'gunrack',spare:'breach'})
    assert.equal(tidy(kestrel,{back:'gunrack',spare:'pike'}).spare,null,'a gun in the hand is not in the rack as well')
    assert.deepEqual(read('left:plasma,back:none'),{left:'plasma',back:null})
    for(const m of all){assert.deepEqual(tidy(m,m.armory.stock),m.armory.stock);assert.equal(m.wear(),m);assert.equal(m.wear({hip:null}),m.wear({hip:null}),'the same loadout is built twice')}
  },
  'everything counts against one weight'(){
    for(const m of all){
      const base=weigh(m,{});assert.ok(!base.over&&base.pace===1,m.id+' is too heavy as it comes')
      for(const {slot,item} of slots(m)){
        const {tonnes,pace}=weigh(m,{[slot]:item.id}),more=item.mass-cargo({[slot]:m.armory.stock[slot]})
        assert.ok(Math.abs(tonnes-base.tonnes-more)<.11,`${m.id} ${item.id}: ${tonnes} t`)
        assert.ok(more>.1?pace<1:more<-.1?pace>1:true,`${m.id} ${item.id} does not feel its weight`)
        const w=m.wear({[slot]:item.id});assert.ok(Math.abs(w.chassis.mass*40-tonnes)<.01);assert.ok(Math.abs(w.chassis.boost-(m.chassis.boost)*pace)<.01)
      }
      // No class can have the heaviest thing in every slot.
      const most=Object.fromEntries(SLOTS.map(s=>[s,choices(m,s).sort((a,b)=>b.mass-a.mass)[0]?.id??null]))
      assert.ok(weigh(m,most).over,m.id+' never has to choose')
    }
  },
  'every item says what it is'(){
    for(const [id,item] of Object.entries(ITEMS)){
      assert.equal(item.id,id);assert.ok(!/[LR]$/.test(id));assert.ok(Object.values(TAKES).includes(item.slot),id+' has no slot')
      for(const key of ['name','text','good','cost'])assert.ok(typeof item[key]==='string'&&item[key],id+' has no '+key)
      assert.ok(item.mass>0,id+' weighs nothing')
      if(item.slot!=='armor'&&!item.built)assert.ok(item.weapon||item.gear,id+' does nothing')
    }
  },
  ...Object.fromEntries(all.map(mech=>[`every item works on ${mech.id}`,only=>{
    for(const {slot,item} of slots(mech)){
      if(only&&item.id!==only)continue
      const tag=mech.id+' '+slot+':'+item.id,worn=mech.wear({[slot]:item.id}),row=worn.items.find(i=>i.slot===slot)
      assert.equal(row.id,item.id);assert.equal(worn.wear({[slot]:mech.armory.stock[slot]}),mech,tag+' does not come off again')
      const id=slot==='left'?item.id+'L':item.id,w=worn.weapons[id]
      if(item.weapon&&w.kind!=='gear'){
        const {run}=meet(worn,Math.min(30,w.range*.7)),events=[...run(1),...run(8,{[row.trigger]:true})]
        assert.ok(mine(events,'fire',id).length,tag+' does not fire');assert.ok(mine(events,'hit',id).some(e=>e.damage>0),tag+' hits nothing')
        assert.ok(worn.zones[id]||w.mounts.every(m=>worn.mounts[m]),tag+' can not be shot off')
      }
      if(item.gear&&slot!=='armor'){
        const {f,run}=meet(worn),s=f.system(item.id);assert.ok(s,tag+' is no gear');assert.equal(s.trigger,row.trigger)
        run(.5);assert.ok(!s.pressed);run(1/120,{[row.trigger]:true});assert.ok(s.pressed,tag+' does not hear its button')
      }
    }
  }])),
  // Every gun points at the target, near and far, on its feet and in the stance. The hand that the stance needs is idle.
  'the arms bring any gun to bear'(){
    for(const mech of all)for(const wear of [{},{left:'pike'},{right:'breach'},{left:'harpoon'},{shoulders:'flak'}])for(const brace of [false,true])for(const far of [25,80]){
      const worn=mech.wear(wear),{f,e,run}=meet(worn,far);run(4,{brace})
      for(const w of Object.values(worn.weapons)){
        if(!w.hand&&w.id!=='flak'||w.arc||w.drop||brace&&mech.brace?.rests===w.place)continue
        const {at,dir}=f.drive.muzzle(w.mounts[0]),off=dir.angleTo(e.centre.clone().sub(at))*180/Math.PI
        assert.ok(off<3,`${w.id} of ${mech.id} points ${off.toFixed(0)} degrees past a target ${far} m away${brace?' in its stance':''}`)
      }
    }
  },
  'every gun fires in the stance too'(){
    for(const mech of all){
      const {f,run}=meet(mech,25);run(3,{brace:true})
      for(const w of Object.values(mech.weapons))if(w.place!==mech.brace?.rests||!w.place){
        if(skips(f,f.weapons[w.id]))continue
        assert.ok(mine(run(5,{brace:true,[w.slot]:true}),'fire',w.id).length,`${w.id} of ${mech.id} is silent`);run(2,{brace:true})
      }
    }
  },
  'a stance can keep a hand busy'(){
    const {run}=meet(longreach);run(3,{brace:true})
    assert.ok(!mine(run(3,{brace:true,secondary:true}),'fire','machinegunL').length);run(2)
    assert.ok(mine(run(3,{secondary:true}),'fire','machinegunL').length)
  },
  'two alike are two guns'(){
    const {run}=meet(broadside),events=[...run(1),...run(4,{primary:true})]
    assert.ok(mine(events,'fire','rotary').length&&!mine(events,'fire','rotaryL').length,'one button fires both guns')
    assert.ok(mine(run(4,{secondary:true}),'fire','rotaryL').length)
  },
  'the left gun goes with its arm'(){
    const {f,run}=meet(broadside);run(.5)
    Object.assign(f.zones.armL,{hp:0,lost:true});f.touch()
    assert.ok(!mine(run(4,{secondary:true}),'fire','rotaryL').length,'a lost arm shoots')
    assert.ok(mine(run(3,{primary:true}),'fire','rotary').length,'and takes the other one with it')
  },
  'a tap fires a row of rockets, and holding the button all of them'(){
    const shots=hold=>{const {run}=meet(broadside,40);run(1);return mine(run(4,t=>({special:t<hold})),'fire','rockets').length}
    assert.equal(shots(.05),6);assert.equal(shots(3),18)
  },
  'a gun for the stance does not fire without it'(){
    for(const mech of all)for(const w of Object.values(mech.weapons))if(w.stance){
      const {f}=meet(mech);assert.ok(skips(f,f.weapons[w.id]),mech.id+' '+w.id)
    }
  },
  'smoke and the anti-missile gun share the hip'(){
    const {f,run}=meet(kestrel);run(.5)
    assert.equal(run(.5,{hip:true}).filter(e=>e.type==='smoke').length,1);assert.equal(f.system('smoke').left,f.system('smoke').full-1)
    const guard=meet(kestrel.wear({hip:'interceptor'}));guard.run(.5);assert.equal(guard.f.system('interceptor').on,false)
    guard.run(.1,{hip:true});guard.run(.5);guard.run(.1,{hip:true});assert.equal(guard.f.system('interceptor').on,true,'it can not be switched off again')
  }
}

// Each processor takes the next test.
if(isMainThread){
  const [part='',only]=process.argv.slice(2),names=Object.keys(tests).filter(n=>n.includes(part)).sort((a,b)=>b.includes('works on')-a.includes('works on'))
  await Promise.all(Array.from({length:Math.min(availableParallelism(),names.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url)),next=()=>names.length?worker.postMessage([names.shift(),only]):worker.terminate().then(done)
    worker.on('message',name=>{console.log('ok  ',name);next()});worker.on('error',fail);next()
  })))
}else parentPort.on('message',([name,only])=>{tests[name](only);parentPort.postMessage(name)})
