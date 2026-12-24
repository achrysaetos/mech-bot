// What the display says about guns and gear, without a browser: the crosshair of every gun, where a shell will land, the
// five buttons, and the words for every part that a mech can carry.
import assert from 'node:assert/strict'
import {Battle} from '../src/combat/battle.js'
import {solid} from '../src/combat/shapes.js'
import {Overview} from '../src/arena/overview.js'
import {rig} from '../src/arena/shoulder.js'
import {controls, gunOn, impact} from '../src/arena/readout.js'
import {kind, path, thrownAt, farthest, reticle} from '../src/arena/reticle.js'
import {partName, workName} from '../src/arena/names.js'
import {news} from '../src/arena/condition.js'
import {ITEMS} from '../src/armory/index.js'
import {fits} from '../src/armory/loadout.js'
import {SLOTS} from '../src/armory/slots.js'
import {mechIds, loadMech} from './mechs.mjs'

const mechs=Object.fromEntries(await Promise.all(mechIds().map(async id=>[id,await loadMech(id)]))),{kestrel,thunderhead,longreach,broadside}=mechs
const ok=(name,test)=>{test();console.log('ok   '+name)}
function meet(mech,far=36,foe=thunderhead){
  const battle=new Battle({seed:5,toughness:50,fighters:[{mech,at:[0,-far/2]},{mech:foe,at:[0,far/2],yaw:Math.PI}]}),[f,e]=battle.fighters
  battle.solids.length=0
  const sight=new Overview(battle,f,rig(mech,16/9,undefined,'high'))
  sight.aspect=16/9;sight.begin()
  const run=(seconds,input={},slot='primary')=>{const events=[];for(let i=0;i<seconds*120;i++){sight.track(1/120,gunOn(f,slot));events.push(...battle.step([{aim:sight.aim.toArray(),target:1,...input},{}]))}return events}
  run(.6)
  return {battle,f,e,sight,run}
}

ok('every gun has the crosshair that its shot asks for',()=>{
  const want={lob:'mortars napalm grenades',blast:'siege plasma howitzerR howitzerL',burst:'flak',cone:'breach',burn:'cutter',guided:'rack swarm',salvo:'rockets',point:'pike autocannon machinegun rail overcharge smg rotary harpoon guns hullgun'}
  const by=Object.fromEntries(Object.entries(want).flatMap(([k,ids])=>ids.split(' ').map(id=>[id,k]))),seen=new Set()
  for(const mech of Object.values(mechs))for(const slot of SLOTS)for(const i of Object.values(ITEMS))if(fits(mech,slot,i))
    for(const w of Object.values(mech.wear({[slot]:i.id}).weapons)){const id=w.id.replace(/L$/,'');seen.add(w.id);const k=by[w.id]??by[id];if(k)assert.equal(kind(w),k==='blast'&&w.fuse?'burst':k,w.id)}
  for(const id in by)assert.ok(seen.has(id),'nobody carries '+id)
})

ok('a gun with a cable out says so, what is left of the cable, and how long the next one takes',()=>{
  const {f,battle}=meet(kestrel,40),gun=f.weapons.pike,row=()=>controls(f,battle)[0]
  gun.clock=gun.spec.cooldown;gun.line={phase:'haul',taut:1,hp:60,full:80,sawn:0};assert.equal(row().state,'on');assert.equal(row().ready,.75)
  gun.line.sawn=.9;assert.ok(Math.abs(row().ready-.1)<1e-9)
  gun.line=null;gun.rig=5;f.drive.cues['rig.pike']=.2;assert.equal(row().state,'load');assert.equal(row().wait,5);assert.ok(row().torn&&Math.abs(row().ready-.2)<1e-9)
})

