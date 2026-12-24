// Gun racks that a crane sets down in the arena. A rack holds one gun. Whoever takes it leaves the old
// gun behind, and the rack's loader lays that one in for the rival.
//   called   the siren sounds
//   falling  the rack comes down on its cables
//   ready    a mech can take the gun
//   leaving  the crane takes the rack away
import {Vector3} from 'three'
import {crane, gunNamed} from '../arsenal/index.js'
import {cast, gap, solid} from './shapes.js'
import {turned} from '../mech/drive.js'

export const RACK={called:6,falling:4,leaving:6,load:3,size:[3.4,2.2,5]}
const CLEAR=4.6          // metres from the middle of a rack to that of Kestrel. A mech that is still 1.4 m closer when it lands is hit
const CRUSH=60           // damage to a mech that a rack comes down on
const vector=(...v)=>new Vector3(...v)
const at3=({at:[x,z]},y=0)=>vector(x,y,z)
// Whether a mech stands where a rack touches it, however the rack is turned.
const meets=(r,{drive,mech})=>drive.pos.distanceTo(at3(r))<Math.hypot(RACK.size[0],RACK.size[2])/2+mech.chassis.radius

// Where the plate and the muzzle side of the gun in a rack are: in its cradle, or on the way to a hand.
// {at,yaw}: the coupling frame of the gun, as in src/arsenal/README.md.
export const CRADLE=[.75,3.1,-1.7]
export function berth(rack,taker){
  if(rack.pose)return {at:vector(...rack.pose.at),yaw:Math.atan2(rack.pose.dir[0],rack.pose.dir[2])}
  const home={at:turned(vector(...CRADLE),rack.yaw).add(at3(rack)),yaw:rack.yaw},s=taker?.swap
  if(!s?.dock||s.phase==='wake')return home
  const part=s.phase==='drop'?0:s.phase==='lock'?1:1-s.left/s.time,u=part*part*(3-2*part)
  const turn=Math.atan2(Math.sin(s.yaw-rack.yaw),Math.cos(s.yaw-rack.yaw))
  return {at:home.at.lerp(vector(...s.dock.at),u),yaw:rack.yaw+turn*u}
}

