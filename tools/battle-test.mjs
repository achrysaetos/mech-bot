import assert from 'node:assert/strict'
import './assets.mjs'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {defineMech} from '../src/mech/blueprint.js'
import {Battle} from '../src/combat/battle.js'
import {Drive} from '../src/mech/drive.js'
import {cast, first} from '../src/combat/shapes.js'
import {loadMech, mechIds} from './mechs.mjs'
import {ITEMS} from '../src/armory/index.js'
import {fits} from '../src/armory/loadout.js'
const {effects}=await import('../src/arena/effects.js')

// A 4 x 6 x 4 m block with a gun on its nose. Every rule can be tried on it alone.
const block=({id='block',weapons={},...o}={})=>defineMech({id,name:'Block',height:6,build(){},brace:o.brace,
  joints:{base:{at:[0,0,0],move:{y:{lift:1}}},...o.joints},
  parts:{hull:{joint:'base'},...o.parts},
  mounts:{gun:{part:'hull',at:[0,3,2.1]},...o.mounts},weapons,signals:o.signals,vents:o.vents,jets:o.jets,
  support:o.support,items:o.items,zones:{core:{hp:1000,vital:true},...o.zones},
  hit:[{zone:'core',part:'hull',box:[[0,3,0],[4,6,4]]},...o.hit||[]],
  chassis:{radius:2,mass:1,walk:6,boost:18,full:4,strafe:1,boostStrafe:1,turn:1.4,grip:11,accel:9,boostAccel:8.4,hover:0,gravity:18,...o.chassis}})
const shell={kind:'shell',slot:'primary',mount:'gun',damage:50,cooldown:1,speed:100,range:100}
const beam={kind:'beam',slot:'primary',mount:'gun',damage:50,cooldown:1,range:100}
const melee={kind:'melee',slot:'primary',mount:'gun',damage:50,cooldown:1,windup:.3,active:.1,reach:6}
const target=block({id:'target'}),TRIGGER={primary:true}
function fight(a,b=target,{ticks=240,far=20,yaw=Math.PI,input=TRIGGER,reply={},arena,seed=1,toughness=1,each}={}){
  const battle=new Battle({seed,arena,toughness,fighters:[{mech:a},{mech:b,at:[0,far],yaw}]}),events=[]
  for(let i=0;i<ticks;i++){
    const inputs=[input,reply].map((f,n)=>typeof f==='function'?f(battle,i,n):f)
    for(const e of battle.step(inputs))events.push({...e,tick:i})
    each?.(battle,i)
  }
  return {battle,events,of:(type,who)=>events.filter(e=>e.type===type&&(who===undefined||e.who===who))}
}
const wall=[{at:[0,10],size:[12,12,1]}]
// The block with gear on it: smoke behind, the turret on top, four bricks across the front. `hip` sets off the smoke and
// `back` switches the interceptor on.
const carrier=(carry,o={})=>block({id:'carrier',...o,
  joints:{turret:{at:[0,6.3,0],parent:'base',turn:{y:{'guard.yaw':1}}},cells:{at:[0,6.6,0],parent:'turret',turn:{x:{'guard.pitch':1}}}},
  parts:{smoke:{joint:'base'},interceptor:{joint:'base'},turret:{joint:'turret'},cells:{joint:'cells'},...Object.fromEntries([0,1,2,3].map(i=>['brick'+i,{joint:'base'}]))},
  mounts:{interceptor:{part:'cells',at:[0,0,.4]}},
  zones:{smoke:{hp:60,sheds:true},interceptor:{hp:70,sheds:true},...Object.fromEntries([0,1,2,3].map(i=>['brick'+i,{hp:22,sheds:true}])),...o.zones},
  hit:[{zone:'smoke',part:'smoke',box:[[0,5,-2.5],[1,1,1]]},{zone:'interceptor',part:'cells',box:[[0,0,0],[1,.6,1]]},
    ...[0,1,2,3].map(i=>({zone:'brick'+i,part:'brick'+i,box:[[i<2?-1:1,i%2?1.5:4.5,2.2],[2,3,.4]]}))],
  support:{carry,fits:['smoke','bricks','interceptor']},items:carry.map(id=>({id,trigger:{smoke:'hip',interceptor:'back'}[id]??null,item:ITEMS[id]}))})
