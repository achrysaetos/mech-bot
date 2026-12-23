import {fade, high, stack, between, clip, level} from '../dsp.js'
import {cannon, launch} from '../parts.js'

const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.94,1.06),from,to}))
// A dart of a missile: it is gone before the pop is over.
const dart=(rnd,{size,seconds,top,rate})=>stack([[level(launch(rnd,{size,seconds,top})),0,.7],[fade(high(cut(rnd,'blast-field',rate,.022,1),160),.14),0,.7],[fade(cut(rnd,'rocket-woosh',rate,.3),.2,.02),.015,.6]],seconds)

export const stiletto={
  // Stiletto 05. Small, dry and quick.
  smg:{shot:{db:-8,takes:6,make:(rnd,k=0)=>stack([[level(cannon(rnd,{size:.7,crack:1.15,punch:1,boom:.35,metal:.45,low:760,seconds:.26,push:2.6})),0,.75],[high(cut(rnd,'gun-chain',1.25,k%4*.1,k%4*.1+.1),200),0,.65]],.27)}},
  micro:{shot:{db:-9,takes:5,make:rnd=>dart(rnd,{size:.55,seconds:.6,top:5200,rate:1.5})}},
  swarm:{shot:{db:-10,takes:6,make:rnd=>dart(rnd,{size:.42,seconds:.5,top:6000,rate:1.8})}}
}
