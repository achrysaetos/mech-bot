// Cover that breaks, without a browser: holes, things that fall, towers, mechs that run into walls.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {defineMech} from '../src/mech/blueprint.js'
import {Battle} from '../src/combat/battle.js'
import {cover} from '../src/combat/cover.js'
import {Match} from '../src/arena/match.js'
import {clearance} from '../src/arena/paths.js'
import {mechIds, loadMech} from './mechs.mjs'

const block=(o={})=>defineMech({id:'block',name:'Block',height:6,build(){},joints:{base:{at:[0,0,0]}},parts:{hull:{joint:'base'}},
  mounts:{gun:{part:'hull',at:[0,3,2.1]}},weapons:{},zones:{core:{hp:1000,vital:true}},hit:[{zone:'core',part:'hull',box:[[0,3,0],[4,6,4]]}],
  chassis:{radius:2,mass:1,walk:6,boost:18,full:4,strafe:1,boostStrafe:1,turn:1.4,grip:11,accel:9,boostAccel:18,hover:0,gravity:18},...o})
const shell={kind:'shell',slot:'primary',mount:'gun',damage:25,cooldown:.2,speed:200,range:200,gimbal:.6}
const wall=(o={})=>({id:'w',kind:'bulwark',at:[0,20],size:[11,6.4,4],...o}),tower={id:'t',kind:'pylon',at:[0,20],size:[8,15,5]}
const arm=(more={})=>block({weapons:{w:{...shell,...more}}}),dummy=block()
function fight({gun=arm(),solids=[wall()],far=40,seconds=10,aim=[0,3,18],input,other=dummy,ring}={}){
  const battle=new Battle({systems:[cover],arena:{radius:100,solids,wall:ring},fighters:[{mech:gun},{mech:other,at:Array.isArray(far)?far:[0,far],yaw:Math.PI}]}),events=[]
  for(let i=0;i<seconds*120;i++)for(const e of battle.step([input?input(battle):{primary:true,aim},{}]))events.push(e)
  return {battle,events,of:type=>events.filter(e=>e.type===type)}
}
// One shell takes the weakened front of a tower's foot away.
const fell=(far=[30,30])=>fight({gun:arm({splash:6}),solids:[tower],far,seconds:9,aim:[0,1,17.4],input:b=>{
  const [piece]=b.cover
  if(b.tick===0)piece.hp.forEach((h,n)=>{const [,j,k]=piece.cell(n);if(j===0&&k===0)piece.hp[n]=1})
  return b.tick<20?{primary:true,aim:[0,1,17.4]}:{}
}})
const list=b=>b.cover.map(p=>[p.id,[...p.hp]])
const tests={
  'cover without a kind stays as it is'(){
    const {battle,of}=fight({solids:[{at:[0,20],size:[11,6.4,4]}]})
    assert.equal(battle.cover.length,0);assert.equal(battle.solids.length,1);assert.equal(of('hit').length,0);assert.equal(of('impact')[0].normal[2],-1)
  },
  'a wall stops shots until they have made a hole, then they pass'(){
    const {battle,of}=fight({seconds:8}),[first]=of('hit')
    assert.equal(of('impact')[0].piece,'w');assert.deepEqual(of('impact')[0].normal.map(Math.round).map(Math.abs),[0,0,1])
    assert.ok(of('crack').length&&of('crumble').length);assert.ok(first,'no shot came through')
    assert.ok(first.time>of('crumble')[1].time,'it came through before both layers were gone')
    assert.ok(battle.cover[0].left>.8,'the rest of the wall stands')
    assert.equal(battle.solids.length,1);assert.equal(battle.solids[0].height,6.4)
  },
  'breach and splash open more of it'(){
    const left=more=>fight({gun:arm(more),seconds:2}).battle.cover[0].hp.reduce((sum,h)=>sum+h)
    assert.ok(left({breach:8})<left({}));assert.ok(left({splash:6})<left({}))
  },
  'a wall that is cut in two leaves a box on each side, with a way through'(){
    const {battle}=fight({gun:arm({damage:80,cooldown:.1,spread:.0}),seconds:14,input:b=>({primary:true,aim:[Math.sin(b.time*3)*1.6,1+b.time*.42,18]})})
    assert.ok(battle.solids.some(s=>s.x<-1)&&battle.solids.some(s=>s.x>1)&&battle.solids.every(s=>s.id==='w'));assert.ok(battle.terrain>3)
    assert.ok(battle.solids.every(s=>clearance(s,0,20)>.5),'the middle is not free')
    assert.ok(battle.trace(new Vector3(0,3,0),new Vector3(0,0,30),.2,battle.fighters[0]).t>1)
  },
  'what loses its hold falls and hurts who stands there'(){
    const {of,events}=fight({gun:arm({damage:400,cooldown:.15}),seconds:9,far:[0,25],input:b=>({primary:true,aim:[Math.max(-4.8,Math.min(4.8,-6+b.time*2)),.8,18]})})
    assert.ok(of('drop').length,'nothing fell');assert.ok(of('crash').some(e=>!e.tower))
    const [drop]=of('drop');assert.ok(of('crash').some(e=>Math.abs(e.time-drop.time-drop.left)<.03),'it lands when it said it would')
    assert.ok(events.every(e=>e.type!=='hit'||e.damage<=70*1.01||e.weapon==='w'))
  },
  'a tower falls to the side where its foot is shot away, and stays as low cover'(){
    const {battle,of}=fell()
    const [t]=of('topple'),[c]=of('crash').filter(e=>e.tower)
    assert.ok(t,'it did not topple');assert.ok(t.to[1]<8&&Math.abs(t.to[0])<.1,'it falls towards the gun: '+t.to)
    assert.ok(t.left>1.8&&t.left<3.6,'it takes '+t.left+' s');assert.ok(Math.abs(c.time-t.time-t.left)<.05)
    const down=battle.solids.filter(s=>s.id==='t-down');assert.ok(down.length,'nothing is left of it')
    assert.ok(down.every(s=>s.height<=5.01&&s.z<17.6&&s.z>2),'it lies in front of its foot')
    assert.equal(battle.falling.length,0)
  },
  'a tower crushes and stuns who stands under it'(){
    const {of,battle}=fell([3.5,11]),hits=of('hit').filter(e=>e.weapon==='tower')
    assert.ok(hits.length&&hits.every(h=>h.who===1&&h.by===0));assert.ok(of('hinder').some(e=>e.who===1&&e.stun>1))
    const {pos}=battle.fighters[1].drive
    assert.ok(battle.solids.every(s=>clearance(s,pos.x,pos.z)>1.9),'it is still inside the rubble')
  },
  'a mech at full boost breaks through weak blocks and is stopped by strong ones for a while'(){
    const run=hurt=>{
      const battle=new Battle({systems:[cover],arena:{radius:100,solids:[wall()]},fighters:[{mech:dummy},{mech:dummy,at:[60,0]}]})
      if(hurt)battle.cover[0].hp.fill(14)
      const events=[];for(let i=0;i<(hurt?480:200);i++)events.push(...battle.step([{forward:1,boost:true},{}]))
      return {z:battle.fighters[0].drive.pos.z,rams:events.filter(e=>e.type==='crumble'&&e.cause==='ram').length}
    }
    const strong=run(false),weak=run(true)
    assert.ok(strong.z<20,'it went through a whole wall');assert.ok(weak.rams&&weak.z>24,'it did not break through: '+weak.z)
  },
  'a mech that keeps its thrusters lit shoves its way through, one that only walks does not'(){
    const go=input=>{
      const battle=new Battle({systems:[cover],arena:{radius:100,solids:[wall()]},fighters:[{mech:dummy},{mech:dummy,at:[60,0]}]}),times=[]
      for(let i=0;i<1800;i++)for(const e of battle.step([input,{}]))if(e.type==='crumble')times.push(e.time)
      return {z:battle.fighters[0].drive.pos.z,times}
    }
    const {z,times}=go({forward:1,boost:true})
    assert.ok(z>24,'it still stands in front of the wall');assert.ok(times.at(-1)-times[0]>1,'the wall gave way at once')
    assert.ok(go({forward:1}).z<17)
  },
  'low stumps are trampled'(){
    const battle=new Battle({systems:[cover],arena:{radius:100,solids:[wall()]},fighters:[{mech:dummy},{mech:dummy,at:[60,0]}]}),[piece]=battle.cover
    piece.hp.forEach((h,n)=>{if(piece.cell(n)[1]>0)piece.hp[n]=0})
    piece.solids.forEach(s=>s.height=1.6)
    for(let i=0;i<1200;i++)battle.step([{forward:1},{}])
    assert.ok(battle.fighters[0].drive.pos.z>26)
  },
  'a pilot can ask what it takes to shoot through'(){
    const {battle}=fight({solids:[wall(),{id:'d',kind:'dome',at:[-30,0],r:7,height:7}],seconds:0}),v=(...a)=>new Vector3(...a),ask=(...to)=>battle.barrier(v(0,3,0),v(...to)),[piece]=battle.cover
    assert.equal(ask(30,3,0),null)
    const whole=ask(0,3,40);assert.equal(whole.piece,'w');assert.equal(whole.blocks,2);assert.equal(whole.hp,2*piece.max);assert.ok(Math.abs(whole.at.z-18)<.5)
    assert.equal(ask(-50,3,0).hp,Infinity)
    piece.hp[piece.index(...[2,1,0])]-=10;piece.hp[piece.index(3,1,0)]-=10;assert.equal(ask(0,3,40).hp,whole.hp-10)
  },
  'shots stop at the outer wall and mark it, but leave over the open end'(){
    const ring={r:60,height:9,glass:15,open:[170,190]},shoot=aim=>fight({solids:[],far:[40,0],seconds:1,aim,ring}).of('impact')
    assert.equal(shoot([0,3,60])[0].piece,'wall');assert.ok(Math.abs(Math.hypot(shoot([0,3,60])[0].at[0],shoot([0,3,60])[0].at[2])-60)<.5)
    assert.equal(shoot([0,14,60])[0].piece,'wall');assert.equal(shoot([0,30,60]).length,0)
  },
  'the next round keeps the damage of what stays'(){
    const battle=new Battle({systems:[cover],arena:{radius:100,solids:[wall(),{...tower,at:[30,0]},{id:'d',kind:'dome',at:[-30,0],r:7,height:7}]},fighters:[{mech:arm()},{mech:dummy,at:[0,40]}]})
    for(let i=0;i<600;i++)battle.step([{primary:true,aim:[0,3,18]},{}])
    const before=[...battle.cover[0].hp];assert.ok(before.some(h=>h<battle.cover[0].max))
    battle.solids.push({shape:'box',rack:1,x:50,z:50,yaw:0,height:5,half:[1,2.5,1]})
    battle.restage([wall(),wall({id:'new',at:[-20,10]})])
    assert.deepEqual([...battle.cover[0].hp],before)
    assert.deepEqual(new Set(battle.solids.map(s=>s.id)),new Set(['w','new',undefined]));assert.equal(battle.cover[1].lift,0);assert.equal(battle.sinking.length,1)
    for(let i=0;i<800;i++)battle.step([{},{}])
    assert.equal(battle.cover[1].lift,1);assert.equal(battle.sinking.length,0)
  }
}
for(const [name,run] of Object.entries(tests)){run();console.log('ok',name)}
const mechs=await Promise.all(mechIds().map(loadMech)),bout=()=>{const m=new Match({entries:mechs.map(mech=>({mech})),seed:4});while(m.phase!=='over')m.step();return JSON.stringify([m.battle.snapshot(),list(m.battle)])}
assert.equal(bout(),bout(),'the same seed must break the same blocks');console.log('ok the same seed breaks the same blocks')
