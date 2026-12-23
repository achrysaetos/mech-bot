import {fade, shape, low, high, stack, clip, level, between} from '../dsp.js'
import {clack, hit, slide, ram, casing, cannon, tube, report} from '../parts.js'

const {min}=Math

export const thunderhead={
  // Thunderhead 60. The ground jumps, the barrel slides back over the shoulder, and somebody inside is loading.
  howitzer:{
    // The whole machine leans into it: a ram takes the load, and the frame groans louder and louder.
    charge:{db:-9,takes:2,seconds:.6,make:(rnd,_,seconds=.6)=>stack([
      [shape(ram(rnd,seconds,{pitch:between(rnd,58,68),hiss:.7}),t=>.35+.65*t/seconds),0,1],
      [shape(low(slide(rnd,seconds,{from:260,to:420,rough:40}),2600),t=>(t/seconds)**1.2),0,1.1],[clack(rnd,{size:3,life:.14}),0,.75]],seconds)},
    shot:{db:8,takes:3,make:rnd=>{
      const stop=between(rnd,.15,.19)
      return stack([
        [cannon(rnd,{size:7,crack:1.1,punch:1.2,boom:1.2,metal:.25,low:120,seconds:1.8,push:2.8}),0,.7],
        [report(rnd,'blast-mortar',{rate:.56,time:.5,hold:.1}),0,.85],[report(rnd,'blast-field',{rate:.5,time:1.1,hold:.1}),.01,.85],
        // The barrel comes back against its stop, and every chain on the hull jumps.
        [hit(rnd,'metal-gate',.62),stop,.4],[hit(rnd,'metal-forge',.42),stop,.4],[fade(level(clip('metal-chain',{rate:between(rnd,.55,.7)})),.35),stop+.05,.13]],3.2)
    }},
    // The breech swings open, the case goes over the side, the next shell slides home, the breech shuts.
    after:{db:-8,takes:2,make:rnd=>{
      const rate=between(rnd,.42,.46),part=(from,to)=>level(clip('gun-bolt',{from,to,rate}))
      return stack([[part(.1,.5),.06,.5],[ram(rnd,.6,{pitch:58,hiss:.8}),.1,.6],[clack(rnd,{size:3,life:.16}),.08+.239/rate,.8],[casing(rnd,4),.98,.6],
        [slide(rnd,.5,{from:420,to:800}),1.95,.6],[part(.54,1),2.02,.45],[clack(rnd,{size:2.6,life:.14}),2.42,.6],[clack(rnd,{size:4,life:.26}),2.02+.262/rate+.14,1.1]],3.3)
    }}
  },
  autocannon:{
    shot:{db:-3,takes:5,make:rnd=>stack([[cannon(rnd,{size:1.35,crack:1,punch:1.15,boom:.5,metal:.35,low:260,seconds:.5,push:2.8}),0,.75],[report(rnd,'blast-cannon',{rate:.88,time:.13}),0,.9],[hit(rnd,'gun-bolt',.8),between(rnd,.05,.065),.3]])},
    after:{db:-18,takes:2,make:rnd=>stack([[casing(rnd,1.6),.1,.6],[casing(rnd,1.9),between(rnd,.2,.26),.45],[clack(rnd,{size:2,life:.1}),.16,.9]])}
  },
  hullgun:{shot:{db:-12,takes:5,make:rnd=>stack([[cannon(rnd,{size:.5,punch:1,boom:.2,metal:.2,low:620,seconds:.16}),0,.45],[report(rnd,'blast-machinegun',{rate:.95,time:.05,hold:.03}),0,1],[hit(rnd,'gun-bolt',1.2),.035,.2]],.3)}},
  mortars:{
    shot:{db:-1,takes:4,make:rnd=>tube(rnd,{pitch:84})},
    after:{db:-15,takes:2,make:rnd=>stack([[ram(rnd,.85,{pitch:80}),.38,.6],[clack(rnd,{size:2.4,life:.12}),.36,.5],[clack(rnd,{size:3,life:.18}),1.24,1]])}
  }
}
