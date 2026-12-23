import {stack} from '../dsp.js'
import {clack, slide, ram, casing, cannon, tube, climb} from '../parts.js'

export const thunderhead={
  // Thunderhead 60. The ground jumps, the barrel slides back over the shoulder, and somebody inside is loading.
  howitzer:{
    charge:{db:-9,takes:1,seconds:.6,make:(rnd,_,seconds=.6)=>stack([[climb(rnd,seconds,{from:120,to:330,strain:.8}),0,1],[ram(rnd,seconds,{pitch:62}),0,.7],[clack(rnd,{size:3,life:.2}),0,.9]],seconds)},
    shot:{db:8,takes:3,make:rnd=>cannon(rnd,{size:7,crack:1.1,punch:1.2,boom:1.7,metal:.4,low:120,seconds:3,push:2.8,far:[[.07,.25,2000],[.16,.2,1300],[.31,.14,800]]})},
    after:{db:-9,takes:2,make:rnd=>stack([[ram(rnd,.55,{pitch:58,hiss:.7}),.12,.7],[clack(rnd,{size:3.4,life:.25}),.72,1],[casing(rnd,4),.95,.6],[slide(rnd,.4,{from:500,to:900}),2.1,.5],[clack(rnd,{size:3,life:.2}),2.5,.8],[clack(rnd,{size:4,life:.3}),2.78,1.1]])}
  },
  autocannon:{shot:{db:-3,takes:5,make:rnd=>cannon(rnd,{size:1.35,crack:1,punch:1.15,boom:.7,metal:.5,low:260,seconds:.7,push:2.8})},after:{db:-20,takes:2,make:rnd=>stack([[casing(rnd,1.8),.12,.7],[clack(rnd,{size:1.8}),.2,.8]])}},
  hullgun:{shot:{db:-12,takes:5,make:rnd=>cannon(rnd,{size:.5,punch:1,boom:.3,metal:.5,low:620,seconds:.26})}},
  mortars:{shot:{db:-1,takes:4,make:rnd=>tube(rnd,{pitch:84})},after:{db:-17,takes:1,make:rnd=>stack([[ram(rnd,.8,{pitch:80}),.4,.5],[clack(rnd,{size:2.6,life:.2}),1.3,1]])}}
}
