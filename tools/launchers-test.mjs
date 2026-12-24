// The three launchers of the shoulders on every mech that can carry them: drawers of rockets, missiles that need an eye
// on the target, and the swarm. An argument picks tests by a part of their name.
import assert from 'node:assert/strict'
import {Battle} from '../src/combat/battle.js'
import {loadMech} from './mechs.mjs'

const RATE=120,mechs=Object.fromEntries(await Promise.all(['kestrel','broadside','longreach','stiletto','thunderhead'].map(async id=>[id,await loadMech(id)])))
const {thunderhead,...carriers}=mechs,{kestrel,broadside,stiletto}=carriers
const wears=(mech,id)=>mech.wear({shoulders:id,back:null,hip:null})
// `f` stands still and looks at `e`, `far` metres ahead. `pull(t)` says when it holds the trigger, and `each` runs after every tick.
function range(mech,id,{far=45,foe=thunderhead,solids=[],seed=4}={}){
  const battle=new Battle({seed,toughness:40,arena:{solids},fighters:[{mech:wears(mech,id),at:[0,0]},{mech:foe,at:[0,far],yaw:Math.PI}]}),[f,e]=battle.fighters
  const run=(seconds,{pull=()=>false,enemy={},each,aim}={})=>{
    const events=[]
    for(let i=0;i<seconds*RATE;i++){
      events.push(...battle.step([{aim:aim??e.centre.toArray(),target:1,special:pull(i/RATE)},enemy]));each?.(i/RATE)
    }
    return events
  }
  run(.5)
  return {battle,f,e,run,cue:name=>f.drive.cues[name+'.'+id]??0}
}
const fires=(events,id)=>events.filter(e=>e.type==='fire'&&e.weapon===id),hits=(events,id)=>events.filter(e=>e.type==='hit'&&e.weapon===id&&e.damage>0)
const gear=(events,what)=>events.filter(e=>e.type==='gear'&&(!what||e.what===what)),tap=t=>t<.05
const every=draw=>{for(const mech of Object.values(carriers))draw(mech)}

