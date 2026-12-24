// Which guns the cranes bring into a match, and when. A pilot asks for one before the fight with
// `call:'craneBreach'` in its entry. The arena adds `loan`, the gun itself, because a pilot can also ask for one
// that it won from a mech. Both guns come down at once, one on each pad, for whoever gets there.
// Late in the match a single siege tube comes down, in the middle once the last round has cleared it.
import {crane} from '../arsenal/index.js'
import {plain} from '../arsenal/carry.js'
import {RACK} from '../combat/racks.js'
import {around} from './grounds.js'
import {clearance} from './paths.js'

// Seconds of fighting before the siren sounds. The gun can be taken ten seconds later. With rounds the
// clock starts again in each one, and the tube comes in the third.
export const WAVES={guns:[5,48],prize:70,last:8}
// What a mech's own crew would ask for: what its own guns cannot do.
export const WISH={kestrel:'craneCutter',thunderhead:'craneBreach',longreach:'craneBreach',stiletto:'craneCutter',broadside:'craneCutter'}
// A crane gun is soon empty. The crew then sets the mech's own gun down again within a few steps, unless it
// already lies within `near` metres. A mech that runs off has to come back for it, up to `lost` metres.
export const RETURN={siren:2,near:18,lost:45,steps:[11,15,20],room:6}
const PRIZE='craneSiege',TAU=Math.PI*2
export const wishOf=({call,loan,mech})=>loan||crane[call]?call:WISH[mech.id]??'craneBreach'

// Each mech of a match with its loadout on, able to carry the guns that will be there. In a duel that includes the rival's own.
export function outfit(entries){
  const mechs=entries.map(({mech,loadout})=>loadout&&mech.wear?mech.wear(loadout):mech)
  const own=entries.length===2?mechs.map(m=>plain(m.hand?.guns[m.hand.home])).filter(Boolean):[]
  const guns=[...entries.map(e=>crane[wishOf(e)]??e.loan),crane[PRIZE],...own]
  return mechs.map(mech=>mech.refit?.(guns)??mech)
}
// Pads that an arena without its own gets: off the line between the two corners of a duel.
const PADS=[1/3,5/6].map(a=>({at:around(a*TAU,40),yaw:a*TAU}))

export function supply(match){
  const {battle,entries,ground}=match,pads=ground.pads??PADS
  const wishes=entries.map(wishOf),flip=match.seed&1
  let round=null,done=new Set(),start=0
  const once=(key,due,act)=>{if(due&&!done.has(key)){done.add(key);act()}}
  const sent=new Map(),apart=([x,z],p)=>Math.hypot(x-p.x,z-p.z)
  // A clear place a few steps away, as far from the enemy as it gets.
  const beside=f=>{
    // In overtime the ring goes on closing until the gun is in the hand.
    const {pos}=f.drive,wide=match.ring-(match.phase==='overtime'?ground.radius/match.rules.closing*(RETURN.siren+RACK.falling+3):0),foes=battle.fighters.filter(e=>e.alive&&e.team!==f.team),others=battle.fighters.filter(e=>e!==f&&e.alive)
    for(const r of RETURN.steps){
      const spots=Array.from({length:16},(_,i)=>around(i*TAU/16,r)).map(([x,z])=>[pos.x+x,pos.z+z]).filter(([x,z])=>Math.hypot(x,z)<wide-RETURN.room-2
        &&battle.solids.every(s=>clearance(s,x,z)>RETURN.room)&&others.every(e=>apart([x,z],e.drive.pos)>9)&&battle.racks.every(k=>Math.hypot(k.at[0]-x,k.at[1]-z)>9))
      const far=at=>Math.min(...foes.map(e=>apart(at,e.drive.pos)))
      if(spots.length)return spots.reduce((a,b)=>far(b)>far(a)?b:a)
    }
  }
  const fetch=f=>{
    const {own}=f.hand
    // After a swap that was cut, its gun lies under a rack that still holds the other one. It stays there while the mech is near.
    const under=battle.racks.find(r=>r.phase==='ready'&&r.gun&&r.spare===own)
    if(under&&apart(under.at,f.drive.pos)>=RETURN.near){under.spare=null;battle.store.push(own)}
    const old=battle.racks.find(r=>r.phase==='ready'&&r.taker===null&&!r.bare&&r.gun===own)
    if(old?apart(old.at,f.drive.pos)<(old===sent.get(f.id)?RETURN.lost:RETURN.near):!battle.store.includes(own))return
    const at=beside(f)
    if(!at)return
    if(old)battle.lift(old)
    sent.set(f.id,battle.drop(own.id,{at,yaw:f.drive.yaw,siren:RETURN.siren,own:battle.recall(f)}))
  }
  return {
    wishes,
    // Once a tick while the fight runs.
    step(){
      for(const f of battle.fighters)if(f.alive&&f.hand?.own&&!f.swap&&!f.zones[f.mech.hand.zone].lost&&(!f.hand.gun||f.hand.gun.shots===0))fetch(f)
      const clock=match.fought??battle.time-match.rules.countdown,now=match.rounds>1?match.round:null
      if(now!==round){round=now;done=new Set();start=clock}
      const t=clock-start,last=now===3
      if(!last)WAVES.guns.forEach((at,k)=>{if(now===null||!k)once(k,t>=at,()=>pads.forEach((pad,i)=>battle.drop(wishes[(i+flip+k*pads.length)%wishes.length],pad)))})
      if(now===null||last)once('prize',t>=(last?WAVES.last:WAVES.prize),()=>battle.drop(PRIZE,last&&ground.prize||pads[flip]))
    }
  }
}
