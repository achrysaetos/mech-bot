// Menus and the walk through the garage: a person's own feet, and small switches. Interface: README.md
import {tone, fade, shape, low, high, stack, clip, level, between} from './dsp.js'
import {clack, hit} from './parts.js'

const {min}=Math
// The six clicks in the recording of a ratchet are as good as switches.
const TEETH=[.012,.095,.215,.26,.335,.385]
const click=(rnd,k,rate)=>level(clip('tool-ratchet',{rate:rate*between(rnd,.97,1.03),from:TEETH[k],to:TEETH[k]+.04}))

export const UI={
  // A boot on concrete: heel, then the sole on dust.
  foot:{db:-25,takes:5,make:rnd=>{
    const from=between(rnd,0,1.7),grit=high(clip('stone-crush',{from,to:from+.22,rate:between(rnd,1.5,1.9)}),700)
    return stack([[fade(low(level(clip('machine-tread',{rate:between(rnd,1.9,2.3),to:.4})),1300),.025,.002),0,1],[fade(level(grit),.03,.004),.012,.16],[fade(level(grit),.05,.02),.085,.2]],.3)
  }},
  // A sleeping machine notices you: a relay, and a transformer that wakes behind its armour.
  near:{db:-23,takes:1,make:rnd=>stack([[low(level(clip('electric-lamp',{rate:.7})),3500),0,.8],[shape(tone(1.3,50,[1,.7,.4,.3,.1,.15]),t=>min(1,t/.25)*min(1,(1.3-t)/.8)),.06,.3]])},
  move:{db:-31,takes:3,make:(rnd,k)=>click(rnd,k,1.15)},
  pick:{db:-23,takes:2,make:rnd=>stack([[click(rnd,2,.8),0,.6],[fade(hit(rnd,'gun-bolt',1.35),.03),.03,.8]])},
  back:{db:-26,takes:2,make:rnd=>stack([[fade(hit(rnd,'gun-bolt',1.1),.025),0,.7],[click(rnd,4,.7),.05,.5]])}
}
