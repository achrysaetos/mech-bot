import {fade, high, stack, clip, level, between} from '../dsp.js'
import {clack, hit, bolt, report} from '../parts.js'

export const kestrel={
  guns:{
    shot:{db:-4,takes:4,make:rnd=>stack([[high(bolt(rnd,{pitch:1150,weight:1,seconds:.6}),70),0,.7],[report(rnd,'blast-cannon',{rate:between(rnd,1,1.15),time:.16}),0,.95],[hit(rnd,'metal-forge',1.1),.03,.35]])},
    after:{db:-22,takes:2,make:rnd=>stack([[hit(rnd,'gun-pump',.7),.02,.6],[fade(level(clip('steam-burst',{rate:between(rnd,.9,1.1)})),.16),.06,.45],[clack(rnd,{size:1.5}),between(rnd,.42,.5),.8]])}
  }
}
