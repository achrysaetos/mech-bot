import {fade, shape, low, high, stack, clip, level, weave, tape, between, glide} from '../dsp.js'
import {clack, hit, slide, ram, works, cannon, report} from '../parts.js'

const {exp,min,max}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))
const part=(name,rate,from=0,to)=>level(clip(name,{rate,from,to}))
const servo=(s,from,to)=>level(high(tape(clip('motor-servo',{from:.42}),t=>glide(from,to,(t/s)**1.2),s),110))

// The bazooka: a fat rocket out of a tube that is open at both ends. Its drum and its rammer are heard at the moments
// that the rules report, see STEPS in src/arsenal/siege.js.
export const bazooka={siege:{
  // The sight jumps up, the gyros of the rocket wind up, and the igniter bites.
  charge:{db:-7,takes:1,seconds:.5,make:(rnd,_,s=.5)=>stack([[clack(rnd,{size:1.8,life:.1}),.01,.7],[swell(servo(s,.2,.75),s,.12,.02),0,.6],[clack(rnd,{size:2.6,life:.12}),s*.42,.6],
    [swell(part('fire-whoosh',1.1,.1,.4),.24,.18,.02),max(0,s-.24),.6]],s)},
  // The blast, the tube that is thrown against its stops, and the rocket that tears away.
  shot:{db:8,takes:3,make:rnd=>{
    const s=3.4,roar=level(weave(rnd,clip('jet-launch',{rate:.6}),s,.9)),crack=level(weave(rnd,clip('jet-takeoff',{rate:.42}),s,.9))
    return stack([[cannon(rnd,{size:7,crack:1,punch:1.3,boom:1.5,metal:.25,low:95,seconds:2.2,push:2.8}),0,.75],[report(rnd,'blast-field',{rate:.46,time:.9,hold:.1}),0,.9],[hit(rnd,'metal-forge',.42),.1,.35],
      [shape(low(stack([[roar],[crack,0,.8]],s),t=>7000*exp(-t/.8)+350),t=>min(1,t/.06)*exp(-t/.8)),.02,1],[fade(part('fire-whoosh',.6,.1),.5),0,.6]],s)
  }},
  // The drum turns a third over its pawls and drops into its notch.
  turn:{db:-9,takes:2,make:rnd=>stack([[swell(servo(.7,.14,.4),.7,.08,.06),0,.6],[works(rnd,[.08,.2,.32,.44,.55].map(t=>[t,1.5,.5,.05]),.8),0,.6],[clack(rnd,{size:3.6,life:.2}),.66,1]],1.3)},
  // A chain drives the next rocket through the gap and up the tube.
  ram:{db:-9,takes:2,make:rnd=>stack([[clack(rnd,{size:2,life:.08}),0,.5],[ram(rnd,.95,{pitch:105,hiss:.4}),.04,.55],[slide(rnd,.9,{from:420,to:980}),.06,.6],[clack(rnd,{size:2.8,life:.14}),.98,.8]],1.4)},
  // The tube slams home and locks.
  home:{db:-3,takes:2,make:rnd=>stack([[clack(rnd,{size:5,life:.3}),0,1.2],[hit(rnd,'metal-forge',.5),.004,.5],[part('metal-shed',.6,0,.8),0,.5],[clack(rnd,{size:1.9,life:.1}),between(rnd,.16,.2),.6]],1.4)}
}}
