// Burning fuel: how far the stream goes, what it sticks to, and what puts it out. An argument picks tests by a part
// of their name: node tools/fire-test.mjs wall
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {BURN, FIRE, outward} from '../src/combat/fire.js'
import {solid} from '../src/combat/shapes.js'
import {Match} from '../src/arena/match.js'
import {Score} from '../src/sound/score.js'
import {order, recipes} from '../src/sound/bake.js'
import {loadMech} from './mechs.mjs'

const [kestrel,thunderhead,stiletto]=await Promise.all(['kestrel','thunderhead','stiletto'].map(loadMech))
const flame=kestrel.wear({right:'flamethrower'}),canister=kestrel.wear({shoulders:'napalm'})
// Two mechs `far` metres apart. `run` holds the triggers down and keeps both where they are, unless `free`.
function meet({mech=flame,foe=thunderhead,far=18,solids=[],seed=3}={}){
  const battle=new Battle({seed,toughness:50,arena:{solids},fighters:[{mech,at:[0,0]},{mech:foe,at:[0,far],yaw:Math.PI}]}),[f,e]=battle.fighters
  const run=(seconds,input={},theirs={},{free=false,aim}={})=>{
    const events=[]
    for(let i=0;i<seconds*120;i++){
      f.drive.pos.set(0,0,0);if(!free)e.drive.pos.set(0,0,far)
      events.push(...battle.step([{aim:aim??e.centre.toArray(),...input},theirs]))
    }
    return events
  }
  run(1)
  return {battle,f,e,run}
}
const burns=(events,who=1)=>events.filter(e=>e.type==='hit'&&e.who===who&&e.field!==undefined),sum=events=>events.reduce((n,e)=>n+e.damage,0)
const trigger=(mech,id)=>({[mech.weapons[id].slot]:true}),SPRAY=trigger(flame,'flamethrower'),LOB=trigger(canister,'napalm')
const wall=(x,z,[w,d],yaw=0)=>({at:[x,z],size:[w,9,d],yaw})

