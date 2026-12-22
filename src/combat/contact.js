import {Vector3} from 'three'
import {forward} from '../mech/drive.js'
import {cast, nearest} from './shapes.js'

const vector=(...v)=>new Vector3(...v),clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const EASE=.3   // metres per tick that one mech can push another, or slide off a roof
const GIVE=2    // m/s per tick that a collision takes off. All at once would throw a lifted foot forward or back

// Keep mechs out of each other, out of the scenery and inside the arena, in that order, so that
// a mech cannot be pushed through a wall.
export function settle(battle){
  const live=battle.fighters.filter(f=>f.alive)
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++)part(battle,live[i],live[j])
  for(const f of battle.fighters){
    for(const s of battle.solids)leave(f,s)
    const {pos,limit}=f.drive
    if(pos.length()>limit)pos.setLength(limit)
  }
}
function part(battle,a,b){
  const [low,high]=a.drive.altitude<b.drive.altitude?[a,b]:[b,a],min=a.mech.chassis.radius+b.mech.chassis.radius
  if(high.drive.altitude>low.drive.altitude+low.mech.height*.7)return
  const push=b.drive.pos.clone().sub(a.drive.pos).setY(0),d=push.length()
  if(d>=min)return
  if(d<1e-6)push.set(1,0,0);else push.divideScalar(d)
  ram(battle,a,b,push);ram(battle,b,a,push.clone().negate())
  const ma=a.mech.chassis.mass,mb=b.mech.chassis.mass,share=mb/(ma+mb)
  const deep=Math.min(min-d,EASE),closing=clamp(a.drive.vel.clone().sub(b.drive.vel).dot(push),0,GIVE)
  a.drive.pos.addScaledVector(push,-deep*share);b.drive.pos.addScaledVector(push,deep*(1-share))
  // They move on together, so leaning on an enemy is not another impact.
  a.drive.vel.addScaledVector(push,-closing*share);b.drive.vel.addScaledVector(push,closing*(1-share))
}
function leave(f,s){
  const {pos,vel,altitude}=f.drive,r=f.mech.chassis.radius,box=s.shape==='box'
  const local=forward(vector(pos.x-s.x,0,pos.z-s.z),-s.yaw)
  const near=box?vector(clamp(local.x,-s.half[0],s.half[0]),0,clamp(local.z,-s.half[2],s.half[2])):vector()
  const away=local.clone().sub(near),d=away.length(),min=box?r:r+s.r
  if(d>=min){if(f.over===s)f.over=null;return}
  if(altitude>=s.height){f.over=s;return}
  if(box&&d<1e-6){
    const x=s.half[0]-Math.abs(local.x),z=s.half[2]-Math.abs(local.z)
    x<z?local.x=Math.sign(local.x||1)*(s.half[0]+r):local.z=Math.sign(local.z||1)*(s.half[2]+r)
  }else local.copy(near).addScaledVector(d<1e-6?away.set(1,0,0):away.divideScalar(d),min)
  const out=forward(local,s.yaw).add(vector(s.x-pos.x,0,s.z-pos.z))
  // A mech that comes down on scenery slides off it. Anything else cannot enter.
  pos.add(f.over===s?out.clampLength(0,EASE):out);out.normalize()
  vel.addScaledVector(out,clamp(-out.dot(vel),0,GIVE))
}
// A mech with a ram weapon hurts what it runs into, by how fast the gap was closing.
function ram(battle,f,e,dir){
  if(f.team===e.team||f.stun>0||forward(vector(0,0,1),f.drive.yaw).dot(dir)<.5)return
  const speed=f.drive.vel.clone().sub(e.drive.vel).dot(dir),{volumes}=e
  for(const w of Object.values(f.weapons)){
    const {spec}=w
    if(spec.kind!=='ram'||w.disabled||w.clock>0||speed<spec.min)continue
    w.clock=spec.cooldown
    const from=f.middle.addScaledVector(dir,f.mech.chassis.radius*.5);from.y+=Math.min(f.mech.height,e.mech.height)*.4
    const step=dir.clone().multiplyScalar(f.mech.chassis.radius+e.mech.chassis.radius+e.reach)
    let t=Infinity,zone=null
    for(const v of volumes){const near=cast(from,step,v,.5,t);if(near<t){t=near;zone=v.zone}}
    // The line between the two can pass through a gap, such as between two legs.
    if(t>1){t=f.mech.chassis.radius*.5/step.length();zone=nearest(from.clone().addScaledVector(step,t),volumes).zone}
    battle.strike(f,{...spec,damage:spec.damage*(speed-spec.min)},{t,who:e.id,zone},from.addScaledVector(step,t),dir)
  }
}
