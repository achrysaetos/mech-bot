// The people in the stands, and the horns that speak to them. Interface: README.md
// Nothing here goes through the echo of the arena, so the horns bring their own.
import {RATE, clip, level, low, high, shape, stack, loop, between, scatter, silence, echo} from './dsp.js'

const {exp,sqrt,min,max,floor,round}=Math

// ---- People ----
// A recording, round and round from a random place. With one long seam you still hear single voices. Many short pieces turn into hiss.
function on(rnd,x,seconds){
  const y=loop(x,.6),out=silence(seconds)
  for(let i=0,k=floor(rnd()*y.length);i<out.length;i++){out[i]=y[k];if(++k===y.length)k=0}
  return out
}
// The same people from another moment and at another pitch are other people.
const people=(rnd,name,seconds,rates)=>stack(rates.map(r=>[on(rnd,clip(name,{rate:r*between(rnd,.98,1.02)}),seconds),0,1/sqrt(rates.length)]),seconds)
// Thousands of feet on steel decks, `many` steps a second.
function feet(rnd,seconds,many){
  const kit=[.7,.84,1,1.2].map(rate=>high(low(clip('metal-gate',{rate,to:.3}),480),75))
  return scatter(rnd,seconds,round(seconds*many),{make:()=>kit[floor(rnd()*4)],level:()=>between(rnd,.2,1)*(rnd()<.5?-1:1)})
}
// It starts here and there and catches. `rise` seconds until all of them are in, `hold` how long they keep it up.
function roar(rnd,{seconds:s,rise,hold,deep,bright,many}){
  const x=stack([[level(people(rnd,'crowd-roar',s,deep))],[level(people(rnd,'crowd-shout',s,bright)),0,.6],[level(feet(rnd,s,many)),0,.28]],s)
  return shape(x,t=>min(1,.08+.92*(t/rise)**1.5)*(t<hold?1:exp(-(t-hold)/((s-hold)*.33))))
}
// "Oh!": one gasp close by, and behind it the whole house, which takes longer to let go.
const gasp=rnd=>stack([[level(clip('crowd-gasp',{rate:between(rnd,.88,1.06)}))],[level(shape(people(rnd,'crowd-roar',2.3,[between(rnd,.9,1.08)]),t=>min(1,(t/.14)**1.5)*(t<.45?1:exp(-(t-.45)/.45)))),.1,.6]])

// ---- Horns ----
// The stands on the other side answer.
const far=(x,s)=>echo(x,[[.17,.3,2600],[.29,.24,2000],[.44,.17,1500],[.63,.11,1100],[.86,.07,800]],s)
// Horns as [recording, seconds, rate, level]. They keep the first moment of the recording, where the pitch climbs into place.
const blow=(name,s,rate,rise=.015,end=.12)=>level(shape(clip(name,{rate}).slice(0,round(s*RATE)),t=>min(1,t/rise)*min(1,max(0,(s-t)/end))))
const horns=all=>stack(all.map(([name,s,rate,by],i)=>[blow('horn-'+name,s,rate),i*.012,by]))

export const STANDS={
  // --- the stands ---
  murmur:{db:-20,loops:true,wide:true,make:rnd=>loop(people(rnd,'crowd-murmur',7,[.88,1.02]),1)},
  cheer:{db:-9,takes:2,wide:true,make:rnd=>roar(rnd,{seconds:4,rise:.5,hold:1.3,deep:[.9,1.04],bright:[.9],many:45})},
  roar:{db:-3,takes:1,wide:true,make:rnd=>roar(rnd,{seconds:8,rise:.7,hold:4,deep:[.8,.94],bright:[.88],many:110})},
  gasp:{db:-10,takes:2,wide:true,make:gasp},
  // --- the match ---
  count:{db:-9,takes:1,make:()=>far(blow('horn-war',.35,1.25,.01,.1),.9)},
  go:{db:-1,takes:1,make:()=>far(horns([['war',1.35,.8,1],['ship',1.3,1.02,.9]]),2.4)},
  bell:{db:-1,takes:1,make:()=>far(stack([.7,1.5].map((s,i)=>[horns([['ship',s,.7,1],['war',s,.6,1]]),i*.9])),3.4)},
  // The deepest and the longest: the ship and the warship together, an octave below themselves.
  finish:{db:0,takes:1,make:()=>far(horns([['ship',3.2,.55,1],['war',2.6,.5,.9],['war',2.2,.62,.5]]),4.4)},
  // A motor siren winds up, and a second one an interval below it.
  siren:{db:-11,takes:1,make:()=>far(stack([[blow('siren-motor',3.3,.6,.1,.5)],[blow('siren-motor',3.4,.45,.1,.5),0,.6]]),4.2)}
}
