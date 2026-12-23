// Which guns the cranes bring into a match, and when. A pilot asks for one before the fight with
// `call:'breach'` in its entry. The arena adds `loan`, the gun itself, because a pilot can also ask for one
// that it won from a mech. Both guns come down at once, one on each pad, for whoever gets there.
// Late in the match a single siege tube comes down, in the middle once the last round has cleared it.
import {crane} from '../arsenal/index.js'
import {around} from './grounds.js'

// Seconds of fighting before the siren sounds. The gun can be taken ten seconds later. With rounds the
// clock starts again in each one, and the tube comes in the third.
export const WAVES={guns:[5,48],prize:70,last:8}
// What a mech's own crew would ask for: what its own guns cannot do.
export const WISH={kestrel:'cutter',thunderhead:'breach',longreach:'breach',stiletto:'cutter',broadside:'cutter'}
const PRIZE='siege',TAU=Math.PI*2
export const wishOf=({call,loan,mech})=>loan||crane[call]?call:WISH[mech.id]??'breach'

// Each mech of a match, able to carry the guns that will be there. In a duel that includes the rival's own.
export function outfit(entries){
  const own=entries.length===2?entries.map(e=>e.mech.hand?.guns[e.mech.hand.home]).filter(Boolean):[]
  const guns=[...entries.map(e=>crane[wishOf(e)]??e.loan),crane[PRIZE],...own]
  return entries.map(({mech})=>mech.refit?.(guns)??mech)
}
// Pads that an arena without its own gets: off the line between the two corners of a duel.
const PADS=[1/3,5/6].map(a=>({at:around(a*TAU,40),yaw:a*TAU}))

export function supply(match){
  const {battle,entries,ground}=match,pads=ground.pads??PADS
  const wishes=entries.map(wishOf),flip=match.seed&1
  let round=null,done=new Set(),start=0
  const once=(key,due,act)=>{if(due&&!done.has(key)){done.add(key);act()}}
  return {
    // Once a tick while the fight runs.
    step(){
      const clock=match.fought??battle.time-match.rules.countdown,now=match.rounds>1?match.round:null
      if(now!==round){round=now;done=new Set();start=clock}
      const t=clock-start,last=now===3
      if(!last)WAVES.guns.forEach((at,k)=>{if(now===null||!k)once(k,t>=at,()=>pads.forEach((pad,i)=>battle.drop(wishes[(i+flip+k*pads.length)%wishes.length],pad)))})
      if(now===null||last)once('prize',t>=(last?WAVES.last:WAVES.prize),()=>battle.drop(PRIZE,last&&ground.prize||pads[flip]))
    }
  }
}
