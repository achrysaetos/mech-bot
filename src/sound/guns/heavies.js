import {crackle, fade, shape, low, high, stack, clip, level, between} from '../dsp.js'
import {clack, hit, slide, casing, cannon, report} from '../parts.js'

const {min,max}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))
const part=(name,rate,from=0,to)=>level(clip(name,{rate,from,to}))

// The two big guns that take whole shells: the heavy cannon and the shotgun.
export const heavies={
  // A naval gun on an arm. One blow that rolls away over the arena, and the barrel that slams against the end of its way back.
  pike:{
    shot:{db:3,takes:4,make:rnd=>stack([
      [cannon(rnd,{size:4.4,crack:1.5,punch:1.35,boom:1,metal:.22,low:210,seconds:1.4,push:2.8}),0,.75],
      [report(rnd,'blast-mortar',{rate:.8,time:.36,hold:.05}),0,.95],[report(rnd,'blast-field',{rate:.66,time:.95,hold:.06}),.004,.85],
      [hit(rnd,'metal-forge',.52),between(rnd,.05,.058),.42],[hit(rnd,'metal-drop',.6),.07,.2]],2.1)},
    // Times are those of `after` in src/mechs/kestrel/pike.js. The barrel runs out on its oil and stops, the case is torn loose
    // and flies, the next round falls into the tray, and the bolt slams it home. The case rings on the floor by then.
    after:{db:-8,takes:3,make:rnd=>stack([
      [slide(rnd,.5,{from:1100,to:520,rough:30}),.2,.42],[clack(rnd,{size:2.6,life:.12}),.7,.7],[part('gun-pump',.62,.36),.56,.4],
      [clack(rnd,{size:3,life:.1,hard:.5}),1.03,.85],[slide(rnd,.13,{from:900,to:2100}),1.28,.5],[clack(rnd,{size:4.2,life:.26,hard:.85}),1.4,1.25],
      [casing(rnd,2.7),between(rnd,1.32,1.44),.45]],3)}
  },
  // One barrel of a shotgun as big as a car. Its twin has a sound of its own.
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
  }
}
