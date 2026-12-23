// Every gun that a right arm can hold: the three that the crane brings, and the home guns of the mechs.
import breach from './breach.js'
import cutter from './cutter.js'
import siege from './siege.js'

export const crane=Object.fromEntries([breach,cutter,siege].map(g=>[g.id,g]))
// {id:{id,name,family,shots,good,cost,home}}. home is the mech that a gun was built with, or null for a crane gun.
export const gunsOf=mechs=>Object.fromEntries([
  ...Object.values(crane).map(g=>[g,null]),...mechs.filter(m=>m.hand).map(m=>[m.hand.guns[m.hand.home],m.id])
].map(([{id,name,family,shots=null,good='',cost=''},home])=>[id,{id,name,family,shots,good,cost,home}]))
export const GUNS=gunsOf([])
export const gunNamed=(id,mechs=[])=>crane[id]||mechs.map(m=>m.hand?.guns[id]).find(Boolean)
// This mech with another gun in its hand from the start. A mech without a coupling stays as it is.
export function carrying(mech,id,mechs=[mech]){
  const gun=gunNamed(id,mechs)
  if(!gun)throw Error('There is no gun '+id+'. Known: '+Object.keys(gunsOf(mechs)).join(', '))
  return mech.refit?mech.refit([],{instead:gun}):mech
}
