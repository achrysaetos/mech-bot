import assert from 'node:assert/strict'
import {Battle} from '../src/combat/battle.js'
import {crane} from '../src/arsenal/index.js'
import {plate, SWAP} from '../src/combat/hands.js'
import {berth, RACK} from '../src/combat/racks.js'
import {gap} from '../src/combat/shapes.js'
import {gunMech} from '../src/arsenal/view.js'
import {plain} from '../src/arsenal/carry.js'
import {outfit} from '../src/arena/supply.js'
import {ITEMS} from '../src/armory/index.js'
import {MechView} from '../src/mech/view.js'
import {loadMech, mechIds} from './mechs.mjs'
import {registerHooks} from 'node:module'
import {Group, Vector3} from 'three'

// What the pictures of the arena need from a browser: the animated ones are left out.
registerHooks({load:(url,context,next)=>url.endsWith('.avif')?{format:'module',shortCircuit:true,source:'export default ""'}:next(url,context)})
const [{armoury},{cases},{fleet, SLING}]=await Promise.all(['armoury','cases','place/moving'].map(f=>import(`../src/arena/${f}.js`)))

const all=(await Promise.all(mechIds().map(loadMech))).filter(m=>m.hand),home=m=>plain(m.hand.guns[m.hand.home])
// What the hand that changes guns calls one of them.
const held=(m,gun)=>m.hand.takes[gun]
// Beside that hand, for a place written for the right one.
const beside=(m,x,z)=>[m.hand.mirror?-x:x,z]
const mechs=Object.fromEntries(all.map(m=>[m.id,m.refit([...Object.values(crane),...all.map(home)])]))
const {kestrel,thunderhead}=mechs,WHOLE=SWAP.drop+SWAP.reach+SWAP.lock+SWAP.wake
// Two mechs far apart, one gun rack to the right of the first.
function fight(a,b,{gun='craneBreach',at=[-6,2],seconds=4,input={swap:true},reply={},each,far=60,yaw=0,toughness=1,racks=[{at,gun}]}={}){
  const battle=new Battle({fighters:[{mech:a,yaw},{mech:b,at:[0,far],yaw:Math.PI}],toughness}),events=[]
  battle.racks.push(...racks.map(r=>battle.rack(r)))
  for(let i=0;i<seconds*120;i++){
    const inputs=[input,reply].map(f=>typeof f==='function'?f(battle,i):f)
    for(const e of battle.step(inputs))events.push({...e,tick:i})
    each?.(battle,i)
  }
  return {battle,events,f:battle.fighters[0],e:battle.fighters[1],of:(type,stage)=>events.filter(e=>e.type===type&&(!stage||e.stage===stage))}
}
const armed=f=>Object.values(f.weapons).filter(w=>w.gun!==undefined&&!w.disabled).map(w=>w.id)
const once=(battle,i)=>({swap:i===0})

