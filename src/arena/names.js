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
