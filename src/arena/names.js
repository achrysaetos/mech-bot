// Parts and guns of a mech in words. 'armR' is 'Right arm'.
const HANDS={L:'left ',R:'right '},capital=s=>s[0].toUpperCase()+s.slice(1)
const split=key=>/^(.+?)([LR]?)(\d*)$/.exec(key).slice(1)
export function zoneName(key){
  const [base,side,count]=split(key)
  return capital((HANDS[side]||'')+base+(count&&' '+count))
}
// A gun without the hand it is on: 'Howitzer right' and 'Howitzer left' are both a howitzer.
export const plain=name=>name.replace(/ ?\b(left|right)\b ?/i,'').toLowerCase()
// A mount with one gun goes by the name of that gun.
export function partName(mech,key){
  const {weapons}=mech.zones[key]
  return /^(core|head|arm|leg)/.test(key)||weapons.length!==1?zoneName(key):capital((HANDS[split(key)[1]]||'')+plain(mech.weapons[weapons[0]].name))
}
