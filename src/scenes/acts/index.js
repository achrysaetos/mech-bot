import {INPUTS} from '../../armory/slots.js'
import {kestrel} from './kestrel.js'
import {thunderhead} from './thunderhead.js'
import {longreach} from './longreach.js'
import {broadside} from './broadside.js'
import {stiletto} from './stiletto.js'

const known={kestrel,thunderhead,longreach,broadside,stiletto}
// What each mech does in the big moments. A mech without an act of its own borrows Kestrel's.
//   *entrance(s,me,{short})   from out of sight to its corner, guns up
//   finish                    {range, needs, *aim(s,me,foe), *fire(s,me,foe,{watch})}, see finish.js. `needs` are the weapons it fires
//   *victory(s,me)            the pose behind the result
export const acts=id=>known[id]??kestrel

// The last shot of a mech that has lost the guns of its own act: whatever still fires. With nothing
// left it stands and watches, and the beaten one gives up by itself.
function* stand(s,me,foe){
  me.aim(foe)
  s.cut(...[1,-1].map(side=>({of:me.facing(foe),from:[[side*7,1.3,10.4],[side*6.2,1.6,9.6]],look:[[0,6.6,0],[0,7.2,0]],fov:[42,38],time:2,ease:'out',sees:[me]})))
  yield .8
}
// A gun that goes on for as long as its trigger is held: a beam, or a stream. finish.js lets go of it.
const pours=({burst,gap,cooldown,row,cut})=>burst>1&&(cooldown<=gap||!!(row&&cut))
const spare=slot=>({range:26,*aim(s,me,foe){yield* stand(s,me,foe)},*fire(s,me,foe,{watch}){
  me.pull(slot)
  if(Object.values(me.mech.weapons).some(w=>w.slot===slot&&me.armed(w.id)&&pours(w)))me.input[slot]=true
  yield ()=>me.heard('fire')
  yield .3
  watch()
}})
const empty={range:22,cold:true,aim:stand,*fire(s,me,foe,{watch}){watch();yield .9}}
export function lastAct(me){
  const own=acts(me.mech.id),slot=INPUTS.map(i=>i.id).find(slot=>me.armed(slot))
  return own.needs.every(id=>me.armed(id))?own:slot?spare(slot):empty
}