const tests={
  'every gun can hang in a rack and lie on the floor'(){
    for(const gun of [...Object.values(crane),...all.map(home)])assert.ok(gunMech(gun).parts[gun.id],gun.id)
  },
  'every mech with a coupling starts with its own gun, and only that'(){
    for(const m of all){
      const {f}=fight(mechs[m.id],kestrel,{seconds:.1,input:{}})
      assert.deepEqual(armed(f),[m.hand.home]);assert.equal(f.hand.gun.shots,null)
      assert.ok(f.volumes.some(v=>v.zone===m.hand.home));assert.ok(!f.volumes.some(v=>v.zone===held(mechs[m.id],'craneBreach')))
    }
  },
  'a crane gun and the armory gun of its kind keep their own numbers, whoever of the two mechs has the second one'(){
    const ways=(mech,gun)=>[[{[mech.hand.mirror?'left':'right']:gun},{}],[{},{[thunderhead.hand.mirror?'left':'right']:gun}]]
    for(const {id,like,weapon,shots} of Object.values(crane))for(const bare of [kestrel,mechs.longreach])for(const [mine,theirs] of ways(bare,like)){
      const [a,b]=outfit([{mech:bare,loadout:mine,call:id},{mech:thunderhead,loadout:theirs,call:id}]),name=`${id} on ${a.id}, ${JSON.stringify([mine,theirs])}`,at=beside(a,-6,2)
      for(const [gun,spec] of [[id,{weapon,shots}],[like,ITEMS[like]]]){
        const w=a.weapons[a.hand.takes[gun]];if(!w){assert.notEqual(gun,id,name);continue}
        for(const key of ['damage','cooldown','spread','range','burst'])if(key in spec.weapon)assert.equal(w[key],spec.weapon[key],`${name}: ${key} of ${gun}`)
        assert.equal(a.hand.guns[a.hand.takes[gun]].shots??null,spec.shots??null,`${name}: shots of ${gun}`)
      }
      const {f,of}=fight(a,b,{at,gun:id,seconds:WHOLE+1.5,input:(battle,i)=>({swap:i<9})})
      assert.equal(f.hand.gun?.id,a.hand.takes[id],name);assert.equal(f.hand.gun.shots,shots,name)
      const [old]=of('discard');assert.equal(old,undefined,name)
    }
  },
  'a swap takes its time, step by step, and leaves the old gun behind'(){
    for(const m of Object.values(mechs)){
      const {battle,f,of}=fight(m,kestrel,{at:beside(m,-6,2),seconds:7}),pace=m.swap?.pace??1
      const [drop]=of('swap','drop'),[ready]=of('swap','ready'),took=(ready.tick-drop.tick)/120
      assert.ok(Math.abs(took-WHOLE*pace)<.06,m.id+' took '+took)
      assert.deepEqual(armed(f),[held(m,'craneBreach')]);assert.equal(f.hand.gun.shots,6);assert.equal(f.swap,null)
      assert.equal(battle.racks[0].gun.id,home(m).id);assert.equal(battle.racks[0].taker,null)
    }
  },
  'the arm meets the gun: plate and dock agree when the claws close'(){
    for(const m of Object.values(mechs))for(const at of [[-6,2],[-5,4],[6,0],[0,6.5],[1,-6]]){
      let off,turn
      fight(m,kestrel,{at,seconds:6,each(battle){
        const [f]=battle.fighters
        if(f.swap?.phase!=='lock')return
        const {at,dir}=plate(f),{dock}=f.swap
        off=Math.hypot(...at.toArray().map((n,i)=>n-dock.at[i]));turn=dir.angleTo(dir.clone().fromArray(dock.dir))
      }})
      assert.ok(off<.6,m.id+' at '+at+': '+off+' m off');assert.ok(turn<.12,m.id+' at '+at+': '+turn+' rad off')
    }
  },
  'a mech that has dug in turns to the rack first, with the stance held down'(){
    for(const at of [[6,0],[0,6.5],[1,-6]]){
      const battle=new Battle({fighters:[{mech:thunderhead},{mech:kestrel,at:[0,60],yaw:Math.PI}]}),[f]=battle.fighters
      for(let i=0;i<360;i++)battle.step([{brace:true},{}])
      assert.ok(f.drive.stand.eased>.9,'dug in')
      battle.racks.push(battle.rack({at,gun:'craneBreach'}))
      let off,turn
      for(let i=0;i<1200&&f.swap?.phase!=='wake';i++){
        battle.step([{brace:true,swap:true},{}])
        if(f.swap?.phase!=='lock')continue
        const {at:hand,dir}=plate(f),{dock}=f.swap
        off=Math.hypot(...hand.toArray().map((n,i)=>n-dock.at[i]));turn=dir.angleTo(dir.clone().fromArray(dock.dir))
      }
      assert.ok(off<.6&&turn<.15,at+': '+off+' m and '+turn+' rad off');assert.equal(f.hand.gun.id,'craneBreach')
    }
  },
  'feet stay planted while the arm is open, and boosters are off'(){
    let far=0,start=null
    fight(kestrel,thunderhead,{input:(b,i)=>i?{swap:true,forward:1,boost:true,jump:true}:{swap:true},each(b){
      const [f]=b.fighters
      if(!['reach','lock'].includes(f.swap?.phase))return
      if(f.swap.phase==='lock')start??=f.drive.pos.clone()
      if(start&&f.swap.phase==='lock')far=Math.max(far,f.drive.pos.distanceTo(start))
      assert.equal(f.drive.altitude,0)
    }})
    assert.ok(start);assert.ok(far<.5,'moved '+far)
  },
  'the gun cannot fire during a swap, the shoulders can'(){
    const {of,events}=fight(thunderhead,kestrel,{input:{swap:true,primary:true,secondary:true,special:true},seconds:2.4})
    assert.ok(!of('fire').some(e=>['autocannon','craneBreach'].includes(e.weapon)&&e.tick>1));assert.ok(events.some(e=>e.type==='fire'||e.type==='charge'))
  },
  'the open arm takes double damage until the lock closes'(){
    const hurt=(battle,when)=>{const [f,e]=battle.fighters;f.zones.armR.hp=100;battle.damage(e,f,'armR',10,'test',f.centre,f.drive.pos.clone().set(0,0,-1));return when}
    const hits={}
    fight(thunderhead,kestrel,{each(b){const [f]=b.fighters,p=f.swap?.phase??'none';hurt(b);hits[p]??=100-f.zones.armR.hp}})
    assert.ok(Math.abs(hits.reach/hits.wake-2)<1e-6);assert.equal(hits.reach,hits.lock)
  },
  'a stun before the lock closes costs the gun, and the arm stays bare'(){
    const {f,of,battle}=fight(thunderhead,kestrel,{input:once,seconds:6,each(b){const [f]=b.fighters;if(f.swap?.phase==='lock')f.stun=.3}})
    assert.equal(of('swap','cut').length,1);assert.deepEqual(armed(f),[]);assert.equal(battle.racks[0].gun.id,'craneBreach');assert.equal(battle.racks[0].spare.id,'autocannon')
  },
  'who lost a gun can take it back once the other one is gone'(){
    const {f,battle}=fight(thunderhead,kestrel,{input:(b,i)=>({swap:i===0||i>700}),seconds:14,each(b,i){if(i===500)b.racks[0].spare.hp=50}})
    assert.deepEqual(armed(f),['autocannon']);assert.equal(battle.racks[0].gun.id,'craneBreach');assert.equal(f.hand.gun.hp,50)
  },
  'shots run out, the empty gun is thrown away, and one pull is one shot'(){
    const {f,of}=fight(kestrel,thunderhead,{input:(b,i)=>({swap:i<5,primary:true}),seconds:18,far:30,toughness:50})
    assert.equal(new Set(of('fire').filter(e=>e.weapon==='craneBreach').map(e=>e.time)).size,12)
    assert.equal(of('fire').filter(e=>e.weapon==='craneBreach')[0].shots.length,8)
    assert.equal(of('spent').length,1);assert.equal(of('discard').length,1);assert.deepEqual(armed(f),[]);assert.equal(f.hand.gun,null)
  },
  'a gun keeps its shots and its scars when it changes hands'(){
    const battle=new Battle({fighters:[{mech:kestrel},{mech:thunderhead,at:[-12,4],yaw:0}]}),run=(n,...i)=>{for(let k=0;k<n;k++)battle.step(i)}
    battle.racks.push(battle.rack({at:[-6,2],gun:'craneCutter'}),battle.rack({at:[3.4,-5.8],gun:'craneBreach'}))
    const [a,b]=battle.fighters
    run(200,{swap:battle.time<1});assert.equal(a.hand.gun.id,'craneCutter')
    a.hand.gun.shots=a.weapons.craneCutter.shots=2;a.zones.craneCutter.hp=33
    battle.racks.splice(0,1);run(1,{});run(300,{swap:true});assert.equal(a.hand.gun.id,'craneBreach')
    run(400);b.drive.pos.set(-3,0,-5.8);run(500,{},{swap:true})
    assert.equal(b.hand.gun.id,'craneCutter');assert.equal(b.hand.gun.shots,2);assert.equal(b.zones.craneCutter.hp,33)
  },
  'the hand that is made for the class keeps its gun when the other one changes'(){
    const keeps={longreach:['rail','overcharge'],broadside:['rotary'],stiletto:['smg'],thunderhead:['howitzerL','howitzerR','grenadesL'],kestrel:[]}
    for(const m of Object.values(mechs)){
      const {f}=fight(m,kestrel,{at:beside(m,-6,2),input:once,seconds:6})
      assert.deepEqual(armed(f),[held(m,'craneBreach')],m.id)
      for(const id of keeps[m.id])assert.ok(f.weapons[id]&&!f.weapons[id].disabled&&!f.stowed.has(id),m.id+' has lost its '+id)
      assert.equal(m.other?.home,{longreach:'rail',broadside:'rotary',stiletto:'smg',thunderhead:'grenadesL'}[m.id])
    }
  },
  'what a hand holds has a name of its own, and its own button'(){
    for(const m of Object.values(mechs)){
      const L=m.hand.side==='L',mouse=L?'secondary':m.weapons[m.hand.home].slot
      for(const [gun,id] of Object.entries(m.hand.takes)){
        assert.equal(id,L?gun+'L':gun);assert.equal(m.weapons[id].slot,mouse,m.id+' fires '+id+' with '+m.weapons[id].slot);assert.equal(m.weapons[id].item,gun)
      }
      const {of,f}=fight(m,kestrel,{at:beside(m,-6,2),input:(b,i)=>({swap:i===0,[mouse]:i>600}),seconds:7})
      assert.ok(of('fire').some(e=>e.weapon===held(m,'craneBreach')),m.id+' does not fire it');assert.equal(f.hand.gun.id,held(m,'craneBreach'))
    }
  },
  'a hand that starts empty takes a gun, and loses nothing for it'(){
    const free=all.filter(m=>m.hand.side==='L')
    assert.deepEqual(free.map(m=>m.id),['broadside','longreach','stiletto'])
    for(const m of free){
      const bare=m.wear({left:null}).refit([crane.craneBreach])
      assert.deepEqual([bare.hand.side,bare.hand.home],['L',null])
      const {f,of,battle}=fight(bare,kestrel,{at:[6,2],input:once,seconds:6})
      assert.deepEqual(armed(f),['craneBreachL'],m.id);assert.equal(battle.racks[0].gun,null);assert.equal(battle.racks[0].spare,null);assert.equal(of('discard').length,0)
      // Shot empty, it is thrown away, and the crew has no gun to hang in its place.
      f.hand.gun.shots=0;for(let i=0;i<120;i++)battle.step([{},{}])
      assert.equal(f.hand.gun,null);battle.rearm(f);assert.equal(f.hand.gun,null);assert.deepEqual(armed(f),[])
    }
  },
  'a lost arm takes its gun along, and nothing can be taken then'(){
    const {f,of,battle}=fight(thunderhead,kestrel,{input:{swap:true},seconds:3,each(b,i){if(i===290){const [f,e]=b.fighters;b.damage(e,f,'armR',1e4,'test',f.centre,f.drive.pos.clone().set(0,0,-1))}}})
    assert.equal(f.hand.gun,null);assert.ok(of('discard').length);assert.equal(battle.offer(f),null);assert.ok(!f.volumes.some(v=>v.zone==='craneBreach'))
  },
  'the gun in a rack can be shot to pieces, and a swap then fails'(){
    const aim=b=>({primary:true,aim:berth(b.racks[0]).at.toArray()})
    const {battle,of}=fight(kestrel,thunderhead,{at:[-6,30],input:aim,seconds:25})
    assert.equal(of('rack','broken').length,1);assert.equal(battle.racks[0].gun,null)
  },
  'two mechs cannot take the same gun'(){
    const {battle}=fight(kestrel,thunderhead,{at:[-4,5.5],far:11,reply:{swap:true},input:{swap:true},seconds:1})
    assert.equal(battle.fighters.filter(f=>f.swap).length,1)
    for(const first of [0,1]){
      const late=(_,i)=>({swap:i>60}),early={swap:true},{of}=fight(kestrel,thunderhead,{at:[-4,5.5],far:11,input:first?late:early,reply:first?early:late,seconds:2.4})
      assert.deepEqual(of('swap','drop').map(e=>e.who),[first],'while the other one is at it')
    }
  },
  'the crane calls, lowers and lands a rack, and clears a mech out from under it'(){
    const {battle,of,f}=fight(kestrel,thunderhead,{racks:[],input:(b,i)=>{if(!i)b.drop('craneCutter',{at:[1,1]});return {}},seconds:12})
    const [siren]=of('rack','siren'),[lower]=of('rack','lower'),[down]=of('rack','down')
    assert.ok(Math.abs(lower.time-siren.time-RACK.called)<.05);assert.ok(Math.abs(down.time-lower.time-RACK.falling)<.05)
    assert.equal(battle.solids.length,1);assert.ok(f.drive.pos.length()>4)
  },
  'a mech slides off from under a rack that lands, and nobody holds on to a rack that is gone'(){
    // The rack touches down after 1.5 seconds.
    const falls=(m,at,seconds,each)=>fight(m,thunderhead,{racks:[{at,yaw:.4,gun:'craneBreach',phase:'falling'}],input:{},seconds,each(b,i){if(!i)b.racks[0].left=1.5;each(b,i)}})
    for(const m of Object.values(mechs))for(const at of [[0,0],[3.9,2.3],[2.6,1.5],[0,-3]]){
      let last=null,most=0
      const {battle,f}=falls(m,at,2,b=>{const {pos}=b.fighters[0].drive;if(last)most=Math.max(most,pos.distanceTo(last));last=pos.clone()}),off=gap(f.drive.pos,battle.solids[0])
      assert.ok(most<.5,`${m.id}, rack at ${at}: ${most} m in one tick`);assert.ok(off>m.chassis.radius-.05,`${m.id} ends ${off} m from the rack at ${at}`)
    }
    // It lies on the floor while the rack comes down and goes again, here and at the other end of the arena.
    for(const at of [[1,1],[40,0]]){
      const {f}=falls(kestrel,at,7,(b,i)=>{if(i===120)b.fighters[0].drive.stagger({x:1,z:0,power:3,down:true,flat:true});if(i===240)b.lift(b.racks[0])})
      assert.ok(!f.drive.loose);assert.equal(f.over.size,0,'rack at '+at)
    }
  },
  'the laser bites deeper the longer it stays on one arm, once the plate is gone'(){
    const laser=kestrel.refit([],{instead:crane.craneCutter}),burn=bare=>{
      const still=(b,i)=>{const [,e]=b.fighters;if(bare&&!i)Object.assign(e.zones.armR.plate,{front:0,side:0});return {primary:true,aim:e.drive.locate('elbow.R',thunderhead.joints['elbow.R'].at).toArray()}}
      const {of}=fight(laser,thunderhead,{racks:[],input:still,far:30,seconds:2.4,toughness:9});return {heat:of('beam').map(e=>e.heat),hits:of('hit').map(e=>e.damage),gone:of('breach').length}
    }
    const bare=burn(true),plated=burn(false)
    assert.ok(bare.heat.at(-1)>.9,'heat '+bare.heat);assert.ok(bare.hits.at(-1)>3*bare.hits[0])
    assert.ok(!plated.gone&&plated.heat.every(h=>h===0),'plated '+plated.heat)
  },
  'a laser cuts no deeper on the stump of a leg than on the core behind it'(){
    const laser=kestrel.wear({right:'cutter'}),{of}=fight(laser,thunderhead,{racks:[],far:30,seconds:2.4,toughness:9,
      each:(b,i)=>{if(!i){const z=b.fighters[1].zones.legL;z.hp=0;z.lost=true;b.fighters[1].touch()}},
      input:b=>{const [,e]=b.fighters;e.drive.pos.set(0,0,30);return {primary:true,aim:e.drive.locate('knee.L',thunderhead.joints['knee.L'].at).toArray()}}})
    const hits=of('hit').filter(e=>e.struck==='legL')
    assert.ok(hits.length>10&&hits.every(e=>e.zone==='core'),'the beam is on the stump: '+hits.length);assert.ok(of('beam').every(e=>e.heat===0))
  },
  'the hood of a laser shuts again after a jam, in either hand'(){
    for(const [mech,id] of [[kestrel.wear({right:'cutter'}),'cutter'],[mechs.longreach.wear({left:'cutter'}),'cutterL']]){
      let most=0,jams=false
      const way=new Vector3(0,0,-1),{f}=fight(mech,thunderhead,{racks:[],input:{},seconds:8,each:(b,i)=>{
        const [f,e]=b.fighters,feed=f.works['feed.'+id]
        f.zones[id].hp=1e4;most=Math.max(most,f.drive.levels['petals.'+id]??0);if(f.weapons[id].jam)jams=true
        if(i<200&&!jams)b.damage(e,f,feed.zone,6,'test',f.drive.locate(feed.spec.joint,feed.spec.at).addScaledVector(way,-.5),way,{},{id:'test',kind:'shell',push:0,damage:0})
      }})
      assert.ok(jams&&most>.9,id+' jams and snaps open, '+most);assert.ok(f.drive.levels['petals.'+id]<.01,id+' stays open')
    }
  },
  'smoke on its way takes most of what a laser does, also of the one from the crane, and a long burn heats its fins'(){
    for(const laser of [kestrel.wear({right:'cutter'}),kestrel.refit([],{instead:crane.craneCutter})]){const burn=smoke=>{
      const still=b=>{if(smoke)b.clouds=[{id:1,at:new Vector3(0,0,15),radius:7,life:9,left:5}];return {primary:true,aim:b.fighters[1].centre.toArray()}}
      const {battle,of}=fight(laser,thunderhead,{racks:[],input:still,far:30,seconds:2.4,toughness:9});return {dealt:of('hit').reduce((sum,e)=>sum+e.damage,0),warm:battle.fighters[0].drive.cues['warm.'+laser.hand.home]}
    }
    const clear=burn(false),fog=burn(true)
    assert.ok(clear.dealt>30&&fog.dealt<.1*clear.dealt,`${fog.dealt} of ${clear.dealt}`);assert.ok(clear.warm>.4,'warm '+clear.warm)}
  },
  'plate that plasma has softened breaks sooner under another gun, until it has cooled'(){
    const mech=thunderhead.wear({left:'plasma'}),lost=wait=>{
      // One ball, or none, then one shot of 20 at the plate after `wait` seconds.
      const battle=new Battle({seed:2,toughness:9,parts:9,fighters:[{mech},{mech:kestrel,at:[0,30],yaw:Math.PI}]}),[f,e]=battle.fighters,soft=[]
      const go=(seconds,input={})=>{for(let i=0;i<seconds*120;i++){e.drive.pos.set(0,0,30);soft.push(...battle.step([{aim:e.centre.toArray(),...input}]).filter(e=>e.type==='soften'))}}
      if(wait!==null){for(let i=0;i<300&&!soft.length;i++)go(1/120,{[f.weapons.plasmaL.spec.slot]:i<10});go(wait)}
      const {plate}=e.zones.core,full=plate.front;battle.damage(f,e,'core',20,'test',e.centre,new Vector3(0,0,1),{},{id:'test',kind:'shell',push:0,damage:0})
      return {gone:full-plate.front,soft}
    }
    const cold=lost(null).gone,hot=lost(.1),cooling=lost(6).gone,hard=lost(8.1).gone
    assert.ok(hot.soft.some(e=>e.zone==='core'&&e.share>.9)&&hot.soft.length>1,'it reaches more than one part')
    assert.ok(hot.gone>2.2*cold&&cooling>1.2*cold&&cooling<.9*hot.gone&&Math.abs(hard-cold)<.02*cold,[cold,hot.gone,cooling,hard].join(' '))
  },
  'a soft shield lets more through, and is pushed no harder'(){
    const mech=mechs.longreach.wear({left:'plasma'}),shot=soft=>{
      const battle=new Battle({seed:2,toughness:9,parts:9,fighters:[{mech},{mech:kestrel,at:[0,30],yaw:Math.PI}]}),[f,e]=battle.fighters,seen=[]
      const spot=()=>{const {at,a,b}=e.volumes.find(v=>v.zone==='shield');return at??a.clone().lerp(b,.5)}
      const go=(n,input)=>{for(let i=0;i<n;i++){e.drive.pos.set(0,0,30);seen.push(...battle.step([{aim:spot().toArray(),...input(i)},{brace:true}]))}}
      go(300,i=>({[f.weapons.plasmaL.spec.slot]:soft&&i<10}))
      const {hp}=e.zones.shield
      battle.damage(f,e,'shield',120,'test',spot(),new Vector3(0,0,1),{},{id:'test',kind:'shell',push:0,damage:0});go(60,()=>({}))
      return {gone:hp-e.zones.shield.hp,shoved:seen.filter(e=>(e.type==='stagger'||e.type==='fall')&&e.who===1).length,soft:seen.some(e=>e.type==='soften'&&e.zone==='shield')}
    }
    const cold=shot(false),hot=shot(true)
    assert.ok(hot.soft&&hot.gone>1.6*cold.gone,[cold.gone,hot.gone].join(' '));assert.equal(hot.shoved,cold.shoved)
  },
  'the siege tube burns who stands right behind it, and nobody beside it'(){
    for(const m of all)for(const [far,x] of [[8,1],[18,1],[4,14]]){
      const siege=m.refit([],{instead:crane.craneSiege}),place=b=>b.fighters[1].drive.pos.set(m.hand.mirror?-x:x,0,far)
      const {of}=fight(siege,thunderhead,{racks:[],input:b=>(place(b),{[siege.weapons[siege.hand.home].slot]:true,aim:[0,6,-60]}),yaw:Math.PI,seconds:1.5})
      assert.equal(of('backblast').length,1);assert.equal(of('hit').some(e=>e.who===1&&e.weapon===siege.hand.home),x<9,m.id+' at '+far)
    }
  },
  'an attack out of a gun goes with that gun'(){
    const {longreach}=mechs,{battle,f}=fight(longreach,kestrel,{racks:[],input:{},seconds:.1}),[,e]=battle.fighters
    battle.damage(e,f,'rail',1e5,'test',f.centre,f.drive.pos.clone().set(0,0,-1));battle.step([{},{}])
    assert.ok(f.weapons.rail.disabled);assert.ok(f.weapons.overcharge.disabled,'the big shot without its barrel')
  },
  'a mech that boosts past a rack never ends up with an empty hand'(){
    for(const m of Object.values(mechs)){
      let swaps=0
      for(let tap=0;tap<12;tap++){
        let offered=0,tapped=false
        const go=b=>{
          if(tapped)return {}
          if(b.offer(b.fighters[0])&&offered++===tap*6){tapped=true;return {swap:true}}
          return {forward:1,boost:true}
        }
        const {f}=fight(m,kestrel,{at:beside(m,-5,60),far:400,input:go,seconds:9})
        assert.ok(f.hand.gun,m.id+' after tap '+tap);if(f.hand.gun.id===held(m,'craneBreach'))swaps++
      }
      assert.ok(swaps>1,m.id+' got the gun '+swaps+' times')
    }
  },
  'the kick of its own guns does not spoil a swap'(){
    for(const at of [[0,6.4],[5,3.5],[-5,3.5]]){
      const {f,of}=fight(thunderhead,kestrel,{at,input:(b,i)=>({swap:i===0,primary:true}),seconds:7})
      assert.deepEqual(armed(f),['craneBreach'],'rack at '+at);assert.ok(of('fire').some(e=>e.who===0&&e.weapon.startsWith('howitzer')))
    }
  },
  'nobody lays an empty gun into a rack'(){
    const {battle,of}=fight(kestrel,thunderhead,{input:(b,i)=>{if(!i)b.rearm(b.fighters[0]);const [f]=b.fighters;if(i===500){b.racks.length=0;b.racks.push(b.rack({at:[-6,2],gun:'craneCutter'}));f.hand.gun.shots=0}return {swap:i<9||i>500&&i<520}},seconds:9})
    assert.deepEqual(armed(battle.fighters[0]),['craneCutter']);assert.equal(battle.racks[0].gun,null);assert.equal(battle.racks[0].spare,null);assert.equal(of('discard').length,1)
  },
  'a gun that lies about can be taken without a rack, at its own place'(){
    const pose={at:[-5,1,2],dir:[0,0,1]},{f,battle}=fight(kestrel,thunderhead,{racks:[{at:[-6,2],gun:'autocannon',pose}],seconds:3})
    assert.equal(battle.solids.length,0);assert.deepEqual(armed(f),['autocannon'])
  },
  'a gun in the picture never jumps, and leaves with its rack'(){
    // `cut` spoils the swap halfway, or takes the rack away while the loader lifts the old gun.
    const show=(cut,seconds,phase='ready')=>{
      const battle=new Battle({fighters:[{mech:kestrel},{mech:thunderhead,at:[0,60],yaw:Math.PI}]}),root=new Group(),match={battle}
      const layer=armoury({root,fx:{burst(){}},place:{},pipeline:{adopt(){},glow(){},flash(){}}})
      layer.reset(match,battle.fighters.map(({mech})=>({fighter:{mech,weapons:{}}})))
      battle.racks.push(battle.rack({at:[-6,2],gun:'craneBreach',phase}))
      const seen=()=>new Map(root.children[0].children.filter(o=>o.visible&&o.name.startsWith('gun-')).map(o=>[o,o.position.clone()]))
      let last=seen(),jump=0,done=false
      for(let i=0;i<seconds*60;i++){
        for(let k=0;k<2;k++)for(const e of battle.step([{swap:i<5},{}]))layer.event(e,match)
        if(!done)done=!!cut(battle)
        layer.update(1/60)
        const now=seen();if(done)for(const [o,p] of now)if(last.has(o))jump=Math.max(jump,p.distanceTo(last.get(o)))
        last=now
      }
      assert(done,'the swap was not cut');return {jump,left:last.size}
    }
    const stunned=show(({fighters:[f]})=>f.swap?.phase==='lock'&&(f.stun=.3),3)
    assert(stunned.jump<.6,'the gun jumps '+stunned.jump.toFixed(1)+' m')
    for(const load of [.6,2.2])assert.equal(show(b=>b.racks[0].load>load&&(b.lift(b.racks[0]),true),12).left,0,'the old gun stays behind')
    const back=show(b=>b.racks[0].left<2&&(b.lift(b.racks[0]),true),9,'falling')
    assert(back.jump<1,'a rack that is called back on its way down jumps '+back.jump.toFixed(1)+' m')
  },
  'the hook of a crane stays above a rack that has touched down'(){
    for(const fps of [24,60,144]){
      const {list,update}=fleet({steel:null,root:new Group()}),rack={at:[-20,30],yaw:0,phase:'called',left:RACK.called},next={called:'falling',falling:'ready'}
      let low=Infinity
      for(let i=0;i<15*fps;i++){
        if(next[rack.phase]&&(rack.left-=1/fps)<=0)rack.left=RACK[rack.phase=next[rack.phase]]
        update(1/fps,[rack])
        if(rack.phase==='ready')low=Math.min(low,list.find(c=>c.rack===rack).hook.position.y)
      }
      assert(low>SLING-.3&&low<SLING+.5,`at ${fps} pictures a second it comes down to ${low.toFixed(1)} m`)
    }
  },
  'a rack comes down on its crane as evenly as the screen shows its pictures'(){
    // The browser gives the time of a picture to a tenth of a millisecond, or to a whole one.
    for(const round of [.1,1])for(const [fps,at] of [[60,[-20,30]],[60,[45,-25]],[120,[-20,30]]]){
      const {list,update}=fleet({steel:null,root:new Group()}),rack={at,yaw:0},down=RACK.called+RACK.falling,ways=[];let last=0,high=null
      for(let i=1,t;(t=i/fps)<down-.5;i++){
        const now=Math.round(i*1000/fps/round)*round;Object.assign(rack,t<RACK.called?{phase:'called',left:RACK.called-t}:{phase:'falling',left:down-t})
        update((now-last)/1000,[rack]);last=now
        const {y}=list.find(c=>c.rack===rack).hook.position;if(t>RACK.called+.5)ways.push(high-y);high=y
      }
      const uneven=Math.max(...ways.slice(1).map((n,i)=>Math.abs(n-ways[i])))
      assert(Math.min(...ways)>0&&uneven<.05,`at ${fps} pictures a second it goes ${ways.slice(0,6).map(n=>n.toFixed(2)).join(', ')} m from one to the next`)
    }
  },
  'no empty case is built in the middle of a fight'(){
    const group=new Group(),{spend,update,reset}=cases({group,fx:{burst(){}},pipeline:{adopt(){}}}),gun=kestrel.hand.guns.craneBreach,views=[0,1].map(()=>new MechView(kestrel)),drive={vel:new Vector3(),cues:{'case.craneBreach':1}}
    reset([gun])
    const built=group.children.length,shown=()=>group.children.filter(c=>c.visible).length
    // More shots than cases may lie about, from two guns.
    for(let shot=0;shot<10;shot++){for(const barrel of [0,1])spend(gun,views[shot%2],'craneBreach',barrel,drive,kestrel.hand);for(let i=0;i<60;i++)update(1/60)}
    assert.equal(shown(),built,'cases that lie about');assert.equal(group.children.length,built,'cases that were built')
    reset([gun]);assert.equal(shown(),0);assert.equal(group.children.length,built)
  },
  'the same swap gives the same fight'(){
    const run=()=>{const {events,battle}=fight(kestrel,thunderhead,{input:(b,i)=>({swap:true,primary:true,special:i%200<9}),reply:{primary:true,secondary:true},seconds:12,far:35});return JSON.stringify([events,battle.snapshot()])}
    assert.equal(run(),run())
  }
}
const only=process.argv.slice(2).join(' ');let bad=0
for(const [name,test] of Object.entries(tests)){
  if(!name.includes(only))continue
  try{test();console.log('ok   '+name)}catch(e){bad++;console.log('FAIL '+name+'\n     '+(e.message||e).split('\n').slice(0,6).join('\n     ')+(e.code?'':'\n'+e.stack))}
}
process.exit(bad?1:0)
