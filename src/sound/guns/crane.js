import {tone, crackle, fade, shape, low, high, stack, clip, level, weave, tape, loop, between, scatter, glide} from '../dsp.js'
import {clack, hit, slide, ram, casing, cannon, report, tick} from '../parts.js'

const {exp,min,max,round}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))
const part=(name,rate,from=0,to)=>level(clip(name,{rate,from,to}))
// An arc as thick as a trunk that eats steel: sparks, a gas jet and the hum of the mains under it.
const arc=(rnd,s)=>stack([
  [level(weave(rnd,clip('electric-weld',{rate:.62}),s,.7)),0,.8],[level(weave(rnd,clip('electric-weld',{rate:.34}),s,.9)),0,.6],
  [level(high(weave(rnd,clip('steam-jet',{rate:.55}),s,.6),180)),0,.5],[tone(s,round(100*s)/s,[1,.8,.3,.5,.2,.3,.1,.2]),0,.16]],s)

// The three guns that the crane brings.
export const crane={
  // One barrel of a shotgun as big as a car. The two of them go off a twentieth of a second apart, each with a sound of its own.
  breach:{
    shot:{db:4,takes:4,make:rnd=>stack([
      [cannon(rnd,{size:4.6,crack:1.2,punch:1.4,boom:1,metal:.2,low:170,seconds:1.3,push:3}),0,.7],[report(rnd,'blast-shotgun',{rate:.46,time:.3,hold:.06}),0,1],
      [report(rnd,'blast-field',{rate:.62,time:.6,hold:.05}),.004,.6],[hit(rnd,'metal-forge',.5),.05,.3],
      // The balls leave as a swarm.
      [fade(high(low(crackle(rnd,.4,1500,2),6500),900),.09),.015,.3]],1.9)},
    // The latch springs, the barrels drop open, two cases fly out, two shells go in, and it slams shut. The cases hit the floor when they have fallen.
    after:{db:-7,takes:2,make:rnd=>stack([[clack(rnd,{size:2,life:.1}),.2,.6],[swell(part('metal-slide',.7,.1,.5),.4,.1,.1),.22,.35],[clack(rnd,{size:3.6,life:.22}),.43,.9],[part('gun-pump',.55,.36),.5,.4],
      [slide(rnd,.28,{from:500,to:900}),.77,.55],[clack(rnd,{size:2.6,life:.12}),1.03,.8],[part('metal-shed',.62,0,.8),1.29,.8],[clack(rnd,{size:4.4,life:.3}),1.29,1.2],
      [casing(rnd,3.4),between(rnd,1.6,1.7),.4],[casing(rnd,3),between(rnd,1.75,1.9),.35]],3.4)}
  },
  // A cutting torch for ships.
  cutter:{
    // Gas, a motor that spins the mirrors up, and an arc that tries to stand.
    charge:{db:-9,takes:2,seconds:.5,make:(rnd,_,s=.5)=>stack([[clack(rnd,{size:1.6}),0,.4],[swell(level(high(tape(clip('motor-servo',{from:.42}),t=>.18+.75*(t/s)**1.4,s),160)),s,.08,.02),0,.6],
      [swell(level(high(weave(rnd,clip('steam-jet',{rate:.8}),s,.3),500)),s,.35*s,.02),0,.45],
      [scatter(rnd,s,7,{make:()=>fade(part('electric-weld',.8,1.6*rnd()),.02),when:i=>s*(.15+.8*(i/7)**.7),level:()=>between(rnd,.3,1)}),0,.6]],s)},
    // It catches.
    shot:{db:-2,takes:3,make:rnd=>stack([[fade(part('whip-crack',.45),.1),0,.8],[level(shape(arc(rnd,.8),t=>exp(-t/.2))),0,1],[fade(part('fire-whoosh',1.3,.1),.18),0,.8],[hit(rnd,'metal-forge',.6),.01,.4]])},
    // The lens cools, the mirrors run down.
    after:{db:-13,takes:2,make:rnd=>stack([[fade(part('heat-sizzle',.7),.5,.02),0,.7],[level(shape(clip('motor-spindown',{rate:1.15}),t=>min(1,t/.05)*exp(-t/.6))),0,.5],[clack(rnd,{size:1.7}),.42,.5],[level(tick(rnd,2)),.5,.18]])}
  },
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
// The cutting beam while it stays on, going round for ever.
export const burn=rnd=>loop(arc(rnd,3.4),.4)
