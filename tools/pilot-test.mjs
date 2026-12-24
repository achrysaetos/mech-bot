// The rival pilots without a browser: what they know, how long they keep a plan, and whether they use
// what lies around. tools/rivals.mjs measures how well a person could read them.
import assert from 'node:assert/strict'
import {availableParallelism} from 'node:os'
import {Worker, isMainThread, parentPort} from 'node:worker_threads'
import {Vector3} from 'three'
import {crane} from '../src/arsenal/index.js'
import {RACK} from '../src/combat/racks.js'
import {first, solid} from '../src/combat/shapes.js'
import {Match} from '../src/arena/match.js'
import {ITEMS} from '../src/armory/index.js'
import {choices, tidy, weigh} from '../src/armory/loadout.js'
import {SLOTS} from '../src/armory/slots.js'
import {grounds} from '../src/arena/grounds.js'
import {RIVALS} from '../src/arena/rivals.js'
import {dodge, guard, steer} from '../src/arena/feet.js'
import {guns, topples, WORTH} from '../src/arena/gunnery.js'
import {opening} from '../src/arena/marks.js'
import {jobsFor} from '../src/arena/crew.js'
import {pathsIn} from '../src/arena/paths.js'
import {refuge} from '../src/arena/corners.js'
import {greet, heed} from '../src/arena/pilots/answers.js'
import {hide} from '../src/arena/pilots/drills.js'
import {playbook} from '../src/arena/pilots/index.js'
import {KINDS} from '../src/mech/works.js'
import {BEND} from '../src/combat/wear.js'
import {mechIds, loadMech} from './mechs.mjs'

const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)]))),racked=Object.keys(crane),open={...grounds[0],solids:[],stages:null}
const duel=(a,b,{seed=1,seconds=60,ground,skill=.65,pilot='player',wear=[],before,each,until}={})=>{
  const match=new Match({entries:[{mech:mechs[a],loadout:wear[0],pilot:{skill}},{mech:mechs[b],loadout:wear[1],pilot}],seed,...ground&&{ground}}),events=[]
  before?.(match)
  while(match.phase!=='over'&&match.battle.time<seconds&&!until?.(match)){events.push(...match.step());each?.(match)}
  return {match,events,me:match.pilots[0]}
}
// Any moment that a fight could bring.
const surprise=random=>{
  const seen=random()<.6,yes=()=>random()<.5
  return {d:5+random()*95,soon:5+random()*95,seen,met:true,lost:seen?0:random()*10,still:yes(),open:yes(),behind:random()*Math.PI,beside:random()*Math.PI,there:random()*40,
    heat:random()*100,hot:random()<.1,cool:yes(),health:random(),edge:random()*2-1,pain:random()*.4,threat:random(),calm:random()*20,ready:random(),legs:random(),jets:random(),bare:random(),lame:random(),hid:!seen&&yes(),camps:Math.floor(random()*4),
    fear:yes()?0:20+random()*14,over:yes(),locks:Math.floor(random()*7),wild:yes(),burnt:seen&&yes(),sniped:seen&&yes(),steady:random()*4,flock:Math.floor(random()*3),line:yes(),burns:yes(),thick:yes(),fog:!seen&&yes()}
}
// Drive.reset would also drop the guns, and a mech that is put down in every tick would never raise them.
const place=(f,x,z,yaw=0)=>f.drive.place({at:[x,z],yaw})

