// What only the pilot hears: warnings, and the hull around him when it is hit. Interface: README.md
import {tone, fall, fade, shape, drive, low, high, band, stack, between, clip, level} from './dsp.js'
import {clack, arcs, hit} from './parts.js'

const {min,exp}=Math
// Everything that speaks comes out of a small, worn loudspeaker in a steel box.
const speaker=x=>drive(high(low(stack([[x],[band(x,1900,2.5),0,.7]]),4600),330),1.5)
const note=(pitch,s,overtones=[1,.35,.4,.12,.18])=>shape(tone(s,pitch,overtones),t=>min(1,t/.004)*min(1,(s-t)/.02))
const notes=(list,overtones)=>speaker(stack(list.map(([at,pitch,s,level=1])=>[note(pitch,s,overtones),at,level])))
// Two pitches in turn, `beats` times: what a tank uses when it really wants you to listen.
const warble=(a,b,s,beats)=>speaker(shape(tone(s,t=>t*beats/s*2%2<1?a:b,[1,.5,.45,.3,.25,.15]),t=>min(1,t/.005)*min(1,(s-t)/.03)))

export const COCKPIT={
  // A missile has you. The mixer repeats it faster as it comes closer.
  lock:{db:-19,takes:1,make:()=>notes([[0,1480,.055],[.075,1480,.055]])},
  // Somebody is charging a big gun at you.
  threat:{db:-17,takes:1,make:()=>notes([[0,620,.1],[.12,830,.16]])},
  hot:{db:-18,takes:1,make:()=>notes([[0,740,.13],[.19,740,.13]],[1,.6,.5,.3,.2])},
  // Too hot: guns locked.
  overheat:{db:-11,takes:1,make:()=>warble(560,420,1,3)},
  cooled:{db:-19,takes:1,make:rnd=>stack([[clack(rnd,{size:.9}),0,.7],[notes([[0,880,.3]],[1,.2,.3,.1]),.09,.45]])},
  // The core is nearly gone.
  core:{db:-15,takes:1,make:()=>warble(392,311,.88,1)},
  // A part has gone.
  lost:{db:-15,takes:1,make:()=>notes([[0,494,.22],[.3,392,.34]],[1,.7,.6,.4,.3,.2])},
  // A piece of its machinery is failing. Shorter and flatter than the alarm for one that has gone.
  fault:{db:-17,takes:1,make:()=>notes([[0,370,.14],[.2,370,.24]],[1,.7,.6,.4,.3,.2])},
  // The big gun is ready again.
  ready:{db:-21,takes:2,make:rnd=>stack([[fade(hit(rnd,'gun-bolt',1.05),.04),0,.9],[note(1760,.05),.05,.12]])},
  outside:{db:-15,takes:1,make:()=>notes([[0,294,.2],[.26,294,.2]])},
  toggle:{db:-20,takes:1,make:()=>notes([[0,880,.05],[.07,1175,.07]])},
  empty:{db:-15,takes:2,make:rnd=>stack([[clack(rnd,{size:.9}),0,1],[clack(rnd,{size:.7}),.13,.6],[notes([[0,370,.16]]),.22,.4]])},
  // The hull around you takes the blow: low, close, and everything loose rattles.
  jolt:{db:-4,takes:4,make:rnd=>drive(stack([
    [fade(fall(.6,120,44,.04),.13),0,.8],[fade(low(level(clip('metal-gate',{from:.3,to:1.5,rate:between(rnd,.42,.55)})),2600),.3,.001,.05),0,1],[fade(low(hit(rnd,'metal-drop',.4),3000),.15),0,.6],
    [fade(high(level(clip('metal-rattle',{rate:between(rnd,.85,1.15),from:between(rnd,0,.4)})),500),.16,.02),.04,.35]],1.1),1.3)},
  // And the ringing in your ears after it.
  ears:{db:-24,takes:1,make:()=>shape(tone(2.6,3150,[1]),t=>min(1,t/.05)*exp(-t/.8))},
  spark:{db:-22,takes:3,make:rnd=>fade(arcs(rnd,between(rnd,.12,.4),140),.12)}
}
