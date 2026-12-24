// Three rounds, the breaks between them and the prize, without a browser.
import assert from 'node:assert/strict'
import {Match, RULES} from '../src/arena/match.js'
import {BREAK} from '../src/arena/crew.js'
import {chief} from '../src/arena/chief.js'
import {grounds} from '../src/arena/grounds.js'
import {repair, workName} from '../src/arena/names.js'
import {prizeOf} from '../src/arena/prize.js'
import {loadMech} from './mechs.mjs'
import {ticker} from '../src/mech/drive.js'

const [kestrel,thunderhead,longreach,broadside]=await Promise.all(['kestrel','thunderhead','longreach','broadside'].map(loadMech))
const run=(match,seconds=420,each=()=>{})=>{for(let i=0;i<seconds*120&&match.phase!=='over';i++)each(match.step(),match);return match}
// Both mechs are flown by hand on bare ground, so nothing happens but what the test does.
const hands=()=>new Match({entries:[{mech:kestrel,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:2,ground:{...grounds[0],solids:[],stages:null}})
const until=(match,phase,each=()=>{})=>{for(let i=0;i<300*120&&match.phase!==phase;i++)each(match.step(),match);assert.equal(match.phase,phase);return match}
const hurt=(match,who,zone,amount)=>match.battle.damage(match.battle.fighters[1-who],match.battle.fighters[who],zone,amount,'pike',match.battle.fighters[who].centre,match.battle.fighters[1-who].centre.sub(match.battle.fighters[who].centre).normalize())
const crewOf=(match,who)=>match.crew.corners[who]
{
  const phases=[],m=hands()
  run(m,420,events=>events.forEach(e=>e.type==='phase'&&phases.push([e.phase,e.round])))
  assert.deepEqual(phases,[['fight',1],['bell',1],['break',2],['fight',2],['bell',2],['break',3],['fight',3],['overtime',3],['over',3]])
  assert.ok(m.fought<60+60+RULES.patience+RULES.warning+RULES.closing+1,'the third round ends even if nobody fights')
  for(const rules of [{},{rounds:{brawl:[15,15]}}])assert.equal(new Match({entries:[0,1,2].map(()=>({mech:kestrel})),rules}).rounds,1,'a brawl has one round')
}
{
  // Once the gun of a crane is empty, the crew sets the mech's own gun down beside it, as worn as it was.
  const m=until(hands(),'fight'),{battle}=m,[a]=battle.fighters,home=a.hand.home,step=(seconds,input={},done=()=>false)=>{for(let i=0;i<seconds*120&&!done();i++)m.step(input)}
  const from=(r,x)=>a.drive.pos.set(r.at[0]+x,0,r.at[1])
  a.zones[home].hp-=20
  const worn=a.zones[home].hp,rack=battle.rack({at:[40,0],gun:'craneCutter'})
  battle.racks.push(rack);from(rack,6)
  step(4,{swap:true},()=>a.hand.gun?.id==='craneCutter'&&!a.swap)
  assert.equal(a.hand.gun.id,'craneCutter')
  step(4);a.drive.pos.set(-30,0,20);a.hand.gun.shots=0
  step(8)
  const own=battle.racks.find(r=>r.gun?.id===home&&r.phase==='ready')
  assert.ok(own&&own!==rack,'the own gun is there within eight seconds')
  assert.ok(Math.hypot(own.at[0]-a.drive.pos.x,own.at[1]-a.drive.pos.z)<21)
  assert.equal(a.hand.gun,null)
  from(own,6);step(4,{swap:true},()=>a.hand.gun&&!a.swap)
  assert.equal(a.hand.gun.id,home);assert.equal(a.zones[home].hp,worn);assert.equal(battle.store.length,0)
}
{
  // Nobody starts a round with an empty hand while the own gun lies in a rack. A gun in pieces stays away.
  for(const broken of [false,true]){
    const m=until(hands(),'fight'),{battle}=m,[a]=battle.fighters,home=a.hand.home,rack=battle.rack({at:[40,0],gun:'craneCutter'})
    battle.racks.push(rack);a.drive.pos.set(46,0,0)
    for(let i=0;i<480&&(a.hand.gun?.id!=='craneCutter'||a.swap);i++)m.step({swap:true})
    if(broken)rack.gun=rack.spare=null
    hurt(m,0,'craneCutter',1e4);m.step()
    assert.equal(a.hand.gun,null)
    until(m,'break')
    assert.equal(a.hand.gun?.id,broken?undefined:home)
  }
}
{
  // Two mechs of one kind do not get each other's gun, neither in the fight nor from the crew.
  const m=until(hands(),'fight'),{battle}=m,[a,b]=battle.fighters,home=a.hand.home,rack=battle.rack({at:[40,0],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(46,0,0);b.drive.pos.set(-40,0,0)
  for(let i=0;i<480&&(a.hand.gun?.id!=='craneCutter'||a.swap);i++)m.step({swap:true})
  hurt(m,1,home,1e4)
  until(m,'break',()=>assert.ok(!battle.racks.some(r=>r.gun===a.hand.own&&r!==rack),'the rival is sent the gun'))
  assert.equal(b.hand.gun,null)
}
{
  // A stun spoils the swap when the old gun has fallen. It lies under the full rack until the mech goes away.
  const m=until(hands(),'fight'),{battle}=m,[a]=battle.fighters,rack=battle.rack({at:[40,0],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(46,0,0)
  for(let i=0;i<480&&a.swap?.phase!=='lock';i++)m.step({swap:true})
  a.stun=.4
  for(let i=0;i<5*120;i++)m.step()
  assert.equal(a.hand.gun,null);assert.equal(rack.spare,a.hand.own)
  a.drive.pos.set(-30,0,20)
  for(let i=0;i<8*120;i++)m.step()
  assert.equal(rack.gun.id,'craneCutter');assert.equal(rack.spare,null)
  assert.ok(battle.racks.some(r=>r.gun===a.hand.own&&r.phase==='ready'))
}
{
  // A mech with nothing but an empty gun is not counted out while its crew brings the next one.
  const m=until(hands(),'fight'),{battle}=m,[a]=battle.fighters,rack=battle.rack({at:[40,0],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(46,0,0)
  for(let i=0;i<480&&(a.hand.gun?.id!=='craneCutter'||a.swap);i++)m.step({swap:true})
  for(let i=0;i<480;i++)m.step()
  a.weapons.rack.disabled=true
  a.drive.pos.set(-30,0,20);a.hand.gun.shots=0
  for(let i=0;i<14*120;i++)m.step()
  assert.ok(a.alive);assert.ok(battle.racks.some(r=>r.gun===a.hand.own&&r.phase==='ready'))
  for(let i=0;i<4*120;i++)m.step()
  assert.ok(!a.alive,'but it has to take it')
}
{
  // The crew that mends an arm hangs the mech's own whole gun back, and there is only that one.
  const m=until(hands(),'fight'),{battle}=m,[a,b]=battle.fighters,home=a.hand.home,rack=battle.rack({at:[40,0],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(46,0,0)
  for(let i=0;i<480&&(a.hand.gun?.id!=='craneCutter'||a.swap);i++)m.step({swap:true})
  hurt(m,0,'armR',1e4);until(m,'break')
  assert.equal(battle.store.length,1)
  const crew=crewOf(m,0);m.crew.start(crew,crew.jobs.find(j=>j.kind==='patch'&&j.zone==='armR'));m.crew.finish(crew)
  assert.equal(a.hand.gun,a.hand.own);assert.equal(a.zones[home].hp,a.zones[home].max);assert.equal(battle.store.length,0)
  // A gun that was shot to pieces in its rack is no prize.
  assert.equal(prizeOf(a).weapon,home)
  hurt(m,1,home,1e4);m.battle.step([{},{}]);assert.equal(prizeOf(b),null)
}
{
  // Damage stays, and one job each: the healthier mech chooses first.
  const m=until(hands(),'fight'),[a,b]=m.battle.fighters
  hurt(m,0,'armR',1e4);hurt(m,0,'legL',1e4);hurt(m,0,'core',90)
  m.step()
  assert.ok(a.weapons.pike.disabled&&a.wounds.speed<1&&!a.wounds.jump)
  a.drive.pos.set(10,0,0)
  const core=a.zones.core.hp
  until(m,'break')
  assert.ok(Math.hypot(a.drive.pos.x-m.corners[0].at[0],a.drive.pos.z-m.corners[0].at[1])<.1,'it stands in its corner')
  const patches=who=>crewOf(m,who).jobs.filter(j=>j.kind==='patch').map(j=>j.id)
  assert.deepEqual(patches(0),['patch:armR','patch:legL']);assert.deepEqual(patches(1),[])
  assert.ok(crewOf(m,0).turn===1&&crewOf(m,1).turn===0)
  assert.equal(m.choose(0,'patch:armR'),false,'it has to wait for the healthier side')
  m.step();m.crew.hurry(1)
  assert.equal(crewOf(m,1).phase,'done','a mech without a scratch needs nothing');m.step()
  assert.equal(m.choose(0,'patch:core'),false)
  assert.ok(m.choose(0,'patch:legL'));assert.equal(m.choose(0,'patch:armR'),false,'one job only')
  assert.equal(a.zones.legL.lost,true,'the work takes its time')
  const told=[]
  until(m,'fight',events=>events.forEach(e=>e.type==='crew'&&told.push([e.who,e.stage,e.zone])))
  assert.deepEqual(told,[[0,'start','legL'],[0,'done','legL']],'a job that is chosen between two ticks is told too')
  assert.equal(a.zones.core.hp,core,'the core stays as it was')
  assert.equal(a.zones.legL.hp,a.zones.legL.max)
  assert.ok(!a.zones.legL.lost&&a.wounds.speed===1&&a.wounds.jump,'it walks and jumps again')
  assert.ok(a.zones.armR.lost&&a.weapons.pike.disabled,'the other part is still gone')
  assert.equal(b.health,1)
  // A pilot who says nothing gets the job that the chief would take.
  until(m,'break');until(m,'fight')
  assert.ok(!a.zones.armR.lost&&!a.weapons.pike.disabled)
  m.step({primary:true});m.step({primary:true})
  assert.equal(a.weapons.pike.phase==='ready'&&!a.weapons.pike.clock,false,'the patched arm shoots')
}
{
  // A crew also rebuilds machinery that is failing and closes open armour, long before a part is half gone.
  const m=until(hands(),'fight'),[a,b]=m.battle.fighters,patches=who=>crewOf(m,who).jobs.filter(j=>j.kind==='patch')
  a.wound({'knee.R':.6,cooling:1,'hip.L':.4});a.zones.core.hp*=.7;b.zones.legL.plate.front=0
  until(m,'break')
  assert.deepEqual(patches(0).map(j=>[j.zone,j.cause]),[['core',{work:'cooling'}],['legR',{work:'knee.R'}]],'a hip that is only worn is no work for a crew')
  assert.deepEqual(patches(1).map(j=>[j.zone,j.cause]),[['legL',{side:'front'}]])
  assert.deepEqual(patches(0).map(j=>repair(kestrel,j).order),['Rebuild the radiator','Rebuild the right knee']);assert.equal(repair(kestrel,patches(1)[0]).order,'Weld new armour on the left leg')
  assert.equal(crewOf(m,0).chief.id,'patch:core')
  m.step();m.crew.hurry(1);m.step();assert.ok(m.choose(0,'patch:core'))
  const {hp}=a.zones.core
  until(m,'fight');m.step();assert.equal(a.works.cooling.wear,0);assert.equal(a.zones.core.hp,hp,'the frame of the core stays as it was');assert.equal(a.works['knee.R'].wear,.6);assert.equal(b.zones.legL.plate.front,b.zones.legL.whole.front)
  // The words for every piece of machinery of every mech, and what the chief has to say about it.
  for(const mech of [kestrel,thunderhead])for(const id of Object.keys(mech.works))assert.match(workName(mech,id),/^[a-z -]+$/,id)
  assert.equal(workName(thunderhead,'feed.howitzerR'),'right howitzer loader')
  m.ledger.open();a.wound({'barrel.pike':1});a.works['barrel.pike'].bent=[1,0];a.works['barrel.pike'].stage=3;m.battle.step([]);b.wound({'knee.L':.6})
  assert.match(chief(m.ledger,0).text,/^Your heavy cannon barrel is bent badly\. It shoots to the left\. Aim to the right of them\.$/)
  assert.match(chief(m.ledger,1).text,/^Their heavy cannon barrel is bent badly\. It shoots to your right\. Step to the other side\.$/)
}
{
  // The healthier side is hurt too: the other one has to wait for its choice, and sees it.
  const m=until(hands(),'fight')
  hurt(m,0,'armL',1e4);hurt(m,1,'armR',1e4);hurt(m,1,'core',300)
  until(m,'break');m.step()
  assert.equal(crewOf(m,1).phase,'waits');assert.equal(m.choose(1,'patch:armR'),false)
  assert.ok(m.choose(0,'patch:armL'));m.step()
  assert.equal(crewOf(m,1).phase,'picks');assert.ok(m.choose(1,'patch:armR'))
  // Nobody has to wait for the bell when the work is done.
  m.crew.hurry(0);m.crew.hurry(1)
  const from=m.battle.time
  until(m,'fight')
  assert.ok(m.battle.time-from<BREAK.work+BREAK.last+.1)
  // The last possible choice is still ready in time.
  assert.ok(BREAK.second+BREAK.work<BREAK.length&&BREAK.first<BREAK.second)
}
{
  // The horn: triggers are dead, but a shot in the air still counts.
  const m=until(hands(),'fight'),[a,b]=m.battle.fighters,pull=(primary=true)=>m.step({primary,aim:b.centre.toArray()})
  a.drive.pos.set(0,0,-30);b.drive.pos.set(0,0,30);a.drive.yaw=0
  while(m.phase==='fight')pull(m.clock<.1)
  assert.ok(m.battle.shots.length,'a shot is on its way')
  const late=[]
  while(m.phase==='bell')late.push(...pull())
  assert.ok(late.some(e=>e.type==='hit'&&e.who===1),'and it lands after the horn')
  assert.ok(!late.some(e=>e.type==='fire'))
  assert.equal(m.battle.shots.length,0,'nothing flies through the break')
  until(m,'fight');hurt(m,1,'core',1e5);m.step()
  assert.equal(m.phase,'over');assert.equal(m.round,2);assert.equal(m.winner,a.team)
  assert.deepEqual(m.prize,{mech:'kestrel',weapon:'pike',name:kestrel.weapons.pike.name})
}
{
  // The break saves a mech that was being counted out. A destroyed gun is no prize.
  const m=until(hands(),'fight'),[,b]=m.battle.fighters
  while(m.clock>5)m.step()
  for(const zone of ['armR','rack'])hurt(m,1,zone,1e4)
  while(m.phase==='fight')m.step()
  assert.ok(m.tally[1].unarmed>4)
  until(m,'fight')
  assert.equal(m.tally[1].unarmed,0);assert.ok(!b.weapons.pike.disabled,'an empty mech gets a gun back first')
  hurt(m,1,'armR',1e4);m.step();hurt(m,1,'core',1e5)
  until(m,'over');assert.equal(m.prize,null)
}
{
  // Guns from the crane stay in the hand through a break, but no crew welds one, and the racks go away.
  const m=until(hands(),'fight'),[a,b]=m.battle.fighters,{battle}=m,rack=battle.rack({at:[-6,2],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(0,0,0);a.drive.yaw=0;b.drive.pos.set(0,0,80)
  m.pilots[0]={step:()=>({swap:true}),kit:[1]}
  for(let i=0;i<120*4;i++)m.step()
  m.pilots[0]=null
  assert.equal(a.hand.gun.id,'craneCutter');assert.equal(rack.gun.id,'pike')
  hurt(m,0,'craneCutter',a.zones.craneCutter.max*.8)
  const full=a.hand.gun.shots;a.hand.gun.shots=a.weapons.craneCutter.shots=full-3;for(const s of a.support)s.rounds=s.full
  until(m,'break');assert.deepEqual(crewOf(m,0).jobs,[{id:'rearm',kind:'rearm',load:'craneCutter'}])
  while(crewOf(m,0).phase!=='picks')m.step()
  assert.ok(m.choose(0,'rearm'))
  until(m,'fight');assert.equal(a.hand.gun.id,'craneCutter');assert.deepEqual(battle.racks,[])
  assert.deepEqual([a.hand.gun.shots,a.weapons.craneCutter.shots],[full,full],'the crew loads the gun as well')
  hurt(m,0,'craneCutter',1e4);m.step();assert.equal(a.hand.gun,null)
  until(m,'break');assert.equal(a.hand.gun.id,'pike','whole guns that the crane took along come back without a job')
}
{
  // A gun that was shot to pieces costs a job.
  const m=until(hands(),'fight'),[a]=m.battle.fighters
  hurt(m,0,'pike',1e4);m.step();assert.equal(a.hand.gun,null)
  until(m,'break');m.step();m.step()
  assert.deepEqual(crewOf(m,0).jobs.filter(j=>j.kind==='patch').map(j=>j.id),['patch:pike'])
  assert.ok(m.choose(0,'patch:pike')||(m.crew.hurry(1),m.step(),m.choose(0,'patch:pike')));until(m,'fight')
  assert.equal(a.hand.gun.id,'pike');assert.ok(!a.weapons.pike.disabled);assert.equal(a.zones.pike.hp,a.zones.pike.max)
}
{
  // The crew keeps the gun that a mech has swapped for another one, so the winner can still take it.
  const m=until(hands(),'fight'),[a,b]=m.battle.fighters,{battle}=m
  battle.racks.push(battle.rack({at:[-6,2],gun:'craneCutter'}));a.drive.pos.set(0,0,0);a.drive.yaw=0;b.drive.pos.set(0,0,80)
  b.weapons.pike.disabled=true;b.hand.gun=null
  m.pilots[0]={step:()=>({swap:true}),kit:[1]}
  for(let i=0;i<120*4;i++)m.step()
  m.pilots[0]=null
  until(m,'break');until(m,'fight');hurt(m,0,'core',1e5);until(m,'over')
  assert.equal(m.prize?.weapon,'pike')
}
{
  // But not when the other mech has shot it to pieces in the rack.
  const m=until(hands(),'fight'),[a,b]=m.battle.fighters,{battle}=m,rack=battle.rack({at:[-6,2],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(0,0,0);a.drive.yaw=0;b.drive.pos.set(0,0,80)
  m.pilots[0]={step:()=>({swap:true}),kit:[1]}
  for(let i=0;i<120*6;i++)m.step()
  assert.equal(rack.gun?.id,'pike');rack.gun.hp=1
  m.pilots[0]={step:()=>({}),kit:[1]};b.drive.pos.set(rack.at[0]-25,0,rack.at[1]);b.drive.yaw=Math.PI/2
  for(let i=0;i<120*6&&rack.gun;i++)m.step({primary:true,aim:[rack.at[0],3.1,rack.at[1]]})
  assert.equal(rack.gun,null,'the pike in the rack is gone')
  hurt(m,0,'core',1e5);until(m,'over');assert.equal(m.prize,null)
}
{
  // An arm that is nearly gone and has lost its gun: one job for both.
  const m=until(hands(),'fight'),[a]=m.battle.fighters
  hurt(m,0,'pike',1e5);hurt(m,0,'armR',a.zones.armR.max*.8);m.step();assert.equal(a.hand.gun,null)
  until(m,'break');assert.deepEqual([crewOf(m,0).jobs.filter(j=>j.kind==='patch').map(j=>j.id),crewOf(m,0).chief.id],[['patch:armR'],'patch:armR'])
  until(m,'fight');assert.ok([a.zones.armR,a.zones.pike].every(z=>!z.lost&&z.hp===z.max));assert.equal(a.hand.gun.id,'pike')
}
{
  // Nobody can load a box that was shot off.
  const m=until(hands(),'fight'),[a]=m.battle.fighters,[box]=a.support
  box.rounds=1;hurt(m,0,box.id,1e5);hurt(m,0,'legL',1e5);m.step();assert.ok(box.lost);until(m,'break')
  assert.deepEqual([crewOf(m,0).jobs.map(j=>j.id),crewOf(m,0).chief.id],[['patch:legL'],'patch:legL'])
}
{
  // The gun of the left hand goes with its arm, and comes back with it.
  const m=until(new Match({entries:[{mech:thunderhead,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:2}),'fight'),[a]=m.battle.fighters,{home}=thunderhead.other
  hurt(m,0,'armL',1e5);m.step();m.step();assert.ok(a.zones[home].lost&&a.weapons[home].disabled)
  until(m,'break');assert.deepEqual(crewOf(m,0).jobs.filter(j=>j.kind==='patch').map(j=>j.id),['patch:armL'])
  assert.ok(m.choose(0,'patch:armL')||(m.crew.hurry(1),m.step(),m.choose(0,'patch:armL')));until(m,'fight')
  assert.ok(!a.zones[home].lost&&!a.weapons[home].disabled,'the gun is back in the hand')
}
{
  // Longreach takes a crane's gun with its left hand. The crew looks after what that hand had, the winner gets the railgun.
  const m=until(new Match({entries:[{mech:longreach,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:2,ground:{...grounds[0],solids:[],stages:null}}),'fight'),{battle}=m,[a]=battle.fighters
  const step=(seconds,input={},done=()=>false)=>{for(let i=0;i<seconds*120&&!done();i++)m.step(input)},rack=battle.rack({at:[40,0],gun:'craneCutter'})
  battle.racks.push(rack);a.drive.pos.set(46,0,0);step(5,{swap:true},()=>a.hand.gun?.id==='craneCutterL'&&!a.swap)
  assert.equal(a.hand.gun.id,'craneCutterL');step(4,{},()=>rack.gun);assert.equal(rack.gun?.id,'machinegun','in a rack it has its plain name')
  assert.ok(!a.weapons.rail.disabled);assert.equal(prizeOf(a).weapon,'rail')
  // Once that is empty, the crane brings the machine gun back.
  step(4);a.drive.pos.set(-30,0,20);a.hand.gun.shots=0;step(8)
  const own=battle.racks.find(r=>r.gun?.id==='machinegun'&&r.phase==='ready');assert.ok(own);assert.equal(a.hand.gun,null)
  a.drive.pos.set(own.at[0]+6,0,own.at[1]);step(5,{swap:true},()=>a.hand.gun&&!a.swap);assert.equal(a.hand.gun.id,'machinegunL')
  // The crew hangs each gun on the arm that it belongs to. The horn sounds before it is counted out.
  step(60,{},()=>m.clock<3);hurt(m,0,'armL',1e5);hurt(m,0,'rail',1e5);m.step();m.step();assert.ok(a.zones.armL.lost&&!a.hand.gun&&a.zones.rail.lost)
  until(m,'break');const jobs=crewOf(m,0).jobs.filter(j=>j.kind==='patch').map(j=>j.id);assert.ok(jobs.includes('patch:armL')&&jobs.includes('patch:rail'),jobs.join())
  assert.ok(m.choose(0,'patch:armL')||(m.crew.hurry(1),m.step(),m.choose(0,'patch:armL')));until(m,'fight')
  assert.equal(a.hand.gun?.id,'machinegunL');assert.ok(!a.weapons.machinegunL.disabled);assert.ok(a.weapons.rail.disabled)
}
{
  // Eight pellets from one shot of the breach cannon are one hit, for the result and for the chief.
  const m=until(new Match({entries:[{mech:thunderhead,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:2,ground:{...grounds[0],solids:[],stages:null}}),'fight'),{battle}=m,[a,b]=battle.fighters
  battle.racks.push(battle.rack({at:[-6,2],gun:'craneBreach'}));a.drive.pos.set(0,0,0);a.drive.yaw=0;b.drive.pos.set(0,0,20)
  let on={swap:true};m.pilots[0]={step:()=>on,kit:[1]}
  for(let i=0;i<120*4;i++)m.step()
  assert.equal(a.hand.gun.id,'craneBreach')
  const full=a.hand.gun.shots,{slot}=a.weapons.craneBreach.spec;let blasts=0
  on={[slot]:true,aim:b.centre.toArray()}
  for(let i=0;i<120*9;i++){b.drive.pos.set(0,0,20);m.step();blasts+=m.events.filter(e=>e.type==='fire'&&e.weapon==='craneBreach').length}
  const pulls=full-(a.hand.gun?.shots??0),shots=m.ledger.now.shots.filter(s=>s.weapon==='craneBreach')
  assert.ok(pulls>1&&blasts>=pulls);assert.equal(shots.length,pulls,'the chief counts what the pilot counts');assert.ok(shots.every(s=>s.landed))
  assert.ok(m.tally[0].landed<=m.tally[0].fired)
}
{
  // Gear keeps what it had left. Full gear needs no crew.
  const m=until(hands(),'fight'),[a]=m.battle.fighters,left=()=>a.support.map(s=>[s.id,s.left]),full=left()
  hurt(m,0,'core',50);hurt(m,1,'core',90)
  until(m,'break');m.step();assert.deepEqual(crewOf(m,0).jobs,[],'full gear needs no re-arming')
  until(m,'fight');a.support[0].rounds=1;const rest=left()
  until(m,'break');assert.deepEqual(left(),rest);m.step()
  assert.ok(m.choose(0,'rearm'));until(m,'fight')
  assert.deepEqual(left(),full)
}
{
  // A swap that the horn interrupts ends with the new gun in the hand. The crane takes its racks away, and nobody
  // mends a gun that is not there.
  const m=until(hands(),'fight'),{battle}=m,[a]=battle.fighters
  battle.racks.push(battle.rack({at:[a.drive.pos.x-5,a.drive.pos.z],gun:'craneCutter'}))
  while(a.swap?.phase!=='reach')m.step({swap:true})
  m.recess()
  assert.ok(!a.swap&&a.hand.gun.id==='craneCutter');assert.ok(battle.racks.every(r=>r.phase==='leaving'))
  assert.ok(!crewOf(m,0).jobs.some(j=>j.zone==='pike'||j.zone==='craneCutter'))
  until(m,'fight');assert.equal(battle.racks.length,0);assert.equal(a.hand.gun.id,'craneCutter','the gun stays across the break')
  a.hand.gun.shots=0;while(a.hand.gun)m.step()
  until(m,'break');assert.equal(a.hand.gun.id,'pike','the own gun is back without a job')
}
{
  // Every round has its own guns from the crane, and so has a match with one round.
  const calls=(entries,seconds)=>{const m=new Match({entries,seed:4}),seen=[];run(m,seconds,(events,m)=>events.forEach(e=>e.type==='rack'&&e.stage==='siren'&&seen.push(m.round+e.weapon)));return seen}
  const idle={mech:kestrel,pilot:'player'}
  assert.deepEqual(calls([idle,idle],200),['1craneCutter','1craneCutter','2craneCutter','2craneCutter','3craneSiege'])
  assert.deepEqual(calls([idle,idle,idle],90),['1craneCutter','1craneCutter','1craneCutter','1craneCutter','1craneSiege'])
}
{
  // The chief says what cost the pilot most, only once, and notices when that gets better.
  const m=until(hands(),'fight'),{ledger}=m,[a]=m.battle.fighters
  const round=(...hits)=>{ledger.open();Object.assign(ledger.now,{time:60,still:[20,20]});for(const [damage,extra] of hits)ledger.now.hits.push({who:0,by:1,weapon:'guns',zone:'core',side:'front',damage,still:false,why:null,...extra})}
  const said=[],hear=()=>{const fact=chief(ledger,0,said);said.push(fact);return fact.text}
  round([100,{why:'vent'}],[100]);assert.equal(hear(),'You took half of your damage while you were venting. Vent behind cover.')
  round([10,{why:'vent'}],[190,{weapon:'rack'}]);assert.match(hear(),/^You took nearly all of your damage from their guided missiles\./)
  round([100,{side:'rear'}],[50,{weapon:'pike'}],[50]);assert.match(hear(),/^You took half of your damage in the back/)
  said.length=0;said.push({kind:'vent',part:.5});round([4,{why:'vent'}],[70,{weapon:'pike'}],[70],[70,{weapon:'rack'}])
  assert.equal(hear(),'Better. You took only 2% of your damage while you were venting this time.')
  // Standing still is no news when it cost no more than its share of the time.
  said.length=0;round([100,{still:true,weapon:'pike'}],[100],[100,{weapon:'rack'}]);assert.equal(hear(),'You dealt 0 and took 300.')
  // It is no better either, when it only stopped being news.
  said.length=0;said.push({kind:'still',part:.8});round([100,{still:true,weapon:'pike'}],[100,{still:true,weapon:'rack'}],[160],[50,{weapon:'pike'}],[50,{weapon:'rack'}]);ledger.now.still[0]=50;assert.equal(hear(),'You dealt 0 and took 460.')
  said.length=0;round([100,{why:'rising',weapon:'pike'}],[100]);assert.equal(hear(),'You took half of your damage while you were getting out of your stance. Leave it behind cover.')
  round([100,{why:'thrown',weapon:'pike'}],[100]);assert.equal(hear(),'You took half of your damage while the kick of your own gun had you off balance. Take your stance before you fire it.')
  // Shots that the interceptor caught are no misses.
  said.length=0;round();const shoot=(shot,far)=>ledger.record({type:'fire',who:0,weapon:'rack',shot,far})
  for(let i=1;i<=10;i++)shoot(i)
  for(let i=1;i<=5;i++)ledger.record({type:'intercept',who:1,by:0,shot:i})
  assert.match(hear(),/^Their anti-missile gun shot down 5 of the 10 shots from your guided missiles\./)
  // Neither are those that burst in the flak of the rival, which has no rounds to count.
  said.length=0;round();for(let i=1;i<=10;i++)shoot(i)
  ledger.record({type:'flak',who:1,shots:[1,2,3,4].map(shot=>({shot,who:0}))})
  assert.match(hear(),/^Their flak gun shot down 4 of the 10 shots from your guided missiles\. Fire right after/)
  said.length=0;round();assert.equal(hear(),'Nobody landed a shot. Get closer.')
  assert.ok(a.alive)
}
{
  const trail=m=>JSON.stringify([m.battle.snapshot(),m.tally,m.standings])
  const both=[0,1].map(()=>run(new Match({entries:[{mech:thunderhead},{mech:kestrel}],seed:6})))
  assert.equal(trail(both[0]),trail(both[1]),'the same seed gives the same breaks');assert.ok(both[0].round>1)
}
{
  // The belt of Broadside's right gun goes with the arm and comes back with it. One that was shot off alone is a job of its own.
  const m=until(new Match({entries:[{mech:broadside,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:2,ground:{...grounds[0],solids:[],stages:null}}),'fight'),{battle}=m,[f]=battle.fighters,struck=zone=>f.volumes.some(v=>v.zone===zone)
  assert.ok(struck('belt'))
  hurt(m,0,'armR',1e4)
  const went=m.step().filter(e=>e.type==='zone'&&e.along==='armR').map(e=>e.zone)
  assert.ok(went.includes('belt')&&went.includes('rotary')&&f.zones.belt.lost&&!struck('belt'),'the belt stays in the air without its arm')
  until(m,'break')
  for(let i=0;i<BREAK.length*120&&crewOf(m,0).phase!=='picks';i++)m.step()
  assert.ok(!crewOf(m,0).jobs.some(j=>j.zone==='belt'),'nobody can hang up a belt without the arm');assert.ok(m.choose(0,'patch:armR'))
  let done=null
  for(let i=0;i<BREAK.length*120&&!done;i++)done=m.step().find(e=>e.type==='crew'&&e.who===0&&e.stage==='done')
  assert.deepEqual([...done.back].sort(),['armR','belt','rotary']);assert.ok(!f.zones.belt.lost&&!f.weapons.rotary.disabled&&struck('belt'))
  until(m,'fight');hurt(m,0,'belt',1e4);m.step();assert.ok(f.zones.belt.lost&&!f.zones.armR.lost)
  until(m,'break');assert.ok(crewOf(m,0).jobs.some(j=>j.id==='patch:belt'))
}
{
  // The browser says when a picture comes to a tenth of a millisecond, or to a whole one. Every picture is still worth the same.
  const count=(rate,round,seconds=60)=>{
    const ticks=ticker(),got=[];let last=0
    for(let i=1;i<=rate*seconds;i++){const now=Math.round(i*1000/rate/round)*round;got.push(ticks((now-last)/1000));last=now}
    assert.ok(Math.abs(got.reduce((a,b)=>a+b)-seconds*120)<=1,`the fight keeps time at ${rate} pictures a second`)
    return got
  }
  for(const round of [.1,1])for(const [rate,each] of [[30,4],[60,2],[120,1]])assert.ok(count(rate,round).every(n=>n===each),`${rate} pictures a second get ${each} steps each`)
  for(const rate of [48,50,75,90,144,240]){const got=count(rate,.1),whole=120/rate;assert.ok(got.every(n=>Math.abs(n-whole)<1.01),`${rate} pictures a second share the steps out`)}
  const ticks=ticker();assert.equal(ticks(3),12,'a pause is not made up')
}
console.log('Three rounds carry their damage, and each crew does one job in a break')