export const racks=battle=>{
  battle.racks=[]
  // Guns that belong to a mech and that a crane has carried off. Its crew keeps them.
  battle.store=[]
  battle.recall=f=>{const i=battle.store.indexOf(f.hand.own);return i<0?null:battle.store.splice(i,1)[0]}
  let count=0
  const mechs=battle.fighters.map(f=>f.mech)
  const say=(r,stage,extra)=>battle.emit('rack',{rack:r.id,weapon:r.gun?.id??null,stage,left:r.left,at:r.at,...extra})
  // A rack that is already there. {id?,at:[x,z],yaw?,gun:id,phase?,pose?,bare?}. A bare one is only a gun
  // that lies at `pose`: no stand, nothing to walk into.
  battle.rack=({id=++count,at,yaw=0,gun,phase='ready',pose=null,bare=!!pose})=>{
    const spec=gunNamed(gun,mechs)
    if(!spec)throw Error('A rack cannot hold '+gun+'. Known: '+[...Object.keys(crane),...mechs.flatMap(m=>Object.values(m.hands).flatMap(h=>Object.keys(h?.takes??{})))].join(', '))
    return {id,at:[...at],yaw,phase,left:RACK[phase]??0,gun:battle.forge(spec),spare:null,load:0,taker:null,pose,bare,solid:null}
  }
  // The crane brings a gun to a place {at,yaw?}. A rack that still stands there goes first. `siren` is the
  // time before it comes down, and `own` a gun from the store instead of a new one.
  battle.drop=(gun,pad)=>{
    const rack=battle.rack({at:pad.at,yaw:pad.yaw??0,gun,phase:'called'})
    for(const old of battle.racks)if(Math.hypot(old.at[0]-rack.at[0],old.at[1]-rack.at[1])<8)lift(old)
    if(pad.own)rack.gun=pad.own
    rack.left=pad.siren??rack.left;rack.news='siren';battle.racks.push(rack)
    return rack
  }
  const lift=r=>{
    if(r.phase==='leaving')return
    battle.store.push(...[r.gun,r.spare].filter(g=>g&&battle.owned(g)))
    // `from` is how much of the way down is still left. One that nobody has seen yet does not come at all.
    r.from=r.phase==='falling'?r.left/RACK.falling:0
    r.left=r.phase==='called'?0:RACK.leaving;r.phase='leaving';r.news='lift';clear(r)
  }
  battle.lift=lift
  const clear=r=>{battle.solids=battle.solids.filter(s=>s.rack!==r.id);for(const f of battle.fighters)f.over.delete(r.solid);r.solid=null}
  const land=r=>{
    r.phase='ready';r.left=0
    if(!r.bare){
      r.solid=Object.assign(solid({at:r.at,size:RACK.size,yaw:r.yaw}),{rack:r.id})
      // A new list, because the pilots keep the old one for every later fight.
      battle.solids=[...battle.solids,r.solid]
      for(const f of battle.fighters){
        // Whoever stands there slides off, as it would off a roof.
        if(meets(r,f))f.over.add(r.solid)
        if(f.drive.pos.distanceTo(at3(r))>=CLEAR-1.4+f.mech.chassis.radius-2.9||f.drive.altitude>RACK.size[1])continue
        if(f.alive)battle.damage(f,f,Object.values(f.zones).find(z=>z.vital).name,CRUSH,'rack',f.centre,vector(0,-1,0))
      }
    }
    say(r,'down')
  }
  // The gun in the rack as something to shoot at.
  const volume=r=>{
    const {at,yaw}=berth(r,battle.fighters[r.taker]),spec=gunNamed(r.gun.id,mechs),tip=[].concat(spec.muzzle.flat())[2]
    const point=(x,y,z)=>turned(vector(x,y,z),yaw).add(at)
    return {shape:'capsule',a:point(-.75,0,-1.2),b:point(-.75,0,Math.max(1,tip-.4)),r:.6}
  }
  const hurt=(r,amount,by)=>{
    r.gun.hp=Math.max(0,r.gun.hp-amount)
    if(r.gun.hp)return
    say(r,'broken',{by});r.gun.broken=true;r.gun=null
  }
  return {
    before(dt){
      for(const r of battle.racks){
        // Called between two ticks, so it is told in the next one.
        if(r.news){say(r,r.news);delete r.news}
        r.left=Math.max(0,r.left-dt)
        if(r.phase==='called'&&!r.left){r.phase='falling';r.left=RACK.falling;say(r,'lower')}
        else if(r.phase==='falling'){
          // Whoever stands below is pushed out of the way in the last second.
          if(r.left<1&&!r.bare)for(const f of battle.fighters){
            const away=f.drive.pos.clone().sub(at3(r))
            if(f.alive&&meets(r,f))f.drive.push.lerp(away.lengthSq()>1e-6?away.setLength(6):vector(6,0,0),.2)
          }
          if(!r.left)land(r)
        }else if(r.phase==='leaving'&&!r.left){r.phase='gone';say(r,'gone')}
        else if(r.phase==='ready'&&!r.gun&&r.spare&&r.taker===null){
          r.load+=dt
          if(r.load>=RACK.load){r.gun=r.spare;r.spare=null;r.load=0;say(r,'loaded')}
        }
      }
      battle.racks=battle.racks.filter(r=>r.phase!=='gone')
    },
    trace(hit,from,step,radius){
      for(const r of battle.racks){
        if(!r.gun||r.phase!=='ready')continue
        const t=cast(from,step,volume(r),radius,hit.t)
        if(t<hit.t)hit={t,who:null,zone:null,rack:r.id}
      }
      return hit
    },
    landed(f,spec,hit,at){
      for(const r of battle.racks){
        if(!r.gun||r.phase!=='ready')continue
        const amount=hit.rack===r.id?spec.damage:spec.splash?spec.damage*(1-gap(at,volume(r))/spec.splash):0
        if(amount>0)hurt(r,amount,f.id)
      }
    }
  }
}
