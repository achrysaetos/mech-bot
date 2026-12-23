// What only the pilot hears: warnings, and the hull around him when it is hit.
import {white, brown, tone, fall, ring, plate, knock, fade, shape, drive, low, band, stack, between, scatter} from './dsp.js'
import {clack, arcs} from './parts.js'

const {min,exp,sin,PI}=Math
const note=(pitch,s,overtones=[1,.05,.3,.02,.1])=>shape(tone(s,pitch,overtones),t=>min(1,t/.003)*min(1,(s-t)/.02))
const notes=list=>stack(list.map(([at,pitch,s,level=1])=>[note(pitch,s),at,level]))

export const COCKPIT={
  // A missile has you. The mixer repeats it faster as it comes closer.
  lock:{db:-19,takes:1,make:()=>notes([[0,1480,.055],[.075,1480,.055]])},
  // Somebody is charging a big gun at you.
  threat:{db:-17,takes:1,make:()=>notes([[0,620,.1],[.12,830,.16]])},
  hot:{db:-18,takes:1,make:()=>notes([[0,740,.13],[.19,740,.13]])},
  // Too hot: guns locked.
  overheat:{db:-11,takes:1,make:()=>stack([0,.34,.68].map(at=>[drive(shape(tone(.26,t=>520-420*t,[1,.7,.5,.4,.3,.2]),t=>min(1,t/.005)*min(1,(.26-t)/.03)),2),at,1]))},
  cooled:{db:-19,takes:1,make:()=>notes([[0,660,.08],[.1,880,.08],[.2,1320,.15]])},
  // The core is nearly gone.
  core:{db:-15,takes:1,make:()=>stack([[drive(shape(tone(.42,392,[1,.6,.5,.35,.2]),t=>min(1,t/.01)*min(1,(.42-t)/.06)),1.8),0,1],[drive(shape(tone(.42,311,[1,.6,.5,.35,.2]),t=>min(1,t/.01)*min(1,(.42-t)/.06)),1.8),.46,1]])},
  // A part has gone.
  lost:{db:-15,takes:1,make:()=>notes([[0,988,.09],[.11,740,.09],[.22,494,.24]])},
  // The big gun is ready again.
  ready:{db:-22,takes:1,make:rnd=>stack([[clack(rnd,{size:.6,life:.04}),0,.8],[note(1760,.05),.03,.35]])},
  outside:{db:-15,takes:1,make:()=>notes([[0,294,.2],[.26,294,.2]])},
  toggle:{db:-20,takes:1,make:()=>notes([[0,880,.05],[.07,1175,.07]])},
  empty:{db:-16,takes:1,make:rnd=>stack([[clack(rnd,{size:.9}),0,1],[note(370,.16),.06,.4]])},
  // The hull around you takes the blow: low, close, and everything loose rattles.
  jolt:{db:-4,takes:3,make:rnd=>drive(stack([[fade(fall(.7,88,34,.04),.16),0,1.6],[ring(.7,plate(rnd,{low:92,life:.35,count:12,bright:.35}),knock(rnd,.2)),0,.8],[scatter(rnd,.7,20,{make:()=>clack(rnd,{size:between(rnd,.3,.8),life:.03}),when:()=>.03+.5*rnd()**1.4,level:()=>.3*rnd()}),0,.5]]),1.6)},
  // And the ringing in your ears after it.
  ears:{db:-24,takes:1,make:()=>shape(tone(2.6,3150,[1]),t=>min(1,t/.05)*exp(-t/.8))},
  spark:{db:-22,takes:3,make:rnd=>fade(arcs(rnd,between(rnd,.12,.4),140),.12)}
}
