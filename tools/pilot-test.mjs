// The rival pilots without a browser: what they know, how long they keep a plan, and whether they use
// what lies around. tools/rivals.mjs measures how well a person could read them.
import assert from 'node:assert/strict'
import {crane} from '../src/arsenal/index.js'
import {RACK} from '../src/combat/racks.js'
import {solid} from '../src/combat/shapes.js'
import {Match} from '../src/arena/match.js'
import {grounds} from '../src/arena/grounds.js'
import {pathsIn} from '../src/arena/paths.js'
import {playbook} from '../src/arena/pilots/index.js'
import {mechIds, loadMech} from './mechs.mjs'

const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)]))),guns=Object.keys(crane),open={...grounds[0],solids:[],stages:null}
const duel=(a,b,{seed=1,seconds=60,ground,pilot='player',before,each}={})=>{
  const match=new Match({entries:[{mech:mechs[a],pilot:{skill:.65}},{mech:mechs[b],pilot}],seed,...ground&&{ground}}),events=[]
  before?.(match)
  while(match.phase!=='over'&&match.battle.time<seconds){events.push(...match.step());each?.(match)}
  return {match,events,me:match.pilots[0]}
}
// Any moment that a fight could bring.
const surprise=random=>{
  const seen=random()<.6,yes=()=>random()<.5
  return {d:5+random()*95,soon:5+random()*95,seen,met:true,lost:seen?0:random()*10,still:yes(),open:yes(),behind:random()*Math.PI,beside:random()*Math.PI,there:random()*40,
    heat:random()*100,hot:random()<.1,cool:yes(),health:random(),edge:random()*2-1,pain:random()*.4,threat:random(),ready:random()}
}
const place=(f,x,z,yaw=0)=>f.drive.reset({at:[x,z],yaw})

