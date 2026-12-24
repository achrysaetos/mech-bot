// Every gun that a mech can take into its hand in a fight: the three that the crane brings, and the guns of the mechs.
import breach from './breach.js'
import cutter from './cutter.js'
import siege from './siege.js'
import {inRight, plain} from './carry.js'

export const crane=Object.fromEntries([breach,cutter,siege].map(g=>[g.id,g]))
// {id:{id,name,family,shots,text,good,cost,home}}. home is the mech that a gun was built with, or null for a crane gun.
export const gunsOf=mechs=>Object.fromEntries([
  ...Object.values(crane).map(g=>[g,null]),...mechs.filter(m=>m.hands.R).map(m=>[m.hands.R.guns[m.hands.R.home],m.id])
].map(([{id,name,family,shots=null,text='',good='',cost=''},home])=>[id,{id,name,family,shots,text,good,cost,home}]))
export const GUNS=gunsOf([])
// The gun with this id, whichever hand it is in: 'craneBreach' and 'craneBreachL' are the same one. Undefined for any other id, or none.
export const gunNamed=(id='',mechs=[])=>{const name=inRight(id);return crane[name]||mechs.flatMap(m=>Object.values(m.hands)).map(h=>plain(h?.guns[h.takes[name]])).find(Boolean)}
// This mech with another gun in its hand from the start. A mech without a coupling stays as it is.
export function carrying(mech,id,mechs=[mech]){
  const gun=gunNamed(id,mechs)
  if(!gun)throw Error('There is no gun '+id+'. Known: '+Object.keys(gunsOf(mechs)).join(', '))
  return mech.refit?mech.refit([],{instead:gun}):mech
}
