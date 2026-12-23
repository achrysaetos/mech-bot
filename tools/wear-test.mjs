import assert from 'node:assert/strict'
import './assets.mjs'
import {Vector3} from 'three'
import {biped} from '../src/mech/biped.js'
import {SOUND, SIDES} from '../src/mech/works.js'
import {Battle} from '../src/combat/battle.js'
import {flaw, loss, stageOf} from '../src/combat/wear.js'
import {loadMech, mechIds} from './mechs.mjs'

const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)]))),{kestrel,stiletto,broadside,longreach,thunderhead}=mechs
const bare={id:'bare',name:'Bare',height:13.5},bare0=biped(bare)
const SHELL={id:'test',kind:'shell',push:0,damage:0}
function meet(a=kestrel,b=kestrel,{far=30,seed=1}={}){
  const battle=new Battle({seed,fighters:[{mech:a},{mech:b,at:[0,far],yaw:Math.PI}]});battle.step([]);return battle
}
// One shot from the front, or from `dir`, at a piece of machinery.
function shoot(battle,work,amount,{dir=[0,0,1],who=1,spec=SHELL,zone}={}){
  const e=battle.fighters[who],w=e.works[work],way=new Vector3(...dir).normalize(),at=e.drive.locate(w.spec.joint,w.spec.at).addScaledVector(way,-.5)
  battle.damage(battle.fighters[1-who],e,zone??w.zone,amount,'test',at,way,{},spec)
}
const run=(battle,ticks,inputs=[],each)=>{const events=[];for(let i=0;i<ticks;i++){events.push(...battle.step(typeof inputs==='function'?inputs(i):inputs));each?.(i)}return events}
// Wear a piece by hand, to try what it costs.
const ruin=(battle,who,...works)=>{const f=battle.fighters[who];f.wound(Object.fromEntries(works.map(w=>[w,1])));return f}