const tests={
  'every plan can be told, wanted and carried out'(){
    const known=new Set(['at','pace','band','side','show','care','fire','heat','main','firm','brace','blind','face','through','vent','smoke','swap','reckless'])
    const books=[...Object.values(mechs),Object.create(mechs.kestrel,{id:{value:'stranger'}})]
    for(const mech of books){
      const book=playbook(mech),{plans,side,needs=[],likes={}}=book,most={}
      assert.ok(side===1||side===-1)
      for(const zone of needs)assert.ok(mech.zones[zone],`${mech.id} has no ${zone} to repair`)
      for(const gun of Object.keys(likes))assert.ok(guns.includes(gun),`there is no ${gun} to like`)
      const match=new Match({entries:[{mech,pilot:{skill:.65}},{mech:mechs.longreach,pilot:'player'}],seed:3,ground:open}),p=match.pilots[0]
      p.book=book
      while(!p.plan)match.step()
      const [gun]=guns,rack={id:gun,at:p.f.drive.pos.clone(),d:9,ahead:9,worth:1,score:1,own:false}
      p.rack=()=>rack;p.wall=()=>1;p.charges=()=>1;Object.defineProperty(p,'borrowed',{value:{id:gun}})
      for(const [id,plan] of Object.entries(plans)){
        assert.ok(plan.hold[0]>=1.5&&plan.hold[1]>plan.hold[0],`${mech.id} ${id} is too short to read`)
        p.adopt(id,p.survey())
        assert.ok(p.plan.say.length>3,`${mech.id} says nothing for ${id}`)
        for(let i=0;i<150;i++){
          const s={...p.survey(),...surprise(()=>p.random())}
          for(const key of Object.keys(plan.orders(s,p)))assert.ok(known.has(key),`${mech.id} ${id} gives the order ${key}`)
          plan.done?.(s,p);plan.fail?.(s,p)
          for(const [other,{want}] of Object.entries(plans)){const n=want(s,p);assert.ok(Number.isFinite(n),`${mech.id} wants ${other}: ${n}`);most[other]=Math.max(most[other]??0,n)}
        }
      }
      assert.deepEqual(Object.keys(plans).filter(id=>!(most[id]>0)),[],mech.id+' never wants these')
    }
  },
  'a pilot says what it is up to, and keeps to it'(){
    for(const id of Object.keys(mechs)){
      const other=id==='kestrel'?'thunderhead':'kestrel',{events}=duel(id,other,{seconds:70,pilot:{skill:.65},seed:4}),said=events.filter(e=>e.type==='plan'&&e.who===0)
      const lasts=said.slice(1).map((e,i)=>e.time-said[i].time)
      assert.ok(new Set(said.map(e=>e.plan)).size>=3,id+' has only one idea');assert.ok(said.every(e=>e.say.length>3))
      assert.ok(lasts.filter(t=>t>1.4).length>=lasts.length*.8,id+' changes its mind too fast: '+lasts.map(t=>t.toFixed(1)))
    }
  },
  'it loses a target behind cover, and hears it again after a while'(){
    const wall={at:[0,30],size:[90,30,4]},off=[]
    const {me}=duel('kestrel','longreach',{ground:{...open,solids:[wall]},seconds:14,each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters,t=battle.time-5
      // In plain sight for two seconds, then it slips behind the wall and stops at its far end.
      place(a,0,0);place(b,t<0?60:Math.max(0,60-t*20),t<0?20:55,Math.PI)
      if(phase==='fight'&&t>0)off.push([t,p.mind.pos.distanceTo(b.drive.pos)])
    }})
    const soon=Math.min(...off.filter(([t])=>t>2.5&&t<3.5).map(([,d])=>d))
    assert.ok(!me.mind.seen);assert.ok(soon>30,'it knew too soon where the target went: '+soon);assert.ok(off.at(-1)[1]<4,'it never hears where the target went')
  },
  'it fetches the gun from a rack and uses it'(){
    for(const id of ['kestrel','broadside']){
      if(!mechs[id].hand)continue
      const {events}=duel(id,'longreach',{seconds:45,ground:open}),took=events.find(e=>e.type==='swap'&&e.who===0&&e.stage==='ready')
      assert.ok(took,id+' never took a gun');assert.ok(events.some(e=>e.type==='fire'&&e.who===0&&e.weapon===took.weapon&&e.time>took.time),id+' never fired it')
    }
  },
  'it can aim at every part of every mech'(){
    for(const foe of Object.keys(mechs))duel('kestrel',foe,{seconds:6,ground:open,each:({battle})=>{
      for(const v of battle.fighters[1].volumes)for(const at of v.shape==='box'?[v.at]:[v.a,v.b])assert.ok(Number.isFinite(at.x+at.y+at.z),`${foe} has no place for its ${v.zone}`)
    }})
  },
  'it does not jump or light its thrusters into an overheat'(){
    for(const way of ['jump','boost'])for(const [heat,may] of [[40,true],[95,false]]){
      let staged=false,did=false
      duel('kestrel','longreach',{seconds:5,ground:open,before:({pilots:[p]})=>{p.skill=1},each:({battle:{fighters:[f]},pilots:[p]})=>{
        if(!p.foe)return
        did||=staged&&f.input[way];staged=true
        f.heat=heat;f.lit=false;f.drive.boost=0;p.think=()=>{};p.gear=2;p.hop=way==='jump'
      }})
      assert.equal(did,may,`${way} at ${heat} heat`)
    }
  },
  'it follows its own gun when the crane moves it'(){
    let moved=null
    const aims=[]
    duel('kestrel','longreach',{seconds:20,ground:open,before:({battle})=>{
      const [f]=battle.fighters
      f.hand.gun=null;f.weapons[f.hand.home].held=false
      battle.racks.push(battle.rack({at:[-20,40],gun:f.hand.home}))
    },each:({battle,pilots:[p]})=>{
      if(moved===null&&p.plan?.id==='fetch'&&battle.time-p.plan.since>.5){moved=battle.time;battle.racks[0]=battle.rack({at:[-20,-40],gun:'pike'})}
      if(moved===null||battle.time<moved+.3||p.plan?.id!=='fetch'||p.f.swap)return
      const racks=battle.racks.filter(r=>r.gun&&r.phase!=='leaving').map(({at:[x,z]})=>Math.hypot(x-p.orders.at.x,z-p.orders.at.z))
      if(racks.length)aims.push(Math.min(...racks))
    }})
    assert.ok(moved!==null&&aims.length,'it never goes for its gun');assert.ok(aims.every(d=>d<1),'it runs to a place '+Math.max(...aims).toFixed(0)+' m from any gun')
  },
  'it walks round cover to a rack, and leaves one that landed inside cover'(){
    const wall={at:[0,0],size:[40,20,4]},{battle}=new Match({entries:[0,1].map(()=>({mech:mechs.kestrel,pilot:'player'})),ground:{...open,solids:[wall]}})
    const from={x:0,z:-20},rack={x:0,z:20}
    battle.solids=[...battle.solids,{...solid({at:[0,20],size:RACK.size}),rack:1}]
    const {length}=pathsIn(battle,3).next(from,rack)
    assert.ok(length>45&&length<80,'the way round a wall of 40 m to a rack is '+length+' m')
    const wants=[],tower={at:[0,0],size:[18,30,18]}
    duel('kestrel','longreach',{seconds:100,ground:{...open,solids:[tower]},before:m=>{m.battle.racks.push(m.battle.rack({at:[0,0],gun:'siege'}))},each:({pilots:[p]})=>wants.push(p.rack()?.at)})
    assert.ok(wants.some(Boolean)&&wants.every(at=>!at||at.length()>5),'it wants a gun that nobody can reach')
  },
  'it shoots away the concrete that hides its target, and leaves steel alone'(){
    for(const [kind,opens] of [['bulwark',true],['container',false]]){
      let hidden=false,breaks=true
      const wall={id:'w',kind,at:[0,30],size:[22,14,4]}
      const {events}=duel('thunderhead','kestrel',{ground:{...open,solids:[wall],pieces:[wall]},seconds:13,before:({battle})=>{breaks=!!battle.barrier},each:({battle,phase})=>{
        const [a,b]=battle.fighters
        if(phase!=='fight')place(a,0,-10)
        if(battle.time<5)place(b,40,45,Math.PI);else if(!hidden){hidden=true;place(b,0,45,Math.PI)}
      }})
      if(!breaks)return
      const said=events.some(e=>e.type==='plan'&&e.who===0&&e.plan==='wall'),broken=events.filter(e=>e.type==='crumble').length
      assert.equal(said,opens,kind+(said?' is not worth the shells':' would open in seconds, and it does not try'));assert.ok(!opens||broken,'no block of the wall broke')
    }
  },
  'a gun that would throw it on its back waits for the stance'(){
    const thunder=mechs.thunderhead
    if(!thunder?.brace)return
    const {events}=duel('thunderhead','kestrel',{seconds:50,ground:open,pilot:{skill:.65}})
    assert.deepEqual(events.filter(e=>e.type==='recoil'&&e.who===0&&e.thrown&&/howitzer/.test(e.weapon)),[])
  },
  'it dodges, and then a second shot will find it'(){
    const dashes=[]
    duel('kestrel','thunderhead',{ground:open,pilot:{skill:.9},each:({battle,pilots:[p]})=>{if(p.dash&&p.dash!==dashes.at(-1)?.dash)dashes.push({dash:p.dash,time:battle.time})}})
    const gaps=dashes.slice(1).map((d,i)=>d.time-dashes[i].time)
    assert.ok(dashes.length>1,'it never dodges');assert.ok(Math.min(...gaps)>2.4,'it dodges everything')
  }
}
const only=process.argv[2]
for(const [name,test] of Object.entries(tests)){if(only&&!name.includes(only))continue;test();console.log('ok  ',name)}
