import {tone, fade, shape, low, high, stack, clip, level, weave, tape, loop, between, scatter, glide} from '../dsp.js'
import {clack, hit, ram, report, climb, arcs, bolt, tick} from '../parts.js'

const {exp,min,max,round}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))
const part=(name,rate,from=0,to)=>level(clip(name,{rate,from,to}))

export const energy={
  // The light makes no sound. What you hear is the machine that feeds it, and the air and steel that it burns.
  cutter:{
    // The doors swing off the crystal, the pump gets up to speed, and the petals snap open one side after the other.
    charge:{db:-10,takes:2,seconds:.35,make:(rnd,_,s=.35)=>stack([[clack(rnd,{size:1.5,life:.05}),0,.7],
      [swell(level(high(tape(clip('motor-servo',{from:.42}),t=>.3+.95*(t/s)**1.3,s),220)),s,.05,.015),0,.55],
      [swell(level(tone(s,t=>glide(420,1480,(t/s)**1.4),[1,.3,.22,.08])),s,.8*s,.012),0,.16],
      ...[.5,.6,.68,.75].map(k=>[clack(rnd,{size:between(rnd,.6,.9),life:.03}),k*s,.5])],s)},
    // It strikes like a lamp as big as a door.
    shot:{db:-4,takes:3,make:rnd=>stack([[fade(part('whip-crack',.72),.06),0,.7],[fade(level(high(arcs(rnd,.3,240),1500)),.05),0,.6],
      [fade(part('electric-weld',.9,1.2*rnd()),.12),0,.7],[fade(tone(.4,t=>95+150*exp(-t/.03),[1,.5,.2]),.07),0,.2]],.5)},
    // The pump runs down, the fins hiss and tick, and the petals fold in again.
    after:{db:-13,takes:2,make:rnd=>stack([[level(shape(clip('motor-spindown',{rate:1.5}),t=>min(1,t/.03)*exp(-t/.4))),0,.5],
      [fade(part('steam-vent',.95),.4,.03),.05,.6],[fade(part('heat-sizzle',.85),.35,.02),.02,.4],
      ...[.3,.36,.41].map(at=>[clack(rnd,{size:between(rnd,.7,1),life:.04}),at,.45]),[clack(rnd,{size:1.7,life:.07}),.56,.6],[level(tick(rnd,1.6)),.6,.16]],2.3)}
  },
  // A ball of burning gas between magnets. It is thrown, not shot, so there is no crack of powder.
  plasma:{
    // Everything the drum has saved goes into the ball. The coils groan under it, and small arcs snap across the mouth more and more often.
    charge:{db:-6,takes:2,seconds:.55,make:(rnd,_,s=.55)=>stack([[clack(rnd,{size:2.6,life:.1}),0,.6],
      [climb(rnd,s,{from:52,to:210,strain:.8}),0,1],[swell(level(low(weave(rnd,clip('electric-mains',{rate:.8}),s,.4),2400)),s,.9*s,.012),0,.7],
      [scatter(rnd,s,13,{make:()=>fade(level(high(arcs(rnd,.05,420),900)),.014),when:i=>s*(i/13)**.6,level:()=>between(rnd,.3,1)}),0,.5]],s)},
    // The magnets let go one after another, and the ball tears the air open on its way out.
    shot:{db:4,takes:3,make:rnd=>stack([
      [high(bolt(rnd,{pitch:between(rnd,420,480),seconds:1.1,weight:1.5}),75),0,1],[report(rnd,'blast-mortar',{rate:.62,time:.26,hold:.05}),0,.75],[report(rnd,'thunder-near',{rate:1.35,time:.45,hold:.03}),.015,.9],
      [fade(part('fire-whoosh',.62,.08),.4,.01),.02,1.1],[fade(part('electric-weld',.55,1.2*rnd()),.22),0,.5],[hit(rnd,'metal-forge',.45),.05,.5],[hit(rnd,'metal-gate',.6,.5),.09,.3]],1.8)},
    // The coils run back and the drum brings the next capacitor round until its lock falls in.
    after:{db:-9,takes:2,make:rnd=>stack([[fade(part('heat-sizzle',.55),.6,.02),.05,.45],[ram(rnd,.45,{pitch:70,hiss:.6}),.18,.55],[clack(rnd,{size:2.4,life:.1}),.6,.6],
      [swell(level(clip('tool-ratchet',{rate:.55,from:0,to:.35})),.5,.03,.08),.74,.5],[clack(rnd,{size:3.6,life:.2}),1.15,1]],2)}
  }
}
// The laser while it stays on, going round for ever: the pump at full speed, the mains under it, and air that crackles.
export const burn=rnd=>{
  const s=3.2,whole=f=>round(f*s)/s
  return loop(stack([
    [level(low(high(weave(rnd,clip('motor-servo',{rate:.62,from:.5}),s,.8),260),3800)),0,.55],
    [level(low(high(weave(rnd,clip('electric-mains',{rate:1.6}),s,.8),160),5200)),0,.13],[level(low(high(weave(rnd,clip('electric-weld',{rate:.66}),s,.6),500),7500)),0,1],
    [level(low(high(weave(rnd,clip('heat-sizzle',{rate:.62}),s,.5),700),6500)),0,.6],
    [tone(s,whole(100),[.5,.6,.3,.5,.2,.25]),0,.05],[tone(s,whole(1480),[1,.14]),0,.022],[tone(s,whole(1487),[1]),0,.018]],s),.4)
}