const tests={
  'the stream reaches thirty meters and no further than forty'(){
    const zones=far=>{const {e,run}=meet({far});run(3,SPRAY);return Object.keys(e.fire).length}
    assert.ok(zones(28)>0);assert.equal(zones(48),0)
  },
  'fuel burns on after the trigger is let go, and then goes out'(){
    const {e,run}=meet();run(2.5,SPRAY);const lit=e.burning;assert.ok(lit>2)
    const later=burns(run(1));assert.ok(sum(later)>BURN*.9);run(FIRE.most+1);assert.equal(e.burning,0);assert.equal(burns(run(1)).length,0)
  },
  'one part holds only so much'(){
    const {e,run}=meet();run(4,SPRAY);for(const left of Object.values(e.fire))assert.ok(left<=FIRE.most)
  },
  'a wide sweep burns more parts than one spot'(){
    const parts=wide=>{
      const {battle,f,e}=meet({foe:stiletto}),lit=new Set()
      for(let i=0;i<480;i++){f.drive.pos.set(0,0,0);e.drive.pos.set(0,0,18);const a=e.centre;a.x+=wide*Math.sin(i/30)*1.8;a.y+=wide*Math.cos(i/46)*2.2
        battle.step([{aim:a.toArray(),...SPRAY},{}]);Object.keys(e.fire).forEach(z=>lit.add(z))}
      return lit.size
    }
    assert.ok(parts(1)>parts(0))
  },
  'fire and their own guns together overheat them'(){
    const guns={primary:true,secondary:true},hot=(mine,theirs)=>meet().run(6,mine,{aim:[0,8,0],target:0,...theirs}).some(e=>e.type==='overheat'&&e.who===1)
    assert.ok(hot(SPRAY,guns));assert.ok(!hot(SPRAY,{}));assert.ok(!hot({},guns))
  },
  'a dash blows it out'(){
    const left=input=>{const {e,run}=meet({foe:stiletto});run(3,SPRAY);const had=e.burning;run(1.2,{},input,{free:true});return e.burning/had}
    assert.ok(left({boost:true,side:1})<.7*left({}))
  },
  'some of it splashes past a shield'(){
    const {e,run}=meet({foe:kestrel}),bolted=Object.keys(kestrel.zones).filter(z=>kestrel.zones[z].bolted)
    // Kestrel holds its shield in front of it while it shoots.
    run(4,SPRAY,{aim:[0,8,0],target:0,primary:true,secondary:true});assert.ok(bolted.some(z=>e.fire[z]));assert.ok(Object.keys(e.fire).some(z=>!bolted.includes(z)))
  },
  'the wall knows which way is out'(){
    const near=(p,solids)=>outward(new Vector3(...p),solids.map(solid)).toArray().map(n=>Math.round(n*100)/100)
    assert.deepEqual(near([0,3,-1],[wall(0,0,[8,2])]),[0,0,-1]);assert.deepEqual(near([4,3,0],[wall(0,0,[8,2])]),[1,0,0])
    assert.deepEqual(near([1,9,0],[wall(0,0,[8,2])]),[0,1,0])
    assert.deepEqual(near([2,3,0],[{at:[0,0],r:2,height:9}]),[1,0,0])
    const [x,,z]=near([Math.SQRT1_2,3,Math.SQRT1_2],[wall(0,0,[8,2],Math.PI/4)]);assert.ok(Math.abs(Math.abs(x)-.71)<.02&&Math.abs(z-.71)<.02)
  },
  'it runs along a wall and lies on the floor behind'(){
    const solids=[wall(9,20,[2,28])],{battle,run}=meet({far:24,solids}),slid=run(4,SPRAY,{},{aim:[9,6,16]})
    const on=slid.filter(x=>x.type==='splash'&&x.struck===null&&Math.abs(x.normal[1])<.1);assert.ok(on.length>20)
    const next=slid.filter(x=>x.type==='splash'&&x.shot===on[4].shot);assert.ok(next.length>1,'it stops at the wall');assert.ok(next.at(-1).at[2]>next[0].at[2])
    assert.ok(battle.fields.some(p=>p.kind==='fire'&&p.at.z>20),'and it burns nowhere')
  },
  'what falls on the floor burns whoever stands in it'(){
    const {battle,f,e,run}=meet();run(4,SPRAY,{},{aim:[0,0,12]})
    const patches=battle.fields.filter(p=>p.kind==='fire');assert.ok(patches.length>0&&patches.length<12,patches.length+' patches')
    const at=patches[0].at.clone();run(1);assert.equal(f.burning,0)
    for(const who of [f,e]){
      patches[0].left=3
      const events=[];for(let i=0;i<120;i++){who.drive.pos.set(at.x,0,at.z);events.push(...battle.step([{},{}]))}
      const on=new Set(burns(events,who.id).map(h=>h.zone));assert.ok(on.has('legL')&&on.has('legR'),who.mech.id+' does not burn');assert.ok(!on.has('head'))
    }
    run(7);assert.equal(battle.fields.filter(p=>p.kind==='fire'&&!p.spent).length,0)
  },
  'the tank loses pressure and wins it back'(){
    const {f,run}=meet(),w=f.weapons.flamethrower,first=run(1,SPRAY).length;assert.ok(first)
    run(3,SPRAY);assert.ok(w.pressure<.3);assert.ok(f.drive.cues['tray.flamethrower']>.7);run(3.6);assert.equal(w.pressure,1);assert.equal(w.valve,0)
  },
  'a napalm canister makes a wide pool that stays'(){
    const {battle,run}=meet({mech:canister,far:50});run(5,LOB,{},{aim:[0,0,40]});
    const pool=battle.fields.filter(p=>p.kind==='fire'&&!p.spent);assert.ok(pool.length>4,pool.length+' patches')
    const x=pool.map(p=>p.at.x),z=pool.map(p=>p.at.z),wide=Math.min(Math.max(...x)-Math.min(...x),Math.max(...z)-Math.min(...z))+2*pool[0].radius
    assert.ok(wide>8&&wide<16,wide.toFixed(1)+' m wide');run(3);assert.ok(battle.fields.some(p=>p.kind==='fire'&&!p.spent))
  },
  'nothing burns on into the next round'(){
    const {battle,e,run}=meet();run(3,SPRAY);assert.ok(e.burning);battle.clear();assert.equal(e.burning,0);assert.deepEqual(e.fire,{})
    assert.equal(battle.fields.length,0);assert.equal(burns(run(1)).length,0)
  },
  'fire is heard for as long as it burns'(){
    const {error}=console,wrong=[];console.error=(...x)=>wrong.push(x.join(' '))
    try{
    const listen=(mech,id,far)=>{
      const match=new Match({entries:[mech,thunderhead].map(mech=>({mech,pilot:'player'})),seed:2}),{battle}=match,[f,e]=battle.fighters,stock=recipes(order([mech,thunderhead])),played=[],loops={}
      const mixer={live:true,stock:new Map(Object.entries(stock)),ear:{x:0,y:20,z:0},has:n=>n in stock,play(n){assert.ok(n in stock||/after$/.test(n),n);played.push(n);return {}},
        hold(n){assert.ok(stock[n]?.loops,n);const l={gain:-60};(loops[n]??=[]).push(l);return {set(o){l.gain=o.gain??0},end(){l.gain=-60}}},cut(){},listen(){},tempo(){},resound(){},track(){},hush(){},duck(){},daze(){}}
      const score=new Score(mixer,{camera:new PerspectiveCamera(),pace:1,watch:0},{noises:[],weather:{rain:0,wind:[0,0],flash:0},crowd:{mood:.3}}),loud=n=>(loops[n]??[]).filter(l=>l.gain>-34).length
      const run=(seconds,input={})=>{for(let i=0;i<seconds*60;i++){for(let k=0;k<2;k++){f.drive.pos.set(-far/2,0,24);e.drive.pos.set(far/2,0,24);f.drive.yaw=Math.PI/2;for(const ev of battle.step([{aim:e.centre.toArray(),...input},{}]))score.event(ev)};score.update(1/60,match,1/60)}}
      while(match.phase!=='fight')match.step()
      score.reset(match);run(1);run(2,trigger(mech,id));return {played,loud,run}
    }
    const spray=listen(flame,'flamethrower',18)
    assert.equal(spray.loud('gun.flamethrower.burn'),1);assert.ok(spray.loud('gun.flamethrower.blaze')>0);assert.ok(spray.played.includes('gun.flamethrower.alight'))
    assert.equal(spray.played.filter(n=>n==='gun.flamethrower.shot').length,1,'it catches again while it burns')
    spray.run(.5);assert.equal(spray.loud('gun.flamethrower.burn'),0);assert.ok(spray.played.includes('gun.flamethrower.after'));spray.run(9);assert.equal(spray.loud('gun.flamethrower.blaze'),0)
    const drum=listen(canister,'napalm',40);drum.run(3)
    assert.ok(drum.played.includes('gun.napalm.land')&&!drum.played.some(n=>n==='hit.burst'));assert.ok(drum.loud('gun.napalm.blaze')>0);
    }finally{console.error=error}
    assert.deepEqual(wrong,[])
  },
  'the same fight twice'(){
    const play=()=>JSON.stringify(meet().run(4,SPRAY));assert.equal(play(),play())
  }
}

let bad=0
for(const [name,test] of Object.entries(tests).filter(([n])=>n.includes(process.argv[2]??'')))try{test();console.log('ok  ',name)}catch(e){bad++;console.error('FAIL',name,'\n    ',e.message)}
process.exitCode=bad?1:0