const tests={
  'every plan can be told, wanted and carried out'(){
    const known=new Set(['at','pace','band','side','show','care','fire','heat','main','firm','brace','blind','face','through','smoke','swap','reckless','step','home','call','close','all','leap','prey','toss','own'])
    const books=[...Object.values(mechs),...RIVALS.map(r=>mechs[r.mech].wear(r.loadout)),Object.create(mechs.kestrel,{id:{value:'stranger'}})]
    for(const mech of books){
      const book=playbook(mech),{plans,side,needs=[],likes={},hunts={}}=book,most={}
      assert.ok(side===1||side===-1)
      for(const zone of needs)assert.ok(mech.zones[zone],`${mech.id} has no ${zone} to repair`)
      for(const kind of Object.keys(likes))assert.ok(Object.values(crane).some(g=>g.like===kind),`there is no ${kind} to like`)
      for(const kind of [...Object.keys(hunts),...Object.values(plans).flatMap(p=>p.aim??[])])assert.ok(KINDS[kind],`there is no ${kind} to shoot at`)
      const match=new Match({entries:[{mech,pilot:{skill:.65}},{mech:mechs.longreach,pilot:'player'}],seed:3,ground:{...open,solids:[{at:[13,8],size:[9,12,4]}]}}),p=match.pilots[0],{battle}=match,[me,foe]=battle.fighters
      p.book=book
      while(!p.plan)match.step()
      // Something to hide behind, and something in the air.
      place(me,0,0);place(foe,0,50,Math.PI);battle.step([]);p.watch(0)
      battle.drones=[{who:1,at:new Vector3(-6,9,14),vel:new Vector3()}]
      const [gun]=racked,rack={id:gun,at:p.f.drive.pos.clone(),d:9,ahead:9,worth:1,score:1,own:false}
      match.battle.fighters[1].zones.legL.plate.rear=0
      p.rack=()=>rack;p.wall=()=>1;p.post=()=>null;p.charges=()=>1;Object.defineProperty(p,'borrowed',{value:{id:p.f.mech.hand.takes[gun]}})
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
  'there is a book for every mech with every item on it'(){
    for(const mech of Object.values(mechs))for(const slot of SLOTS)for(const {id} of choices(mech,slot))assert.doesNotThrow(()=>playbook(mech.wear({[slot]:id})),`${mech.id} with ${id}`)
  },
  'a pilot says what it is up to, and keeps to it'(){
    const ids=Object.keys(mechs)
    for(let i=0;i<ids.length;i+=2){
      const pair=[ids[i],ids[(i+1)%ids.length]],{events}=duel(...pair,{seconds:45,pilot:{skill:.65},seed:4})
      for(const [who,id] of pair.entries()){
        const said=events.filter(e=>e.type==='plan'&&e.who===who),lasts=said.slice(1).map((e,j)=>e.time-said[j].time)
        assert.ok(new Set(said.map(e=>e.plan)).size>=3,id+' has only one idea');assert.ok(said.every(e=>e.say.length>3))
        assert.ok(lasts.filter(t=>t>1.4).length>=lasts.length*.8,id+' changes its mind too fast: '+lasts.map(t=>t.toFixed(1)))
      }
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
      // The racks stand on the floor after 18 seconds. How soon it gets there hangs on what it is busy with, and in one fight
      // of four Kestrel never does.
      const used=[1,2,3,4,5,6,7,8].filter(seed=>{
        let took=null,shot=false
        duel(id,'longreach',{seconds:50,ground:open,seed,until:()=>shot,each:({battle})=>{for(const e of battle.events){if(e.type==='swap'&&e.who===0&&e.stage==='ready')took=e.weapon;shot||=e.type==='fire'&&e.who===0&&!!took&&e.weapon===battle.fighters[0].mech.hand.takes[took]}}})
        return shot
      })
      assert.ok(used.length>=4,`${id} used a gun from a rack in ${used.length} of 8 fights`)
    }
  },
  'what it cannot see stays hidden from it'(){
    const steel={at:[0,20],size:[60,30,4]}
    // It saw a loaded mech walk behind steel. There the mech turns its back, fires itself empty, and charges.
    const {me}=duel('kestrel','longreach',{seconds:8,ground:{...open,solids:[steel]},skill:1,each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters
      if(phase!=='fight')return
      p.foe&&(p.adopt('trade',p.survey()),p.plan.least=99);place(a,0,0)
      if(battle.time<5)place(b,42,22,Math.atan2(-42,-22))
      else if(battle.time<5.1)place(b,0,40,Math.PI)
      else{
        place(b,0,40,0)
        for(const w of Object.values(b.weapons))w.clock=w.spec.cooldown
        Object.assign(b.weapons.rail,{phase:'windup',clock:.2});assert.equal(p.dash,null,'it dodges a charge behind steel')
      }
    }})
    const {behind,threat}=me.survey()
    assert.ok(behind<1,'it knows that the hidden mech has turned round');assert.ok(threat>.9,'it knows that the hidden guns are empty: '+threat)
  },
  'it fights from behind a corner: loads out of sight, steps out, shoots, steps back'(){
    for(const id of ['kestrel','thunderhead','longreach','broadside']){
      const tower={at:[6,0],size:[8,15,5],kind:'pylon',material:'steel'},turns=[],hits=[]
      duel(id,'stiletto',{ground:{...open,solids:[tower],pads:[]},seconds:34,before:({pilots:[p]})=>{const {corner,cover}=p.book.plans;p.book={...p.book,plans:{corner,cover}}},each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters
        if(battle.time<5){place(a,0,-12);place(b,0,58,Math.PI)}
        b.health===0||Object.values(b.zones).forEach(z=>{z.hp=z.max})
        p.left=null
        if(phase!=='fight'||battle.time<5||!p.mind.met)return
        for(const e of battle.events)if(e.type==='fire'&&e.who===0)hits.push(p.mind.seen)
        const last=turns.at(-1)
        if(last?.seen===p.mind.seen)last.time+=1/120;else turns.push({seen:p.mind.seen,time:0})
      }})
      const out=turns.filter(t=>t.seen&&t.time>.5),back=turns.filter(t=>!t.seen&&t.time>.5),sum=l=>l.reduce((n,t)=>n+t.time,0)
      assert.ok(out.length>=3&&back.length>=3,`${id} does not come and go: ${turns.map(t=>(t.seen?'+':'-')+t.time.toFixed(1))}`)
      assert.ok(sum(back)>sum(turns)*.3,`${id} is hidden for only ${sum(back).toFixed(0)} s of ${sum(turns).toFixed(0)}`)
      assert.ok(hits.length>=3&&hits.filter(Boolean).length>=hits.length*.8,id+' does not shoot out there')
    }
  },
  'it comes round the side of someone who keeps using one corner'(){
    const {me}=duel('kestrel','longreach',{ground:{...open,solids:[{at:[0,50],size:[8,15,5],kind:'pylon',material:'steel'}],pads:[]},seconds:22,each:({battle,pilots:[p]})=>{
      const [a,b]=battle.fighters,t=battle.time
      if(t<17)place(a,0,0)
      place(b,t%4<2?0:9,58,Math.PI)
      p.most=Math.max(p.most??0,p.s?.camps??0)
    }})
    const {flank}=me.book.plans,s={...me.s,met:true,seen:false,lost:1,still:false,dug:false,behind:0,heat:0}
    assert.ok(me.most>1,'it did not notice the habit')
    assert.ok(flank.want({...s,camps:me.most},me)>.6&&!flank.want({...s,camps:1},me),'it does nothing about the habit')
  },
  'it takes a moment to shoot at someone who comes out of cover'(){
    const steel={at:[0,20],size:[60,30,4]},first=skill=>{
      let out=0
      const {events}=duel('kestrel','longreach',{seconds:11,ground:{...open,solids:[steel]},skill,before:({pilots:[p]})=>{
        // It stands still and only has to shoot.
        const {think}=p
        p.think=()=>{think.call(p);p.gear=0}
      },each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters
        if(phase!=='fight')return
        if(battle.time<4)place(a,0,0)
        if(p.foe){p.adopt('trade',p.survey());p.plan.least=99}
        battle.time<8?place(b,0,40,Math.PI):place(b,42,22,Math.PI);if(!out&&battle.time>=8)out=battle.time
      }})
      return events.find(e=>e.type==='fire'&&e.who===0&&e.time>out)?.time-out
    }
    const rookie=first(0),ace=first(1)
    assert.ok(ace>.19&&ace<.6,'an ace needs '+ace);assert.ok(rookie>.59,'a rookie needs '+rookie)
  },
  'it gets out of sight when it has to, and keeps moving where nothing hides it'(){
    for(const id of Object.keys(mechs)){
      const tower={at:[-14,-14],size:[12,15,12],kind:'pylon',material:'steel'},run=(solids,lose=false)=>{
        const seen=[],way=[]
        duel(id,id==='longreach'?'kestrel':'longreach',{seconds:14,ground:{...open,solids,pads:[]},before:({pilots:[p]})=>{const {cover}=p.book.plans;p.book={...p.book,plans:{cover}}},each:({battle,phase,pilots:[p]})=>{
          const [a,b]=battle.fighters,t=battle.time-5
          if(t<0)place(a,0,0)
          // The other one walks across, so that the spot which hides it moves too.
          place(b,Math.max(0,t)*3,55,Math.PI);a.zones.core.hp=a.zones.core.max
          if(phase!=='fight'||!p.foe||t<0)return
          if(lose&&t>4)battle.solids.length=0
          seen.push(p.mind.seen);way.push(a.drive.pos.clone())
        }})
        return {seen,way}
      }
      const {seen}=run([tower]),late=seen.slice(-480),far=run([]).way,bare=run([tower],true).way
      assert.ok(late.filter(yes=>!yes).length>late.length*.9,`${id} stands in view beside its cover for ${(late.filter(Boolean).length/120).toFixed(1)} s of 4`)
      assert.ok(far[300].distanceTo(far[0])>9,`${id} stands still in the open`)
      assert.ok(bare[900].distanceTo(bare[480])>9,`${id} stays where its cover was`)
    }
  },
  'behind a wall with a hole it stays on its side of the hole'(){
    const {me}=duel('kestrel','longreach',{seconds:6,ground:{...open,pads:[]}}),half=x=>Object.assign(solid({at:[x,0],size:[8,14,4]}),{id:'wall',material:'concrete'})
    me.battle.solids.push(half(-6),half(6));place(me.f,6,9);me.mind.pos.set(0,0,-45)
    const lair=refuge(me,30)
    assert.equal(lair.cover,'wall')
    for(let i=0;i<3;i++)assert.ok(hide(me,me.survey(),lair).at.x>2,'it runs across the hole')
  },
  'it calls a big attack before the shot'(){
    for(const [id,plan,gun,least] of [['kestrel','drive','rack',1.45],['broadside','ripple','rockets',1.45],['longreach','nest','overcharge',1.45],['longreach','long','overcharge',3.1]]){
      let asked=false
      const {events}=duel(id,'thunderhead',{seconds:14,ground:open,each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters
        if(!asked){place(a,0,0);p.mood={[plan]:0}}
        place(b,0,54,Math.PI);a.zones.core.hp=a.zones.core.max;b.zones.core.hp=b.zones.core.max
        // It takes up the plan by itself, in its next thought, with an older plan behind it and every gun loaded.
        if(phase!=='fight'||battle.time<6||asked||!p.mind.seen||p.tick%12||p.plan.id===plan||a.weapons[gun].phase!=='ready')return
        asked=true;a.heat=0;p.plan.since=battle.time-9;p.plan.least=0;p.mood={[plan]:99}
        for(const w of Object.values(a.weapons))w.clock=0
      }}),call=events.find(e=>e.type==='plan'&&e.who===0&&e.plan===plan&&e.time>6)
      assert.ok(call,`${id} does not take up ${plan}`)
      const shot=events.find(e=>e.type==='fire'&&e.who===0&&e.weapon===gun&&e.time>=call.time),wait=shot?.time-call.time
      assert.ok(wait>least&&wait<4.5,`${id} fires its ${gun} ${wait?.toFixed(2)} s after the call`)
    }
  },
  'no plan fires all its rockets at once without a call'(){
    const {plans}=duel('broadside','kestrel',{seconds:6}).me.book,most={}
    for(const plan of Object.keys(plans))duel('broadside','thunderhead',{seconds:11,ground:open,each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters
      place(a,0,0);place(b,0,44,Math.PI);a.heat=0;b.zones.core.hp=b.zones.core.max
      if(phase!=='fight'||!p.s)return
      if(p.plan?.id!==plan){if(['fetch','spend','wall'].includes(plan))return;p.adopt(plan,p.survey())}
      p.plan.least=99
      const w=a.weapons.rockets
      if(w.phase==='firing')most[plan]=Math.max(most[plan]??0,w.spec.burst-w.left)
    }})
    assert.ok(Object.values(most).some(n=>n>0))
    for(const [plan,n] of Object.entries(most))assert.equal(n>6,plan==='ripple',plan+' fires '+n)
  },
  'Stiletto takes a gun only when it lies close by'(){
    const {me}=duel('stiletto','kestrel',{seconds:8,ground:open}),{want}=me.book.plans.fetch,s={...me.s,pain:0,threat:0}
    const at=(d,own=false)=>{me.rack=()=>({id:'cutter',at:me.f.drive.pos,d,ahead:9,worth:1,score:1,own});return want(s,me)}
    assert.ok(at(12)>.6);assert.equal(at(40),0)
    Object.defineProperty(me,'bare',{value:true});assert.equal(at(40,true),1)
  },
  'whoever comes after it finds its vents open'(){
    const steel={at:[0,20],size:[60,30,4]}
    let open=0
    duel('kestrel','longreach',{seconds:9,ground:{...grounds[0],stages:null,solids:[steel]},each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters
      if(phase!=='fight')return
      if(p.foe){p.adopt('cover',p.survey());p.plan.least=99}
      place(a,0,0);battle.time<6?place(b,0,40,Math.PI):place(b,42,22,Math.PI)
      if(battle.time<6)a.heat=80;else if(a.venting)open+=1/120
    }})
    assert.ok(open>.5&&open<1.5,`they stay open for ${open} s`)
  },
  'without its arm it leaves the racks alone'(){
    const {events,me}=duel('kestrel','longreach',{seconds:22,ground:open,each:({battle})=>{
      const [f]=battle.fighters,{zone}=f.mech.hand
      if(battle.time>12&&!f.zones[zone].lost)battle.damage(f,f,zone,1e4,'test',f.centre,new Vector3(0,0,1))
    }})
    assert.ok(me.f.zones[me.f.mech.hand.zone].lost);assert.ok(me.battle.racks.length,'there is no rack')
    assert.deepEqual(events.filter(e=>e.type==='plan'&&e.who===0&&e.time>12.5&&e.plan==='fetch'),[])
  },
  'without its cannons Broadside uses the rockets'(){
    const {events}=duel('broadside','kestrel',{seconds:26,ground:open,each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters
      if(phase!=='fight')return
      place(a,0,0);place(b,0,25,Math.PI);b.zones.core.hp=b.zones.core.max
      for(const w of guns(a))if(w.spec.hand)w.disabled=true
      if(p.foe){p.adopt('advance',p.survey());p.plan.least=99}
    }})
    assert.ok(events.some(e=>e.type==='fire'&&e.who===0))
  },
  'it walks in from the ring that closes'(){
    const match=new Match({entries:[{mech:mechs.thunderhead,pilot:{skill:.65}},{mech:mechs.kestrel,pilot:'player'}],seed:2,ground:open,rules:{rounds:{duel:[4]}}}),[a,b]=match.battle.fighters
    let burnt=0,late=0
    while(match.phase!=='over'&&late<14){
      const was=match.phase
      for(const e of match.step())if(e.type==='hit'&&e.who===0&&e.weapon==='ring')burnt+=e.damage
      if(match.phase!=='overtime'){place(b,0,-20);place(a,0,open.radius-6,Math.PI);continue}
      late+=1/120;b.zones.core.hp=b.zones.core.max;a.zones.core.hp=a.zones.core.max
      if(was==='overtime'&&match.pilots[0].plan&&late<2)match.pilots[0].adopt('dig',match.pilots[0].survey())
    }
    assert.ok(late>=14);assert.equal(burnt,0,'the ring burnt it for '+burnt)
  },
  'it dodges mostly to the side in its book'(){
    for(const id of Object.keys(mechs)){
      const match=new Match({entries:[{mech:mechs[id],pilot:{skill:1}},{mech:mechs.longreach,pilot:'player'}],seed:5,ground:open}),p=match.pilots[0],{battle}=match,[a,b]=battle.fighters
      while(match.phase!=='fight')match.step()
      place(a,0,0);place(b,0,60,Math.PI)
      const {spec}=b.weapons.rail,v=new Vector3(0,0,-spec.speed),shot={who:1,spec,at:a.centre.setZ(40),vel:v,left:1}
      let own=0
      for(let i=0;i<200;i++){
        battle.shots=[shot];p.dash=null;p.nerve=0;p.orders={};a.heat=0;dodge(p)
        if(p.dash)own+=Math.sin(p.dash.way)*p.book.side>0
      }
      assert.ok(own>120&&own<180,`${id} dodges ${own} of 200 times to its side`)
    }
  },
  'it aims with a gun that its plan may fire'(){
    let wrong=0
    duel('thunderhead','kestrel',{seconds:20,ground:open,pilot:{skill:.65},each:({pilots:[p]})=>{
      if(p.gun&&p.orders.fire&&!p.orders.fire(p.gun,p)&&p.kit.some(w=>p.orders.fire(w,p)))wrong++
    }})
    assert.equal(wrong,0)
  },
  'in a crowd it keeps its head'(){
    const match=new Match({mode:'brawl',entries:Object.values(mechs).map(mech=>({mech,pilot:{skill:.65}})),seed:7}),said={}
    while(match.phase!=='over'&&match.battle.time<25)for(const e of match.step())if(e.type==='plan'){assert.notEqual(said[e.who],e.plan,`${match.battle.fighters[e.who].mech.id} says ${e.plan} twice`);said[e.who]=e.plan}
    // Another target, out of sight: it knows nothing about its speed.
    const p=match.pilots.find(p=>p?.f.alive&&p.foe?.alive),other=match.battle.fighters.find(f=>f.alive&&f!==p.f&&f!==p.foe)
    if(!other)return
    p.mind.vel.set(20,0,0);p.sees=()=>false;p.foe={alive:false};match.battle.fighters=[p.f,other];p.choose()
    assert.equal(p.foe,other);assert.equal(p.mind.vel.length(),0)
  },
  'it can aim at every part of every mech'(){
    for(const foe of Object.keys(mechs))duel('kestrel',foe,{seconds:6,ground:open,each:({battle})=>{
      for(const v of battle.fighters[1].volumes)for(const at of v.shape==='box'?[v.at]:[v.a,v.b])assert.ok(Number.isFinite(at.x+at.y+at.z),`${foe} has no place for its ${v.zone}`)
    }})
  },
  'it does not jump or light its thrusters into an overheat'(){
    for(const way of ['jump','boost'])for(const [heat,may] of [[40,true],[95,false]]){
      let staged=false,did=false
      duel('kestrel','longreach',{seconds:5,ground:open,skill:1,each:({battle:{fighters:[f]},pilots:[p]})=>{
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
    duel('kestrel','longreach',{seconds:100,ground:{...open,solids:[tower]},before:m=>{m.battle.racks.push(m.battle.rack({at:[0,0],gun:'craneSiege'}))},each:({pilots:[p]})=>wants.push(p.rack()?.at)})
    assert.ok(wants.some(Boolean)&&wants.every(at=>!at||at.length()>5),'it wants a gun that nobody can reach')
  },
  'it shoots away the concrete that hides its target, and leaves steel alone'(){
    for(const [kind,opens] of [['bulwark',true],['container',false]]){
      let breaks=true,said=0,broken=0
      const wall={id:'w',kind,at:[0,30],size:[22,14,4]},seeds=[1,2,3]
      // Some pilots like this plan less than others.
      for(const seed of seeds){
        let hidden=false
        const {events}=duel('thunderhead','kestrel',{seed,ground:{...open,solids:[wall],pieces:[wall]},seconds:13,before:({battle})=>{breaks=!!battle.barrier},each:({battle,phase})=>{
          const [a,b]=battle.fighters
          if(phase!=='fight')place(a,0,-10)
          if(battle.time<5)place(b,40,45,Math.PI);else if(!hidden){hidden=true;place(b,0,45,Math.PI)}
        }})
        if(!breaks)return
        const tried=events.some(e=>e.type==='plan'&&e.who===0&&e.plan==='wall')
        said+=tried;broken+=tried&&events.some(e=>e.type==='crumble')
      }
      assert.ok(opens?said>=2:!said,`${kind}: ${said} of ${seeds.length} pilots try to shoot it away`);assert.ok(!opens||broken===said,'no block of the wall broke')
    }
  },
  'a gun that would throw it on its back waits for the stance'(){
    const thunder=mechs.thunderhead
    if(!thunder?.brace)return
    const {events}=duel('thunderhead','kestrel',{seconds:50,ground:open,pilot:{skill:.65}})
    assert.deepEqual(events.filter(e=>e.type==='recoil'&&e.who===0&&e.thrown&&/howitzer/.test(e.weapon)),[])
  },
  'a gun that no stance holds any more is fired from the knee, and never locked for good'(){
    for(const wear of [{gyro:.7},{'knee.L':.5}]){
      const p=new Match({entries:[{mech:mechs.longreach,pilot:{skill:.65}},{mech:mechs.kestrel,pilot:'player'}],ground:open}).pilots[0],{f,battle}=p,{overcharge}=f.weapons
      f.wound(wear);battle.step([]);assert.ok(topples(f,[overcharge]),'it fires standing up');for(let i=0;i<400;i++)battle.step([{brace:true}]);assert.ok(f.drive.stand.set&&!topples(f,[overcharge]),'locked with '+JSON.stringify(wear))
    }
  },
  'a lost leg is a lame leg'(){
    const p=new Match({entries:[{mech:mechs.kestrel,pilot:{skill:.65}},{mech:mechs.thunderhead,pilot:{skill:.65}}],ground:open,seed:3}),{battle,pilots:[a,b]}=p
    while(!a.foe||!b.foe)p.step()
    battle.damage(a.f,b.f,'legL',1e4,'test',b.f.centre,new Vector3(0,0,1));battle.step([]);assert.ok(a.survey().lame>.4&&b.survey().legs<.6)
  },
  'it looks for holes where the chest looks, not the hips'(){
    const p=new Match({entries:[{mech:mechs.stiletto,pilot:{skill:.65}},{mech:mechs.kestrel,pilot:'player'}],ground:open,seed:3}),{battle,pilots:[a]}=p,[f,foe]=battle.fighters
    while(!a.foe)p.step()
    foe.zones.core.plate.front=0;place(f,0,0);place(foe,0,40,Math.PI)
    for(let i=0;i<240;i++){foe.drive.yaw=Math.PI+1;f.drive.pos.set(0,0,0);foe.drive.pos.set(0,0,40);battle.step([{},{aim:[0,7,0]}])}
    a.watch(0);assert.equal(foe.facing('core',new Vector3(0,0,1)),'front');const {zone,off}=opening(a);assert.equal(zone,'core');assert.ok(off<.45,'it wants to walk round by '+off)
  },
  'Longreach does not kneel where the rifle would look into a low wall'(){
    const wants=height=>{const p=new Match({entries:[{mech:mechs.longreach,pilot:{skill:.65}},{mech:mechs.kestrel,pilot:'player'}],ground:open}),{battle,pilots:[a]}=p
      battle.solids.push(solid({at:[0,10],size:[40,height,3],material:'steel'}));place(a.f,0,0);place(battle.fighters[1],0,70,Math.PI);a.foe=battle.fighters[1];a.watch(0);assert.ok(a.mind.seen)
      const s={...surprise(()=>.5),seen:true,d:70,soon:70,heat:0,ready:1,open:true,lost:0};return ['nest','long'].map(id=>[a.book.plans[id].want(s,a)>0,!!a.book.plans[id].fail(s,a)])}
    assert.deepEqual(wants(2),[[true,false],[true,false]]);assert.deepEqual(wants(7),[[false,true],[false,true]])
  },
  'its crew hangs the gun back that it needs most'(){
    for(const id of ['kestrel','thunderhead','longreach']){
      const {pilots:[p]}=new Match({entries:[{mech:mechs[id],pilot:{skill:.65}},{mech:mechs.kestrel,pilot:'player'}],ground:open}),{f,battle}=p,{zone,home}=f.mech.hands.R
      if(f.mech.hand===f.mech.hands.R)f.hand.gun=null;else battle.damage(p.foe??f,f,home,1e5,'test',f.centre,new Vector3(0,0,-1))
      const jobs=jobsFor(f),job=p.job(jobs,{chief:null})
      assert.ok(job&&[zone,home].includes(job.zone),`${id} leaves its ${home} on the floor for ${job?.id}`)
    }
  },
  'it steps out only for a gun that it has'(){
    for(const [id,plans] of Object.entries({kestrel:['corner'],longreach:['corner'],thunderhead:['corner','shell'],broadside:['corner']})){
      const {pilots:[p]}=new Match({entries:[{mech:mechs[id],pilot:{skill:.65}},{mech:mechs.kestrel,pilot:'player'}],ground:open})
      const s={calm:0,hid:true,lost:1.5,met:true,camps:2,heat:0,d:60,pain:0,bare:0,seen:false},wants=()=>plans.map(plan=>p.book.plans[plan].want(s,p))
      p.post=()=>({hide:p.f.drive.pos.clone(),out:p.f.drive.pos.clone(),cover:'x',side:1});p.wall=()=>null
      assert.ok(wants().every(n=>n>0),id+' with its guns wants '+wants())
      Object.defineProperty(p,'kit',{value:[]});assert.deepEqual(wants(),plans.map(()=>0),id+' without a gun')
    }
  },
  'a Longreach without its rifle keeps moving'(){
    let last=null,same=0
    duel('longreach','kestrel',{seed:11,seconds:45,pilot:{skill:.65},before:({battle})=>battle.damage(battle.fighters[1],battle.fighters[0],'armR',1e5,'test',battle.fighters[0].centre,battle.fighters[0].centre.set(0,0,1)),each:({pilots:[p]})=>{
      if(p.plan===last)return
      last=p.plan;if(last?.id==='stalk'&&p.at.distanceTo(p.f.drive.pos)<2)same++
    }})
    assert.ok(same<3,'it chose the spot under its own feet '+same+' times')
  },
  'it goes for the hole in the armour, and lets go when that side turns away'(){
    for(const id of ['kestrel','broadside']){
      const at={open:0,shut:0,all:0}
      // Each pilot has its own taste in parts, so ask a few of them.
      for(const seed of [1,2,3])duel(id,'thunderhead',{seed,ground:open,seconds:15,skill:.9,each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters,t=battle.time,away=t>9
        place(a,0,0);place(b,0,32,away?Math.PI*1.5:Math.PI);b.mend('legL',1);b.mend('legR',1);b.wound({'knee.L':.3});b.zones.legL.plate.front=0;b.zones.core.hp=b.zones.core.max
        if(phase!=='fight'||!p.part||t<6||away&&t<12)return
        const {work,zone}=p.part
        if(!away){at.all++;at.open+=zone==='legL'}else at.shut+=zone==='legL'
        if(work)assert.ok(p.mark.clone().add(b.drive.pos).distanceTo(b.drive.locate(work.spec.joint,work.spec.at))<2.5,'it aims beside the '+work.id)
      }})
      assert.ok(at.open>at.all*.8,`${id} looks at the open leg for ${at.open} of ${at.all} ticks`);assert.ok(at.shut<at.open*.5,`${id} still shoots at the leg when only whole armour looks its way: ${at.shut}`)
    }
  },
  'it stays out of reach of a flamethrower until that is empty'(){
    const {me}=duel('kestrel','thunderhead',{seconds:8,ground:open,wear:[,{right:'flamethrower'}]}),{plans}=me.book,s=me.survey(),near=x=>heed(plans.last.orders(s,me),{...s,seen:true,open:false,threat:1,burns:false,...x},me).band[0]
    assert.ok(s.fear>20&&s.fear<45,'it sees a gun that reaches '+s.fear);assert.ok(near()>s.fear);assert.ok(near({open:true})>s.fear)
    assert.ok(plans.off.want({...s,seen:true,open:false,threat:1,d:s.fear-3,soon:s.fear-3},me)>.8,'it lets the fire come');const gun=Object.values(me.foe.weapons).find(w=>w.spec.item==='flamethrower');gun.phase='ready';gun.clock=3;assert.equal(me.survey().fear,0,'an empty one still scares it')
    assert.ok(!duel('kestrel','longreach',{seconds:8,ground:open}).me.survey().fear)
  },
  'what a rival says about your flamethrower or shotgun is what it does'(){
    for(const {name,mech,loadout} of RIVALS)for(const gun of ['flamethrower','breach'])for(const [foe,slot] of [['thunderhead','right'],['stiletto','left']]){
      const {me}=duel(mech,foe,{ground:open,wear:[loadout,tidy(mechs[foe],{[slot]:gun})],until:m=>m.phase==='fight'&&m.pilots[0].plan}),{plans}=me.book
      me.told.clear()
      const line=greet(me),s={...me.survey(),seen:true,met:true,lost:0,open:false,burns:false,d:60,soon:60},say=`${name} says "${line}" to a ${foe}`
      // Where it would stand in each plan for an open field, unless that is about coming close.
      const stands=['trade','hunt','punish','last','off','fend','swat','circle'].filter(id=>plans[id]).map(id=>{me.adopt(id,s);const o=me.brief(s);steer(me,o,s);return o.close?Infinity:me.ideal})
      if(/out of its reach|Not up close/.test(line))assert.ok(s.fear&&Math.min(...stands)>s.fear,`${say} and stands at ${stands} m, where a ${gun} reaches ${s.fear}`)
      else if(/flamethrower|shotgun/.test(line)&&/empty/.test(line))assert.ok(plans.rush.want({...s,d:20,soon:20,heat:20,threat:.1,lame:0},me)>1&&!plans.rush.want({...s,d:20,soon:20,heat:20,threat:1,lame:0},me),say)
      else if(/all the same/.test(line))assert.ok(Math.min(...stands)<s.fear,`${say} and stays out at ${stands} m`)
      else assert.ok(gun==='breach',`${name} says nothing about the ${gun}`)
    }
  },
  'whoever burns runs, also through fire of its own side'(){
    const {me,match:{battle}}=duel('kestrel','longreach',{seconds:8,ground:open}),{f}=me
    f.burning=2
    for(const plan of ['trade','flush','wall'].filter(id=>me.book.plans[id])){me.adopt(plan,me.survey());const o=me.brief(me.survey());assert.ok(o.pace==='run'&&!o.brace&&!o.firm,plan+' goes on in flames')}
    f.burning=0;me.adopt('trade',me.survey())
    const gone=team=>{place(f,0,0);me.way=0;me.gear=0;me.since=-9;battle.fields=[{kind:'fire',team,at:f.drive.pos.clone(),radius:5,left:5}];me.think();return me.gear>0}
    assert.ok(gone(1)&&gone(0),'it stands in the fire')
  },
  'it walks off a spot that a mortar has called, and fires its own only where that lands'(){
    const {me,match:{battle}}=duel('thunderhead','kestrel',{seconds:8,ground:open}),{f}=me,at=f.drive.pos.toArray(),mark=(team,since)=>[{who:team,team,at,radius:7,since,lands:since+2,until:since+3}]
    const digs=marks=>{battle.marks=marks;me.adopt('dig',me.survey());me.orders=me.flee(me.brief(me.survey()));return !!me.orders.brace}
    assert.ok(digs([]));assert.ok(digs(mark(1,battle.time)),'it knows before it can have seen it');assert.ok(!digs(mark(1,battle.time-1)),'it waits for the bombs');assert.ok(digs(mark(0,battle.time-1)),'it runs from its own')
    const gun=Object.values(f.weapons).find(w=>w.spec.kind==='shell'),worth=x=>WORTH.shell(battle,f,me.foe,{...gun,mark:[x,0,60]},{spot:new Vector3(0,2,60),drift:new Vector3(),lead:0,sway:.02,flat:60,off:null})
    assert.ok(worth(gun.spec.splash-1)&&!worth(gun.spec.splash+1),'it fires at an empty spot')
  },
  'it holds a cable that it has shot, and cuts one that holds it'(){
    const {me,match:{battle}}=duel('thunderhead','kestrel',{seconds:8,ground:open,wear:[{left:'harpoon'}]}),{f,foe}=me,gun=Object.values(f.weapons).find(w=>w.spec.item==='harpoon')
    place(f,0,0);place(foe,0,40,Math.PI);battle.step([]);me.watch(0)
    battle.cables=[{who:0,target:1,weapon:gun.id,phase:'haul',from:f.centre,at:foe.centre,vel:new Vector3()}]
    me.trigger(40);assert.equal(me.pull[gun.spec.slot],true,'it lets go of the button');f.heat=99;f.overheated=true;me.trigger(40);assert.equal(me.pull[gun.spec.slot],true);f.heat=0;f.overheated=false
    battle.cables=[{who:1,target:0,weapon:'x',phase:'haul',from:foe.centre,at:f.centre}]
    me.adopt('dig',me.survey());me.tick=0;me.think()
    assert.equal(me.plan.id,'cut','it waits for the end of its plan');assert.ok(me.orders.brace);assert.ok(me.prey.at.distanceTo(f.centre)<20&&me.prey.at.z>8,'it aims at '+me.prey.at.toArray())
    battle.cables=[];me.look();assert.equal(me.prey,null)
  },
  'it shoots drones out of the air, also while their owner hides'(){
    const wall={id:'w',kind:'bulwark',at:[0,34],size:[40,14,4]},drone={who:1,at:new Vector3(-14,10,24),vel:new Vector3(),r:1.2},shots={swat:0,near:0}
    duel('longreach','kestrel',{seconds:16,ground:{...open,solids:[wall],pieces:[wall]},each:({battle,phase,events,pilots:[p]})=>{
      const [a,b]=battle.fighters
      a.drive.pos.set(0,0,0);place(b,0,48,Math.PI);a.heat=Math.min(a.heat,40)
      if(phase!=='fight')return
      battle.drones=[drone]
      for(const e of events)if(e.type==='fire'&&e.who===0&&p.orders.prey==='drones'){shots.swat++;const s=battle.shots.at(-1),to=drone.at.clone().sub(s.at);shots.near+=s.vel.angleTo(to)<.12}
    }})
    assert.ok(shots.swat>10,'it leaves the drones alone: '+shots.swat);assert.ok(shots.near>shots.swat*.6,`${shots.near} of ${shots.swat} shots go near the drone`)
  },
  'a charge lies on the way of whoever follows, and goes off under them'(){
    const {me,match:{battle}}=duel('longreach','stiletto',{seconds:8,ground:open,wear:[{hip:'charges'}]}),{f,foe}=me,press=()=>{const input=me.step();return input.hip?input:null}
    place(f,0,0);place(foe,0,40,Math.PI);me.watch(0);me.adopt('trap',me.survey());me.orders=me.brief(me.survey())
    let thrown=null;for(let i=0;i<30&&!thrown;i++){battle.time+=1/120;thrown=press()}
    assert.ok(thrown,'it does not throw');const at=new Vector3(...thrown.aim);assert.ok(at.z>8&&at.z<25&&Math.abs(at.x)<8&&at.y<1,'it throws to '+thrown.aim)
    me.toss=null;me.tossed=me.plan.since
    const blown=z=>{battle.fields=[{kind:'charge',who:0,team:0,at,out:new Vector3(0,1,0),radius:7,arm:0,on:null}];place(foe,at.x,z,Math.PI);battle.time+=2;me.watch(0);let n=0;for(let i=0;i<20;i++){battle.time+=1/120;n+=!!press()}return n>0}
    assert.ok(!blown(at.z+20),'it wastes the charge');assert.ok(blown(at.z+2),'it lets them walk over it')
  },
  'the rivals use the gear that they carry'(){
    const wear=id=>RIVALS.find(r=>r.mech===id).loadout,idle=Object.fromEntries(Object.keys(mechs).map(id=>[id,new Set(mechs[id].wear(wear(id)).items.filter(({item,trigger})=>item.gear&&trigger).map(row=>row.id))]))
    for(let seed=1;seed<=4;seed++)for(const pair of [['longreach','stiletto'],['thunderhead','broadside'],['kestrel','broadside']]){
      const done=()=>pair.every(id=>!idle[id].size)
      if(!done())duel(...pair,{seed,seconds:100,wear:pair.map(wear),pilot:{skill:.65},until:done,each:({battle})=>battle.fighters.forEach((f,i)=>f.support.forEach(s=>{if(s.pressed)idle[pair[i]].delete(s.id)}))})
    }
    for(const [id,left] of Object.entries(idle))assert.deepEqual([...left],[],id+' never uses these')
  },
  'with side thrusters it jolts away from a cannon that stays on it, and then has none for the shot'(){
    const {me,match:{battle}}=duel('stiletto','kestrel',{seconds:5,ground:open,wear:[{back:'sidejets'},{right:'pike'}]}),{f,foe}=me,gun=Object.values(foe.weapons).find(w=>w.spec.item==='pike')
    place(f,0,0);place(foe,0,30,Math.PI);me.watch(0)
    const jolts=({heat=0,clock=0,off=0})=>{
      Object.assign(me,{dash:null,nerve:0,stare:null,orders:{}});f.heat=heat;f.stun=0;gun.phase='ready';gun.clock=clock;battle.shots=[]
      foe.drive.bore=()=>({at:foe.centre,dir:f.centre.sub(foe.centre).normalize().applyAxisAngle(new Vector3(0,1,0),off)})
      const start=battle.time;let first=null,again=null
      while(battle.time-start<3){battle.time+=1/30;dodge(me);if(me.dash&&first===null)first=battle.time-start;else if(first!==null&&!me.dash)again??=0;if(again===0&&me.dash)again=battle.time-start}
      return {first,again}
    }
    const {first,again}=jolts({});assert.ok(first>.5&&first<1.3,'it jolts after '+first);assert.ok(!again,'it jolts again after '+again)
    for(const [why,scene] of Object.entries({'an empty gun':{clock:1.5},'a gun that looks elsewhere':{off:.5}}))assert.equal(jolts(scene).first,null,'it jolts from '+why)
    assert.equal(jolts({heat:50}).first,null,'it spends its last heat on a guess')
  },
  'every hand gun gets fired in a round on a mech that wears it'(){
    // Each class that can choose a gun for its hand takes its turn, against the rival who comes closest.
    // In one round in six a pilot that knows its gun finds no moment for it, so there are three to show it in.
    const guns=Object.values(ITEMS).filter(i=>i.slot==='hand'&&!i.only).map(i=>i.id),wearers=[['kestrel','right'],['broadside','left'],['longreach','left'],['thunderhead','left']],idle=[]
    guns.forEach((gun,i)=>{
      const [id,slot]=wearers[i%wearers.length],loadout={...tidy(mechs[id],{}),[slot]:gun}
      for(const place of ['hip','back','armor','left','shoulders'])if(place!==slot&&weigh(mechs[id],loadout).over)loadout[place]=null
      let fired=false
      for(let seed=1;seed<4&&!fired;seed++)duel(id,'stiletto',{seed,seconds:60,wear:[loadout,RIVALS.find(r=>r.mech==='stiletto').loadout],pilot:{skill:.65},until:()=>fired,
        each:({events,battle})=>{fired=events.some(e=>e.type==='fire'&&e.who===0&&battle.fighters[0].weapons[e.weapon]?.spec.item===gun)}})
      if(!fired)idle.push(gun+' on '+id)
    })
    assert.deepEqual(idle,[],'never fired in the first round of three duels')
  },
  'it runs wild only on a cold reactor, and opens the vents before that trips'(){
    const start=[],end=[]
    let trips=0
    duel('kestrel','longreach',{seconds:45,ground:open,wear:[{back:'overdrive'}],each:({battle,events,phase})=>{
      const [a,b]=battle.fighters
      if(phase!=='fight')return
      b.overheated=true;b.heat=95;b.zones.core.hp=b.zones.core.max
      for(const e of events)if(e.type==='overdrive')(e.on?start:end).push({time:e.time,heat:a.heat});else if(e.type==='overheat'&&e.who===0)trips+=start.length>end.length
    }})
    assert.ok(start.length,'it never presses the button');assert.ok(start.every(e=>e.heat<=32),'it starts at '+start.map(e=>e.heat.toFixed(0)))
    assert.equal(trips,0,'the reactor trips');assert.ok(end[0]?.time-start[0].time>2,'it is over after '+(end[0]?.time-start[0].time))
  },
  'it leaps over a wall on its way and onto somebody who kneels, but not on a hot reactor'(){
    const wall=h=>({id:'w',kind:'bulwark',at:[0,18],size:[30,h,3]}),jumps=(height,heat=0,dug=false)=>{
      const {me,match:{battle}}=duel('stiletto','longreach',{seconds:5,ground:{...open,...height&&{solids:[wall(height)],pieces:[wall(height)]}},wear:[{back:'leapjets'}]}),{f,foe}=me
      place(f,0,0);place(foe,0,height?40:30,Math.PI);f.heat=heat;f.stun=0
      battle.time+=1;me.dash=null;me.watch(0);me.mind.dug=dug;me.adopt(dug?'drop':'circle',me.survey());me.at=new Vector3(0,0,36)
      if(dug)assert.ok(me.book.plans.drop.want(me.s,me)>.8,'it does not want to')
      me.orders=dug?me.brief(me.s):{at:me.at,pace:'run'};steer(me,me.orders,me.s)
      return !!me.dash?.leap
    }
    assert.ok(jumps(9),'it walks round the wall');assert.ok(!jumps(24),'it leaps against a tower');assert.ok(!jumps(0),'it leaps where it could run')
    assert.ok(jumps(0,0,true),'it stays on the ground');assert.ok(!jumps(9,60),'it leaps on a hot reactor')
  },
  'it does not shoot at what a shield covers'(){
    const zones={}
    // Every pilot misjudges the parts a little, in each fight another way, so one fight does not tell.
    for(const seed of [1,2,3])duel('stiletto','kestrel',{seed,ground:open,seconds:12,skill:.9,before:match=>{const {step}=match;match.step=()=>step.call(match,{brace:true,aim:[0,7,0]})},each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters
      place(a,0,0);b.drive.pos.set(0,0,30);b.drive.yaw=Math.PI;Object.keys(b.zones).forEach(zone=>b.mend(zone,1))
      if(phase==='fight'&&battle.time>7&&p.part)zones[p.part.zone]=(zones[p.part.zone]??0)+1
    }})
    const all=Object.values(zones).reduce((x,y)=>x+y);assert.ok(all>200&&!(zones.core>all*.3),'behind the shield it aims at '+JSON.stringify(zones))
  },
  'with bad legs it flies, with bad thrusters it walks, and on a bad knee it does not jump'(){
    const go=works=>{
      const way=[]
      const {me}=duel('kestrel','longreach',{ground:open,seconds:13,skill:.9,each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters
        place(b,0,55,Math.PI);a.wound(works);Object.values(a.zones).forEach(z=>{z.hp=z.max});a.heat=Math.min(a.heat,30)
        if(phase!=='fight'||!p.foe||battle.time<4)return
        if(p.plan?.id!=='trade')p.adopt('trade',p.survey())
        p.plan.least=99;p.cant=0
        way.push(a.drive.boost)
      }})
      me.battle.fields=[{team:1,at:me.f.drive.pos.clone().add(new Vector3(2,0,0)),radius:3}];me.f.drive.vel.set(5,0,0);me.think()
      return {flies:way.reduce((x,y)=>x+y,0)/way.length,hop:me.hop}
    }
    const sound=go({}),lame=go({'knee.L':.9,'knee.R':.9,'hip.L':.9}),weak=go({'thruster.L':1,'thruster.R':1})
    assert.ok(lame.flies>sound.flies+.1,`it flies for ${lame.flies} of its time on bad legs, and ${sound.flies} on good ones`);assert.ok(weak.flies<=sound.flies+.02)
    assert.ok(sound.hop&&!lame.hop,'it jumps on a knee that will not hold')
  },
  'its aim wanders, but its hand does not tremble'(){
    let was=null,step=null,far=0;const jerks=[]
    duel('kestrel','longreach',{seconds:20,ground:open,each({pilots:[p],battle}){
      const {foe,point}=p;if(battle.time<4||!foe)return
      far=Math.max(far,Math.hypot(...point));if(was){const now=point.map((n,i)=>n-was[i]);if(step)jerks.push(Math.hypot(...now.map((n,i)=>n-step[i])));step=now}
      was=[...point]
    }})
    // In radians, and how much the turning of the hand changes from one tick to the next.
    const most=jerks.sort((a,b)=>a-b)[jerks.length*.95|0];assert.ok(far>.08,'it wanders only '+far);assert.ok(most<far*.02,`it jerks ${most} in a tick and strays ${far}`)
  },
  'it turns an open side away, or holds its shield there, and goes on shooting'(){
    for(const [id,gun] of [['stiletto','smg'],['kestrel','pike']]){
      // How long it shows the hole hangs on the plan of the moment: between none and most of the time in one fight.
      const met=[];let me
      for(const seed of [1,2,3,4,5]){
        const run=duel(id,'longreach',{ground:open,seconds:18,skill:.9,seed,each:({battle})=>{
          const [a,b]=battle.fighters
          // Whoever flies on the spot never cools.
          a.heat=Math.min(a.heat,40);a.drive.pos.set(0,0,0);place(b,0,38,Math.PI);b.zones.core.hp=b.zones.core.max;a.mend('legR',1)
          if(battle.time>4)a.zones.legR.plate.front=0
          const {joint,at}=a.works['knee.R'].spec,from=b.centre,way=a.drive.locate(joint,at).sub(from),zone=first(from,way,a.volumes,.1)?.zone
          if(battle.time>8)met.push(zone==='legR'&&a.facing(zone,way.normalize())==='front')
        }})
        me=run.me
        assert.ok(run.events.filter(e=>e.type==='fire'&&e.who===0&&e.weapon===gun&&e.time>8).length>3,id+' stops shooting')
      }
      assert.ok(met.filter(Boolean).length<met.length*.45,`${id} shows its hole for ${met.filter(Boolean).length} of ${met.length} ticks`)
      const {trade}=me.book.plans,s={...me.s,seen:true,threat:.2};if(trade)assert.ok(trade.orders({...s,bare:1},me).brace&&!trade.orders({...s,bare:0},me).brace,'it leaves the shield down with a hole in its front')
    }
  },
  'it turns a bare leg away from a laser that it would show to another gun'(){
    const turned=left=>{
      const {me}=duel('thunderhead','longreach',{ground:open,seconds:6,skill:.6,wear:[undefined,left&&{left}]})
      me.f.mend('legR',1);me.f.zones.legR.plate.front=0;me.cant=0
      // All guns are loaded, so to turn away costs shots.
      for(const w of me.kit)Object.assign(w,{phase:'ready',clock:0})
      return guard(me,{...me.s,met:true,lost:0,d:40})
    }
    assert.equal(turned(),0);assert.ok(turned('cutter')>.9,'it shows its bare leg to a laser')
  },
  'it burns a sick reactor in short hops, and a beginner lets it cut out'(){
    const burn=skill=>{
      const {me,events}=duel('kestrel','longreach',{ground:open,seconds:5,skill})
      me.f.wound({reactor:1});me.think=()=>{me.gear=2;me.way=me.battle.time*.7}
      let on=0,was=false
      for(let i=0;i<120*12;i++){me.f.heat=20;for(const e of me.match.step())if(e.type==='stutter'&&e.who===0)events.push('cut');const {boost}=me.f.input;on+=boost&&!was;was=boost}
      return {cuts:events.filter(e=>e==='cut').length,on}
    }
    const ace=burn(.95),rookie=burn(.1);assert.ok(ace.cuts<2&&ace.on>3,`${ace.cuts} cuts and ${ace.on} hops`);assert.ok(rookie.cuts>3,rookie.cuts+' cuts')
  },
  'with a dead radiator it fires less and opens the vents earlier'(){
    const run=works=>{
      let shots=0,vents=Infinity
      duel('broadside','kestrel',{ground:open,seconds:16,skill:.9,each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters,out=battle.time<10
        a.wound(works);a.drive.pos.set(0,0,0);place(b,0,34,Math.PI);b.zones.core.hp=b.zones.core.max
        if(phase!=='fight')return
        if(out)shots+=battle.events.filter(e=>e.type==='fire'&&e.who===0).length;else if(a.venting)vents=Math.min(vents,battle.time)
        // Then a wall comes down between them, and it is warm but not hot.
        if(!out&&battle.solids.length===0){battle.solids.push(solid({at:[0,20],size:[60,30,4],material:'steel'}));a.heat=24}
        if(!out)p.pull={}
      }})
      return {shots,vents}
    }
    const sound=run({}),dead=run({cooling:1})
    assert.ok(dead.shots>10&&dead.shots<sound.shots*.75,`it fires ${dead.shots} times, and ${sound.shots} with a sound one`);assert.ok(dead.vents<12&&sound.vents>dead.vents,`it vents at ${dead.vents}, and ${sound.vents} with a sound one`)
  },
  'it learns to aim off with a bent barrel, and a beginner hardly does'(){
    // How much it has learned hangs on how often it has fired, so both get the same number of shots.
    const miss=skill=>{
      let shots=0
      const off=[],{me}=duel('kestrel','thunderhead',{ground:open,seconds:40,skill,until:()=>shots>=14,each:({battle,phase,pilots:[p]})=>{
        const [a,b]=battle.fighters
        a.works['barrel.pike'].bent=[1,0];a.wound({'barrel.pike':1});a.heat=0;a.drive.pos.set(0,0,0);place(b,0,50,Math.PI)
        for(const f of [a,b])f.zones.core.hp=f.zones.core.max
        b.restore('core');b.mend('legL',1);b.mend('legR',1)
        if(phase==='fight')for(const e of battle.events)if(e.type==='fire'&&e.who===0&&e.weapon==='pike'&&++shots>6&&p.mark)off.push(Math.atan2(e.dir[0],e.dir[2])-Math.atan2(p.mark.x-e.at[0],50+p.mark.z-e.at[2]))
      }})
      return {off:off.sort((x,y)=>x-y)[off.length>>1],left:BEND-me.learnt.pike[0]}
    }
    const ace=miss(.95),rookie=miss(.1)
    assert.ok(ace.left>0&&ace.left<.01&&rookie.left>.025,`what they still miss by: ${ace.left} and ${rookie.left}`);assert.ok(Math.abs(ace.off)<.02,'its shots pass '+ace.off+' beside the mark')
  },
  'while a gun is stuck it uses another one'(){
    const fired=[]
    duel('kestrel','thunderhead',{ground:open,seconds:12,each:({battle,phase,pilots:[p]})=>{
      const [a,b]=battle.fighters
      place(a,0,0);place(b,0,40,Math.PI);b.zones.core.hp=b.zones.core.max
      if(phase!=='fight'||battle.time<6)return
      a.weapons.pike.jam={left:1,time:2}
      assert.notEqual(p.gun?.id===undefined?null:battle.time>6.3&&p.gun.id,'pike');for(const e of battle.events)if(e.type==='fire'&&e.who===0)fired.push(e.weapon)
    }})
    assert.ok(fired.length&&!fired.includes('pike'),'it fires '+fired)
  },
  'it dodges, and then a second shot will find it'(){
    const dashes=[]
    duel('kestrel','thunderhead',{ground:open,pilot:{skill:.9},each:({battle,pilots:[p]})=>{if(p.dash&&p.dash!==dashes.at(-1)?.dash)dashes.push({dash:p.dash,time:battle.time})}})
    const gaps=dashes.slice(1).map((d,i)=>d.time-dashes[i].time)
    assert.ok(dashes.length>1,'it never dodges');assert.ok(Math.min(...gaps)>2.4,'it dodges everything')
  }
}
// Each processor takes the next test, also after one has failed. An argument picks the tests by a part of
// their name, or `|` parts.
if(isMainThread){
  const wanted=process.argv[2]?.split('|')??[''],names=Object.keys(tests).filter(name=>wanted.some(part=>name.includes(part))),all=names.length
  let failed=0
  await Promise.all(Array.from({length:Math.min(availableParallelism(),all)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url)),next=()=>names.length?worker.postMessage(names.shift()):worker.terminate().then(done)
    worker.on('message',([name,error])=>{console.log(error?'FAIL ':'ok   ',name);if(error){failed++;console.log(error)}next()});worker.on('error',fail);next()
  })))
  console.log(failed?failed+' of '+all+' failed':'Pilots: all '+all+' passed');process.exitCode=failed?1:0
}else parentPort.on('message',name=>{let error;try{tests[name]()}catch(e){error=e.stack}parentPort.postMessage([name,error])})
