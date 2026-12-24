// The player's sight, without a browser: it keeps to the part that the hand chose, and no further.
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.js'
import {Sight, heading} from '../src/arena/sight.js'
import {Overview} from '../src/arena/overview.js'
import {rig} from '../src/arena/shoulder.js'
import {impact, triggers, unarmed} from '../src/arena/readout.js'
import {crane} from '../src/arsenal/index.js'
import {Battle} from '../src/combat/battle.js'
import {solid} from '../src/combat/shapes.js'
import {TIMESTEP} from '../src/mech/drive.js'
import {loadMech} from './mechs.mjs'

const kestrel=await loadMech('kestrel'),thunderhead=await loadMech('thunderhead'),deg=Math.PI/180
function stand(far=40,mech=kestrel,view='shoulder'){
  const {battle}=new Match({entries:[{mech,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:1})
  battle.solids.length=0
  const [f,foe]=battle.fighters
  f.drive.pos.set(0,0,-far/2);f.drive.yaw=0;foe.drive.pos.set(0,0,far/2);foe.drive.yaw=Math.PI
  for(let i=0;i<120;i++)battle.step([{},{}])     // until both hold their guns up
  const sight=new (view==='high'?Overview:Sight)(battle,f,rig(mech,16/9,undefined,view))
  sight.take(foe,true)
  const go=(seconds,reply,hand=()=>{})=>{for(let i=0;i<seconds/TIMESTEP;i++){battle.step([{},reply]);hand();sight.track(TIMESTEP,Object.values(f.weapons).find(w=>w.spec.kind==='shell'))}}
  return {battle,f,foe,sight,go}
}
const aimAt=(sight,at)=>{const to=sight.face(at);sight.turn(Math.atan2(Math.sin(to.yaw-sight.yaw),Math.cos(to.yaw-sight.yaw)),to.pitch-sight.pitch)}

{ // The hand puts the crosshair on a part, and it stays there while the enemy walks across.
  const {sight,foe,go}=stand()
  aimAt(sight,sight.where(foe,'armR'));sight.track(TIMESTEP)
  assert.equal(sight.part?.zone,'armR')
  go(2,{side:.6})
  assert.ok(sight.off(sight.where(foe,'armR'))<2.5*deg,'the crosshair stays with a walking enemy')
  assert.equal(sight.solved,1)
}
{ // It does not aim by itself: off the enemy it stays off, and far off it lets go.
  const {sight,foe,go}=stand()
  sight.turn(6*deg,0);go(1,{});assert.ok(sight.off(foe.centre)>3.4*deg)   // the eye swings with the view, which takes off a third, and the enemy shifts on its feet
  sight.turn(40*deg,0);go(.1,{});assert.equal(sight.lock,null)
  sight.next();go(.5,{});assert.equal(sight.lock,foe.id);assert.ok(sight.off(foe.centre)<2*deg)
}
{ // Legs follow the view, not the body.
  const {sight,f}=stand()
  sight.yaw=Math.PI/2;f.drive.yaw=0
  const {forward,side}=sight.steer({forward:1})
  assert.ok(Math.abs(forward)<1e-9&&Math.abs(side-1)<1e-9)
}
{ // The lead points ahead of a moving enemy.
  const {sight,foe,go}=stand(60)
  go(1.5,{side:1})
  const flat=heading(Math.atan2(foe.drive.vel.x,foe.drive.vel.z),0),lead=sight.aim.clone().sub(sight.goal).dot(flat)
  assert.ok(lead>.3,'leads by '+lead.toFixed(2)+' m')
}
{ // A tap goes to the very part, although the eye swings round as the view turns. Once the part is gone, it is let go.
  const {sight,foe,go,battle,f}=stand(),at=sight.where(foe,'legR'),to=at.clone().sub(sight.eye)
  const fwd=heading(sight.yaw,sight.pitch),right=fwd.clone().cross({x:0,y:1,z:0}).normalize(),up=right.clone().cross(fwd),deep=to.dot(fwd)
  sight.tap(to.dot(right)/deep,to.dot(up)/deep);go(1,{})
  assert.equal(sight.hold,'legR');assert.equal(sight.part?.zone,'legR')
  sight.hold='pike';battle.damage(f,foe,'pike',1e4,'test',foe.centre,foe.centre.set(0,0,1));go(.2,{})
  assert.equal(sight.hold,null,'it still holds on to a part that broke off')
}
{ // Every round begins with the enemy in view, wherever the last one ended.
  const {sight,f,foe,go}=stand()
  sight.turn(2,.3);go(.1,{});f.drive.pos.set(70,0,0);foe.drive.pos.set(-70,0,0);sight.begin()
  assert.equal(sight.lock,foe.id);assert.ok(sight.off(foe.centre)<deg);assert.ok(sight.eye.distanceTo(f.drive.pos)<30)
}
{ // A wall behind the player hides nobody: it is dissolved.
  const {sight,battle,f,foe,go}=stand()
  battle.solids.push(solid({at:[f.drive.pos.x,f.drive.pos.z-6],size:[20,12,4]}))
  assert.ok(sight.sees(foe));go(3,{side:.4});assert.equal(sight.lock,foe.id)
}
{ // Smoke hides an enemy from the sight too. It only knows where it went in.
  const {sight,battle,f,foe,go}=stand(60)
  foe.support.length||assert.fail('no smoke to test with')
  for(let i=0;i<40;i++)battle.step([{},{hip:i<5}])
  go(3,{side:1});assert.ok(!battle.sees(f.drive.pos,foe));assert.equal(sight.part,null)
  sight.turn(.6,0);go(.2,{side:1});sight.next();go(.4,{side:1})
  assert.equal(sight.lock,null,'Tab finds a mech in smoke')
}
{ // A mortar reaches what its shell reaches, although it takes its time.
  for(const [far,reach] of [[40,true],[70,true],[100,false]]){
    const {sight,battle,f,go}=stand(far,kestrel.wear({shoulders:'mortars'}))
    go(.1,{})
    assert.equal(impact(battle,f,sight,f.weapons.mortars).reach,reach,far+' m')
  }
}
{ // From above the crosshair moves and the view does not. It stays on the part it was put on while the enemy walks.
  const {sight,foe,go}=stand(50,kestrel,'high'),{yaw}=sight
  go(1,{});const [x,y]=sight.onto(sight.where(foe,'armL')),[u,v]=sight.cross
  sight.move(x-u,y-v);sight.track(TIMESTEP);assert.equal(sight.part?.zone,'armL')
  go(2,{side:.6});assert.ok(sight.off(sight.where(foe,'armL'))<1.6*deg,'the crosshair loses a walking enemy');assert.equal(sight.yaw,yaw)
  // Turning the view keeps the enemy under it, until the enemy leaves the picture.
  for(let i=0;i<30;i++){sight.turn(.01);sight.track(TIMESTEP)}
  assert.equal(sight.lock,foe.id);assert.ok(sight.off(foe.centre)<4*deg)
  for(let i=0;i<120;i++){sight.turn(.015);sight.track(TIMESTEP)}
  assert.equal(sight.lock,null);sight.next();go(.6,{});assert.equal(sight.lock,foe.id)
  assert.ok(Math.abs(sight.yaw-sight.toward(foe.centre))<2*deg)
}
{ // An enemy far ahead stands in the picture below the clock, and the player's mech in the lower half of it.
  for(const [far,mech] of [[176,kestrel],[176,thunderhead],[90,kestrel],[30,thunderhead]]){
    const {sight,foe,f,go}=stand(far,mech,'high'),tall=Math.tan(sight.rig.fov*deg/2)
    go(3,{});const top=sight.onto(foe.centre.clone().setY(foe.mech.height))[1]/tall,own=sight.onto(f.drive.pos.clone().setY(mech.height*.5))[1]/tall
    assert.ok(top<.7&&top>-.1,far+' m: the enemy ends at '+top.toFixed(2));assert.ok(own<0&&own>-.75,far+' m: the mech stands at '+own.toFixed(2))
  }
}
{ // Beside everybody the guns shoot level, and a wall in the way of the gun is told although the eye looks over it.
  const {sight,f,foe,battle,go}=stand(60,kestrel,'high')
  sight.put(-.4,0);sight.lock=null;go(.1,{});assert.equal(sight.lock,null);assert.ok(Math.abs(sight.goal.y-kestrel.height*.45)<1.5)
  sight.take(foe,true);go(.5,{});assert.ok(!sight.blocked)
  battle.solids.push(solid({at:[0,0],size:[20,9,4]}));go(.5,{});assert.ok(sight.blocked,'the gun shoots through a wall');assert.equal(sight.lock,foe.id)
}
{ // Close to a wall the barrel reaches over it, but the shot does not. A howitzer flies nearly flat, a mortar goes over.
  for(const gap of [.05,1,3]){
    const {sight,f,foe,battle,go}=stand(60,kestrel,'high')
    battle.solids.push(solid({at:[f.drive.pos.x,f.drive.pos.z+(foe.drive.pos.z>f.drive.pos.z?1:-1)*(kestrel.chassis.radius+gap+2)],size:[24,12,4]}))
    go(.5,{});assert.ok(sight.blocked,'nobody tells of a wall '+gap+' m ahead')
  }
  const {sight,f,foe,battle,go}=stand(70,thunderhead,'high'),howitzer=Object.values(f.weapons).find(w=>w.spec.drop&&!w.spec.lob),mortar=Object.values(f.weapons).find(w=>w.spec.lob)
  battle.solids.push(solid({at:[0,0],size:[24,25,4]}))
  sight.track(TIMESTEP,howitzer);assert.ok(sight.blocked);sight.track(TIMESTEP,mortar);assert.ok(!sight.blocked)
}
{ // An enemy who walks through the picture does not take the crosshair along, but the hand can go to him.
  const battle=new Battle({fighters:[{mech:kestrel,team:0,at:[0,-25]},{mech:kestrel,team:1,at:[0,25],yaw:Math.PI},{mech:thunderhead,team:1,at:[14,13],yaw:-Math.PI/2},{mech:thunderhead,team:0,at:[-14,5],yaw:Math.PI/2}],seed:3})
  const [f,a,b,mate]=battle.fighters,sight=new Overview(battle,f,rig(kestrel,16/9,undefined,'high'))
  sight.yaw=0;sight.take(a,true);let near=9
  for(let i=0;i<400;i++){sight.track(TIMESTEP);assert.equal(sight.lock,1,'somebody else takes the lock');near=Math.min(near,sight.off(b.centre));battle.step([{},{},{forward:1},{forward:1}])}
  assert.ok(near<6*deg,'the test has nobody walk through');assert.notEqual(sight.part?.who,mate.id)
  b.station({at:[9,20],yaw:Math.PI});battle.step([])
  for(let i=0;i<40;i++){const [x,y]=sight.onto(b.centre),[u,v]=sight.cross;sight.move((x-u)*.2,(y-v)*.2);sight.track(TIMESTEP)}
  assert.equal(sight.lock,2)
  // A trembling hand does not stop the way to the next enemy.
  sight.next();const to=sight.swing.id;for(let i=0;i<70;i++){sight.move(.001,0);sight.turn(.001);sight.track(TIMESTEP)}
  assert.equal(sight.lock,to);assert.notEqual(to,2)
}
{ // A crosshair that an enemy carried away from the free cursor never moves against the hand.
  const {sight,go}=stand(50,kestrel,'high');go(.2,{});sight.cursor(0,0);sight.lock=null;sight.put(.3,.1)
  for(const [x,y] of [[.05,0],[.1,0],[.1,-.05]]){const [a,b]=sight.cross,[u,v]=sight.mouse;sight.cursor(x,y);assert.ok((sight.cross[0]-a)*(x-u)>=0&&(sight.cross[1]-b)*(y-v)>=0)}
}
{ // A tap holds the part, and a view that follows by itself finds an enemy behind the mech.
  const {sight,foe,f,go}=stand(50,kestrel,'high')
  go(.5,{});const shin=foe.volumes.filter(v=>v.zone==='legR').map(v=>v.a??v.at).sort((a,b)=>a.y-b.y)[0];sight.tap(...sight.onto(shin));go(1,{side:.5});assert.equal(sight.hold,'legR');assert.equal(sight.part?.zone,'legR')
  sight.yaw+=Math.PI;sight.lock=null;sight.settle()
  for(let i=0;i<360;i++){sight.tend(TIMESTEP);sight.track(TIMESTEP)}
  assert.equal(sight.lock,foe.id);assert.ok(Math.abs(sight.onto(foe.centre)[0])<.4)
}
{ // The warning before a gun that kicks its mech over counts every shot of one pull.
  const mechs=[kestrel,thunderhead].map(m=>m.refit(Object.values(crane))),warned=new Set()
  for(const mech of mechs)for(const gun of [null,'craneBreach','craneCutter'])for(const slot of ['primary','secondary','special'])for(const brace of [false,true]){
    const battle=new Battle({fighters:[{mech},{mech,at:[0,60],yaw:Math.PI}],toughness:50}),[f]=battle.fighters
    if(gun){battle.racks.push(battle.rack({at:[-6,2],gun}));for(let i=0;i<600;i++)battle.step([{swap:i<5},{}]);assert.equal(f.hand.gun?.id,gun)}
    for(let i=0;i<360;i++)battle.step([{brace},{}])
    const row=triggers(f).find(t=>t.slot===slot),name=[mech.id,gun,slot,brace].join(' ')
    if(!row)continue
    let thrown=0
    for(let i=0;i<360;i++)for(const e of battle.step([{brace,[slot]:i<4},{}]))if(e.type==='recoil'&&!e.who)thrown=Math.max(thrown,e.thrown)
    assert.equal(row.throws,thrown>0,name+' is thrown '+thrown+' m')
    if(thrown)warned.add(gun)
  }
  assert.ok(warned.has('craneBreach'),'the breach cannon throws nobody')
}
{ // Without a weapon a mech is counted out, and the display knows the gun that would save it.
  const match=new Match({entries:[{mech:kestrel,pilot:'player'},{mech:thunderhead,pilot:'player'}],seed:1}),{battle}=match,[f,foe]=battle.fighters
  while(match.phase!=='fight')match.step()
  assert.equal(unarmed(match,f),null)
  for(const w of Object.values(f.weapons))w.disabled=true
  for(let i=0;i<360;i++)match.step()
  assert.equal(match.tally[f.id].unarmed>2.9&&unarmed(match,f).rack,null);assert.equal(unarmed(match,foe),null)
  assert.ok(Math.abs(unarmed(match,f).left-(match.rules.count-3))<.1)
  const rack=battle.rack({at:[f.drive.pos.x+5,f.drive.pos.z],gun:f.hand.home});battle.racks=[rack]
  assert.equal(unarmed(match,f).rack,rack)
  f.zones[f.mech.hand.zone].lost=true;assert.equal(unarmed(match,f).rack,null,'it sends a mech without an arm to a gun')
}
console.log('The sight holds a chosen part, lets go, turns to the next enemy, leads, and steers the legs')
