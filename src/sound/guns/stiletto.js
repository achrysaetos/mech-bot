import {} from '../dsp.js'
import {cannon, launch} from '../parts.js'

export const stiletto={
  // Stiletto 05. Small, dry and quick.
  smg:{shot:{db:-8,takes:6,make:rnd=>cannon(rnd,{size:.7,crack:1.15,punch:1,boom:.35,metal:.45,low:760,seconds:.26,push:2.6})}},
  micro:{shot:{db:-9,takes:5,make:rnd=>launch(rnd,{size:.55,seconds:.6,top:5200})}},
  swarm:{shot:{db:-10,takes:6,make:rnd=>launch(rnd,{size:.42,seconds:.5,top:6000})}}
}
