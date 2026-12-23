// Menus and the walk through the garage: a person's own feet, and small switches. Interface: README.md
import {white, fade, low, stack, between} from './dsp.js'
import {clack} from './parts.js'

export const UI={
  foot:{db:-24,takes:4,make:rnd=>stack([[fade(low(white(rnd,.12),between(rnd,900,1600)),.02),0,1]])},
  near:{db:-24,takes:1,make:rnd=>clack(rnd,{size:3,life:.2})},
  move:{db:-30,takes:2,make:rnd=>clack(rnd,{size:.4,life:.02})},
  pick:{db:-22,takes:1,make:rnd=>clack(rnd,{size:.9,life:.05})},
  back:{db:-25,takes:1,make:rnd=>clack(rnd,{size:.6,life:.04})}
}
