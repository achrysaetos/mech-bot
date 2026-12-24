// Armor over the hull: plates that rounds skip off, bricks that blow outward, and what becomes of both when a limb goes.
//   node tools/armor-test.mjs
import assert from 'node:assert/strict'
import './assets.mjs'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {bites} from '../src/armory/plates/rules.js'
import {loadMech, mechIds} from './mechs.mjs'

const roster=await Promise.all(mechIds().map(loadMech)),[kestrel]=roster.filter(m=>m.id==='kestrel')
const stream={id:'w',kind:'beam',damage:10},big={id:'w',kind:'beam',damage:80},rocket={id:'w',kind:'shell',damage:40,splash:3}
function meet(mech){
  const battle=new Battle({seed:3,fighters:[{mech:kestrel.wear({armor:null})},{mech,at:[0,30],yaw:Math.PI}]})
  battle.step([{},{}])
  const [a,e]=battle.fighters,share=e.parts
  const hit=(zone,spec,{at,dir,damage=spec.damage}={})=>{
    const v=e.volumes.find(v=>v.zone===zone),out=new Vector3(0,0,1).applyQuaternion(v.turn),seen=battle.events.length
    battle.damage(a,e,zone,damage,'w',at??v.at.clone().addScaledVector(out,v.half[2]),dir??out.negate(),{},{...spec,damage})
    return battle.events.slice(seen)
  }
  return {battle,a,e,hit,share,step:()=>{battle.step([{},{}]);return [...battle.events]}}
}
const tests={
  'light rounds skip off a plate, the flatter the more, and big ones go in unless they come in very flat'(){
    assert.ok(Math.abs(bites(stream,1)-.5)<1e-9);assert.ok(bites(stream,.5)<.3);assert.ok(bites(stream,0)<.2)
    assert.equal(bites(big,1),1);assert.equal(bites(big,.5),1);assert.equal(bites(big,.1),.5)
    for(const n of [0,.5,1])assert.equal(bites(rocket,n),1)
    for(const mech of roster){
      const {hit,e}=meet(mech.wear({armor:'heavy'}))
      for(const {name,on} of Object.values(e.mech.zones).filter(z=>z.bolted&&z.on)){
        const full=e.zones[name].hp=500,square=hit(name,stream),left=e.zones[name].hp
        assert.ok(Math.abs(full-left-5)<.3,`${mech.id} ${name}: a square hit does ${full-left}`);assert.equal(square[0].type,'glance');assert.equal(square[0].zone,name)
        hit(name,big);assert.ok(Math.abs(left-e.zones[name].hp-80)<1e-6,mech.id+' '+name)
        assert.ok(/^(core|arm[LR]|leg[LR])$/.test(on),on)
      }
    }
  },
  'a limb that breaks off takes along what lies on it, and an arm still breaks off under it'(){
    for(const armor of ['heavy','bricks'])for(const mech of roster){
      const {e,hit,step,battle,a}=meet(mech.wear({armor})),mine=Object.values(e.mech.zones).filter(z=>z.on==='armL').map(z=>z.name)
      if(!e.mech.zones.armL.sheds)continue
      assert.ok(mine.length,mech.id)
      battle.damage(a,e,'armL',1e5,'w',e.middle,new Vector3(0,0,1),{},big)
      const gone=step().filter(e=>e.type==='zone'&&e.along==='armL').map(e=>e.zone)
      for(const zone of mine){assert.ok(gone.includes(zone));assert.ok(e.zones[zone].lost)}
      assert.ok(!Object.values(e.mech.zones).some(z=>z.on==='armR'&&e.zones[z.name].lost));assert.ok(!e.volumes.some(v=>mine.includes(v.zone)))
      assert.equal(step().filter(e=>e.type==='zone').length,0,'once')
      // The crew has nothing to hang them on without the arm.
      const s=e.system(armor),all=Object.values(e.mech.zones).filter(z=>z.over).length
      assert.equal(s.full,all-mine.length);hit(Object.values(e.mech.zones).find(z=>z.on==='legL').name,rocket,{damage:1e4});assert.ok(s.left<s.full)
      e.rearm();assert.equal(s.left,s.full);assert.ok(mine.every(n=>e.zones[n].lost))
      e.mend('armL',1);assert.equal(s.full,all);e.rearm();assert.equal(s.left,all)
    }
  },
  'every arm still comes off with armor on it'(){
    for(const armor of ['heavy','bricks'])for(const mech of roster)for(const side of 'LR')
      assert.equal(mech.wear({armor}).zones['arm'+side].sheds,mech.wear({armor:null}).zones['arm'+side].sheds,mech.id+' '+side)
  },
  'a brick on a leg saves the leg, and not the chest above it'(){
    for(const mech of roster){
      const {e,hit}=meet(mech.wear({armor:'bricks'})),brick=Object.values(e.mech.zones).find(z=>z.on==='legL').name,{legL,core}=e.zones
      const heard=hit(brick,rocket);assert.ok(heard.some(n=>n.type==='brick'&&n.zone===brick),mech.id)
      assert.ok(legL.max-legL.hp>0&&legL.max-legL.hp<rocket.damage*.2,mech.id+': '+(legL.max-legL.hp));assert.equal(core.hp,core.max)
    }
  },
  'light fire strips a brick and does not set it off'(){
    const {e,hit}=meet(kestrel.wear({armor:'bricks'}));let heard=[]
    for(let i=0;i<40&&!e.zones.brick0.lost;i++)heard.push(...hit('brick0',stream))
    assert.ok(e.zones.brick0.lost);assert.ok(!heard.some(n=>n.type==='brick'));assert.equal(e.zones.core.hp,e.zones.core.max)
  },
  'a mech without its plates is as quick as if it had left them at home'(){
    for(const mech of roster){
      const {e}=meet(mech.wear({armor:'heavy'}))
      for(const z of Object.values(e.mech.zones))if(z.bolted&&z.on)Object.assign(e.zones[z.name],{hp:0,lost:true})
      e.assess();const bare=mech.wear({armor:null}).chassis.walk/e.mech.chassis.walk
      assert.ok(Math.abs(e.wounds.speed/bare-1)<.03,`${mech.id}: ${e.wounds.speed.toFixed(3)} against ${bare.toFixed(3)}`)
    }
  }
}
let failed=0
for(const [name,run] of Object.entries(tests))try{run();console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n'+(e.stack||e).split('\n').slice(0,8).join('\n'))}
process.exitCode=failed?1:0
