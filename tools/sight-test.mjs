// The player's sight, without a browser: it keeps to the part that the hand chose, and no further.
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.js'
import {Sight, heading} from '../src/arena/sight.js'
import {rig} from '../src/arena/shoulder.js'
import {impact} from '../src/arena/readout.js'
import {solid} from '../src/combat/shapes.js'
import {TIMESTEP} from '../src/mech/drive.js'
import {loadMech} from './mechs.mjs'

const kestrel=await loadMech('kestrel'),thunderhead=await loadMech('thunderhead'),deg=Math.PI/180
function stand(far=40,mech=kestrel){
  const {battle}=new Match({entries:[{mech,pilot:'player'},{mech:kestrel,pilot:'player'}],seed:1})
  battle.solids.length=0
  const [f,foe]=battle.fighters
  f.drive.pos.set(0,0,-far/2);f.drive.yaw=0;foe.drive.pos.set(0,0,far/2);foe.drive.yaw=Math.PI
  for(let i=0;i<120;i++)battle.step([{},{}])     // until both hold their guns up
  const sight=new Sight(battle,f,rig(mech))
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
  sight.tap(...sight.angles(to.dot(right)/deep,to.dot(up)/deep));go(1,{})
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
  for(let i=0;i<40;i++)battle.step([{},{smoke:i<5}])
  go(3,{side:1});assert.ok(!battle.sees(f.drive.pos,foe));assert.equal(sight.part,null)
  sight.turn(.6,0);go(.2,{side:1});sight.next();go(.4,{side:1})
  assert.equal(sight.lock,null,'Tab finds a mech in smoke')
}
{ // A mortar reaches what its shell reaches, although it takes its time.
  for(const [far,reach] of [[40,true],[70,true],[100,false]]){
    const {sight,battle,f,go}=stand(far,thunderhead)
    go(.1,{})
    assert.equal(impact(battle,f,sight,f.weapons.mortars).reach,reach,far+' m')
  }
}
console.log('The sight holds a chosen part, lets go, turns to the next enemy, leads, and steers the legs')
