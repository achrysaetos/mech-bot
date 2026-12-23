// Puts a loadout on the blueprint of a class. biped() calls it. Guide: README.md
import {equip, hang} from '../arsenal/carry.js'
import {ITEMS} from './index.js'
import {SLOTS, TRIGGERS} from './slots.js'
import {weigh, TONNE} from './loadout.js'

// `loadout` has been through tidy(). `guns` are other guns that the right hand may pick up in a fight,
// and `instead` one that it holds in place of its own.
export function outfit(given,loadout,guns=[],instead=null){
  const {armory:kit,...rest}=given,{slots}=kit,triggers={...TRIGGERS,...kit.triggers},{tonnes,pace}=weigh(given,loadout)
  const {walk=4.72,boost=17.6,mass=1,...chassis}=given.chassis??{},held=slots.left?.fixed?undefined:ITEMS[loadout.left]??null
  let spec=equip({...rest,gun:instead??ITEMS[loadout.right],left:held,guns:loadout.spare?[...guns.filter(g=>g.id!==loadout.spare),ITEMS[loadout.spare]]:guns,triggers,
    chassis:{...chassis,mass:tonnes/TONNE,walk:walk*pace,boost:boost*pace}})
  const items=[]
  for(const slot of SLOTS){
    const item=ITEMS[loadout[slot]]
    if(!item)continue
    items.push({id:item.id,slot,trigger:triggers[slot]??null,item})
    if(item.slot==='hand'||item.built)continue
    const {fits={},...place}=slots[slot],{side,...seat}={...place,...fits[item.id],...item.seats?.[given.id]}
    // `mounts` are launchers that the body has anyway, so nothing else is drawn.
    const {mounts}=seat,worn=mounts?{...item,parts:{},joints:{},muzzle:undefined}:item
    if(item.parts||item.weapon)spec=hang(spec,{...worn,side:side??item.side},mounts?{joint:'chest',at:[0,0,0],mounts}:seat,triggers[slot])
    if(item.outfit)spec=item.outfit(spec,{seat:side===undefined?seat:{...seat,side},item,loadout,mech:given})
  }
  return {...spec,armory:{...kit,mass,triggers},loadout,items}
}
