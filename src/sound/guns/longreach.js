import {fall, ring, plate, knock, fade, shape, drive, high, band, pink, stack, blast, between, clip, level, weave, tape} from '../dsp.js'
import {cannon, climb, tick} from '../parts.js'

const {min}=Math
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.95,1.05),from,to}))

// The power stage: a real motor that runs up, because it is one that runs down played backwards, and mains hum that climbs with it.
const wind=(rnd,seconds,song)=>{
  const u=t=>min(1,t/seconds),motor=tape(clip('motor-spindown').reverse(),t=>.7+.9*u(t),seconds),mains=tape(weave(rnd,clip('electric-mains'),seconds*3,.4),t=>.6+2.5*u(t)**1.5,seconds)
  return shape(stack([[level(motor),0,.8],[level(mains),0,.55],[level(song),0,.4]],seconds),t=>.15+.85*u(t)**1.4)
}
// Magnets instead of powder. The slug tears the air open: a whip as big as a mast, which the stands throw back twice.
// After it only the rails ring and the sparks run out of them.
const whip=(rnd,{size,seconds,rate,boom,sky=0})=>drive(stack([
  [level(blast(rnd,{size:size*between(rnd,.9,1.1),crack:2.4,punch:.8,boom,seconds:1.4,push:3})),0,.8],[cut(rnd,'whip-crack',rate,.082),0,1],
  [high(cut(rnd,'whip-crack',rate*.8,.09),500),between(rnd,.15,.19),.22],[high(cut(rnd,'whip-crack',rate*.7,.09),400),between(rnd,.33,.4),.12],
  [fade(level(high(clip('electric-weld',{rate:between(rnd,.72,.88),from:.03}),700)),.3),.015,.35],[high(cut(rnd,'metal-anvil',.42),300),.004,.3],
  [level(ring(seconds,plate(rnd,{low:410,life:1.8,count:20,ratio:2.6,bright:.85,dull:.35}),knock(rnd,.95))),.001,.4],[fade(fall(.8,150,38,.06),.2,.002),0,.4],
  ...sky?[[fade(level(high(clip('thunder-near',{rate:between(rnd,1,1.2)}),90)),1),0,sky]]:[]],seconds),1.6)
// The breech after a shot: coolant blows through it, the metal ticks, the bolt goes back and home.
const breech=(rnd,{seconds,at,rate,steam})=>stack([
  [cut(rnd,'steam-burst',steam),.06,1],[fade(level(band(pink(rnd,seconds),900,.5)),seconds*.25,.1),.06,.3],[level(tick(rnd,seconds)),.3,.25],
  [cut(rnd,'gun-bolt',rate,.29,.5),at,.55],[cut(rnd,'metal-drop',rate*1.3),at+.09,.3],[cut(rnd,'gun-bolt',rate,.74,1),at+.45,.7],[cut(rnd,'metal-drop',rate*1.1),at+.56,.5]])

export const longreach={
  // Longreach 44. You hear it think, then the air splits.
  rail:{
    charge:{db:-9,takes:1,seconds:.6,make:(rnd,_,seconds=.6)=>wind(rnd,seconds,climb(rnd,seconds,{from:210,to:2300,strain:.5,buzz:.35}))},
    shot:{db:7,takes:3,make:rnd=>whip(rnd,{size:1.4,seconds:2.4,rate:.52,boom:.25})},
    after:{db:-17,takes:2,make:rnd=>breech(rnd,{seconds:2.2,at:1.1,rate:.6,steam:.75})}
  },
  overcharge:{
    charge:{db:-5,takes:1,seconds:1.4,make:(rnd,_,seconds=1.4)=>wind(rnd,seconds,stack([[climb(rnd,seconds,{from:130,to:3100,strain:.9,buzz:.6}),0,1],[climb(rnd,seconds,{from:44,to:120,strain:1}),0,.8]],seconds))},
    shot:{db:10,takes:2,make:rnd=>whip(rnd,{size:2.4,seconds:3.2,rate:.44,boom:.5,sky:.7})},
    after:{db:-13,takes:1,make:rnd=>breech(rnd,{seconds:3.2,at:1.6,rate:.45,steam:.5})}
  },
  wrist:{shot:{db:-12,takes:5,make:(rnd,k=0)=>stack([[level(cannon(rnd,{size:.6,crack:1.2,punch:.9,boom:.3,metal:.35,low:900,seconds:.24})),0,.7],[high(cut(rnd,'gun-chain',1.45,k%4*.1,k%4*.1+.1),250),0,.6]],.25)}}
}
