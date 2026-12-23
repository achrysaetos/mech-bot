import {tone, fade, stack, between, scatter} from '../dsp.js'
import {clack, ram, casing, cannon, launch, climb} from '../parts.js'

const {exp}=Math

export const broadside={
  // Broadside 12. Ten rounds that run into one long tear, over a motor that has to spin up first.
  rotary:{
    charge:{db:-12,takes:1,seconds:.3,make:(rnd,_,seconds=.3)=>stack([[climb(rnd,seconds,{from:90,to:520,strain:.6}),0,1],[clack(rnd,{size:1.6}),0,.7]],seconds)},
    shot:{db:-6,takes:6,make:rnd=>cannon(rnd,{size:.95,crack:.9,punch:1.25,boom:.45,metal:.3,low:420,seconds:.34,push:3})},
    after:{db:-15,takes:2,make:rnd=>stack([[fade(tone(.9,t=>500*exp(-t/.4)+60,[1,.6,.4,.3]),.3),0,.4],[scatter(rnd,.8,14,{make:()=>casing(rnd,.8),when:i=>i*.045,level:()=>between(rnd,.2,.6)}),.05,.5]])}
  },
  rockets:{shot:{db:-4,takes:5,make:rnd=>launch(rnd,{size:1.3,top:3000})},after:{db:-20,takes:1,make:rnd=>stack([[ram(rnd,.6,{pitch:110}),.5,.5],[clack(rnd,{size:2}),1.2,1]])}},
  ripple:{charge:{db:-11,takes:1,seconds:.5,make:(rnd,_,seconds=.5)=>stack([[ram(rnd,seconds,{pitch:100}),0,.8],[clack(rnd,{size:2.4,life:.2}),seconds-.16,1]],seconds)},shot:{db:-3,takes:5,make:rnd=>launch(rnd,{size:1.5,top:2800})}}
}
