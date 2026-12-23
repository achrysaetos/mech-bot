// The gun wall with its hoist. Block-out: replaced by the finished one.
import {Group} from 'three'
import {WALL} from './plan.js'
import {cast, put, bar} from './kit.js'

export function gunWall(parent){
  put(parent,cast(f=>{bar(f,'deep',[0,-.9,.4],7.4,.2,.5)}),WALL.slots.map(({at})=>[at]))
  const slots=WALL.slots.map(({at})=>{const g=new Group();g.position.fromArray(at);g.rotation.y=-Math.PI/2;parent.add(g);return g})
  return {slots,
    // The hoist sets the gun of slot i into its place: 0 is up under the roof, 1 is seated.
    seat(i,t){slots[i].position.y=WALL.slots[i].at[1]+(1-t)*14},
    update(dt){},blocks:[]
  }
}