ok('the ring on the floor lies where the shell comes down, and the seconds beside it are right',()=>{
  for(const [mech,id,slot,far] of [[kestrel.wear({right:'grenades'}),'grenades','primary',40],[kestrel.wear({right:'grenades'}),'grenades','primary',70],[kestrel.wear({shoulders:'napalm'}),'napalm','special',50],[thunderhead,'howitzerR','primary',60]]){
    // A flat shell comes in at a low angle, so a little sway moves it further.
    const {battle,f,sight,run}=meet(mech,far)
    // Beside the enemy, so that it is the floor that is hit.
    sight.move(.12,-.06);run(.3,{},slot);sight.lock=null
    const gun=f.weapons[id],aim=[9,.3,far/2-6],step=input=>battle.step([{aim,...input},{}]);for(let i=0;i<120;i++)step({})
    const say=path(battle,f,gun,{x:aim[0],y:aim[1],z:aim[2]});assert.ok(say.struck&&say.who===null&&!say.stopped,id+' does not reach the floor')
    let shot=null,at=null,t=0
    for(let i=0;i<120*6&&!at;i++)for(const e of step({[slot]:!shot})){if(e.type==='fire'&&e.weapon===id&&!shot){shot=e;t=battle.tick}if(e.type==='impact'&&shot&&e.shot===shot.shot){at=e.at;t=(battle.tick-t)/120}}
    assert.ok(at,id+' never lands');const off=Math.hypot(at[0]-say.end.x,at[2]-say.end.z)
    assert.ok(off<(gun.spec.drop>20?2.6:4),id+' lands '+off.toFixed(1)+' m beside its ring');assert.ok(Math.abs(t-say.time)<.12,id+' flies '+t.toFixed(2)+' s, not '+say.time.toFixed(2))
  }
})

ok('the ring of a grenade lies where it bursts, also when it comes back from a wall',()=>{
  for(const wall of [null,{at:[9,16],size:[14,9,1.5]}]){
    const {battle,f,sight,run}=meet(kestrel.wear({right:'grenades'}),70);sight.move(.12,-.06);run(.3);if(wall)battle.solids.push(solid(wall))
    const gun=f.weapons.grenades,aim=[9,wall?5:.3,wall?15:4],step=input=>battle.step([{aim,...input},{}]);for(let i=0;i<120;i++)step({})
    const say=path(battle,f,gun,{x:aim[0],y:aim[1],z:aim[2]});assert.ok(!say.stopped,'blocked');assert.ok(wall?say.end.z<15:say.end.z>12,'it ends at '+say.end.z.toFixed(1))
    let at=null;for(let i=0;i<120*6&&!at;i++)for(const e of step({primary:!i}))if(e.type==='impact')at=e.at
    assert.ok(Math.hypot(at[0]-say.end.x,at[2]-say.end.z)<2.6,'it bursts '+at+', the ring is at '+say.end.toArray().map(n=>n.toFixed(1)))
  }
  // Meant for the enemy behind the wall, and it only hits the wall.
  const {battle,f,e,run}=meet(kestrel.wear({right:'grenades'}),70);run(.3);battle.solids.push(solid({at:[0,-10],size:[30,16,1.5]}));assert.ok(path(battle,f,f.weapons.grenades,e.centre).stopped)
})

ok('a wall stops a flat shell and not a mortar',()=>{
  const {battle,f,e}=meet(kestrel.wear({right:'siege',shoulders:'mortars'}),60)
  const {siege,mortars}=f.weapons
  assert.equal(path(battle,f,siege,e.centre).who,1)
  battle.solids.push(solid({at:[0,0],size:[24,14,4]}))
  assert.ok(path(battle,f,siege,e.centre).stopped);assert.ok(!path(battle,f,mortars,e.centre).stopped)
})

ok('a gun that picks its spot itself has the ring there, and none once the spot is called',()=>{
  const {battle,f,sight}=meet(kestrel.wear({shoulders:'mortars'}),40),gun=gunOn(f,'special'),rings=[]
  // Brushes that only write down where a ring on the floor would be.
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>{o[k]=v;return true}})
  const pen={c,S:1,eye:900,line(){},arc(){},text(){},project:p=>{if(p.y===.06)rings.push([p.x,p.z]);return {x:p.x,y:p.z,w:40}}}
  const draw=()=>{rings.length=0;const hit=impact(battle,f,sight,gun);reticle(pen).draw({battle,f,gun,row:null,sight,hit:{...hit,w:40},x:0,y:0,dt:.02});return rings.reduce((s,[x,z])=>[s[0]+x/rings.length,s[1]+z/rings.length],[0,0])}
  gun.mark=[6,0,9];gun.called=false;const [x,z]=draw();assert.ok(rings.length&&Math.hypot(x-6,z-9)<.6,'the ring is at '+[x,z])
  gun.called=true;draw();assert.equal(rings.length,0)
})

