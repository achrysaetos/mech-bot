// Flak does not have to hit. A fuse in the nose of each shell listens for steel within `weapon.fuse` metres, and the
// shell bursts at the point of its path that is closest: beside a mech, a shot or a drone in the air. The rest burst at
// the end of their range.
//   event `flak`   {who, weapon, shot, at, dir, met, shots:[{shot,who,at}], hurt:[id]}, where `met` says what set it off:
//                  'mech', 'shot', 'drone', 'hull' for a direct hit, 'cover' for a wall or the floor, or 'end'
// Whoever leaps while a burst catches it falls: the thrusters go out for a moment, and it is thrown down.
import {Vector3} from 'three'
import {cast, nearest} from '../../../combat/shapes.js'
import {catchable} from '../../../combat/family.js'
import {barrels} from '../shoulder/barrels.js'

const {min, max}=Math
export const REACH=6                   // metres that the splinters fly
export const SPLINTERS=8               // damage of a burst right on the hull, less with the distance
const ARMED=8                          // metres of flight before the fuse listens
const PARTS=3                          // the splinters of one burst strike the closest parts, this many
const OUT=.5,DROP=5                    // seconds without thrust, and m/s downwards, for a mech that is caught in the air
const THROWS=4                           // kN·s for each point of damage to such a mech. A full burst knocks it flat
const HIGH=1                           // metres above the floor that count as a leap
const flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3),v=new Vector3(),w=new Vector3()

export const rules=battle=>{
  if(!battle.fighters.some(f=>f.weapons.flak))return {}
  const bursts=[],run=barrels('flak',{back:.26})(battle)
  const open=(from,to)=>{v.copy(to).sub(from);return !battle.solids.some(s=>cast(from,v,s,0,1)<1)}
  // Whether something is closer now than it will be after this step. `by` is the way that it goes itself.
  const passes=(s,step,at,by=null)=>{
    const near=s.at.distanceTo(at)
    if(near>s.spec.fuse)return false
    w.copy(at).sub(s.at).sub(step);if(by)w.add(by)
    return w.length()>=near
  }
  // Whether the way ahead leads any closer to a mech, or into it. A shell must not go off at the tip of its gun.
  function closer(at,step,e,near){
    const far=2*e.reach/step.length()
    for(let k=1;k<=far;k+=k<3?1:2)if(nearest(v.copy(at).addScaledVector(step,k),e.volumes).near<near)return true
    return false
  }
  function heard(s,step,dt){
    const {team}=battle.fighters[s.who],{fuse}=s.spec
    for(const o of battle.shots)if(!o.spent&&!o.back&&catchable(o.spec)&&battle.fighters[o.who].team!==team&&passes(s,step,o.at,o.vel.clone().multiplyScalar(dt)))return 'shot'
    for(const d of battle.drones??[])if(d.team!==team&&passes(s,step,d.at,d.vel.clone().multiplyScalar(dt)))return 'drone'
    for(const e of battle.fighters){
      if(!e.alive||e.team===team||e.middle.distanceTo(s.at)>e.reach+fuse)continue
      const {near}=nearest(s.at,e.volumes)
      if(near<=fuse&&!closer(s.at,step,e,near)&&e.volumes.some(volume=>{const spot=nearest(s.at,[volume]);return spot.near<=fuse&&open(s.at,spot.at)}))return 'mech'
    }
    return null
  }
  function burst({s,at,dir,met}){
    const f=battle.fighters[s.who],{spec}=s,shots=[],hurt=[],source={shot:s.id}
    for(const o of battle.shots)if(!o.spent&&!o.back&&catchable(o.spec)&&battle.fighters[o.who].team!==f.team&&o.at.distanceTo(at)<REACH){
      o.spent=true;shots.push({shot:o.id,who:o.who,at:flat(o.at)})
    }
    const share=near=>max(0,1-near/REACH)
    // A drone in the air is a zone of its mech, and is struck on its own.
    const drones=(battle.drones??[]).filter(d=>d.team!==f.team),caught=drones.map(d=>[d,max(0,d.at.distanceTo(at)-d.r)]).filter(([d,near])=>near<REACH&&open(at,d.at))
    const hits=battle.fighters.flatMap(e=>{
      if(!e.alive||e.team===f.team||e.middle.distanceTo(at)>e.reach+REACH)return []
      const zones={}
      for(const volume of e.volumes){if(drones.some(d=>d.who===e.id&&d.zone===volume.zone))continue;const spot=nearest(at,[volume]);if(spot.near<(zones[spot.zone]?.near??REACH))zones[spot.zone]=spot}
      const struck=Object.values(zones).filter(spot=>open(at,spot.at)).sort((a,b)=>a.near-b.near).slice(0,PARTS)
      return struck.length?[{e,struck}]:[]
    })
    battle.emit('flak',{who:f.id,weapon:spec.id,...source,at:flat(at),dir:flat(dir),met,shots,hurt:hits.map(h=>h.e.id)})
    for(const {shot,at} of shots)battle.emit('fade',{shot,at})
    for(const {e,struck} of hits){
      const k=share(struck[0].near),air=e.drive.altitude>HIGH,splinters=air?{...spec,push:THROWS}:spec
      for(const {near,zone,at:spot} of struck)battle.damage(f,e,zone,SPLINTERS/PARTS*share(near),spec.id,spot,v.copy(spot).sub(at).normalize().clone(),source,splinters)
      if(!air||!k)continue
      if(!e.cough)battle.emit('swat',{who:e.id,by:f.id,at:flat(e.middle)})
      e.cough=max(e.cough??0,OUT);e.drive.vy=min(e.drive.vy,0)-DROP*k
    }
    for(const [d,near] of caught)battle.damage(f,battle.fighters[d.who],d.zone,(SPLINTERS+spec.damage)*share(near),spec.id,d.at.clone(),v.copy(d.at).sub(at).normalize().clone(),source,spec)
  }
  return {
    ...run,
    // A shell bursts a tick after it was set off, so that every other rule hears of the damage in the same tick.
    before(){for(const b of bursts.splice(0))burst(b)},
    flight(hit,s,step,dt){
      if(!hit||s.spec.id!=='flak'||s.spec.range-s.left<ARMED)return hit
      const met=hit.t<=1?null:s.left<=step.length()?'end':heard(s,step,dt)
      if(!met)return hit
      s.spent=true;bursts.push({s,at:s.at.clone(),dir:s.vel.clone().normalize(),met});battle.emit('fade',{shot:s.id,at:flat(s.at)})
      return null
    },
    // One that strikes something bursts there as well, a hand in front of it.
    landed(f,spec,hit,at,dir,{shot}){
      if(spec.id==='flak'&&shot)bursts.push({s:{id:shot,who:f.id,spec},at:at.clone().addScaledVector(dir,-.4),dir:dir.clone(),met:hit.who===null?'cover':'hull'})
    }
  }
}
