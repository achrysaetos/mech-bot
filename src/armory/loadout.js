// What a mech carries, as plain data: {right,left,shoulders,back,hip,armor}, each the id of an item, or null for
// nothing. `spare` is the gun on a gun rack. No browser and no models are needed here.
import {ITEMS} from './index.js'
import {SLOTS, TAKES} from './slots.js'

// Weight slows a mech down: its speed goes with (tonnes of its stock loadout / tonnes now) to this power.
export const LAG=.7
export const TONNE=40                  // chassis.mass 1 is this many tonnes

const {round}=Math
// Whether this class has a place for an item. What makes a class what it is stays where it is: that slot is `fixed`.
// A slot can be closed to single items with `without`.
export function fits({id,armory},slot,item){
  const place=armory.slots[slot]
  if(!place||!item||TAKES[slot]!==item.slot||place.without?.includes(item.id))return false
  return place.fixed?item.id===armory.stock[slot]:!item.built&&(!item.only||item.only.includes(id))
}
// Every item that a class can put into a slot.
export const choices=(mech,slot)=>Object.values(ITEMS).filter(i=>fits(mech,slot,i))
// The loadout that is meant: what is left out stays as the class has it, and what has no place on it is dropped. The
// right hand always holds a gun.
export function tidy(mech,loadout){
  const {stock}=mech.armory,wanted={...stock,...loadout},out={}
  for(const slot of SLOTS){
    const id=wanted[slot],bare=id===null&&slot!=='right'&&!mech.armory.slots[slot]?.fixed
    out[slot]=id&&fits(mech,slot,ITEMS[id])?id:bare?null:stock[slot]??null
  }
  if(out.back==='gunrack'){
    const gun=ITEMS[wanted.spare]
    out.spare=gun?.slot==='hand'&&!gun.built&&(!gun.only||gun.only.includes(mech.id))&&gun.id!==out.right?gun.id:null
  }
  return out
}
// Tonnes of everything it carries.
export const cargo=loadout=>Object.values(loadout).reduce((sum,id)=>sum+(ITEMS[id]?.mass??0),0)
// Its weight: {tonnes, base, limit, over, pace}. `base` is the weight in the stock loadout, and `pace` the factor on its speed.
export function weigh(mech,loadout){
  const own=tidy(mech,loadout),{stock,limit}=mech.armory,base=(mech.armory.mass??mech.chassis?.mass??1)*TONNE
  const tonnes=round((base-cargo(tidy(mech,stock))+cargo(own))*10)/10
  return {tonnes,base,limit,over:tonnes>limit+1e-6,pace:(base/tonnes)**LAG}
}
// A loadout as text, for tools and the address of the page: 'left:plasma,back:none'.
export const read=text=>Object.fromEntries((text||'').split(',').filter(Boolean).map(row=>{const [slot,item]=row.split(':');return [slot,item==='none'?null:item]}))
export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
