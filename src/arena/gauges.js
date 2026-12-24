// What the display says about a piece of gear: its state, what is left in it, and what it is doing. No browser.
//   state  ready, load (not yet again), on (it works right now), empty, lost (shot off)
//   ready  0 to 1, how far it is on its way back, or how much is left of what is running
//   left   what can be counted, of `full`. Null for what never runs out
//   cost   the heat that a press makes
//   note   a few words, where the state alone does not say enough
import {LEAP} from '../armory/items/leapjets/rules.js'
import {KICK} from '../armory/items/sidejets/rules.js'

const {max,min}=Math

// How long a wait was when it began, because gear only knows how much of it is left.
const waits=new WeakMap()
function share(s){
  if(!s.clock){waits.delete(s);return 1}
  const full=max(s.clock,waits.get(s)??0);waits.set(s,full)
  return 1-s.clock/full
}
// Gear that makes heat does nothing for a mech that is too hot already.
const HOT=100,cold=f=>f.overheated?{state:'hot'}:{}
// What an item says in its own way. The rest follows from the state that all gear has, see combat/support.js.
const OWN={
  // It stays switched on until the last round has left.
  interceptor:(f,s)=>s.left===0?{state:'empty',note:''}:s.on?{note:'Watching the sky'}:{},
  // The same button throws them and sets off all that hold on to something.
  charges(f,s,battle){
    const mine=p=>p.who===f.id&&p.weapon===s.id&&!p.spent
    if(s.armed)return {state:'on',note:'Set off '+s.armed}
    return battle.shots.some(mine)||battle.fields.some(mine)?{state:s.left?'ready':'load',note:'Arming'}:{}
  },
  leapjets:f=>f.drive.cues['leap.leapjets']?{state:'on',note:'Press to drop'}:{cost:LEAP.heat,...cold(f)},
  sidejets:(f,s)=>({cost:KICK.heat,...!s.clock&&cold(f)}),
  // What is left of it is the room that is left for heat.
  overdrive:(f,s)=>s.on?{ready:max(0,1-f.heat/HOT),note:f.heat>HOT*.75?'About to overheat':'Running'}:s.left?cold(f):{note:'Burned out'},
  // Its picture shows the rounds in the drums, in the air and while they are filled again.
  drones:(f,s)=>!s.left?{state:'empty',note:'Shot down'}:s.on?{ready:s.load,note:s.back?'Coming home':'In the air'}:s.ready?{}:{state:'load',ready:s.load,wait:s.wait}
}
export function gear(f,s,battle){
  const {id,name,left,full,on,lost}=s,ready=share(s)
  const row={id,gear:s,name,full,left:full===null?null:left,wait:s.clock,ready,cost:0,note:'',state:lost?'lost':on?'on':left===0?'empty':s.clock?'load':'ready'}
  return lost?row:{...row,...OWN[id]?.(f,s,battle)}
}
