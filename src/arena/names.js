// Parts and guns of a mech in the words of a sentence.
import {zoneName} from './readout.js'

const HANDS={L:'left ',R:'right '},capital=s=>s[0].toUpperCase()+s.slice(1)
// A gun without the hand it is on: 'Howitzer right' and 'Howitzer left' are both a howitzer.
export const plain=name=>name.replace(/ ?\b(left|right)\b ?/i,'').toLowerCase()
// 'armR' is 'Right arm', and a mount with one gun goes by the name of that gun.
export function partName(mech,key){
  const {weapons}=mech.zones[key]
  return /^(core|head|arm|leg)/.test(key)||weapons.length!==1?zoneName(key):capital((HANDS[key.at(-1)]||'')+plain(mech.weapons[weapons[0]].name))
}
// One piece of machinery: 'right knee', 'left leg thruster', 'survey pike barrel', 'right howitzer turret drive'.
export function workName(mech,id){
  const w=mech.works[id],under=n=>!!n&&(n===w.turns||under(mech.joints[n].parent))
  const gun=mech.weapons[w.weapons?.[0]]??(w.turns&&Object.values(mech.weapons).find(g=>g.mounts.some(m=>under(mech.mounts[m].joint))))
  const side=HANDS[w.side??/[LR]$/.exec(id)?.[0]]??''
  return side+(gun?plain(gun.name)+' ':/^leg/.test(w.zone)&&w.kind==='thruster'?'leg ':'')+w.name
}
const are=name=>/s$/.test(name)?'are':'is'
// What a crew does to a part, as an order, while it goes on, and when it is done. `cause` is what is wrong with it, see crew.js.
export function repair(mech,{zone,cause:{work,side}}){
  const part=partName(mech,zone).toLowerCase(),name=work?workName(mech,work):part
  if(work)return {order:'Rebuild the '+name,doing:'rebuilding the '+name,done:`The ${name} works again.`}
  if(side)return {order:'Weld new armour on the '+part,doing:'welding armour on the '+part,done:`The armour of the ${part} is whole again.`}
  return {order:'Patch the '+part,doing:'patching the '+part,done:`The ${part} ${are(part)} back in shape.`}
}
