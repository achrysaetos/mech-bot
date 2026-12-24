import {fade, shape, low, high, stack, clip, level, weave, tape, glide} from '../dsp.js'
import {clack, ram, cannon, report} from '../parts.js'

const {exp,min,max}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))
const part=(name,rate,from=0,to)=>level(clip(name,{rate,from,to}))

// One of the guns that the crane brings. The others are in energy.js and heavies.js.
export const crane={
  // A rocket as long as a truck, out of a tube that is open at both ends.
  siege:{
    // The lid falls back, the ram lifts the rocket into line, the gyros wind up, and the igniter bites.
    charge:{db:-7,takes:1,seconds:1.2,make:(rnd,_,s=1.2)=>stack([[clack(rnd,{size:3.4,life:.2}),.02,.8],[ram(rnd,s*.75,{pitch:70,hiss:.5}),.05,.7],[clack(rnd,{size:4,life:.2}),s*.62,.8],
      [swell(level(high(tape(clip('motor-servo',{from:.42}),t=>glide(.12,.62,(t/s)**1.2),s),110)),s,.25,.02),0,.5],[swell(part('fire-whoosh',1.1,.1,.4),.24,.18,.02),s-.24,.55]],s)},
    shot:{db:9,takes:2,make:rnd=>{
      const s=4.2,roar=level(weave(rnd,clip('jet-launch',{rate:.6}),s,.9)),crack=level(weave(rnd,clip('jet-takeoff',{rate:.42}),s,.9))
      return stack([[cannon(rnd,{size:8,crack:.8,punch:1.2,boom:1.6,metal:.2,low:90,seconds:2.4,push:2.8}),0,.7],[report(rnd,'blast-field',{rate:.44,time:1.1,hold:.12}),0,.9],
        [shape(low(stack([[roar],[crack,0,.8]],s),t=>7000*exp(-t/.9)+350),t=>min(1,t/.06)*exp(-t/1)),.02,1],[fade(part('fire-whoosh',.6,.1),.5),0,.6]],s)
    }}
  }
}
