import {tone, white, fall, fade, high, stack, clip, level, between} from '../dsp.js'
import {clack, hit, ram, cannon, bolt, launch, report} from '../parts.js'

const {exp}=Math

export const kestrel={
  // Kestrel 07. A tank gun with a rifle's manners: one clean crack, a short honest echo, then the bolt.
  pike:{
    shot:{db:0,takes:4,make:rnd=>stack([
      [cannon(rnd,{size:2.6,crack:1.3,boom:.6,metal:.2,low:330,seconds:.8}),0,.62],
      [report(rnd,'blast-mortar',{rate:1.05,time:.3}),0,.85],[report(rnd,'blast-field',{rate:.92,time:.6,hold:.03}),.004,.9],
      // The barrel runs back and stops.
      [hit(rnd,'metal-forge',.8),between(rnd,.045,.06),.3],[hit(rnd,'gun-bolt',.8),between(rnd,.09,.12),.16]])},
    // The bolt comes back, a round goes in, the bolt locks. All of it before the next shot can go.
    after:{db:-13,takes:2,make:rnd=>{
      const rate=between(rnd,.76,.84),part=(from,to)=>level(clip('gun-bolt',{from,to,rate}))
      return stack([[part(.1,.47),.1,.75],[clack(rnd,{size:1.7,life:.07}),.1+.235/rate,.6],[part(.54,1),.4,.8],[clack(rnd,{size:2.4,life:.1}),.4+.258/rate,.9]])
    }}
  },
  guns:{
    shot:{db:-4,takes:4,make:rnd=>stack([[high(bolt(rnd,{pitch:1150,weight:1,seconds:.6}),70),0,.7],[report(rnd,'blast-cannon',{rate:between(rnd,1,1.15),time:.16}),0,.95],[hit(rnd,'metal-forge',1.1),.03,.35]])},
    after:{db:-22,takes:2,make:rnd=>stack([[hit(rnd,'gun-pump',.7),.02,.6],[fade(level(clip('steam-burst',{rate:between(rnd,.9,1.1)})),.16),.06,.45],[clack(rnd,{size:1.5}),between(rnd,.42,.5),.8]])}
  },
  rack:{
    shot:{db:-4,takes:4,make:rnd=>launch(rnd,{size:1.1})},
    after:{db:-18,takes:2,make:rnd=>stack([[ram(rnd,.55,{pitch:140}),.68,.55],[clack(rnd,{size:2.1,life:.12}),1.22,1]])}
  }
}
