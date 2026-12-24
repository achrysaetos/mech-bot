import {fade, shape, high, stack, clip, level, tape, between, glide} from '../dsp.js'
import {clack, hit, slide, works, casing, cannon, tube} from '../parts.js'

const {min,max}=Math
const swell=(x,s,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(s-t)/out)))

// The grenade launcher: a hollow cough from a short fat barrel, then the drum. What the drum and the shells do is heard at
// the moments that the rules report, see src/armory/items/grenades.
export const launcher={grenades:{
  shot:{db:1,takes:4,make:rnd=>stack([[tube(rnd,{pitch:74,seconds:1}),0,.9],[cannon(rnd,{size:2.6,crack:.5,punch:1.4,boom:.9,metal:.3,low:210,seconds:.7}),0,.55],
    // The barrel comes back into its yoke.
    [clack(rnd,{size:3,life:.12}),between(rnd,.05,.065),.5]],1.2)},
  // The empty case lands behind the mech.
  after:{db:-13,takes:3,make:rnd=>stack([[clack(rnd,{size:1.4,life:.06}),.44,.7],[casing(rnd,3),between(rnd,1.02,1.15),.8]],2.6)},
  // One chamber on: two pawls, and the bolt drops into its notch.
  turn:{db:-9,takes:3,make:rnd=>stack([[swell(level(high(tape(clip('motor-servo',{from:.42}),t=>glide(.3,.55,t/.26),.27),120)),.27,.03,.05),0,.45],
    [works(rnd,[[.06,1.4,.5,.05],[.15,1.7,.6,.05]],.5),0,.7],[clack(rnd,{size:3.2,life:.16}),between(rnd,.25,.27),1]],.8)},
  ram:{db:-12,takes:2,make:rnd=>stack([[slide(rnd,.2,{from:700,to:1500}),0,.6],[clack(rnd,{size:2.3,life:.12}),.19,1]],.6)},
  // Forty kilos of steel on concrete.
  bounce:{db:-5,takes:4,make:rnd=>stack([[clack(rnd,{size:between(rnd,2,2.8),life:.12}),0,1],[fade(hit(rnd,'metal-drop',between(rnd,.75,.95)),.22),.002,.8],[hit(rnd,'metal-forge',.7),0,.3]],.7)}
}}
