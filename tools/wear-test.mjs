import assert from 'node:assert/strict'
import './assets.mjs'
import {Vector3} from 'three'
import {biped} from '../src/mech/biped.js'
import {SOUND, SIDES} from '../src/mech/works.js'
import {Battle} from '../src/combat/battle.js'
import {flaw, loss, stageOf} from '../src/combat/wear.js'
import {Sight} from '../src/arena/sight.js'
import {rig} from '../src/arena/shoulder.js'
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
    const thin=z.whole.front*.22
    for(let i=0;i<4;i++){const was=e.works['knee.L'].wear;shoot(battle,'knee.L',thin);through.push(e.works['knee.L'].wear-was)}
    assert.ok(z.plate.front>0&&z.plate.front<z.whole.front&&z.plate.rear===z.whole.rear)
    assert.ok(through.every((n,i)=>n>0&&(!i||n>through[i-1])),through.join())
    battle.events=[];shoot(battle,'knee.L',z.plate.front+1)
    const [breach]=battle.events.filter(e=>e.type==='breach');assert.deepEqual([breach.zone,breach.side],['legL','front'])
    const bare=e.works['knee.L'].wear;shoot(battle,'knee.L',thin);assert.ok(e.works['knee.L'].wear-bare>2*through[3])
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
  'a shot that meets no machinery leaves all of it alone'(){
    const battle=meet(),e=battle.fighters[1],{joint,at}=e.works.reactor.spec,way=new Vector3(0,0,1),off=[1.9,0,0]
    for(let i=0;i<20;i++)battle.damage(battle.fighters[0],e,'core',9,'test',e.drive.locate(joint,at.map((n,k)=>n+off[k])).addScaledVector(way,-.5),way,{},SHELL)
    const far=e.inside('core').filter(w=>Math.abs(w.spec.at[0]-at[0]-off[0])>1.7);assert.ok(e.zones.core.plate.front===0&&far.length>2);for(const w of far)assert.ok(w.wear<.2,`a shot far beside the ${w.id} wears it by ${w.wear}`)
  },
  'function falls bit by bit, and each step says so once'(){
    const battle=meet(),e=battle.fighters[1],speeds=[],told=[]
    for(let i=0;i<60&&!e.zones.legL.lost;i++){battle.events=[];shoot(battle,'knee.L',5);told.push(...battle.events.filter(e=>e.type==='fail'&&e.work==='knee.L').map(e=>e.stage));run(battle,1);if(!e.zones.legL.lost)speeds.push(e.strain.speed)}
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
  'it gives way under a hard stop or a heavy shove too, never on a good knee and not twice in a row'(){
    const stops=wear=>{const battle=meet(kestrel,kestrel,{far:110}),f=battle.fighters[0],ev=[];f.wound({'knee.L':wear});for(let k=0;k<6;k++)ev.push(...run(battle,140,[{side:k%2?1:-1,boost:true}],()=>{f.heat=0}),...run(battle,120));return ev.filter(e=>e.type==='buckle')}
    assert.deepEqual(stops(.35),[]);const dead=stops(1);assert.ok(dead.length>1&&dead.every((e,i)=>e.cause==='stop'&&e.leg==='L'&&(!i||e.time-dead[i-1].time>5)),JSON.stringify(dead))
    const shove=(wear,damage)=>{const battle=meet(),e=battle.fighters[1];e.wound({'knee.R':wear});run(battle,1);battle.blows.push([battle.fighters[0],{...SHELL,push:.3,damage},{t:0,who:1,zone:'core'},e.centre,new Vector3(0,0,1),{}]);return run(battle,30).filter(e=>e.type==='buckle').map(e=>e.cause)}
    assert.deepEqual([shove(1,75),shove(1,10),shove(.2,75)],[['shove'],[],[]])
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
    assert.equal(ev.filter(e=>e.type==='jam').length,1,'the second hit makes the same jam longer');assert.equal(battle.fighters[0].weapons.autocannon.jam.left,2.4);const after=run(battle,400,[{aim:[0,8,30],secondary:true}]),clear=after.findIndex(e=>e.type==='cleared'),shot=after.findIndex(e=>e.type==='fire'&&e.weapon==='autocannon')
    assert.ok(clear>=0&&shot>clear)
  },
  'weapons with one loader are one gun, and a second hit does not start its jam again'(){
    const battle=meet(longreach),f=battle.fighters[0],cue=()=>f.drive.cues['jam.rail'],break_=stage=>{while(f.works['feed.rail'].stage<stage)shoot(battle,'feed.rail',2,{who:0,dir:[0,0,-1]})},ev=[],turns=[]
    f.zones.rail.hp=1e4;battle.events=[];break_(2);ev.push(...battle.events);ev.push(...run(battle,100,[],()=>turns.push(cue())))
    battle.events=[];break_(3);ev.push(...battle.events);assert.ok(f.weapons.overcharge.jam&&f.weapons.rail.jam);ev.push(...run(battle,400,[],()=>f.weapons.rail.jam&&turns.push(cue())))
    assert.deepEqual(ev.filter(e=>/jam|cleared/.test(e.type)).map(e=>[e.type,e.weapon]),[['jam','rail'],['cleared','rail']]);assert.ok(turns.length>300&&turns.every((t,i)=>!i||t>=turns[i-1]),'the arm jumps back')
  },
  'a lost belt, a worn loader and a stance multiply'(){
    const battle=meet(broadside),[f]=battle.fighters,{spec}=f.weapons.rotary,[loader]=f.feeds.rotary;ruin(battle,0,loader.id);run(battle,1);const dead=flaw(f,spec).slow
    f.zones.belt.lost=true;assert.ok(Math.abs(flaw(f,spec).slow-1.8*dead)<1e-9)
    const wait=(brace,...works)=>{const battle=meet(thunderhead);ruin(battle,0,...works);run(battle,300,[{brace}]);const w=battle.fighters[0].weapons.autocannon;w.clock=1;let n=0;while(w.clock){battle.step([{brace}]);n++}return n}
    const up=wait(false,'feed.autocannon')/wait(false),dug=wait(true,'feed.autocannon')/wait(true);assert.ok(Math.abs(up-dug)<.1&&up>1.7,`a dead loader costs ${up} standing and ${dug} dug in`)
  },
  'a leg with three dead joints is never worse than none'(){
    for(const m of Object.values(mechs))for(const side of 'LR'){
      const battle=meet(m),f=ruin(battle,0,...['hip.','knee.','ankle.'].map(k=>k+side)),can=()=>[f.strain.speed*f.wounds.speed,f.strain.turn*f.wounds.turn,f.strain.boost*f.wounds.speed,f.strain.kick,f.strain.grip,f.drive.stand.firm]
      run(battle,1);const lame=can();battle.damage(battle.fighters[1],f,'leg'+side,1e4,'test',f.centre,new Vector3(0,0,1));run(battle,1);can().forEach((n,i)=>assert.ok(n<=lame[i]+1e-9,`${m.id}: ${lame[i]} on dead joints, ${n} without the leg, at ${i}`))
    }
  },
  'on a bad ankle it slides on when it stops'(){
    const slide=(...works)=>{const battle=meet(kestrel,kestrel,{far:110}),f=ruin(battle,0,...works);run(battle,240,[{forward:1,boost:true}]);const from=f.drive.pos.clone();run(battle,900);return f.drive.pos.distanceTo(from)}
    const good=slide(),one=slide('ankle.L'),two=slide('ankle.L','ankle.R');assert.ok(one>1.7*good&&two>1.2*one&&two<3.6*good,[good,one,two].join())
  },
  'the seconds that a hot mech is open are true, also with a worn radiator'(){
    for(const wear of [0,.5,1])for(const vent of [false,true]){
      const battle=meet(),[f]=battle.fighters;f.wound({cooling:wear});run(battle,1);f.heat=90;if(!vent)battle.warm(f,20);f.heat=Math.min(f.heat,100);battle.step([{vent}]);const {left}=f.open;let n=0;while(f.open){battle.step([{vent}]);n++}
      assert.ok(Math.abs(n/120-left)<.06,`${vent?'vents':'overheats'} at wear ${wear}: says ${left}, takes ${n/120}`)
    }
  },
  'what breaks through a shield hurts once, and pushes once'(){
    const go=(open,hp)=>{const battle=meet(),[a,e]=battle.fighters,{shield}=e.zones;shield.hp=hp;e.venting=open;for(const z of Object.values(e.zones))if(z.plate)Object.assign(z.plate,{front:0,side:0});battle.events=[]
      battle.damage(a,e,'shield',60,'test',e.volumes.find(v=>v.zone==='shield').at.clone(),new Vector3(0,0,1),{},{...SHELL,push:.3});return {hits:battle.events.filter(e=>e.type==='hit').map(e=>e.damage),load:e.balance.load}}
    const shut=go(false,1),open=go(true,1),whole=go(false,1e3);assert.equal(shut.hits.length,2);assert.ok(Math.abs(open.hits[1]/shut.hits[1]-1.5)<.03,open.hits+' and '+shut.hits);assert.ok(Math.abs(shut.load-whole.load)<1e-9)
  },
  'dead tubes keep their rockets, on their own side only'(){
    const battle=meet(broadside,kestrel,{far:60});ruin(battle,0,'feed.rockets.L')
    const ev=run(battle,3000,[{aim:[0,8,60],special:true,target:1}]),out=ev.filter(e=>e.type==='misfire');assert.ok(out.length>3&&out.every(e=>/L/.test(e.mount)));assert.ok(Math.abs(out.length/(out.length+ev.filter(e=>e.type==='fire'&&/L/.test(e.mount)).length)-.75)<.1)
  },
  'a stiff shoulder follows a target late'(){
    const off=works=>{const battle=meet(longreach,kestrel,{far:40}),f=ruin(battle,0,...works);let sum=0;run(battle,600,i=>[{aim:[Math.sin(i/60)*18,6,40]}],i=>{if(i<200)return;const {at,dir}=f.drive.muzzle('rail');sum+=dir.angleTo(new Vector3(Math.sin(i/60)*18,6,40).sub(at))});return sum}
    assert.ok(off(['shoulder.R'])>1.6*off([]))
  },
  'a dead shoulder or mount costs the last degrees to the target'(){
    for(const [m,gun,joint] of [[longreach,'rail','shoulder.R'],[broadside,'rotary','shoulder.R']]){
      const battle=meet(m),f=battle.fighters[0],{spec}=f.weapons[gun],[mount]=spec.mounts,far=()=>{const {at,dir}=f.drive.bore(mount),to=dir.clone().applyAxisAngle(new Vector3(0,1,0),.1);f.input={...f.input,aim:to.clone().multiplyScalar(50).add(at).toArray()};return battle.line(f,spec,at,dir,mount).angleTo(to)}
      assert.ok(far()<.02);ruin(battle,0,joint);run(battle,1);assert.ok(far()>.06,gun)
    }
  },
  'dim sensors take longer to work out the lead'(){
    const wait=wear=>{const battle=meet(),[f,foe]=battle.fighters;f.wound({optics:wear});run(battle,2);const sight=new Sight(battle,f,rig(kestrel,16/9,undefined,'shoulder'));sight.take(foe,true);let n=0;while(sight.solved<1&&n<999){sight.track(1/120,f.weapons.pike);n++}return n}
    const good=wait(0),dim=wait(1);assert.ok(dim>2.5*good&&dim<500,good+' and '+dim)
  },
  'heat: a dead radiator cools slower, a dying reactor runs hotter and cuts out on a long burn'(){
    const heat=(works,wear=1)=>{const battle=meet(),f=ruin(battle,0);for(const w of works)f.works[w].wear=wear;f.heat=80;run(battle,240);return f.heat}
    assert.ok(heat(['cooling'])>heat([])+10)
    const burn=works=>{const battle=meet(kestrel,kestrel,{far:70});ruin(battle,0,...works);return run(battle,480,[{side:1,boost:true}]).filter(e=>e.type==='stutter').length}
    assert.equal(burn([]),0);assert.ok(burn(['reactor'])>=2)
    // It pays for lighting them once, not after each cut.
    {const battle=meet(kestrel,kestrel,{far:70}),f=ruin(battle,0,'reactor'),warm=battle.warm;let paid=0;battle.warm=(f,n)=>{paid++;warm.call(battle,f,n)};run(battle,480,[{side:1,boost:true}]);assert.equal(paid,1)}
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
