import {white, crackle, fade, shape, low, high, stack, jet} from '../dsp.js'
import {clack, slide, casing, cannon, bolt, climb, tick} from '../parts.js'

const {exp,min}=Math

export const crane={
  // The three guns that the crane brings.
  breach:{
    shot:{db:6,takes:3,make:rnd=>{
      const one=()=>cannon(rnd,{size:4.4,crack:1.2,punch:1.5,boom:1.1,metal:.35,low:210,seconds:1.7,push:3.4})
      return stack([[one(),0,1],[one(),.034,.9],[fade(low(crackle(rnd,.5,1400,2),5200),.12),.02,.7]])
    }},
    after:{db:-9,takes:2,make:rnd=>stack([[clack(rnd,{size:2.8,life:.22}),.28,1],[casing(rnd,2.6),.62,.7],[casing(rnd,2.8),.7,.6],[slide(rnd,.26),1.05,.5],[clack(rnd,{size:2}),1.28,.7],[slide(rnd,.26),1.42,.5],[clack(rnd,{size:2}),1.64,.7],[clack(rnd,{size:3.2,life:.26}),1.95,1.2]])}
  },
  cutter:{
    charge:{db:-9,takes:1,seconds:.8,make:(rnd,_,seconds=.8)=>climb(rnd,seconds,{from:300,to:4200,strain:.3,buzz:.2})},
    shot:{db:-2,takes:2,make:rnd=>bolt(rnd,{pitch:3200,weight:1.4,seconds:.8})},
    after:{db:-11,takes:1,make:rnd=>stack([[fade(high(white(rnd,2),1700),.6,.08),0,1],[tick(rnd,2.4),.4,.8]])}
  },
  siege:{
    charge:{db:-6,takes:1,seconds:1,make:(rnd,_,seconds=1)=>stack([[climb(rnd,seconds,{from:240,to:1500,strain:.5}),0,1],[climb(rnd,seconds,{from:60,to:140,strain:1}),0,.8]],seconds)},
    shot:{db:11,takes:1,make:rnd=>stack([[cannon(rnd,{size:9,crack:.9,punch:1.3,boom:1.8,metal:.3,low:90,seconds:3.4,push:3}),0,1],[shape(jet(rnd,3,{top:2200,deep:40,rough:1}),t=>min(1,t/.05)*exp(-t/.9)),.03,.8]])}
  }
}
