import {high, stack, between, scatter, clip, level} from '../dsp.js'
import {cannon, hit, report, tick} from '../parts.js'

const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.96,1.04),from,to}))

// Twelve a second for as long as it is held. Each one is short and thumps, so that the row stays a beat and does not
// run together like the rotary cannon. The belt rattles in between.
export const machinegun={
  machinegun:{
    shot:{db:-6.5,takes:7,make:(rnd,k=0)=>stack([
      [cannon(rnd,{size:.72,crack:.85,punch:1.35,boom:.35,metal:.18,low:240,seconds:.24,push:2.6}),0,.8],[report(rnd,'blast-machinegun',{rate:.72,time:.075,hold:.03}),0,.95],
      [hit(rnd,'gun-bolt',.95),between(rnd,.034,.042),.34],[cut(rnd,'gun-chain',.8,k%5*.1,k%5*.1+.08),.045,.42]],.34)},
    // Brass and links that land on the floor.
    after:{db:-23,takes:4,make:rnd=>stack([
      [scatter(rnd,.55,4,{make:()=>high(cut(rnd,'gun-shells',between(rnd,.62,.85),[0,.22,.395,.9][rnd()*4|0],1.1),420),when:i=>.05+i*.11,level:()=>between(rnd,.3,.8)}),0,.8],[tick(rnd,.8),.1,.5]],.95)}
  }
}
