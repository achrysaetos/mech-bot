// node tools/seams-test.mjs [name]   Where parts of the armory meet that were built apart: gear against gear, and gear across rounds.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {controls} from '../src/arena/readout.js'
import {Match} from '../src/arena/match.js'
import {grounds} from '../src/arena/grounds.js'
import {crane} from '../src/arsenal/index.js'
import {mechIds, loadMech} from './mechs.mjs'

const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)])))
const meet=(mine,its,{far=24,...more}={})=>{
  const battle=new Battle({seed:5,toughness:40,parts:.25,fighters:[{mech:mine,team:0,at:[0,0]},{mech:its,team:1,at:[0,far],yaw:Math.PI}],...more})
  return {battle,f:battle.fighters[0],e:battle.fighters[1]}
}
// A match up to its first break, on open ground. `play` gives the player's input at second t of the round.
const round=(loadout,play)=>{
  const match=new Match({entries:[{mech:mechs.kestrel,loadout,pilot:'player'},{mech:mechs.broadside,pilot:'player'}],seed:2,ground:{...grounds[0],solids:[]},rules:{rounds:{duel:[8,8,Infinity]}}}),[f]=match.battle.fighters
  let t=0;while(match.phase!=='break'&&t<60){const on=match.phase==='fight';match.step(on?play(t,f,match.battle):{});if(on)t+=1/120}
  return {match,f}
}
const jobs=match=>match.crew.corners[0].jobs.map(j=>j.kind)
const tests={
  'a shield that burns away braces nobody'(){
    const {battle,e}=meet(mechs.broadside.wear({left:'flamethrower',armor:null}),mechs.kestrel.wear({armor:null}),{far:18})
    for(let i=0;i<120*14&&!e.zones.shield.lost;i++){
      const v=e.volumes.find(v=>v.zone==='shield')
      battle.step([{aim:(v.shape==='box'?v.at:v.a).toArray(),secondary:true},{aim:[0,8,0],brace:true}])
    }
    assert.ok(e.zones.shield.lost,'it never burns away');battle.step([{},{}])
    assert.ok(e.drive.stand.gone.has('shield'))
  },
  'a harpoon that meets a flying drone lets go of it'(){
    const {battle,f,e}=meet(mechs.broadside.wear({left:'harpoon',armor:null}),mechs.kestrel.wear({back:'drones',armor:null}),{far:48,seed:3,toughness:4,parts:2.5})
    const {harpoonL:w}=f.weapons,seen=[]
    for(let i=0;i<120*9;i++){
      const o=battle.drones.find(x=>['steady','burst'].includes(x.phase))??battle.drones[0]
      seen.push(...battle.step([{aim:(o?.at??e.centre).toArray(),[w.spec.slot]:battle.time>2},{aim:f.centre.toArray(),target:0,back:battle.time>.1&&battle.time<.12}]).filter(x=>['hook','free'].includes(x.type)))
    }
    assert.ok(seen.length,'it meets nothing');assert.ok(!seen.some(x=>/^drone\d/.test(x.zone)),'it hooks one');assert.ok(e.drive.pos.z>46,'the mech is dragged '+(48-e.drive.pos.z).toFixed(0)+' m')
  },
  'a mech in the air on its leap jets is still on the cable'(){
    const {battle,f,e}=meet(mechs.broadside.wear({left:'harpoon',armor:null}),mechs.kestrel.wear({back:'leapjets',armor:null}),{far:40,seed:3,toughness:4,parts:2.5})
    const {harpoonL:w}=f.weapons;let hook=0,up=0,slow=Infinity
    for(let i=0;i<120*6;i++){
      const go=hook&&battle.time>hook+2.2,on=w.line?.phase==='haul'
      for(const x of battle.step([{aim:(on?w.line.at:e.centre).toArray(),target:1,[w.spec.slot]:battle.time>.5},{aim:f.centre.toArray(),target:0,forward:go?-1:0,back:go&&!up}]))if(x.type==='hook')hook=battle.time;else if(x.type==='leap')up=battle.time
      if(up&&on&&battle.time>up+.6&&e.drive.altitude>0)slow=Math.min(slow,e.drive.vel.z)
    }
    assert.ok(hook&&up,'no hook, or no leap');assert.ok(slow<9,'it flies away at '+slow.toFixed(1)+' m/s')
  },
  'what is still running at the horn can be filled up in that break'(){
    const {match,f}=round({back:'overdrive'},()=>({back:true}))
    assert.ok(match.battle.time>1&&!f.system('overdrive').on,'it still runs');assert.ok(jobs(match).includes('rearm'),'the crew has '+jobs(match))
  },
  'drones that are out at the horn do not bring back the one that was lost'(){
    const {match,f}=round({back:'drones'},(t,f,battle)=>{if(t>7.8&&f.aloft.size===2)battle.damage(f,f,'drone0',1e4,'test',f.aloft.get('drone0').at,new Vector3(0,0,1));return {back:t>6&&t<6.2}})
    assert.ok(f.zones.drone0.lost,'none was lost');for(let i=0;i<240;i++)match.step({});assert.ok(f.zones.drone0.lost,'it is back without the crew');assert.ok(jobs(match).includes('rearm'))
  },
  'jets wait until the hatches are shut'(){
    for(const back of ['leapjets','sidejets']){
      const {battle,f}=meet(mechs.kestrel.wear({back}),mechs.broadside,{far:60})
      for(let i=0;i<60;i++)battle.step([{},{}])
      f.heat=70;for(let i=0;i<20;i++)battle.step([{vent:true},{}])
      assert.ok(f.venting,'it does not vent')
      const seen=[];for(let i=0;i<30&&f.venting;i++)seen.push(...battle.step([{back:i===2,side:1},{}]).filter(e=>e.who===0&&['leap','kick'].includes(e.type)).map(e=>e.type))
      assert.deepEqual(seen,[],back)
    }
  },
  'blasts of gear are blasts to heavy armor'(){
    for(const [place,id] of [['hip','charges'],['back','leapjets']])assert.equal(mechs.kestrel.wear({[place]:id}).weapons[id].family,'explosive',id)
  },
  'fire sets off a charge'(){
    const {battle,f,e}=meet(mechs.kestrel.wear({right:'flamethrower',hip:'charges',armor:null}),mechs.broadside.wear({armor:null}),{far:80})
    const log=[],go=(n,input)=>{for(let i=0;i<n;i++)log.push(...battle.step([input(i),{}]))}
    go(200,i=>({aim:[0,.1,14],hip:i===30}));assert.ok(log.some(x=>x.type==='stick'),'no charge lies there')
    go(360,()=>({aim:[0,.3,14],primary:true}));assert.ok(log.some(x=>x.type==='blast'),'it lies in the flames and does nothing')
  },
  'a hand that came empty shows no gun that it lost'(){
    for(const id of ['longreach','broadside']){
      const {battle,f}=meet(mechs[id].wear({left:null}).refit(Object.values(crane)),mechs.kestrel)
      assert.ok(!controls(f,battle).some(t=>t.state==='lost'),id)
    }
  }
}
const only=process.argv[2]
for(const [name,test] of Object.entries(tests))if(!only||name.includes(only)){await test();console.log('ok   '+name)}
