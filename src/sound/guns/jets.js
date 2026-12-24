// Leap jets, side thrusters and overdrive. Baked by bake.js as `jets.<name>`. Interface: ../README.md
import {brown, tone, fade, shape, drive, low, high, band, stack, tape, loop, blast, jet, between, glide, clip, level, weave} from '../dsp.js'
import {clack, report} from '../parts.js'
import {blow, one, piece, thud} from '../impacts.js'
const {exp,min,max,round}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))
const flame=(rnd,s,rate=.6)=>stack([[level(weave(rnd,clip('jet-launch',{rate}),s,.9)),0,1],[level(weave(rnd,clip('jet-takeoff',{rate:rate*.72}),s,.9)),0,.8],[level(jet(rnd,s,{top:2600,deep:60,rough:.9})),0,.35],[level(high(low(brown(rnd,s),130),38)),0,.3]],s)
export const JETS={
  leap:{db:3,takes:2,make:rnd=>{const s=2.2;return stack([[clack(rnd,{size:3.4,life:.18}),0,.5],[report(rnd,'blast-field',{rate:.55,time:.4,hold:.06}),.03,.9],[level(clip('fire-whoosh',{rate:.62*between(rnd,.95,1.05)})),.02,.8],[shape(level(low(flame(rnd,s),t=>600+8000*min(1,t/.12)*exp(-t/.8))),t=>min(1,t/.08)*exp(-max(0,t-.4)/.5)),.03,1]],s)}},
  roar:{db:-3,loops:true,make:rnd=>loop(drive(flame(rnd,4.5),1.4),.5)},
  touchdown:{db:6,takes:3,make:rnd=>drive(stack([[blow('metal-gate',.5*between(rnd,.94,1.06),{from:.28}),0,.8],[blow('metal-shed',.5*between(rnd,.94,1.06)),0,.9],[blow('stone-smash',between(rnd,.5,.6)),.005,.9],[one(rnd,'metal-drum',between(rnd,.36,.44)),.05,.6],[thud(2.4,150),0,.9],[piece(rnd,'stone-fall',1.6,between(rnd,.75,.95),{out:.8}),.08,.5]],2.2),1.6)},
  kick:{db:3,takes:3,make:rnd=>drive(stack([[blast(rnd,{size:2.2,crack:1.4,punch:1.2,boom:.6,seconds:.6,push:3}),0,.8],[fade(level(clip('rocket-woosh',{from:.12,rate:.5*between(rnd,.94,1.06)})),.3,.004,.08),0,1],[shape(level(flame(rnd,.9,.8)),t=>min(1,t/.012)*exp(-t/.2)),0,.9]],1),1.4)},
  brake:{db:-4,takes:2,make:rnd=>stack([[fade(level(clip('fire-whoosh',{from:.1,rate:1.05*between(rnd,.94,1.06)})),.2,.01,.05),0,.8],[shape(level(flame(rnd,.7,.95)),t=>min(1,t/.03)*exp(-t/.16)),0,.9]],.8)},
  spool:{db:-3,takes:1,make:rnd=>{const s=1.6,u=t=>min(1,t/1.1);return stack([[clack(rnd,{size:2.6,life:.14}),0,.6],[swell(level(high(tape(clip('motor-servo',{from:.42}),t=>glide(.12,.6,u(t)**1.3),s),110)),s,.2,.35),.03,.7],[swell(level(weave(rnd,clip('jet-idle'),s*1.6,.5).slice(0,round(s*44100))),s,.6,.4),.05,.6],[swell(level(tone(s,t=>glide(140,980,u(t)**1.2),[1,.4,.25,.12])),s,.4,.35),0,.12]],s+.05)}},
  whine:{db:-12,loops:true,make:rnd=>{const s=4.4;return loop(stack([[level(weave(rnd,band(clip('jet-idle',{rate:1.3}),2400,4),s,.6)),0,.7],[level(weave(rnd,clip('jet-idle',{rate:.9}),s,.7)),0,.8],[tone(s,round(220*4)/4,[1,.5,.4,.2]),0,.12]],s),.4)}},
  burnout:{db:-6,takes:1,make:rnd=>stack([[level(shape(clip('motor-spindown',{rate:.8}),t=>min(1,t/.05)*exp(-t/.9))),0,.9],[level(clip('steam-burst',{rate:.7})),.05,.6],[clack(rnd,{size:3,life:.2}),.9,.5]])}
}
