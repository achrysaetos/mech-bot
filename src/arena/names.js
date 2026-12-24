// Parts and guns of a mech in the words of a sentence.
import {zoneName} from './readout.js'

const HANDS={L:'left ',R:'right '},capital=s=>s[0].toUpperCase()+s.slice(1)
// A gun without the hand it is on: 'Howitzer right' and 'Howitzer left' are both a howitzer.
export const plain=name=>name.replace(/ ?\b(left|right)\b ?/i,'').toLowerCase()
// Gear whose own name says what comes out of it.
const BOX={smoke:'Smoke launcher'}
// The rack stays on the mech when its drones are out.
const DRONES={drones:'Drone rack',drone0:'Left drone',drone1:'Right drone'}
// Two guns that take turns in one hand are not a pair.
const alike=(mech,gun)=>Object.values(mech.weapons).some(g=>g!==gun&&plain(g.name)===plain(gun.name)&&!(g.place&&g.place===gun.place))
// 'armR' is 'Right arm', what it wears goes by the name of the item, and a mount with one gun by the name of that gun.
// Only one of two guns alike has a side.
export function partName(mech,key){
  if(DRONES[key])return DRONES[key]
  if(/^brick/.test(key))return 'Reactive armor'
  const {weapons}=mech.zones[key],worn=mech.items.find(i=>i.id===key),gun=mech.weapons[weapons.length===1?weapons[0]:weapons.find(id=>id===key)]
  if(/^(core|head|arm|leg)/.test(key)||!gun)return worn?BOX[key]??worn.item.name:zoneName(key)
  return capital((alike(mech,gun)?HANDS[gun.place?.[0].toUpperCase()]??HANDS[key.at(-1)]??'':'')+plain(gun.name))
}
// A piece of the wrist guns is a wrist gun barrel.
export const single=name=>name.replace(/s$/,'')
// Whether a joint is this one or hangs on it.
const under=(mech,joint,top)=>{for(let j=joint;j;j=mech.joints[j].parent)if(j===top)return true;return false}
// One piece of machinery: 'right knee', 'left leg thruster', 'survey pike barrel', 'right howitzer mount'. A turret goes by
// the gun on it, and only one of two guns alike has a side.
export function workName(mech,id,name=mech.works[id].name){
  const w=mech.works[id],side=w.side??/\.([LR])(:|$)/.exec(w.turns??id)?.[1],guns=Object.values(mech.weapons)
  const gun=mech.weapons[id.split('.')[1]]??(w.kind==='motor'?guns.find(g=>g.mounts.some(m=>under(mech,mech.mounts[m].joint,w.turns)))??mech.weapons[mech.zones[w.zone].weapons[0]]:null)
  const worn=!gun&&mech.items.find(i=>i.id===w.zone)
  if(worn)return (HANDS[side]??'')+plain(worn.item.name)+' '+name
  if(!gun)return (HANDS[side]??'')+(w.kind==='thruster'&&/^leg/.test(w.zone)?'leg ':'')+name
  if(w.kind==='feed'&&gun.kind==='beam')name='power feed'
  // A launcher that turns more than one thing calls them by the names of their joints.
  const own=w.kind==='motor'&&/:([a-z]+)/.exec(w.turns)?.[1]
  if(own&&Object.values(mech.works).some(o=>o!==w&&o.kind==='motor'&&o.zone===w.zone&&(/\.([LR])(:|$)/.exec(o.turns)?.[1])===side))name=own
  return (side||alike(mech,gun)?HANDS[side??(w.at[0]>0?'L':'R')]:'')+(name?single(plain(gun.name))+' '+name:plain(gun.name))
}
export const are=name=>/s$/.test(name)?'are':'is'
// What a crew does to a part, as an order, while it goes on, and when it is done. `cause` is what is wrong with it, see crew.js.
export function repair(mech,{zone,cause:{work,side}}){
  const part=partName(mech,zone).toLowerCase(),name=work?workName(mech,work):part
  if(work)return {order:'Rebuild the '+name,doing:'rebuilding the '+name,done:`The ${name} ${are(name)==='are'?'work':'works'} again.`}
  if(side)return {order:'Weld new armour on the '+part,doing:'welding armour on the '+part,done:`The armour of the ${part} is whole again.`}
  return {order:'Patch the '+part,doing:'patching the '+part,done:`The ${part} ${are(part)} back in shape.`}
}
