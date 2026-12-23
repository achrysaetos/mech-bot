// How the two mechs of a duel come into the arena: the rival first, then yours, then a look at each
// other. Whoever has been seen before comes in shorter.
import {acts} from './acts/index.js'

const seen=new Set()

export function* entrance(s){
  const {actors,match,text,options}=s,you=match.player,order=you===0?[1,0]:[0,1]
  text.black(1)
  for(const a of actors){a.show(false)}
  s.send('dark')
  yield .25
  for(const who of order){
    const me=actors[who],foe=actors[1-who],act=acts(me.mech.id),short=options.short??seen.has(me.mech.id)
    const {name,line}=options.entries[who]
    seen.add(me.mech.id)
    foe.show(false);me.show(true)
    const card={title:me.mech.name,line:line??name??'',side:you<0?'':who===you?'you':'foe',right:who!==order[0]}
    yield* act.entrance({...s,name:()=>text.name(card),send:stage=>s.send(stage,me)},me,{short})
    text.name(null)
  }
  // Face to face, over the shoulder of yours.
  const [far,near]=order.map(i=>actors[i])
  for(const a of actors){a.show(true);a.place(a.home)}
  near.aim(far);far.aim(near)
  const over=near.facing(far),side=near.size
  s.cut(
    {of:over,from:[[-5.2*side,7.6,-11],[-4.4*side,7.2,-9]],look:[[2,6.4,30],[1.2,6.4,30]],fov:[25,23],time:1.8,ease:'out',hand:.2},
    {of:over,from:[[-7,12,-15],[-6,11,-13]],look:[0,5,30],fov:28,time:1.8,ease:'out'}
  )
  yield 1.25
  s.send('end')
}