const tests={
  'a tap empties one drawer in both pods, and the same drawer is loaded again'(){
    every(mech=>{
      const {run,cue}=range(mech,'rockets')
      for(let again=0;again<2;again++){
        const shots=fires(run(1,{pull:tap}),'rockets')
        assert.deepEqual(shots.map(e=>e.mount).sort(),['L1','L2','L3','R1','R2','R3'].map(m=>'rockets.'+m),mech.id)
        assert.ok(cue('row0')>.9&&!cue('row1')&&cue('gone3')===1&&!cue('gone4'),mech.id+' leaves the empty drawer in')
        assert.equal(gear(run(3),'home').length,1,mech.id+' does not close the drawer');assert.ok(!cue('row0')&&!cue('gone1'))
      }
    })
  },
  'all eighteen: the drawers come home one by one, full, before the pods are ready'(){
    every(mech=>{
      const {run,f,cue}=range(mech,'rockets'),first=run(2,{pull:()=>true}),home=[]
      assert.equal(fires(first,'rockets').length,18);assert.equal(gear(first,'back').length,3)
      run(8.6,{each:t=>{for(const j of [0,1,2])if(!cue('row'+j)&&home[j]===undefined){home[j]=t;for(const k of [1,2,3])assert.equal(cue('gone'+(3*j+k)),0,mech.id+' closes an empty drawer');assert.ok(f.weapons.rockets.clock>0)}}})
      assert.ok(home[0]+.4<home[1]&&home[1]+.4<home[2],mech.id+' '+home)
    })
  },
  'a rocket that does not leave stays in sight'(){
    const {battle,f,run,cue}=range(broadside,'rockets');f.wound({'feed.rockets.L':1,'feed.rockets.R':1})
    const stuck=new Set(run(2,{pull:()=>true}).filter(e=>e.type==='misfire').map(e=>+e.mount.slice(-1)))
    assert.ok(stuck.size>2);for(let n=1;n<=9;n++)assert.equal(cue('gone'+n),stuck.has(n)?0:1,'tube '+n);assert.ok(battle.time)
  },
  'guided missiles follow a mech that runs'(){
    every(mech=>{
      const {run}=range(mech,'rack',{far:55,foe:stiletto}),events=run(5,{pull:tap,enemy:{side:1,boost:true}})
      assert.equal(fires(events,'rack').length,6);assert.ok(hits(events,'rack').length>=3,mech.id+' hits a runner with '+hits(events,'rack').length)
    })
  },
  'one wall in the way and they fly straight on'(){
    // The wall stands beside the line of fire. It hides the runner, but it does not stop a missile that flies straight.
    const wall={at:[11,20],size:[14,20,2]},go={pull:tap,enemy:{side:-1,boost:true}}
    const open=range(kestrel,'rack',{far:55,foe:stiletto}).run(4,go),shut=range(kestrel,'rack',{far:55,foe:stiletto,solids:[wall]}),blind=shut.run(4,go)
    assert.ok(hits(open,'rack').length>=4);assert.ok(gear(blind,'blind').length,'the wall does not hide it');assert.equal(hits(blind,'rack').length,0)
  },
  'the eye shuts behind a wall, in smoke, behind its back and when it is shot to pieces'(){
    const wall={at:[0,20],size:[18,20,2]}
    const cases={
      open:[{},()=>{},false],wall:[{solids:[wall]},()=>{},true],
      smoke:[{},({battle,e})=>battle.clouds.push({id:99,who:1,at:e.drive.pos.clone(),radius:14,life:9,left:6}),true],
      back:[{},({e})=>{e.drive.pos.set(0,0,-40)},true],dead:[{},({f})=>f.wound({'motor.rack:eye':1}),true],lost:[{},({f})=>{f.zones.rack.lost=true;f.weapons.rack.disabled=true},true]
    }
    every(mech=>{for(const [name,[setup,change,shut]] of Object.entries(cases)){
      const r=range(mech,'rack',setup);change(r);r.run(.5,{aim:[0,7,45]})
      assert.equal(r.cue('shut')>.9,shut,mech.id+' '+name);assert.equal(r.cue('sees')>.9,!shut,mech.id+' '+name)
    }})
  },
  'its two halves take turns, and one is loaded while the other waits'(){
    const {run,cue}=range(kestrel,'rack'),salvo=()=>fires(run(1,{pull:tap}),'rack').map(e=>+e.mount.split('.')[1])
    const a=salvo();assert.equal(cue('gone'+a[0]),1);run(6);assert.equal(cue('gone'+a[0]),0)
    const b=salvo();assert.equal(new Set([...a,...b]).size,12)
  },
  'they drop out of their tubes before the motor lights'(){
    const {battle,run}=range(kestrel,'rack');let slow=Infinity,fast=0
    run(1.2,{pull:tap,each:()=>{for(const s of battle.shots){slow=Math.min(slow,s.vel.length());fast=Math.max(fast,s.vel.length())}}})
    assert.ok(slow<18&&fast>40,slow+' to '+fast)
  },
  'the swarm opens before it fires and shuts again'(){
    every(mech=>{
      const {run,cue}=range(mech,'swarm');let at=null
      const events=run(1.6,{pull:tap,each:()=>{if(cue('gone4')&&at===null)at=cue('open')}})
      assert.equal(fires(events,'swarm').length,16,mech.id);assert.ok(at>.9,mech.id+' fires through its cases: '+at)
      assert.equal(gear(run(2),'shut').length,1);assert.ok(cue('open')<.05)
    })
  },
  'the swarm finds a target that is close or to the side, and with broken optics only one in front'(){
    const catches=(far,off,blind)=>{
      const {f,e,run}=range(stiletto,'swarm',{far,foe:stiletto}),a=off*Math.PI/180;if(blind)f.wound({optics:1})
      e.drive.pos.set(Math.sin(a)*far,0,Math.cos(a)*far)
      return hits(run(3,{pull:tap,aim:[0,7,30],each:()=>{f.drive.yaw=0},enemy:{side:1}}),'swarm').length
    }
    for(const far of [8,18])assert.ok(catches(far,0,false)>=13,'it flies past somebody '+far+' m away')
    assert.ok(catches(25,80,false)>=10,'it can not turn to the side');assert.ok(catches(18,0,true)>=12,'broken optics blind it in front')
    assert.ok(catches(18,90,true)<=4,'broken optics cost nothing')
  },
  'the swarm goes for the parts that have lost their armor'(){
    const share=bare=>{
      let arm=0,all=0
      for(let seed=1;seed<=8;seed++){
        const {e,run}=range(stiletto,'swarm',{seed,far:40})
        if(bare)for(const side in e.zones.armL.plate)e.zones.armL.plate[side]=0
        const zones=hits(run(3.2,{pull:tap}),'swarm').map(h=>h.struck);all+=zones.length;arm+=zones.filter(z=>z==='armL').length
      }
      assert.ok(all>8*8,'too few hits: '+all);return arm/all
    }
    const whole=share(false),bare=share(true);assert.ok(bare>1.6*whole,`${whole} of the hits on a whole arm, ${bare} on a bare one`)
  }
}

const part=process.argv.slice(2).join(' ');let bad=0
for(const [name,test] of Object.entries(tests))if(name.includes(part)){try{test();console.log('ok  ',name)}catch(e){bad++;console.log('FAIL',name,'\n      ',e.message.split('\n').slice(0,6).join('\n       '))}}
process.exitCode=bad?1:0
