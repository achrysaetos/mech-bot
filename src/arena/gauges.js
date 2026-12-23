// What the display says about a piece of gear: its state, what is left in it, and what it is doing. No browser.
//   state  ready, load (not yet again), on (it works right now), empty, lost (shot off)
//   ready  0 to 1, how far it is on its way back, or how much is left of what is running
//   left   what can be counted, of `full`. Null for what never runs out
//   note   a few words, where the state alone does not say enough
const {max,min}=Math

// How long a wait was when it began, because gear only knows how much of it is left.
const waits=new WeakMap()
function share(s){
  if(!s.clock){waits.delete(s);return 1}
  const full=max(s.clock,waits.get(s)??0);waits.set(s,full)
  return 1-s.clock/full
}
// What an item says in its own way. The rest follows from the state that all gear has, see combat/support.js.
const OWN={
  // It stays switched on until the last round has left.
  interceptor:(f,s)=>s.left===0?{state:'empty',note:''}:s.on?{note:'Watching the sky'}:{},
  // The gun on it, and the hand that would get it now if that is not the right one.
  gunrack(f,s,battle){
    const gun=f.mech.weapons[f.mech.loadout.spare],hand=battle.draws?.(f)
    return !gun||s.left===0?{}:{note:gun.name+(hand==='L'?', left hand':'')}
  }
}
export function gear(f,s,battle){
  const {id,name,left,full,on,lost}=s,ready=share(s)
  const row={id,gear:s,name,full,left:full===null?null:left,wait:s.clock,ready,cost:0,note:'',state:lost?'lost':on?'on':left===0?'empty':s.clock?'load':'ready'}
  return lost?row:{...row,...OWN[id]?.(f,s,battle)}
}
