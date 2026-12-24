import {Vector3, MathUtils} from 'three'
import {turned} from '../mech/drive.js'
import {first, nearest} from './shapes.js'

const vector=(...v)=>new Vector3(...v),{clamp}=MathUtils
const EASE=.3   // metres per tick that one mech can push another, or slide off a roof
const GIVE=2    // m/s per tick that a collision takes off. All at once would throw a lifted foot forward or back

// Keep mechs out of each other, out of the scenery and inside the arena, in that order, so that
// a mech cannot be pushed through a wall.
export function settle(battle){
  const live=battle.fighters.filter(f=>f.alive)
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++)part(battle,live[i],live[j])
  for(const f of battle.fighters){
    // A falling body finds its own way round the cover, see mech/ragdoll.js.
    if(f.drive.loose)continue
    for(const s of battle.solids)leave(f,s,battle.solids)
    const {pos,limit}=f.drive
    if(pos.length()>limit)pos.setLength(limit)
  }
}
function part(battle,a,b){
  const [low,high]=a.drive.altitude<b.drive.altitude?[a,b]:[b,a],min=a.mech.chassis.radius+b.mech.chassis.radius
  if(high.drive.altitude>low.drive.altitude+low.mech.height*.7)return
  const push=b.drive.pos.clone().sub(a.drive.pos).setY(0),d=push.length()
  if(!(d<min))return   // nor when a place is not a number
  if(d<1e-6)push.set(1,0,0);else push.divideScalar(d)
  ram(battle,a,b,push);ram(battle,b,a,push.clone().negate())
  const ma=a.mech.chassis.mass,mb=b.mech.chassis.mass,share=a.drive.fallen?0:b.drive.fallen?1:mb/(ma+mb)   // nobody pushes a mech along the floor
  const deep=Math.min(min-d,EASE),closing=clamp(a.drive.vel.clone().sub(b.drive.vel).dot(push),0,GIVE)
  a.drive.pos.addScaledVector(push,-deep*share);b.drive.pos.addScaledVector(push,deep*(1-share))
  // They move on together, so leaning on an enemy is not another impact.
  a.drive.vel.addScaledVector(push,-closing*share);b.drive.vel.addScaledVector(push,closing*(1-share))
}
// The shortest move that takes a circle at `p` out of a solid, or null when it is clear.
export function escape(s,p,r){
  const box=s.shape==='box',local=turned(vector(p.x-s.x,0,p.z-s.z),-s.yaw)
  const near=box?vector(clamp(local.x,-s.half[0],s.half[0]),0,clamp(local.z,-s.half[2],s.half[2])):vector()
  const away=local.clone().sub(near),d=away.length(),min=box?r:r+s.r
  if(d>=min)return null
  if(box&&d<1e-6)return sides(s,p,r).reduce((a,b)=>b.length()<a.length()?b:a)
  return turned(d<1e-6?away.set(min,0,0):away.multiplyScalar((min-d)/d),s.yaw)
}
// The moves straight out of each side of a box, or in eight directions out of a cylinder.
function sides(s,p,r){
  const {x,z}=turned(vector(p.x-s.x,0,p.z-s.z),-s.yaw),[w,,l]=s.half||[]
  const ways=s.shape==='box'?[[w+r-x,0],[-w-r-x,0],[0,l+r-z],[0,-l-r-z]]
    :Array.from({length:8},(_,i)=>[(s.r+r)*Math.sin(i*Math.PI/4)-x,(s.r+r)*Math.cos(i*Math.PI/4)-z])
  return ways.map(([x,z])=>turned(vector(x,0,z),s.yaw))
}
function leave(f,s,solids){
  const {pos,vel,altitude,limit}=f.drive,r=f.mech.chassis.radius
  let out=escape(s,pos,r)
  if(!out){f.over.delete(s);return}
  if(altitude>=s.height){f.over.add(s);return}
  // A mech that comes down on scenery slides off it, to a place that is free. Anything else cannot enter.
  if(f.over.has(s)){
    const free=v=>{const p=pos.clone().add(v);return p.length()<=limit&&!solids.some(o=>o!==s&&altitude<o.height&&escape(o,p,r-.01))}
    out=[out,...sides(s,pos,r)].filter(free).sort((a,b)=>a.length()-b.length())[0]||out
  }
  pos.add(f.over.has(s)?out.clone().clampLength(0,EASE):out);out.normalize()
  vel.addScaledVector(out,clamp(-out.dot(vel),0,GIVE))
}
// A mech with a ram weapon hurts what it runs into, by how fast the gap was closing.
function ram(battle,f,e,dir){
  if(f.team===e.team||f.stun>0||turned(vector(0,0,1),f.drive.yaw).dot(dir)<.5)return
  const speed=f.drive.vel.clone().sub(e.drive.vel).dot(dir),{volumes}=e
  for(const w of Object.values(f.weapons)){
    const {spec}=w
    if(spec.kind!=='ram'||w.disabled||w.clock>0||speed<spec.min)continue
    w.clock=spec.cooldown
    const from=f.middle.addScaledVector(dir,f.mech.chassis.radius*.5);from.y+=Math.min(f.mech.height,e.mech.height)*.4
    const step=dir.clone().multiplyScalar(f.mech.chassis.radius+e.mech.chassis.radius+e.reach)
    let {t,zone}=first(from,step,volumes,.5,1)||{}
    // The line between the two can pass through a gap, such as between two legs.
    if(!zone){t=f.mech.chassis.radius*.5/step.length();zone=nearest(from.clone().addScaledVector(step,t),volumes).zone}
    battle.strike(f,{...spec,damage:spec.damage*(speed-spec.min)},{t,who:e.id,zone},from.addScaledVector(step,t),dir)
  }
}
