// How the two mechs of a duel come into the arena: the rival first, then yours, then a look at each
// other. Whoever has been seen before comes in shorter.
import {acts} from './acts/index.js'
import {flip} from './lens.js'

const seen=new Set()

export function* entrance(s){
  const {actors,battle,match,text,options}=s,you=match.player,order=you===0?[1,0]:[0,1]
  text.black(1)
  // They come from behind the wall, where no fight goes.
  battle.arena.radius=190
  for(const a of actors){a.show(false)}
  // The gates behind their corners, from 0 to 1. Both are shut when the fight begins.
  const gates=[0,0],gate=(i,open)=>s.place.gate?.(i,gates[i]=open)
  s.send('dark')
  try{
    yield .25
    for(const who of order){
      const me=actors[who],foe=actors[1-who],act=acts(me.mech.id),short=options.short??seen.has(me.mech.id)
      const {name,line}=options.entries[who]
      seen.add(me.mech.id)
      text.black(1);foe.show(false);me.show(true)
      const right=who!==order[0],card={title:me.mech.name,line:line??name??'',side:you<0?'':who===you?'you':'foe',right}
      // A shot that carries the name is written with room for it on the right.
      const cut=(...shots)=>s.cut(...shots.map(shot=>shot.named&&!right?flip(shot):shot)),door=me.corner(s.ground)
      yield* act.entrance({...s,cut,gate:open=>gate(door,open),name:()=>text.name(card),send:stage=>s.send(stage,me)},me,{short})
      text.name(null)
    }
    // Face to face: down from under the roof, to the place behind yours where the fight begins.
    const [far,near]=order.map(i=>actors[i]),was=[...gates]
    for(const a of actors){a.show(true);a.place(a.home)}
    near.aim(far);far.aim(near)
    s.cut({of:near.facing(far),from:[[13,34,-27],[2.6,13.6,-18]],look:[[0,2,70],[0,8,60]],fov:[50,45],time:1.7,ease:'soft',hand:.1,sees:[]})
    text.black(0)
    yield* s.during(1.7,k=>was.forEach((open,i)=>gate(i,open*(1-k))))
    s.send('end')
  }finally{gate(0,0);gate(1,0)}
}
