// The mortar and the flak gun.
//   falls    six bombs on their way down, heard at the spot that was marked. It ends when the first one lands
//   bursts   a flak shell in the air
import {fade, high, low, band, stack, shape, between, clip, level, white, tone, blast} from '../dsp.js'
import {clack, hit, ram, slide, cannon, report, tube} from '../parts.js'

const {min,max}=Math
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.96,1.04),from,to}))
export const FALL=1.1                   // seconds of falling before the first bomb lands
// Air torn by fins: a hiss that swells and sinks in pitch, over a thin whistle.
const falling=rnd=>{
  const s=FALL,near=t=>min(1,t/s)**2.2,pitch=between(rnd,1500,1750)
  return stack([
    [shape(band(white(rnd,s),t=>2600-1500*t/s,1.6),near),0,1],
    [shape(tone(s,t=>pitch*(1-.38*(t/s)**1.6),[1,.12]),t=>.5*near(t)*(.85+.15*Math.sin(t*61))),0,.34],
    [shape(low(white(rnd,s),420),t=>near(t)**1.5),0,.7]
  ],s)
}
export const shoulders={
  mortars:{
    // The charge fires in the pipe, and the pipe slams down into its jacket.
    shot:{db:0,takes:4,make:rnd=>stack([[tube(rnd,{pitch:78}),0,1],[hit(rnd,'metal-forge',.62),between(rnd,.04,.055),.42],[clack(rnd,{size:4.2,life:.16}),between(rnd,.05,.065),.6]],.9)},
    // The times are those of the reload in src/armory/items/mortars/handling.js, over nine seconds.
    after:{db:-13,takes:1,make:rnd=>stack([
      [ram(rnd,1,{pitch:74}),.55,.5],[clack(rnd,{size:5,life:.26}),1.52,1.1],[cut(rnd,'metal-bang',.7,0,.8),1.53,.4],
      ...Array.from({length:6},(_,i)=>[slide(rnd,.12,{from:500,to:900}),1.84+i*.145,.35]),...Array.from({length:6},(_,i)=>[clack(rnd,{size:2.4,life:.1}),1.95+i*.145,.6]),
      [clack(rnd,{size:4,life:.2}),2.9,.8],[ram(rnd,1.6,{pitch:62}),3.8,.55],
      ...Array.from({length:6},(_,i)=>[clack(rnd,{size:2.9,life:.14}),[5.4,5.85,6.23,6.6,6.98,7.42][i],.75])
    ],8.8)},
    falls:{db:-7,takes:2,make:falling}
  },
  flak:{
    // A long barrel and a light shell: a hard dry bark, and the barrel rings as it runs back.
    shot:{db:-3,takes:5,make:rnd=>stack([[cannon(rnd,{size:1.05,crack:1.35,punch:1.1,boom:.35,metal:.45,low:340,seconds:.42,push:2.8}),0,.8],[report(rnd,'blast-cannon',{rate:1.12,time:.1}),0,.85],[fade(cut(rnd,'metal-anvil',.75,0,.5),.12),between(rnd,.03,.045),.16],[hit(rnd,'gun-bolt',.9),between(rnd,.07,.085),.3]],.5)},
    after:{db:-17,takes:2,make:rnd=>stack([[cut(rnd,'tool-ratchet',.7,0,.5),.06,.5],[clack(rnd,{size:2.6,life:.12}),.34,.9],[fade(cut(rnd,'steam-burst',1.1),.16),.1,.3]],.7)},
    // A flat crack, and the splinters that whirr away from it.
    bursts:{db:-5,takes:5,make:rnd=>stack([[blast(rnd,{size:1.2,crack:1.5,punch:1.1,boom:.5,seconds:.45}),0,1],[report(rnd,'blast-field',{rate:1.25,time:.12}),0,.6],[high(fade(cut(rnd,'air-whizz',between(rnd,1.1,1.5),0,.4),.12),900),.02,.35]],.6)}
  }
}