ok('a spot behind cover is blocked when the bombs would burst on the roof, and only then',()=>{
  const {battle,f}=meet(kestrel.wear({shoulders:'mortars'}),40),gun=gunOn(f,'special'),{pos}=f.drive
  const at=(far,tall)=>{battle.solids.length=0;if(tall)battle.solids.push(solid({at:[pos.x,pos.z+30],size:[14,tall,6]}));gun.mark=[pos.x,0,pos.z+far];return thrownAt(battle,f,gun)}
  assert.ok(!at(36,0).stopped);const near=at(36,16);assert.ok(near.stopped&&near.end.z===gun.mark[2],'the ring stays on the spot')
  assert.ok(near.time<at(36,0).time);assert.ok(!at(60,16).stopped,'far behind it they come down on the floor');assert.ok(!at(36,1.2).stopped,'a low wall is cleared')
})

ok('a gun says how many metres are missing',()=>{
  for(const [set,slot] of [[{right:'breach'},'primary'],[{right:'flamethrower'},'primary'],[{right:'grenades'},'primary'],[{shoulders:'mortars'},'special']]){
    const mech=kestrel.wear(set),{battle,f,sight,run}=meet(mech,150),gun=gunOn(f,slot),hit=impact(battle,f,sight,gun)
    assert.ok(!hit.reach&&hit.over>0,gun.id);assert.ok(Math.abs(hit.over+farthest(gun.spec)-150)<9,gun.id+' misses '+hit.over)
    assert.ok(farthest(gun.spec)<=(gun.spec.drop?gun.spec.speed**2/gun.spec.drop:gun.spec.range)+1e-6)
  }
})

ok('five buttons: each has one line, with the guns and the gear that are on it',()=>{
  for(const mech of Object.values(mechs))for(const back of ['drones','overdrive','leapjets'])for(const hip of ['interceptor','smoke','charges']){
    const m=mech.wear({back,hip}),{battle,f}=meet(m),list=controls(f,battle),keys=list.map(t=>t.key)
    assert.equal(new Set(keys).size,keys.length);assert.ok(list.every(t=>t.name&&t.state==='ready'&&t.ready===1),m.id+' '+list.map(t=>t.name+' '+t.state))
    for(const id of [hip,back])if(m.items.some(i=>i.id===id&&i.trigger))assert.ok(list.some(t=>t.id===id),m.id+' has no button for '+id)
    for(const w of Object.values(f.weapons))w.disabled=true
    assert.ok(controls(f,battle).filter(t=>t.kit).every(t=>t.state==='lost'))
  }
})

ok('gear that is used loads, runs out and breaks in its line',()=>{
  const {battle,f,run}=meet(kestrel.wear({hip:'smoke'})),line=()=>controls(f,battle).find(t=>t.id==='smoke'),{left}=line()
  run(.1,{hip:true});assert.equal(line().left,left-1);assert.notEqual(line().state,'ready')
  for(let i=0;i<20&&line().left;i++){run(line().wait+.1);run(.1,{hip:true})}
  assert.equal(line().state,'empty');battle.damage(battle.fighters[1],f,'smoke',1e5,'test',f.centre,f.centre.set(0,0,-1));assert.equal(line().state,'lost')
})

ok('charges say how many the button sets off, and who wears one is told',()=>{
  const {battle,f,e,run}=meet(kestrel.wear({hip:'charges'}),26),line=()=>controls(f,battle).find(t=>t.id==='charges')
  assert.equal(line().state,'ready');assert.equal(line().note,'')
  const events=[...run(.1,{hip:true}),...run(.25)];assert.equal(line().left,2);assert.equal(line().note,'Arming')
  events.push(...run(1.8));assert.equal(line().note,'Set off 1');assert.equal(line().state,'on')
  const bite=events.find(e=>e.type==='stick');assert.ok(bite.on?.who===e.id,'it missed');assert.match(news(bite,e).own,/^Charge on your [a-z ]+$/);assert.match(news(bite,e).seen,/^Charge on its /)
  run(.1,{hip:true});run(.5);assert.equal(line().note,'');assert.equal(line().state,'ready')
  // The last one is out: the button is not done yet.
  run(.1,{hip:true});run(.6);run(.1,{hip:true});assert.equal(line().left,0);assert.notEqual(line().state,'empty');run(2);assert.equal(line().state,'on')
  run(.1,{hip:true});run(.6);assert.equal(line().state,'empty')
})

