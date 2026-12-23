import {white, fade, high, stack} from '../dsp.js'
import {clack, cannon, rail, climb, tick} from '../parts.js'

export const longreach={
  // Longreach 44. You hear it think, then the air splits.
  rail:{
    charge:{db:-9,takes:1,seconds:.6,make:(rnd,_,seconds=.6)=>climb(rnd,seconds,{from:210,to:2300,strain:.5,buzz:.35})},
    shot:{db:7,takes:3,make:rnd=>rail(rnd,{size:4,seconds:2.4})},
    after:{db:-17,takes:2,make:rnd=>stack([[fade(high(white(rnd,1.5),2600),.5,.05),.1,.5],[tick(rnd,2.2),.3,.8],[clack(rnd,{size:1.6,life:.2}),1.2,.7]])}
  },
  overcharge:{
    charge:{db:-5,takes:1,seconds:1.4,make:(rnd,_,seconds=1.4)=>stack([[climb(rnd,seconds,{from:130,to:3100,strain:.9,buzz:.6}),0,1],[climb(rnd,seconds,{from:44,to:120,strain:1}),0,.8]],seconds)},
    shot:{db:10,takes:2,make:rnd=>rail(rnd,{size:6.5,seconds:3.2,scream:7000})},
    after:{db:-13,takes:1,make:rnd=>stack([[fade(high(white(rnd,2.6),1900),.9,.1),.1,.6],[tick(rnd,3.4),.3,1],[clack(rnd,{size:2.2,life:.25}),1.7,.8]])}
  },
  wrist:{shot:{db:-12,takes:5,make:rnd=>cannon(rnd,{size:.6,crack:1.2,punch:.9,boom:.3,metal:.35,low:900,seconds:.24})}}
}
