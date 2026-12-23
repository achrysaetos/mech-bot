// The six berths: the service towers beside and behind each mech. Block-out: replaced by the finished ones.
import {BERTHS, beside} from './plan.js'
import {cast, put, bar} from './kit.js'

export function berths(parent){
  const tower=cast(f=>{for(const y of [4,8])bar(f,'deep',[0,y,0],2.6,.3,7)})
  const mesh=put(parent,tower,BERTHS.flatMap(b=>[-7.4,7.4].map(s=>[beside(b,s,0,-2),b.yaw])))
  return {
    // mood: 'off', 'idle', 'you' (this mech is being fitted: clamps and walkways away) or 'foe'
    set(i,mood){mesh.lit(i*2,mood==='off'?0:1)},
    update(dt){},blocks:[]
  }
}