ok('what a mech carries on its back says what it costs, what it does now, and when it is too hot for it',()=>{
  const line=(f,battle)=>controls(f,battle).find(t=>t.slot==='back')
  let {battle,f,run}=meet(kestrel.wear({back:'leapjets'}))
  assert.equal(line(f,battle).cost,40);run(.1,{back:true});run(.9,{forward:1});assert.equal(line(f,battle).note,'Press to drop')
  run(6);assert.equal(line(f,battle).state,'ready');f.heat=100;f.overheated=true;assert.equal(line(f,battle).state,'hot')
  ;({battle,f,run}=meet(kestrel.wear({back:'sidejets'})));assert.equal(line(f,battle).cost,30);run(.1,{back:true,side:1});assert.equal(line(f,battle).state,'load')
  ;({battle,f,run}=meet(kestrel.wear({back:'drones'})));assert.equal(line(f,battle).state,'ready');run(.1,{back:true});run(3);assert.equal(line(f,battle).note,'In the air');assert.equal(line(f,battle).left,2)
  battle.damage(battle.fighters[1],f,'drone1',1e4,'pike',f.centre,f.centre.clone().sub(battle.fighters[1].centre).normalize());run(.2);assert.equal(line(f,battle).left,1)
  ;({battle,f,run}=meet(kestrel.wear({back:'overdrive'})));run(.1,{back:true});run(2);const now=line(f,battle)
  assert.equal(now.state,'on');assert.ok(Math.abs(now.ready-(1-f.heat/100))<1e-9);run(14);assert.equal(line(f,battle).state,'empty');assert.equal(line(f,battle).note,'Burned out')
})

ok('the gun for the stance takes over once the mech kneels, and until then the line says that it waits',()=>{
  const {battle,f,run}=meet(longreach),line=()=>controls(f,battle)[0]
  assert.equal(line().main.id,'rail');assert.equal(line().big.id,'overcharge');assert.equal(gunOn(f,'primary').id,'rail')
  run(3,{brace:true});assert.ok(f.drive.stand.set);assert.equal(line().main.id,'overcharge');assert.equal(line().big,null);assert.equal(gunOn(f,'primary').id,'overcharge')
})

ok('the gun that you chose has the line and the crosshair, not the small one in the hull beside it',()=>{
  for(const i of Object.values(ITEMS))if(fits(thunderhead,'right',i)){
    const {battle,f}=meet(thunderhead.wear({right:i.id})),line=controls(f,battle).find(t=>t.slot==='secondary')
    assert.equal(line.main.spec.item,i.id);assert.ok(!/hull/i.test(line.name),i.id+' is called '+line.name);assert.equal(gunOn(f,'secondary'),line.main)
  }
})

ok('an empty gun gives the crosshair to one that still fires',()=>{
  const {f}=meet(broadside);f.weapons.rotary.shots=0
  assert.equal(gunOn(f,'primary'),null);assert.ok(gunOn(f,'secondary'))
})

ok('every part and every piece of machinery has a name of its own, in words',()=>{
  for(const mech of Object.values(mechs))for(const slot of SLOTS)for(const i of Object.values(ITEMS)){
    if(!fits(mech,slot,i))continue
    const m=mech.wear({[slot]:i.id}),at=m.id+' '+slot+':'+i.id
    for(const [of,names] of [['part',Object.keys(m.zones).filter(z=>!/^(brick|drone)\d/.test(z)).map(z=>partName(m,z))],['machinery',Object.keys(m.works).map(w=>workName(m,w))]]){
      for(const n of names)assert.ok(n&&!/undefined|[a-z][A-Z]|\.|_/.test(n),at+': '+n)
      assert.equal(new Set(names).size,names.length,at+' has two of the same '+of+': '+names.filter((n,k)=>names.indexOf(n)!==k))
    }
  }
})
