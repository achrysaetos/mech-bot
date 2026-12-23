import {stack, between, clip, level, fade} from '../dsp.js'
import {cannon, casing, clack, hit, report, slide} from '../parts.js'

// Each shell is a blow of its own: the charge, the barrel that runs into its stop, and the drum that drops into the
// next notch. The three stay apart, so that four shots sound like a hammer and not like a stream.
export const autocannon={
  autocannon:{
    shot:{db:-1.5,takes:6,make:rnd=>{
      const stop=between(rnd,.032,.042),notch=between(rnd,.1,.115)
      return stack([
        [cannon(rnd,{size:2,crack:1.05,punch:1.35,boom:.6,metal:.3,low:210,seconds:.55,push:3}),0,.75],[report(rnd,'blast-cannon',{rate:.74,time:.15}),0,.95],
        [hit(rnd,'metal-forge',.95),stop,.3],[hit(rnd,'gun-bolt',.7),notch,.34],[clack(rnd,{size:2.2,life:.07}),notch,.3]],.8)
    }},
    // The last barrel slides home, the drum turns on by one, and four cases land.
    after:{db:-15,takes:3,make:rnd=>stack([
      [slide(rnd,.24,{from:520,to:300}),.06,.4],[clack(rnd,{size:2.8,life:.16}),between(rnd,.3,.34),1],[level(clip('gun-bolt',{from:.54,to:1,rate:.7})),.4,.35],
      [casing(rnd,2),between(rnd,.5,.56),.5],[fade(casing(rnd,2.4),.3),between(rnd,.68,.8),.4]],1.4)}
  }
}
