import {tone, fade, stack} from '../dsp.js'
import {clack, works, ram, cannon, bolt, launch} from '../parts.js'

const {exp}=Math

export const kestrel={
  // Kestrel 07. A tank gun with a rifle's manners: one clean crack, then the bolt.
  pike:{
    shot:{db:0,takes:4,make:rnd=>cannon(rnd,{size:2.6,crack:1.25,metal:.34,low:330,seconds:1.5,far:[[.052,.22,3800],[.097,.12,2200]]})},
    after:{db:-15,takes:2,make:rnd=>works(rnd,[[.16,1.5,.8],[.24,1.1,.5],[.44,1.3,.7],[.52,1.8,1,.12]],.95)}
  },
  guns:{shot:{db:-4,takes:4,make:rnd=>bolt(rnd,{pitch:1150,weight:1,seconds:.6})},after:{db:-24,takes:2,make:rnd=>stack([[fade(tone(.7,t=>1900*exp(-t/.5)+300,[1,.3]),.25),.05,.4],[clack(rnd,{size:.8}),.3,.5]])}},
  rack:{shot:{db:-4,takes:4,make:rnd=>launch(rnd,{size:1.1})},after:{db:-20,takes:1,make:rnd=>stack([[ram(rnd,.5,{pitch:140}),.7,.5],[clack(rnd,{size:1.4}),1.25,1]])}}
}
