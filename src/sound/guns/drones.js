import {pink, tone, fade, shape, drive, low, high, band, stack, loop, between, clip, level, weave, tape} from '../dsp.js'
import {clack, ram, works, cannon} from '../parts.js'

const {min,max}=Math
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.95,1.05),from,to}))
const swell=(x,seconds,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(seconds-t)/out)))
// Links that run through a feed. The recording has four.
const belt=(rnd,from,many,pace)=>Array.from({length:many},(_,i)=>[cut(rnd,'gun-chain',1.2,i%4*.1,i%4*.1+.09),from+i*pace,between(rnd,.5,.8)])

export const drones={
  // The attack drones. Between a machine gun and a rifle: one hard knock for each round, far enough apart to count.
  drones:{
    shot:{db:-5,takes:6,make:(rnd,k=0)=>stack([[level(cannon(rnd,{size:.85,crack:1.2,punch:1.1,boom:.35,metal:.35,low:520,seconds:.3,push:2.6})),0,.9],[cut(rnd,'gun-chain',1.15,k%4*.1,k%4*.1+.1),.008,.45]],.32)},
    // Two ducted fans and the small turbine that turns them. It goes round, and score.js bends its speed.
    fan:{db:-10,loops:true,make:rnd=>{
      const s=3.4,air=weave(rnd,high(clip('air-fan',{rate:1.5}),180),s,.6),whine=weave(rnd,band(clip('jet-idle',{rate:1.5}),3100,3),s,.6),pass=tone(s,118,[1,.7,.5,.32,.22,.14,.1]),other=tone(s,123,[1,.7,.45,.3,.2,.12])
      return loop(stack([[level(air),0,.9],[drive(stack([[pass,0,.5],[other,0,.5]]),1.6),0,.34],[level(whine),0,.24],[level(low(pink(rnd,s),900)),0,.2]],s),.4)
    }},
    // The rail throws it off: a valve, the sled, and its stop.
    throw:{db:-6,takes:2,make:rnd=>stack([[clack(rnd,{size:1.2}),0,.4],[cut(rnd,'steam-burst',1.05,0,.8),.02,.7],[swell(cut(rnd,'metal-slide',1.5,.55,.95),.26,.03,.05),.03,.6],[cut(rnd,'metal-drop',.7),.2,1],[fade(high(cut(rnd,'metal-shed',.9,0,.6),110),.2),.2,.55]],1)},
    // It stops in the air to take aim, and the drum turns the first round in.
    aim:{db:-15,takes:2,make:rnd=>stack([[swell(level(low(high(clip('motor-servo',{rate:between(rnd,.46,.52),from:.13,to:.42}),250),4200)),.32,.02,.04),0,.6],[clack(rnd,{size:1.1}),.3,1]],.6)},
    // The trunnions drop into the forks and two hooks go over them. Then the sled takes it down.
    catch:{db:-7,takes:2,make:rnd=>stack([[cut(rnd,'metal-drop',.62),0,1],[high(cut(rnd,'metal-shed',.8,0,.5),110),.01,.4],[clack(rnd,{size:1.5}),.13,.6],[clack(rnd,{size:1.5}),.17,.5],[ram(rnd,.5,{pitch:120}),.2,.25],[clack(rnd,{size:2}),.68,.5]],1.1)},
    // Sixty rounds go into the drum, link by link.
    load:{db:-17,takes:2,make:rnd=>stack([[clack(rnd,{size:1.3}),0,.5],...belt(rnd,.25,26,.075),[swell(level(tape(clip('motor-servo',{from:.42}),()=>.42,2.1)),2.1,.1,.2),.2,.3]],2.7)},
    loaded:{db:-13,takes:1,make:rnd=>works(rnd,[[0,1.4,.8],[.12,1.9,1,.12]],.7)}
  }
}
