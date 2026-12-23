// The sound of the page: one audio engine, one layer for the arena, one button. Interface: README.md
import {Bank} from './bank.js'
import {Mixer} from './mixer.js'
import {Score} from './score.js'
import {RATE} from './dsp.js'
import {panel} from './panel.js'
import {garage} from './garage.js'

const bank=new Bank(),taste=panel(volume=>{if(mixer)mixer.volume=volume}),waiting=[]
let context=null,mixer=null,score=null,wanted=false,resting=0

// Browsers let a page make a sound only after a click or a key. The first one opens it.
function open(){
  if(!context){
    context=new AudioContext({sampleRate:RATE,latencyHint:'interactive'});mixer=new Mixer(context,{stock:bank.stock,volume:taste.volume})
    for(const go of waiting.splice(0))go(mixer)
    context.onstatechange=()=>{if(context.state==='running')hall.wake()}
  }
  settle()
}
const heard=()=>(wanted||hall.open)&&!document.hidden
// The clock of the sound stands still with the fight. It goes on where it was.
function settle(){
  if(!context)return
  clearTimeout(resting)
  if(heard()){if(context.state!=='running')context.resume().catch(()=>{});mixer.fade(1)}
  else if(context.state==='running'){mixer.fade(0);resting=setTimeout(()=>context.suspend().catch(()=>{}),90)}
}
for(const type of ['pointerdown','pointerup','keydown','touchend'])addEventListener(type,open,{capture:true,passive:true})
document.addEventListener('visibilitychange',settle)
// The garage has no fight and no layers. It sends its own events through the window.
const hall=garage({bank,settle,mixer:()=>mixer,still(){score?.stop();mixer?.tempo(1)}})

export function sound({eye,ground,place}){
  let match=null
  const begin=m=>{score=new Score(m,eye,place);if(match)score.reset(match)}
  mixer?begin(mixer):waiting.push(begin)
  return {
    reset(next,cast){
      match=next
      bank.fill(cast.map(c=>c.fighter.mech),{radius:ground.wall?.r??ground.radius})
      score?.reset(match)
    },
    event(e){if(mixer?.live)score.event(e)},
    update(world,match,dt){if(mixer?.live)score.update(world,match,dt)},
    enable(on){wanted=on;settle()}
  }
}
// For tools and tests: play the same layer into another context, such as an OfflineAudioContext.
export const studio={bank,taste,get context(){return context},get mixer(){return mixer},get score(){return score},hall,
  into(other){context=other;mixer=new Mixer(other,{stock:bank.stock,volume:1});for(const go of waiting.splice(0))go(mixer);return mixer}}
if(new URLSearchParams(location.search).has('verify'))window.sound=studio