const ON=(b,i)=>({back:i===0})      // switches the interceptor on
// A Kestrel that presses the button of its charges at these ticks, and what has bitten.
const charged=battle=>battle.fields.filter(p=>p.kind==='charge')
const taps=(at,...ticks)=>(b,i)=>{const p=typeof at==='function'?at(b):at;return {hip:ticks.some(t=>i>=t&&i<t+6),aim:p.toArray?.()??p}}
const guided={kind:'missile',slot:'primary',mount:'gun',damage:20,cooldown:9,burst:4,gap:.1,speed:42,range:200,homing:3,splash:2}
const tests={
  'the same seed and inputs give the same fight'(){
    const run=seed=>{const {battle,events}=fight(kestrel,kestrel,{seed,far:40,ticks:900,input:pilot,reply:pilot});return JSON.stringify([events,battle.snapshot()])}
    assert.equal(run(5),run(5));assert.notEqual(run(5),run(6))
  },
  'the order of the fighters decides nothing'(){
    for(const w of [beam,{...melee,reach:9}]){
      const mech=block({weapons:{w}}),{battle,of}=fight(mech,mech,{far:8,ticks:5000,reply:TRIGGER})
      assert.ok(battle.ended);assert.equal(of('end')[0].team,null)
    }
  },
  'armour depends on the side that is struck'(){
    const mech=block({zones:{core:{hp:1000,vital:true,armor:{front:.5,side:1,rear:2}}}})
    for(const [yaw,side,damage] of [[Math.PI,'front',25],[Math.PI/2,'side',50],[0,'rear',100]]){
      const [hit]=fight(block({weapons:{shell}}),mech,{yaw}).of('hit')
      assert.equal(hit.side,side);assert.equal(hit.damage,damage)
    }
  },
  'scenery stops shells, beams and blades'(){
    const long={gun:{part:'hull',at:[0,3,9]}}
    for(const [w,mounts,far] of [[shell],[beam],[shell,long],[beam,long],[melee,long,14]]){
      const mech=block({weapons:{w},mounts})
      assert.ok(fight(mech,target,{far}).of('hit').length);assert.equal(fight(mech,target,{far,arena:{solids:wall.map(s=>({...s,at:[0,5]}))}}).of('hit').length,0)
    }
  },
  'falling shots reach the point they are aimed at'(){
    for(const [far,lob] of [[30],[60],[90],[60,true]]){
      const mech=block({weapons:{w:{...shell,speed:50,drop:18,range:400,lob}},joints:{gun:{at:[0,3,0],parent:'base',aim:{mount:'gun',pitch:[-1.5,.3]}}},parts:{gun:{joint:'gun'}},mounts:{gun:{part:'gun',at:[0,0,2.1]}}})
      const {of}=fight(mech,target,{far,ticks:1200,input:b=>({primary:b.time>1.5,aim:b.fighters[1].centre.toArray()})})
      assert.ok(of('hit').length&&!of('fade').length&&of('impact').every(e=>e.struck===1),'at '+far+' m')
    }
  },
  'every shot ends once, with an impact, a fade or a catch'(){
    const {of}=fight(kestrel,kestrel,{far:40,ticks:1800,input:pilot,reply:pilot,toughness:9})
    const ends=[...of('impact'),...of('fade')].filter(e=>e.shot).map(e=>e.shot),shots=of('fire').filter(e=>e.shot&&e.tick<1300).map(e=>e.shot)
    assert.ok(shots.length>20);assert.equal(new Set(ends).size,ends.length);for(const s of shots)assert.ok(ends.includes(s))
  },
  'timers last exactly as long as they say'(){
    const {of}=fight(block({weapons:{w:{...shell,burst:3,gap:.1,cooldown:.5}}}),target,{ticks:130})
    assert.deepEqual(of('fire').map(e=>e.tick),[0,12,24,84,96,108])
  },
  'a mine deals its damage on the ground only and spares its owner'(){
    const mech=block({weapons:{w:{kind:'mine',slot:'primary',mount:'gun',damage:80,cooldown:9,trigger:3,life:5}}})
    const walk=fight(mech,target,{far:3.9,ticks:300}),fly=fight(mech,target,{far:3.9,ticks:700,each:b=>{b.fighters[1].drive.altitude=9}})
    assert.deepEqual(walk.of('hit').map(e=>[e.who,e.damage]),[[1,80]]);assert.equal(walk.of('hit')[0].field,walk.of('field')[0].field)
    assert.equal(fly.of('hit').length,0);assert.equal(fly.of('fade').length,1)
  },
  'a ram hurts by closing speed, and only on impact'(){
    const mech=block({weapons:{w:{kind:'ram',damage:10,cooldown:.5,min:4}}}),charge={forward:1,boost:true}
    const {of}=fight(mech,target,{ticks:600,input:charge})
    assert.equal(of('hit').length,1);assert.ok(Math.abs(of('hit')[0].damage-140)<8)
    assert.ok(fight(mech,kestrel,{ticks:300,input:charge}).of('hit').length,'between the legs of a biped')
  },
  'a thrown shield is gone until it comes back'(){
    const mech=block({parts:{disc:{joint:'base'}},mounts:{gun:{part:'disc',at:[0,3,2.4]}},zones:{disc:{hp:100,sheds:true,parts:['disc'],weapons:['w']}},hit:[{zone:'disc',part:'disc',box:[[0,3,2.3],[4,4,.4]]}],
      weapons:{w:{...shell,speed:40,throws:'disc'}}})
    const away=[],{of}=fight(mech,target,{ticks:300,each:b=>away.push(b.fighters[0].volumes.length)})
    const [thrown]=of('fire'),[caught]=of('catch')
    assert.equal(caught.shot,thrown.shot);assert.equal(away[thrown.tick+1],1);assert.equal(away[caught.tick+1],2);assert.equal(of('hit').length,of('fire').length)
  },
  'a two-handed weapon strikes with both hands'(){
    const mech=block({weapons:{w:{...melee,mount:['l','r']}},mounts:{l:{part:'hull',at:[4,3,2]},r:{part:'hull',at:[-4,3,2]}}}),slim=block({id:'slim',hit:[],chassis:{radius:.5}})
    for(const x of [4,-4]){
      const battle=new Battle({fighters:[{mech},{mech:slim,at:[x,6],yaw:Math.PI}]}),hits=[]
      for(let i=0;i<60;i++)hits.push(...battle.step([TRIGGER]).filter(e=>e.type==='hit'))
      assert.equal(hits.length,1,'at x '+x)
    }
  },
  'a slam lands where the mech does'(){
    const mech=block({weapons:{w:{kind:'slam',slot:'primary',damage:60,cooldown:2,windup:.3,leap:9,splash:9}}})
    const {of}=fight(mech,target,{far:18,ticks:200,input:{...TRIGGER,forward:1,boost:true}}),[blow]=of('impact',0)
    assert.equal(blow.tick,of('land',0)[0].tick);assert.ok(blow.at[2]>6);assert.equal(of('hit').length,1)
  },
  'the best placed of several mounts can fire'(){
    const mech=block({mounts:{gun:{part:'hull',at:[0,3,2.1]},back:{part:'hull',at:[0,3,-2.1],dir:[0,0,-1]}},weapons:{w:{...shell,mount:['back','gun'],pick:'aimed'}}})
    const {of}=fight(mech,target,{input:{...TRIGGER,aim:[0,3,20]}})
    assert.ok(of('fire').length&&of('fire').every(e=>e.mount==='gun'))
  },
  'shells can leave mines and pools'(){
    const leaves=[{mine:true,trigger:2,life:3,damage:20},{radius:3,time:2,dps:40,slow:.5}]
    const [mines,pools]=leaves.map(leaves=>fight(block({weapons:{w:{...shell,cooldown:9,leaves}}}),target,{ticks:400}))
    assert.deepEqual(mines.of('hit').map(e=>e.damage),[50,20])
    assert.equal(pools.of('hit').slice(1).reduce((sum,e)=>sum+e.damage,0),80);assert.ok(pools.of('hinder').length)
    const some=fight(block({weapons:{w:{...shell,cooldown:.1,leaves:{...leaves[1],chance:.3}}}}),target,{ticks:1200,toughness:99})
    assert.ok(some.of('field').length>.15*some.of('fire').length&&some.of('field').length<.45*some.of('fire').length)
  },
  'a gun with a wind-up shows it and then fires'(){
    const mech=block({weapons:{w:{...beam,windup:.5,recover:.25}}}),raised=[]
    const {of}=fight(mech,target,{ticks:110,each:b=>raised.push(b.fighters[0].drive.cues['raise.w'])})
    const [charge]=of('charge'),[shot]=of('fire')
    assert.equal(shot.tick-charge.tick,60);assert.ok(Math.abs(raised[charge.tick+30]-.5)<.02&&raised[shot.tick]===1&&raised[shot.tick+31]===0)
    const stunned=fight(mech,block({weapons:{w:{...beam,stun:3,damage:1,cooldown:60}}}),{ticks:200,reply:(b,i)=>({primary:i===30})})
    assert.equal(stunned.of('charge',0).length,1);assert.equal(stunned.of('fire',0).length,0)
  },
  'barrels spin up, turn round their own axis and run down'(){
    const mech=block({weapons:{w:{...shell,damage:1,burst:20,gap:.05,windup:.3,cooldown:9}},joints:{drum:{parent:'base',at:[0,3,0],spin:{axis:[0,3,4],by:{'spun.w':30}}}},parts:{drum:{joint:'drum'}}}),spun=[]
    fight(mech,target,{ticks:900,each:b=>{const {drive}=b.fighters[0];spun.push(drive.cues['spun.w']||0);assert.ok(drive.heading('drum',[0,.6,.8]).distanceTo({x:0,y:.6,z:.8})<1e-6)}})
    const pace=i=>(spun[i+1]-spun[i])*120
    assert.ok(pace(2)<.3&&pace(100)>.95&&pace(400)<.1&&pace(898)===0)
  },
  'barrels run down when their mech falls during the wind-up'(){
    const spun=[],{of}=fight(block({weapons:{w:{...shell,windup:.5}}}),block({weapons:{w:{...beam,damage:9999}}}),{ticks:900,reply:(b,i)=>({primary:i===30}),each:b=>spun.push(b.fighters[0].drive.cues['spun.w']||0)})
    assert.equal(of('down',0).length,1);assert.ok(spun[60]>0);assert.equal(spun[899],spun[800])
  },
  'a stun lowers a raised arm, and an interrupted attack still has to cool down'(){
    const zap=at=>(b,i)=>({primary:i===at}),stun=block({weapons:{w:{...beam,stun:.05,damage:1,cooldown:60}}})
    const slow=block({weapons:{w:{...melee,windup:.5,recover:.5,cooldown:3}}}),cues=[]
    fight(slow,stun,{far:9,ticks:200,input:(b,i)=>({primary:i<5}),reply:zap(50),each:b=>cues.push(b.fighters[0].drive.cues['strike.w'])})
    assert.ok(cues[48]<-.7&&Math.abs(cues[199])<.01)
    const swings=fight(slow,stun,{far:9,ticks:600,reply:zap(90)}).of('swing')
    assert.ok(swings[1].tick-swings[0].tick>=360)
  },
  'a stunned mech stops a burst and cannot act'(){
    const {of}=fight(block({weapons:{w:{...beam,cooldown:60,stun:1,damage:1}}}),block({weapons:{w:{...shell,burst:50,gap:.05}}}),{reply:TRIGGER,ticks:110,input:(b,i)=>({primary:i>=30})})
    assert.ok(of('fire',1).length&&of('fire',1).every(e=>e.tick<=30))
  },
  'a lost zone takes its weapon, its speed and, when it sheds, its hit volume'(){
    const arm=sheds=>block({parts:{arm:{joint:'base'}},mounts:{gun:{part:'arm',at:[0,3,2.6]}},zones:{arm:{hp:60,sheds,parts:['arm'],weapons:['w'],lost:{speed:.5}}},hit:[{zone:'arm',part:'arm',box:[[0,3,2.3],[4,6,.5]]}],weapons:{w:shell}})
    for(const sheds of [true,false]){
      const {battle,of}=fight(block({weapons:{w:beam}}),arm(sheds),{ticks:600,reply:TRIGGER,input:(b,i)=>({primary:i>70})}),after=of('hit',1).slice(2)
      assert.equal(of('zone')[0].sheds,sheds);assert.ok(of('fire',1).at(-1).tick<=of('zone')[0].tick)
      assert.equal(battle.fighters[1].volumes.length,sheds?1:2);assert.equal(battle.fighters[1].drive.limp.speed,.5)
      assert.ok(after.every(e=>e.zone==='core'&&e.struck===(sheds?'core':'arm')&&e.damage===(sheds?50:25)))
    }
  },
  'a shove moves a mech by its metres and leaves its legs whole'(){
    const mech=block({weapons:{w:{...beam,cooldown:60,damage:1,shove:4}}})
    let reach=0
    const {battle}=fight(mech,kestrel,{far:20,input:{...TRIGGER,aim:[0,7,20]},each:b=>{reach=Math.max(reach,...b.fighters[1].drive.legs.map(l=>l.error))}})
    assert.ok(Math.abs(battle.fighters[1].drive.pos.z-24)<.3);assert.ok(reach<.001)
  },
  'a fast blade does not skip a thin target'(){
    const pole=defineMech({...block({id:'pole'}),id:'pole',name:'Pole',height:6,build(){},joints:{base:{at:[0,0,0]}},parts:{hull:{joint:'base'}},mounts:{},weapons:{},jets:[],signals:{},zones:{core:{hp:9,vital:true}},hit:[{zone:'core',part:'hull',capsule:[[0,0,0],[0,6,0]],r:.15}],chassis:{...target.chassis,radius:.3}})
    for(let k=0;k<20;k++){
      const mech=block({joints:{arm:{at:[0,3,0],parent:'base',turn:{y:{'strike.w':1.5}}}},parts:{arm:{joint:'arm'}},mounts:{gun:{part:'arm',at:[0,0,2]}},weapons:{w:{...melee,reach:7}}})
      const battle=new Battle({fighters:[{mech},{mech:pole,at:[Math.sin(k*.09-.9)*7,Math.cos(k*.09-.9)*7]}]}),events=[]
      for(let i=0;i<60;i++)events.push(...battle.step([TRIGGER]))
      assert.ok(events.some(e=>e.type==='hit'),'pole '+k)
    }
  },
  'a mech that lands on crates slides off them'(){
    for(const solids of [[{at:[0,9],size:[12,2,6]},{at:[0,15],size:[12,2,6]}],[{at:[0,11],size:[12,2,2]},{at:[0,13],size:[12,2,2]}],[{at:[0,12],size:[12,2,6]},{at:[0,20],size:[20,12,8]}]]){
      const jumper=block({id:'jumper',chassis:{jump:{speed:10.5,windup:.1}}}),battle=new Battle({arena:{solids},fighters:[{mech:jumper,at:[0,-2]}]}),{drive}=battle.fighters[0]
      let last=drive.pos.clone(),pace=0
      for(let i=0;i<360;i++){
        battle.step([{forward:+(i<90),boost:i<90,jump:i>20&&i<30}])
        pace=Math.max(pace,drive.pos.distanceTo(last));last=drive.pos.clone()
      }
      assert.ok(pace<.6);assert.ok(solids.every(({at:[x,z],size:[w,,d]})=>Math.hypot(Math.max(0,Math.abs(drive.pos.x-x)-w/2),Math.max(0,Math.abs(drive.pos.z-z)-d/2))>1.98),drive.pos.toArray().join())
    }
  },
  'nobody is pushed into a wall or out of the arena'(){
    const heavy=block({id:'heavy',chassis:{mass:8}}),solids=[{at:[0,20],size:[30,9,2]},{at:[20,0],r:3,height:9}]
    const battle=new Battle({arena:{radius:40,solids},fighters:[{mech:target,at:[0,14]},{mech:heavy,at:[0,8]},{mech:heavy,at:[14,0],yaw:Math.PI/2},{mech:heavy,at:[20,0]},{mech:heavy,at:[-34,0],yaw:-Math.PI/2}]})
    for(let i=0;i<600;i++){
      battle.step(battle.fighters.map(()=>({forward:1,boost:true})))
      for(const {drive:{pos}} of battle.fighters){
        assert.ok(pos.length()<38.001)
        assert.ok(Math.abs(pos.x)>16.99||Math.abs(pos.z-20)>2.99,'inside the wall')
        if(i>60)assert.ok(Math.hypot(pos.x-20,pos.z)>4.99,'inside the pillar')
      }
    }
  },
  'pilots cannot ask for more than the mech can do, or break it'(){
    const {battle}=fight(kestrel,target,{ticks:240,input:(b,i)=>({steer:9,aim:i===50?[NaN,0,0]:[0,5,20]})})
    assert.ok(battle.fighters[0].drive.angular<=kestrel.chassis.turn+1e-9);assert.ok(Number.isFinite(battle.fighters[0].drive.muzzle('pike').at.x))
  },
  'a mended zone works again and stops shots again'(){
    const b=new Battle({fighters:[{mech:kestrel,at:[0,-20]},{mech:kestrel,at:[0,20],yaw:Math.PI}]}),[f,e]=b.fighters
    const zones=()=>new Set(f.volumes.map(v=>v.zone)),strike=zone=>b.damage(e,f,zone,1e4,'pike',f.centre,new Vector3(0,0,-1))
    strike('armR');strike('legL');strike('legR');b.step([{},{}])
    assert.ok(!zones().has('armR')&&f.weapons.pike.disabled&&!f.wounds.jump)
    const {speed}=f.wounds
    f.mend('legL',.6)
    assert.ok(f.wounds.speed>speed&&f.wounds.speed<1&&!f.wounds.jump,'the other leg is still lost')
    f.mend('legR',.6);f.mend('armR',.6)
    assert.deepEqual(f.wounds,{speed:1,turn:1,jump:true})
    b.rearm(f);assert.ok(zones().has('armR')&&!f.weapons.pike.disabled,'the arm gets its gun back')
    assert.equal(f.zones.armR.hp,f.zones.armR.max*.6)
    f.mend('armL',.6);assert.equal(f.zones.armL.hp,f.zones.armL.max,'armour that is there stays')
  },
  'a gun over the limit throws its mech back, and a stance holds it'(){
    const gun={...shell,impulse:60,cooldown:9,damage:1}
    const loose=fight(block({weapons:{w:gun}}),target),[shot]=loose.of('recoil')
    assert.ok(Math.abs(shot.share-60/36)<.01&&shot.thrown>2);assert.ok(Math.abs(loose.battle.fighters[0].drive.pos.z+shot.thrown)<.3,'slid '+loose.battle.fighters[0].drive.pos.z)
    const dig={name:'Dig',kind:'dig',in:.5,out:.5,limit:2,bite:[.1,.3]}
    const held=fight(block({weapons:{w:gun},brace:dig}),target,{input:(b,i)=>({brace:true,primary:i>100})}),[kept]=held.of('recoil')
    assert.equal(kept.thrown,0);assert.ok(kept.share<1);assert.ok(held.battle.fighters[0].drive.pos.length()<.05)
    assert.deepEqual(held.of('brace').map(e=>e.phase),['in','set']);assert.equal(held.battle.fighters[0].braceState.phase,'set')
  },
  'two heavy shots at once count together, and light ones never add up'(){
    const twin=gap=>fight(block({weapons:{w:{...shell,impulse:22,cooldown:9,burst:2,gap,damage:1}}}),target,{ticks:900}).of('recoil').map(e=>e.thrown>0)
    assert.deepEqual(twin(.3),[false,true]);assert.deepEqual(twin(3),[false,false])
    const {of}=fight(block({weapons:{w:{...shell,impulse:3,cooldown:.1,damage:1}}}),target,{ticks:900})
    assert.ok(of('recoil').length>60&&of('recoil').every(e=>e.share<.1))
    // Nor does a light shot pay for the heavy one before it.
    const pair=block({weapons:{big:{...shell,impulse:34,cooldown:9,damage:1},small:{...shell,slot:'secondary',impulse:4,cooldown:.1,damage:1}}})
    assert.ok(fight(pair,target,{ticks:300,input:{primary:true,secondary:true}}).of('recoil').every(e=>!e.thrown&&(e.weapon==='big'||e.share<.12)))
  },
  'a gun can put its mech into the stance before it fires'(){
    const mech=block({weapons:{w:{...shell,impulse:60,brace:.5,windup:.2,cooldown:9}},brace:{name:'Kneel',kind:'kneel',in:.5,out:.4,limit:2}})
    const {of}=fight(mech,target,{ticks:400,input:(b,i)=>({primary:i===10,forward:+(i>150)})}),[into,set,out,up]=of('brace')
    assert.deepEqual([into,set,out,up].map(e=>e.phase),['in','set','out','up'])
    assert.ok(of('charge')[0].tick>=set.tick);assert.equal(of('fire').length,1);assert.ok(out.tick>=of('fire')[0].tick+59&&out.tick<=of('fire')[0].tick+63)
    assert.ok(of('recoil')[0].thrown===0)
  },
  'one barrel fires one gun at a time, and the big shot waits for a quiet body'(){
    const rail={...shell,impulse:34,windup:.4,cooldown:2,damage:1},charge={...shell,slot:'special',impulse:60,brace:.5,windup:.8,cooldown:9,damage:1}
    const mech=block({weapons:{rail,charge},brace:{name:'Kneel',kind:'kneel',in:.5,out:.4,limit:2}})
    const {of}=fight(mech,target,{ticks:1000,input:(b,i)=>({primary:true,special:i===20})}),shots=of('recoil'),[into,set]=of('brace')
    assert.deepEqual(shots.slice(0,3).map(e=>e.weapon),['rail','charge','rail']);assert.ok(shots.slice(0,2).every(e=>e.thrown===0))
    assert.ok(into.tick>=shots[0].tick&&set.tick<of('charge').find(e=>e.weapon==='charge').tick,'it kneels once the first shot is out')
    shots.forEach((e,i)=>assert.ok(!i||e.tick-shots[i-1].tick>=240,'and reloads after every shot'))
    // One tap on the big trigger is enough at any moment: winding up, thrown by the shot, reloading.
    const strong=block({weapons:{rail:{...rail,impulse:45},charge},brace:mech.brace})
    for(let at=10;at<290;at+=20){
      const [big]=fight(strong,target,{ticks:900,input:(b,i)=>({primary:i<290,special:i>=at&&i<at+10})}).of('fire').filter(e=>e.weapon==='charge')
      assert.ok(big&&big.tick-at<440,'a tap at '+at+' fires at '+big?.tick)
    }
    // On its thrusters it cannot kneel, so the big shot does not keep the rifle quiet.
    assert.ok(fight(mech,target,{ticks:480,input:{primary:true,special:true,boost:true,forward:1}}).of('fire').filter(e=>e.weapon==='rail').length>1)
  },
  'a shot that overheats its mech does not let go of the stance'(){
    const mech=block({weapons:{w:{...shell,impulse:10,brace:.5,windup:.5,heat:60,cooldown:9}},brace:{name:'Kneel',kind:'kneel',in:.5,out:.4,limit:2}})
    const {of}=fight(mech,target,{ticks:300,input:(b,i)=>({primary:i===0}),each:(b,i)=>{if(!i)b.fighters[0].heat=90}})
    assert.ok(of('overheat').length);assert.equal(of('fire').length,1);assert.deepEqual(of('brace').map(e=>e.phase),['in','set','out','up'])
  },
  'steam leaves a mech where its blueprint says, or else through the jets on its back'(){
    for(const [vents,x] of [[[{part:'hull',at:[1.5,3,0],dir:[1,0,0]}],1.5],[undefined,-1.5]]){
      const mech=block({signals:{steam:()=>1},vents,jets:[{part:'hull',at:[-1.5,4,0],dir:[0,1,0],radius:.2,length:1}]})
      const fx=effects({pipeline:new Proxy({},{get:()=>()=>{}}),weather:{wet:0,wind:[0,0]}}),match={battle:new Battle({fighters:[{mech},{mech:target,at:[0,40]}]})},puffs=[],{add}=fx.gas
      fx.gas.add=(look,...at)=>{puffs.push(at[0]);return add.call(fx.gas,look,...at)}
      for(let i=0;i<120;i++){match.battle.step([{}]);fx.update(1/120,match)}
      assert.ok(puffs.length>5);assert.ok(puffs.every(at=>Math.sign(at)===Math.sign(x)),x+': '+puffs)
    }
  },
  'a shot that needs the stance and has begun to wind up leaves from the stance'(){
    const mech=block({weapons:{w:{...shell,impulse:10,brace:.5,windup:1,cooldown:9}},brace:{name:'Kneel',kind:'kneel',in:.5,out:.4,limit:2}})
    for(const key of ['boost','jump']){
      const {of}=fight(mech,target,{ticks:400,input:(b,i)=>({primary:i===0,[key]:i>90&&i<130})})
      assert.equal(of('fire').length,1,key);assert.deepEqual(of('brace').map(e=>e.phase),['in','set','out','up'],key)
    }
  },
  'one pull of a gun that needs the stance is one shot, with a wind-up or without'(){
    for(const windup of [0,.2]){
      const mech=block({weapons:{w:{...shell,impulse:10,brace:.5,windup,cooldown:1}},brace:{name:'Kneel',kind:'kneel',in:.5,out:.4,limit:2}})
      const {of}=fight(mech,target,{ticks:900,input:(b,i)=>({primary:i===10,forward:1})})
      assert.equal(of('fire').length,1);assert.deepEqual(of('brace').map(e=>e.phase),['in','set','out','up'])
    }
    // Another gun on the same trigger does not go on after the pilot has let go.
    const pair=block({weapons:{big:{...shell,impulse:10,brace:.5,windup:.2,cooldown:9},small:{...shell,cooldown:.05}},brace:{name:'Kneel',kind:'kneel',in:1,out:.4,limit:2}})
    const {of}=fight(pair,target,{ticks:600,input:(b,i)=>({primary:i===10})})
    assert.deepEqual(['big','small'].map(w=>of('fire').filter(e=>e.weapon===w).length),[1,1])
  },
  'a stance that leaves the legs free is also set while the mech walks'(){
    const trade={start:'hold',name:'Trade',kind:'trade',in:.35,out:.25,speed:.45,turn:.6,stop:1,limit:2,bite:null,move:null,feet:{R:{at:[-2.35,0,-1.55],yaw:-.3}},gives:{},carried:{}}
    for(const go of [{forward:1},{side:1},{steer:1},{}]){
      const {of}=fight({...kestrel,brace:trade},target,{ticks:120,input:{brace:true,...go}})
      assert.deepEqual(of('brace',0).map(e=>e.phase),['in','set'],JSON.stringify(go))
    }
  },
  'Thunderhead can go on firing its howitzers while it is dug in, and not on its feet'(){
    const thunderhead=roster.find(m=>m.id==='thunderhead')
    if(!thunderhead)return
    const run=brace=>fight(thunderhead,target,{ticks:2400,toughness:50,input:(b,i)=>({brace,primary:i>300})})
    const dug=run(true);assert.ok(dug.of('recoil',0).length>8);assert.ok(dug.of('recoil',0).every(e=>!e.thrown));assert.deepEqual(dug.of('brace',0).map(e=>e.phase),['in','set'])
    assert.ok(run(false).of('recoil',0).some(e=>e.thrown))
  },
  'a mech that was thrown out of its stance takes it again while the button is held'(){
    const mech=block({weapons:{w:{...shell,impulse:80,cooldown:9}},brace:{name:'Kneel',kind:'kneel',in:.5,out:.4,limit:2}})
    const {of}=fight(mech,target,{ticks:480,input:(b,i)=>({brace:true,primary:i===100})})
    assert.deepEqual(of('brace').map(e=>e.phase+(e.broken?'!':'')),['in','set','out!','up!','in','set'])
  },
  'off the ground a gun that is too big moves its mech as far, and nothing is left to pay on landing'(){
    const far=(at,air)=>{
      const mech=block({weapons:{w:{...shell,impulse:60,cooldown:.5,damage:1}},chassis:{jump:{speed:8,windup:.1}}}),x=[]
      const run=fight(mech,target,{ticks:600,far:80,input:(b,i)=>({primary:at.includes(i),jump:air&&i<20}),each:b=>x.push(b.fighters[0].drive.pos.z)})
      return {moved:-x[at[0]+110],thrown:run.of('recoil').map(e=>e.thrown)}
    }
    const foot=far([40]),sky=far([40],true)
    assert.ok(foot.thrown[0]>2&&Math.abs(foot.moved-foot.thrown[0])<.2);assert.equal(sky.thrown[0],0);assert.ok(sky.moved>foot.moved&&sky.moved<foot.moved+.6,sky.moved+' '+foot.moved)
    // The shot after landing is an ordinary one.
    assert.equal(far([40,100,400],true).thrown[2],foot.thrown[0])
  },
  'a mech that is thrown out of the floor goes as far as the event says'(){
    const mech=block({weapons:{w:{...shell,impulse:120,cooldown:9}},parts:{spade:{joint:'base'}},zones:{spade:{hp:60,parts:['spade']}},hit:[{zone:'spade',part:'spade',box:[[0,1,-3],[1,1,1]]}],brace:{name:'Dig',kind:'dig',in:.3,out:.5,limit:2,bite:[.1,.5],carried:{spade:{limit:.5}}}}),z=[]
    const {of}=fight(mech,target,{ticks:400,input:(b,i)=>({brace:i<200,primary:i===190}),each:b=>z.push(b.fighters[0].drive.pos.z)})
    assert.ok(of('recoil')[0].thrown>2);assert.ok(Math.abs(-z.at(-1)-of('recoil')[0].thrown)<.2,z.at(-1))
  },
  'the stance changes scatter and heat, not only the clocks'(){
    const run=gives=>{
      const mech=block({weapons:{w:{...shell,spread:.1,heat:5,cooldown:.1}},brace:{name:'Kneel',kind:'kneel',in:.1,out:.1,limit:2,gives}});let hot=0
      const {of}=fight(mech,target,{ticks:60,input:(b,i)=>({brace:true,primary:i===40}),each:b=>hot=Math.max(hot,b.fighters[0].heat)})
      const [x,,z]=of('fire')[0].dir;return [Math.abs(Math.atan2(x,z)),hot]
    }
    const [wide,hot]=run({}),[tight,cool]=run({spread:.1,heat:.2});assert.ok(tight<wide/4,tight+' '+wide);assert.ok(cool<hot-3)
  },
  'losing what carries it ends a stance'(){
    const arm=block({parts:{spade:{joint:'base'}},zones:{spade:{hp:60,parts:['spade']}},hit:[{zone:'spade',part:'spade',box:[[0,3,2.3],[4,6,.5]]}],brace:{name:'Dig',kind:'dig',in:.3,out:.5,limit:2,carried:{spade:{off:1}}}})
    const {battle,of}=fight(block({weapons:{w:beam}}),arm,{ticks:600,reply:{brace:true},input:(b,i)=>({primary:i>70})}),e=battle.fighters[1]
    assert.deepEqual(of('brace',1).map(e=>[e.phase,e.broken]),[['in',false],['set',false],['out',true],['up',true]])
    assert.ok(of('brace',1)[2].tick===of('zone')[0].tick);assert.equal(e.kick.now,e.kick.standing)
  },
  'boosting lets go of a stance, and the feet stay locked until it is out'(){
    const mech=block({brace:{name:'Dig',kind:'dig',in:.3,out:.5,limit:2}}),at=[]
    const {of}=fight(mech,target,{far:60,ticks:200,input:(b,i)=>({brace:true,boost:i>=60,forward:1}),each:b=>at.push(b.fighters[0].drive.pos.z)})
    const [,set,out,up]=of('brace')
    assert.equal(out.tick,60);assert.ok(up.tick-out.tick>=58);assert.ok(at[up.tick]-at[set.tick]<.05);assert.ok(at[199]-at[up.tick]>3)
  },
  'no part flies off while a mech aims, walks, jumps, boosts and takes its stance'(){
    const plays=[{forward:1},{side:1},{brace:true},{forward:1,brace:true},{forward:1,jump:true},{forward:1,boost:true,brace:true}]
    for(const m of roster){
      let far=0,part
      const input=play=>({fighters:[,foe]},i)=>({...i<60||i>220?{}:play,target:1,aim:foe.middle.toArray()})
      const each=({fighters:[{drive}]})=>{
        drive.pose()
        for(const [n,{p}] of Object.entries(drive.joints)){
          const d=p.distanceTo(drive.joints[m.root].p),gone=Number.isFinite(d)?d:Infinity
          if(gone>far){far=gone;part=n}
        }
      }
      for(const play of plays)fight(m,target,{ticks:300,far:60,input:input(play),each})
      assert.ok(far<1.2*m.height,`${part} of ${m.id} is ${far.toFixed(1)} m from its hips`)
    }
  },
  'a stance that takes all grip away leaves a mech where it is'(){
    const d=new Drive(block({brace:{name:'Dig',kind:'dig',in:.1,out:.1,stop:0}}))
    for(let i=0;i<60;i++)d.step({brace:true,forward:+(i>30)})
    assert.ok(d.stand.set);for(const p of [d.coast(.5),d.pos])assert.ok(p.length()<.01)
  },
  'heavy mechs start and stop slower, and every mech takes a kick its own way'(){
    const pace=mech=>{const d=new Drive(mech);for(let i=0;i<60;i++)d.step({forward:1});return d.vel.length()/mech.chassis.walk}
    const by=[...roster].sort((a,b)=>a.chassis.mass-b.chassis.mass)
    if(by.length>1)assert.ok(pace(by[0])>1.2*pace(by.at(-1)))
    for(const m of roster)assert.ok(Object.values(m.weapons).every(w=>w.impulse>=0))
  },
  'guns, thrusters and jumps draw on one heat budget'(){
    const hot=block({weapons:{w:{...shell,damage:1,heat:5,cooldown:.25}},chassis:{jump:{speed:8,windup:.1}}})
    const peak=(input,top=0)=>{const {battle}=fight(hot,target,{ticks:60,input,each:b=>top=Math.max(top,b.fighters[0].heat)});return [top,battle.fighters[0].heat]}
    assert.deepEqual(peak({boost:true,forward:1}),[7,7],'boosting does not cool')
    assert.ok(fight(hot,target,{ticks:300,input:(b,i)=>({boost:i%20<12,forward:1})}).battle.fighters[0].heat>5,'nor does tapping it');assert.ok(peak({jump:true})[0]>7)
    const both=fight(hot,target,{ticks:600,input:{primary:true,boost:true,forward:1}}),guns=fight(hot,target,{ticks:600,input:{primary:true}})
    assert.ok(both.of('overheat').length&&!guns.of('overheat').length,'the same fire overheats only a mech on thrusters')
  },
  'open vents dump the heat, hold the fire and cost armour'(){
    const mech=block({weapons:{shell}}),run=vent=>fight(mech,block({weapons:{beam:{...beam,damage:10,cooldown:3}}}),{ticks:90,reply:TRIGGER,input:(b,i)=>({primary:i>2,boost:i>2,vent:vent&&i<60}),each:(b,i)=>{if(!i)b.fighters[0].heat=60}})
    const open=run(true),shut=run(false)
    assert.deepEqual(open.of('vent',0).map(e=>e.open),[true,false]);assert.ok(Math.abs(open.of('vent',0)[1].tick/120-.6)<.05,'they stay open for the shortest time')
    assert.equal(shut.of('vent').length,0)
  },
  'the circle opens on thrusters and closes again'(){
    const at={},mech=block({weapons:{shell:{...shell,damage:1}}}),{battle}=fight(mech,target,{ticks:480,input:(b,i)=>({boost:i>=60&&i<180,forward:1}),each:(b,i)=>{at[i]=b.fighters[0].spread}})
    assert.ok(at[59]<.01&&at[179]>.02&&at[400]<.01)
    const wide=(boost,n=0)=>{const {battle:b}=fight(mech,target,{ticks:2400,input:{primary:true,boost},each:b=>{for(const s of b.shots)n=Math.max(n,Math.abs(Math.atan2(s.vel.x,s.vel.z)))}});return n}
    assert.ok(wide(true)>wide(false)*2)
  },
  'smoke hides a cool mech and shows a hot one'(){
    const hidden=carrier(['smoke','bricks'],{weapons:{w:{...beam,range:300}}}),seen=[]
    const {battle,of}=fight(target,hidden,{far:60,ticks:1300,input:{},reply:(b,i)=>({hip:i<200,primary:i>=300&&i<301}),each:(b,i)=>{
      if(i===250)b.fighters[1].heat=90
      if(i===260)b.fighters[1].heat=0
      seen[i]=b.sees(b.fighters[0].middle.setY(5),b.fighters[1])
    }})
    assert.equal(of('smoke').length,1,'one canister for each press');assert.equal(of('smoke')[0].left,2)
    assert.deepEqual([0,150,252,290,310,400].map(i=>seen[i]),[true,false,true,false,true,false]);assert.ok(seen[1200])
    assert.equal(battle.clouds.length,0)
  },
  'missiles lose a target in smoke and find a hot one'(){
    const mech=block({weapons:{w:{...guided,range:80}}}),hits=heat=>fight(mech,carrier(['smoke','bricks']),{far:60,yaw:Math.PI/2,ticks:600,reply:(b,i)=>({hip:i===0,forward:1}),
      input:(b,i)=>({primary:i===0,target:1}),each:b=>{b.fighters[1].heat=heat}}).of('hit').length
    assert.equal(hits(0),0);assert.ok(hits(80)>0)
  },
  'a gun that has lost its feed fires on, but slower'(){
    const run=cut=>{
      const mech=block({weapons:{w:shell},zones:{belt:{hp:10,sheds:true,lost:{feed:{w:2}}}},hit:[{zone:'belt',part:'hull',box:[[0,7,0],[1,1,1]]}]})
      return fight(mech,target,{ticks:1200,each:(b,i)=>{if(cut&&i===0)b.damage(b.fighters[1],b.fighters[0],'belt',50,'w',b.fighters[0].centre,b.fighters[0].centre.clone().set(0,0,1))}}).of('fire').filter(e=>e.who===0).length
    }
    const whole=run(false),cut=run(true)
    assert.equal(whole,10);assert.equal(cut,5)
  },
  'explosions thin smoke'(){
    const lob={...shell,splash:6,range:300},run=w=>fight(block({weapons:{w}}),carrier(['smoke','interceptor']),{far:40,ticks:300,reply:(b,i)=>({hip:i===0}),input:(b,i)=>({primary:i===100})}).battle.clouds[0].left
    assert.ok(Math.abs(run(lob)-run(shell)+1.5)<1e-6)
  },
  'a brick eats one big shot, and light guns knock it off'(){
    const wearer=carrier(['bricks','smoke']),low={mounts:{gun:{part:'hull',at:[1,1.5,2.1]}}},shoot=w=>fight(block({...low,weapons:{w:{cooldown:.5,...w}}}),wearer,{ticks:61})
    const big=shoot({...beam,damage:160,cooldown:.5}),light=shoot({...beam,damage:12,cooldown:.1}),core=r=>r.battle.fighters[1].zones.core.hp
    // The first shot finds the brick, the second the bare spot that it left.
    assert.equal(big.of('brick').length,1);assert.equal(big.of('hit')[0].damage,24);assert.equal(core(big),1000-24-160)
    assert.equal(big.battle.fighters[1].system('bricks').left,3)
    assert.equal(light.of('brick').length,0);assert.equal(light.of('zone').length,1);assert.equal(light.battle.fighters[1].system('bricks').left,3)
    // Far more than a brick can stop goes on into the hull.
    assert.equal(core(shoot({...beam,damage:400,cooldown:9})),1000-200)
  },
  'one brick stops a whole volley of rockets'(){
    const mech=(w,at=[1,1.5,2.1])=>block({mounts:{gun:{part:'hull',at}},weapons:{w}}),wearer=carrier(['bricks','smoke']),rockets={...shell,damage:14,splash:2,cooldown:9}
    const run=(w,at)=>{const {battle,of}=fight(mech(w,at),wearer,{ticks:200}),e=battle.fighters[1];return {off:of('brick').length,left:e.system('bricks').left,taken:1000-e.zones.core.hp}}
    const volley=run({...rockets,burst:6,gap:.06}),slow=run({...rockets,burst:2,gap:1.2})
    assert.deepEqual([volley.off,volley.left],[1,3]);assert.ok(volley.taken<6*14*.2,'most of the volley is gone: '+volley.taken)
    assert.equal(slow.off,1);assert.ok(slow.taken>14,'the next volley finds the bare spot: '+slow.taken)
  },
  'a brick guards the hull next to it, but not what is far from it'(){
    const {battle}=fight(target,carrier(['bricks','smoke']),{ticks:2}),[a,e]=battle.fighters,way=new Vector3(0,0,1),{at}=e.volumes.find(v=>v.zone==='brick0')
    const strike=(out,spec)=>{const hp=e.zones.core.hp;battle.damage(a,e,'core',spec.damage,'w',at.clone().add(out),way,{},spec);return [e.system('bricks').left,Math.round((hp-e.zones.core.hp)*10)/10]}
    assert.deepEqual(strike(new Vector3(0,9,0),{...beam,damage:80}),[4,80])
    assert.deepEqual(strike(new Vector3(-1.5,-.5,0),{...beam,damage:12}),[4,12],'light guns do not set it off')
    assert.deepEqual(strike(new Vector3(-1.5,-.5,0),{...beam,damage:80}),[3,12])
  },
  'a blow on a brick is never worse than the same blow without it'(){
    // Front armour, a small rocket that sets off brick 0, and then the big shot on brick 1.
    const run=(carry,...blows)=>{
      const {battle}=fight(target,carrier([carry,'smoke'],{zones:{core:{hp:4000,vital:true,armor:{front:.6,side:1,rear:1}}}}),{ticks:2}),[a,e]=battle.fighters,heard=[]
      const at=['brick0','brick1'].map(n=>{const {joint,at}=e.mech.hit.find(v=>v.zone===n);return e.drive.locate(joint,at)});e.drive.hear=s=>heard.push(s)
      for(const [n,damage] of blows)battle.damage(a,e,carry==='bricks'?'brick'+n:'core',damage,'w',at[n],new Vector3(0,0,1),{},{...shell,damage,splash:2})
      return {left:e.system('bricks')?.left,taken:Math.round(4000-e.zones.core.hp),push:heard.findLast(s=>s.type==='push').power}
    }
    const bare=run('interceptor',[1,640]),worn=run('bricks',[1,640]),after=run('bricks',[0,14],[1,640])
    assert.equal(bare.taken,384);assert.equal(worn.taken,384-200);assert.ok(worn.push<bare.push)
    assert.deepEqual([after.left,after.taken],[2,384-200+1],'the blast of the rocket does not swallow the big shot')
    // Two blasts guard their places at the same time.
    assert.equal(run('bricks',[0,14],[1,14],[0,14],[1,14]).left,2)
  },
  'a shot at the front of any brick finds that brick, also where the hull or an arm is rounder than it looks'(){
    for(const mech of roster.filter(m=>fits(m,'armor',ITEMS.bricks))){
      const {battle}=fight(target,mech.wear({armor:'bricks'}),{ticks:2}),[a,e]=battle.fighters
      for(const v of e.volumes.filter(v=>v.over)){
        const face=v.at.clone().addScaledVector(new Vector3(0,0,1).applyQuaternion(v.turn),v.half[2]),step=new Vector3(0,0,24)
        assert.equal(battle.trace(face.sub(new Vector3(0,0,20)),step,.1,a).zone,v.zone,mech.id)
      }
    }
  },
  'a raised shield takes the shot before the bricks behind it'(){
    const {battle}=fight(target,kestrel.wear({armor:'bricks'}),{ticks:120,reply:{brace:true}}),[a,e]=battle.fighters,step=new Vector3(0,0,40)
    const plate=e.volumes.filter(v=>v.zone==='shield');let met=0
    for(let x=-3;x<=3;x+=.1)for(let y=4;y<9;y+=.1){
      const from=new Vector3(x,y,e.drive.pos.z-20),hit=battle.trace(from,step,.1,a),shield=first(from,step,plate,.1,1)
      if(!shield||!e.volumes.every(v=>v.zone==='shield'||cast(from,step,v,.1,1)>=shield.t))continue
      met++;assert.equal(hit.zone,'shield')
    }
    assert.ok(met>300)
  },
  'the interceptor stops what explodes, until it is empty or off'(){
    const wearer=carrier(['interceptor','smoke']),run=(w,reply=ON)=>fight(block({weapons:{w}}),wearer,{far:70,ticks:900,reply,input:(b,i)=>({primary:i<700,target:1,aim:[0,4,70]})})
    const few=run({...guided,gap:.4}),many=run({...guided,burst:14,gap:.05}),empty=run({...guided,burst:14,gap:.16}),off=run(guided,{})
    assert.equal(few.of('intercept').length,4);assert.equal(few.of('hit').length,0);assert.equal(few.battle.fighters[1].system('interceptor').left,4)
    const down=many.of('intercept').map(e=>1+e.also.length)
    assert.ok(down.reduce((a,b)=>a+b)>down.length*1.5,'a round takes more than one of a tight volley: '+down)
    assert.ok(few.of('intercept').every(e=>!e.also.length));assert.equal(empty.of('intercept').length,8);assert.equal(empty.of('empty').length,1);assert.ok(empty.of('hit').length)
    assert.equal(off.of('intercept').length,0);assert.equal(off.of('hit').length,4);assert.equal(off.of('guard').length,0);assert.deepEqual(few.of('guard').map(e=>e.on),[true])
    for(const w of [{...shell,cooldown:9},{...beam,cooldown:9},{...shell,damage:90,cooldown:9}])assert.equal(run(w).of('intercept').length,0)
    for(const {of} of [few,many,empty])assert.deepEqual([...of('impact'),...of('fade')].map(e=>e.shot).sort((a,b)=>a-b),of('fire').map(e=>e.shot))
  },
  'the interceptor catches what falls from above, and saves its rounds behind a wall'(){
    const wearer=carrier(['interceptor','smoke']),mortar=kestrel.wear({shoulders:'mortars'})
    // Thunderhead carries it on its right shoulder, built as in a mirror.
    for(const guarded of roster.filter(m=>m.id==='kestrel'||m.id==='thunderhead').map(m=>m.wear({hip:'interceptor'})))for(const [yaw,reply] of [[Math.PI,{}],[3.9,{steer:1}],[2.7,{side:1}],[3.4,{forward:1}]]){
      const {of}=fight(mortar,guarded,{far:55,yaw,ticks:560,toughness:4,reply:(b,i)=>({...reply,hip:i===0}),input:(b,i)=>({[mortar.weapons.mortars.slot]:i>120&&i<150,aim:b.fighters[1].centre.toArray(),target:1})})
      assert.ok(of('intercept').length>=of('fire').length-1);assert.equal(of('hit',1).length,0)
    }
    const hidden=fight(block({weapons:{w:guided}}),wearer,{far:70,ticks:900,reply:ON,input:(b,i)=>({primary:i<700,aim:[0,4,70]}),arena:{solids:[{at:[0,62],size:[30,20,1]}]}})
    assert.ok(hidden.of('impact').length);assert.equal(hidden.of('intercept').length,0)
  },
  'the launcher rocks and comes to rest, and the turret follows a threat without a jump'(){
    const rock=[],turn=[];let last=0
    const {of}=fight(block({weapons:{w:{...guided,burst:14,gap:.05}}}),carrier(['interceptor','smoke']),{far:70,ticks:900,reply:(b,i)=>({hip:i===700,back:i===0}),input:(b,i)=>({primary:i<700,target:1,aim:[0,4,70]}),each:b=>{
      const {cues}=b.fighters[1].drive;rock.push(cues['raise.smoke']||0);turn.push(Math.abs(cues['guard.yaw']-last));last=cues['guard.yaw']
    }})
    const [{dir}]=of('smoke'),shot=of('intercept')[0]
    assert.ok(rock.slice(0,700).every(v=>!v)&&Math.max(...rock)>.1&&rock.at(-1)===0);assert.ok(Math.abs(Math.hypot(...dir)-1)<.01)
    assert.ok(Math.max(...turn)<.13,'it turns no faster than its motor');assert.ok(shot.at[2]<shot.from[2],'it shoots at what comes from the front')
  },
  'a charge bites, rides along with the mech, and goes off when its owner says so'(){
    const {battle,of}=fight(thrower,kestrel,{far:26,ticks:420,toughness:9,reply:{side:1},input:taps(b=>b.fighters[1].centre,0,60,330),each:(b,i)=>{
      if(i!==320)return
      const [p]=charged(b),foe=b.fighters[1]
      assert.equal(b.fighters[0].system('charges').armed,2);assert.equal(p.on.who,1)
      assert.ok(p.at.distanceTo(foe.drive.pos)<9&&Math.abs(foe.drive.pos.x)>5,'it went along: '+foe.drive.pos.x)
    }})
    assert.deepEqual(of('throw').map(e=>e.left),[2,1]);assert.deepEqual(of('stick').map(e=>e.shot),of('throw').map(e=>e.shot));assert.deepEqual(of('trigger').map(e=>e.count),[2])
    const blasts=of('blast'),impacts=of('impact');assert.deepEqual(blasts.map(e=>[e.by,e.on.who]),[[0,1],[0,1]]);assert.deepEqual(impacts.map(e=>e.field),blasts.map(e=>e.field))
    assert.ok(blasts[1].time-blasts[0].time<.1&&of('hit',1).every(e=>e.weapon==='charges'));assert.ok(of('hit',1).reduce((n,e)=>n+e.damage,0)>120);assert.equal(battle.fields.length,0)
  },
  'one press is one charge, and an early press sets off the last one as soon as it can'(){
    const held=fight(thrower,target,{far:26,ticks:400,input:b=>({hip:true,aim:b.fighters[1].centre.toArray()})});assert.equal(held.of('throw').length,1);assert.equal(held.of('blast').length,0)
    const {of}=fight(thrower,target,{far:26,ticks:700,toughness:9,input:taps(b=>b.fighters[1].centre,0,60,120,180)})
    assert.equal(of('throw').length,3);assert.equal(of('empty').length,1);assert.equal(of('blast').length,3)
  },
  'a charge holds on to walls and floors, and drops when they go'(){
    const solids=[{at:[0,14],size:[12,12,1]}],{of}=fight(thrower,target,{far:40,ticks:420,arena:{solids},input:taps([0,7,14],0),each:(b,i)=>{
      if(i===200){const [p]=charged(b);assert.equal(p.on,null);assert.ok(Math.abs(p.at.z-13.5)<.1&&p.out.z<-.9&&p.at.y>4);b.restage([])}
    }})
    assert.equal(of('slip').length,1);assert.equal(of('stick').length,2);const {at,dir}=of('stick')[1];assert.ok(at[1]<.1&&dir[1]>.9,'it lies on the floor: '+at)
  },
  'a charge falls off with the arm that it sits on'(){
    const {of}=fight(thrower,kestrel,{far:26,ticks:420,toughness:9,input:taps(b=>{const v=b.fighters[1].volumes.find(v=>v.zone==='armR');return v?.at??v?.a??[0,0,0]},0),each:(b,i)=>{
      const [p]=charged(b),[a,e]=b.fighters
      if(i===200){assert.equal(p.on.zone,'armR');b.damage(a,e,'armR',9e4,'w',e.centre,new Vector3(0,0,1))}
    }})
    assert.equal(of('slip').length,1);assert.ok(of('stick')[1].at[1]<.1)
  },
  'who shoots a charge sets it off, and those beside it, against its owner too'(){
    const gun=block({mounts:{gun:{part:'hull',at:[0,3,2.1]}},joints:{gun:{at:[0,3,0],parent:'base',aim:{mount:'gun',pitch:[-1.5,1.5]}}},parts:{gun:{joint:'gun'}},weapons:{w:{...beam,damage:1}}})
    gun.mounts.gun.part='gun'
    const {of}=fight(thrower,gun,{far:40,ticks:420,toughness:9,input:taps([0,0,8],0,60),reply:(b,i)=>{const [p]=charged(b);return p?{primary:i>300,aim:p.at.toArray()}:{}}})
    assert.deepEqual(of('blast').map(e=>e.by),[1,1]);assert.equal(of('trigger').length,0);assert.ok(of('hit',0).some(e=>e.weapon==='charges'&&e.by===1))
  },
  'the anti-missile gun shoots charges out of the air'(){
    const {of}=fight(thrower,kestrel.wear({hip:'interceptor'}),{far:34,ticks:500,reply:(b,i)=>({hip:i===0}),input:taps(b=>b.fighters[1].centre,150,240,330)})
    assert.equal(of('throw').length,3);assert.deepEqual(of('intercept').map(e=>e.shot),of('throw').map(e=>e.shot));assert.equal(of('stick').length,0);assert.deepEqual([...new Set(of('intercept').map(e=>e.gun))],[1,2])
  },
  'a box that is shot off takes its system with it'(){
    const {battle}=fight(target,carrier(['interceptor','smoke']),{ticks:1}),[a,e]=battle.fighters,to=e.centre
    battle.damage(a,e,'interceptor',500,'w',to,to.clone().set(0,0,-1))
    assert.deepEqual(e.support.map(s=>[s.id,s.left,s.lost]),[['interceptor',0,true],['smoke',3,false]])
    e.rearm();assert.equal(e.system('interceptor').left,0,'the crew cannot refill a box that is gone')
  },
  'the next round starts with the support that was left'(){
    const mech=carrier(['smoke','bricks']),{battle}=fight(target,mech,{ticks:300,reply:(b,i)=>({hip:i%130<9})}),[a,e]=battle.fighters
    battle.damage(a,e,'brick2',500,'w',e.centre,e.centre.set(0,0,-1))
    const next=new Battle({fighters:[{mech:target},{mech,support:e.support}]}).fighters[1]
    assert.deepEqual(next.support.map(s=>[s.id,s.left]),[['smoke',0],['bricks',3]])
  },
  'events carry the fields that the documentation lists'(){
    const text=readFileSync('src/combat/README.md','utf8'),table=text.slice(text.indexOf('## Events'),text.indexOf('## State')),listed={}
    for(const [,names,fields] of table.matchAll(/^\| (`.*?) \| (.*?) \|$/gm))for(const [,n] of names.matchAll(/`(\w+)`/g))listed[n]=[...fields.split(':')[0].matchAll(/`([^`]+)`/g)].flatMap(m=>m[1].split(/,\s*/))
    const mechs=[...roster.length>1?roster:[kestrel],{...kestrel,brace:{...kestrel.brace,name:'Dig',kind:'dig',start:'hold',in:.4,out:.4,speed:0,turn:0,stop:1,limit:2,bite:[.1,.2],feet:null,move:null,gives:{},carried:{}}}],seen=new Set()
    for(const mech of mechs)for(const e of fight(mech,kestrel,{far:20,ticks:1500,input:(b,i,n)=>({...pilot(b,i,n),...i%400>200&&{brace:true,boost:false,jump:false}}),reply:pilot}).events){
      seen.add(e.type);assert.ok(listed[e.type],'undocumented event '+e.type)
      for(const key of Object.keys(e))assert.ok(['type','time','tick','shot','field',...listed[e.type]].includes(key),e.type+' has undocumented field '+key)
    }
    assert.ok(seen.size>9)
  }
}
const kestrel=await loadMech('kestrel'),roster=await Promise.all(mechIds().map(loadMech)),thrower=kestrel.wear({hip:'charges'})
function pilot(b,i,n){
  const me=b.fighters[n],foe=b.fighters[1-n],to=foe.drive.pos.clone().sub(me.drive.pos)
  const turn=Math.atan2(to.x,to.z)-me.drive.yaw
  return {steer:Math.atan2(Math.sin(turn),Math.cos(turn))*3,forward:to.length()>25?1:0,side:Math.sin(i/90+n),boost:i%400<60,jump:i%500===300,aim:foe.centre.toArray(),target:foe.id,primary:true,secondary:i%240>120,special:true}
}
// node tools/battle-test.mjs charge   Only the tests with this in their name.
let failed=0
for(const [name,run] of Object.entries(tests).filter(([name])=>name.includes(process.argv[2]??''))){
  try{run();console.log('ok   '+name)}
  catch(e){failed++;console.log('FAIL '+name+'\n'+(e.stack||e).split('\n').slice(0,14).join('\n'))}
}
process.exitCode=failed?1:0