const tests={
  'every mech has the machinery of its body, inside its own hull'(){
    for(const m of Object.values(mechs)){
      for(const id of ['hip','knee','ankle','shoulder','elbow'].flatMap(k=>[k+'.L',k+'.R']).concat('reactor','cooling','gyro','optics'))assert.ok(m.works[id],m.id+' '+id)
      for(const w of Object.values(m.weapons))if(w.mounts.length)assert.ok(Object.values(m.works).some(k=>k.weapons?.includes(w.id)),m.id+' '+w.id)
      const jets=Object.values(m.works).filter(w=>w.kind==='thruster');assert.ok(Math.abs(jets.reduce((s,j)=>s+j.load,0)-1)<1e-9,m.id+' thrusters')
      for(const w of Object.values(m.works))assert.ok(m.zones[w.zone].plate,m.id+' '+w.zone+' has plate')
    }
  },
  'a mech without a scratch works as it always did'(){
    for(const m of Object.values(mechs)){
      const [f]=meet(m).fighters,{k,...rest}=f.strain
      assert.ok(Object.values(k).every(v=>v===0));for(const key of ['speed','turn','boost','cooling','heat','kick','sight','sway','grip'])assert.ok(Math.abs(rest[key]-SOUND[key])<1e-9,m.id+' '+key)
    }
  },
  'plate wears first, and lets more through the thinner it gets'(){
    const battle=meet(),e=battle.fighters[1],z=e.zones.legL,through=[]
    for(let i=0;i<4;i++){const was=e.works['knee.L'].wear;shoot(battle,'knee.L',14);through.push(e.works['knee.L'].wear-was)}
    assert.ok(z.plate.front>0&&z.plate.front<z.whole.front&&z.plate.rear===z.whole.rear)
    assert.ok(through.every((n,i)=>n>0&&(!i||n>through[i-1])),through.join())
    battle.events=[];shoot(battle,'knee.L',60)
    const [breach]=battle.events.filter(e=>e.type==='breach');assert.deepEqual([breach.zone,breach.side],['legL','front'])
    const bare=e.works['knee.L'].wear;shoot(battle,'knee.L',14);assert.ok(e.works['knee.L'].wear-bare>2*through[3])
  },
  'softened plate stops as much as plate worn that far, and is used up faster'(){
    const shot=(hard,left=1)=>{
      const battle=meet(),e=battle.fighters[1],{plate}=e.zones.legL,full=plate.front*=left
      battle.systems.push({hard:n=>n*hard});shoot(battle,'knee.L',14)
      return {gone:full-plate.front,wear:e.works['knee.L'].wear}
    }
    const cold=shot(1),soft=shot(.5),worn=shot(1,.5)
    assert.ok(Math.abs(soft.wear-worn.wear)<1e-9&&soft.wear>1.5*cold.wear);assert.ok(Math.abs(soft.gone-2*cold.gone)<1e-9)
    const battle=meet(),e=battle.fighters[1],{plate}=e.zones.legL;battle.systems.push({hard:()=>.5})
    for(let i=0;i<8;i++)shoot(battle,'knee.L',plate.front*.5-1e-9);assert.ok(plate.front>=0);assert.ok(battle.events.filter(e=>e.type==='breach').length<=1)
  },
  'a shot hurts what it hits: the knee, not the hip'(){
    const e=(battle=>{for(let i=0;i<6;i++)shoot(battle,'knee.L',20);return battle.fighters[1]})(meet())
    assert.ok(e.works['knee.L'].wear>5*e.works['hip.L'].wear);assert.equal(e.works['knee.R'].wear,0);assert.ok(e.strain.speed===1||e.dirty)
  },
  'function falls bit by bit, and each step says so once'(){
    const battle=meet(),e=battle.fighters[1],speeds=[],told=[]
    for(let i=0;i<60&&!e.zones.legL.lost;i++){battle.events=[];shoot(battle,'knee.L',8);told.push(...battle.events.filter(e=>e.type==='fail'&&e.work==='knee.L').map(e=>e.stage));run(battle,1);if(!e.zones.legL.lost)speeds.push(e.strain.speed)}
    const steps=speeds.slice(1).map((n,i)=>speeds[i]-n)
    assert.deepEqual(told,[1,2,3]);assert.ok(steps.every(n=>n>=-1e-9&&n<.06),'no jump: '+Math.max(...steps));assert.ok(speeds.at(-1)<.8)
  },
  'bad knees and hips slow the walk, thrusters still work'(){
    const go=(works,boost)=>{const battle=meet(kestrel,kestrel,{far:70}),f=ruin(battle,0,...works);run(battle,240,[{side:1,boost}]);return f.drive.vel.length()}
    const legs=['hip.L','knee.L','hip.R','knee.R'],jets=['thruster.L','thruster.R']
    assert.ok(go(legs,false)<.45*go([],false));assert.ok(go(legs,true)>.95*go([],true))
    assert.ok(go(jets,true)<.6*go([],true));assert.ok(go(jets,false)>.98*go([],false))
  },
  'thrust on one side only turns the mech towards the dead side'(){
    for(const [side,sign] of [['L',1],['R',-1]]){const battle=meet(kestrel,kestrel,{far:70}),f=ruin(battle,0,'thruster.'+side);run(battle,120,[{forward:1,boost:true}]);assert.ok(sign*f.drive.yaw>.1,side+' '+f.drive.yaw)}
  },
  'a bad knee gives way on landing'(){
    const jump=works=>{const battle=meet(),f=ruin(battle,0);for(const [w,wear] of works)f.works[w].wear=wear;return run(battle,420,i=>[{jump:i>5&&i<30}])}
    assert.ok(!jump([]).some(e=>e.type==='buckle'));assert.ok(!jump([['knee.L',.35]]).some(e=>e.type==='buckle'))
    const half=jump([['knee.L',.7]]);assert.deepEqual(half.filter(e=>e.type==='buckle').map(e=>e.leg),['L']);assert.ok(half.some(e=>e.type==='stagger')&&!half.some(e=>e.type==='fall'))
    assert.ok(jump([['knee.R',1]]).some(e=>e.type==='fall'&&e.kind==='knee'))
  },
  'a bent barrel always misses to the same side, and a pilot can aim off'(){
    const battle=meet(),f=battle.fighters[0];shoot(battle,'barrel.pike',50,{who:0,dir:[1,0,0]})
    ruin(battle,0,'barrel.pike');run(battle,1);const {bend}=flaw(f,f.weapons.pike.spec);assert.ok(Math.abs(bend[0])>.02)
    const lines=[];run(battle,1500,()=>[{aim:[0,8,60],primary:true}],()=>{for(const e of battle.events)if(e.type==='fire'&&e.weapon==='pike')lines.push(new Vector3(...e.dir).normalize().sub(new Vector3(0,8,60).sub(new Vector3(...e.at)).normalize()))})
    assert.ok(lines.length>5);const side=lines.map(l=>Math.sign(l.x));assert.ok(side.filter(s=>s===Math.sign(bend[0])).length>.85*side.length)
  },
  'the hit that breaks a loader jams the gun, and from then on it is slow'(){
    const fire=works=>{const battle=meet(thunderhead);ruin(battle,0,...works);return run(battle,2400,[{aim:[0,8,30],secondary:true}]).filter(e=>e.type==='fire'&&e.weapon==='autocannon').length}
    const good=fire([]),bad=fire(['feed.autocannon']);assert.ok(bad<.75*good&&bad>.3*good,bad+' of '+good)
    const battle=meet(thunderhead),ev=[];for(let i=0;i<40&&!ev.some(e=>e.stage===3);i++){battle.events=[];shoot(battle,'feed.autocannon',12,{who:0,dir:[0,0,-1]});ev.push(...battle.events)}
    assert.equal(ev.filter(e=>e.type==='jam').length,2);const after=run(battle,400,[{aim:[0,8,30],secondary:true}]),clear=after.findIndex(e=>e.type==='cleared'),shot=after.findIndex(e=>e.type==='fire'&&e.weapon==='autocannon')
    assert.ok(clear>=0&&shot>clear)
  },
  'dead tubes keep their rockets, on their own side only'(){
    const battle=meet(broadside,kestrel,{far:60});ruin(battle,0,'feed.rockets.L')
    const ev=run(battle,3000,[{aim:[0,8,60],special:true,target:1}]),out=ev.filter(e=>e.type==='misfire');assert.ok(out.length>3&&out.every(e=>/L/.test(e.mount)));assert.ok(Math.abs(out.length/(out.length+ev.filter(e=>e.type==='fire'&&/L/.test(e.mount)).length)-.75)<.1)
  },
  'a stiff shoulder follows a target late'(){
    const off=works=>{const battle=meet(longreach,kestrel,{far:40}),f=ruin(battle,0,...works);let sum=0;run(battle,600,i=>[{aim:[Math.sin(i/60)*18,6,40]}],i=>{if(i<200)return;const {at,dir}=f.drive.muzzle('rail');sum+=dir.angleTo(new Vector3(Math.sin(i/60)*18,6,40).sub(at))});return sum}
    assert.ok(off(['shoulder.R'])>1.6*off([]))
  },
  'heat: a dead radiator cools slower, a dying reactor runs hotter and cuts out on a long burn'(){
    const heat=(works,wear=1)=>{const battle=meet(),f=ruin(battle,0);for(const w of works)f.works[w].wear=wear;f.heat=80;run(battle,240);return f.heat}
    assert.ok(heat(['cooling'])>heat([])+10)
    const burn=works=>{const battle=meet(kestrel,kestrel,{far:70});ruin(battle,0,...works);return run(battle,480,[{side:1,boost:true}]).filter(e=>e.type==='stutter').length}
    assert.equal(burn([]),0);assert.ok(burn(['reactor'])>=2)
  },
  'a plate that is bolted on anywhere guards what is behind it, and what is too much for it goes on'(){
    const guard=(joint,at)=>biped({...bare,parts:{pad:{joint,at,zone:'pad',draw(f){f.disk('mid',[0,0,0],'z',.7,.2)},hit:[{box:[[0,0,0],[1.4,1.4,.2]]}]}},zones:{pad:{hp:80,sheds:true,bolted:true}}})
    for(const [work,off] of [['knee.L',[0,0,1.6]],['cooling',[0,0,-1.8]],['elbow.R',[0,0,1.4]]]){
      const {joint,at,zone}=bare0.works[work],mech=guard(joint,at.map((n,i)=>n+off[i])),dir=[0,0,-Math.sign(off[2])]
      const battle=meet(kestrel,mech),e=battle.fighters[1],from=e.drive.locate(joint,mech.works[work].at),way=new Vector3(...dir).applyAxisAngle(new Vector3(0,1,0),e.drive.yaw)
      const shot=amount=>{const start=from.clone().addScaledVector(way,-5),hit=battle.trace(start,way.clone().multiplyScalar(6),.1,battle.fighters[0]);battle.damage(battle.fighters[0],e,hit.zone,amount,'test',start.addScaledVector(way,6*hit.t),way,{},SHELL)}
      battle.events=[];shot(50);assert.deepEqual(battle.events.filter(e=>e.type==='hit').map(e=>[e.zone,e.damage]),[['pad',50]],work);assert.equal(e.works[work].wear,0)
      battle.events=[];shot(130);assert.deepEqual(battle.events.filter(e=>e.type==='hit').map(e=>e.zone),['pad',zone],work);assert.ok(e.works[work].wear>0)
      assert.ok(e.zones.pad.lost&&!e.volumes.some(v=>v.zone==='pad'))
    }
  },
  'a dead gyro opens the circle of the aim and is easier to push over'(){
    const go=works=>{const battle=meet(kestrel,kestrel,{far:70}),f=ruin(battle,0,...works);run(battle,240,[{side:1,boost:true}]);return [f.spread,f.kick.now]}
    const [good,firm]=go([]),[bad,soft]=go(['gyro']);assert.ok(bad>1.4*good);assert.ok(soft<.65*firm)
  },
  'the crew puts back plate and machinery, and a half repair is half'(){
    const battle=meet(),e=battle.fighters[1];for(let i=0;i<4;i++)shoot(battle,'knee.L',30);run(battle,1);assert.ok(e.strain.speed<1)
    e.mend('legL',.6);assert.ok(Math.abs(e.works['knee.L'].wear-.4)<1e-9||e.works['knee.L'].wear<.4);assert.equal(e.zones.legL.plate.front,.6*e.zones.legL.whole.front)
    e.mend('legL',1);run(battle,1);assert.equal(e.works['knee.L'].wear,0);assert.equal(e.strain.speed,1);assert.deepEqual(e.zones.legL.plate,e.zones.legL.whole)
  },
  'a gun keeps its damage in other hands'(){
    const battle=meet(),f=battle.fighters[0];ruin(battle,0,'feed.pike');f.zones.pike.plate.front=3
    const gun=battle.disarm(f);assert.equal(gun.state.works['feed.pike'].wear,1);assert.equal(gun.state.plate.front,3)
    const own=battle.fighters[1];battle.disarm(own);own.restore('pike',gun.state);assert.equal(own.works['feed.pike'].stage,3)
  },
  'nothing here breaks the same seed'(){
    const once=()=>{const battle=meet(stiletto,broadside,{seed:9});const ev=run(battle,1800,()=>battle.fighters.map((f,n)=>({aim:battle.fighters[1-n].centre.toArray(),target:1-n,primary:true,secondary:true,special:true})));return JSON.stringify([ev,battle.snapshot()])}
    assert.equal(once(),once())
  },
  'steps are where the text says'(){assert.deepEqual([0,.15,.16,.5,.95,1].map(stageOf),[0,0,1,2,3,3]);assert.equal(loss(.06),0);assert.equal(loss(.95),1);assert.equal(SIDES.length,4)}
}
let failed=0
for(const [name,test] of Object.entries(tests)){
  try{test();console.log('ok   '+name)}
  catch(error){failed++;console.log('FAIL '+name+'\n'+error.stack.split('\n').slice(0,4).join('\n'))}
}
if(failed){console.log(failed+' failed');process.exit(1)}
console.log('Wear: all '+Object.keys(tests).length+' passed')
