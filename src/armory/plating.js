// The plates of a kit on one area of a mech, as `parts` of a biped blueprint: {name:{joint, at, turn, draw, ...}}.
// Names start with `kit.<area>.` and, on the legs, go on with the side: `kit.legs.L.0`.
//
// Each mech has a file in plates/ that lists its plates: {steel:{chest:[row,...],back,armR,armL,legs},cage,skin}.
//   row = {joint, at, turn, scale, side, twin, draw(f,s)}
// A row is one piece that tears off by itself, and is written for the left side of the mech, with positive x. In armR,
// armL and legs the joint has no side ('elbow'): it gets one here, and the right side is the mirror image. In chest and
// back `twin:true` adds the mirror image. `side` is the side of the zone it goes with: front, side, rear or top. s is 1
// on the left and -1 on the right. The first row of a skin is the panel that leaks when the skin is shot open.
import {PAINT} from './plates/shop.js'
import kestrel from './plates/kestrel.js'
import longreach from './plates/longreach.js'
import stiletto from './plates/stiletto.js'
import thunderhead from './plates/thunderhead.js'
import broadside from './plates/broadside.js'

export {PAINT}
export const KITS={kestrel,longreach,stiletto,thunderhead,broadside}
const SIDES={armR:['R'],armL:['L'],legs:['L','R']}

export function plating(mech,area,kind){
  const rows=KITS[mech.id]?.[kind]?.[area]??[],parts={}
  const put=(name,{twin,draw,joint,...row},s,limb)=>{
    const [x,y,z]=row.at
    parts[name]={...row,joint:limb?joint+'.'+limb:joint,at:[s*x,y,z],mirror:s<0,draw:f=>draw(f,s)}
  }
  if(SIDES[area])for(const limb of SIDES[area])rows.forEach((row,i)=>put(`kit.${area}.${area==='legs'?limb+'.':''}${i}`,row,limb==='L'?1:-1,limb))
  else rows.flatMap(row=>row.twin?[[row,1],[row,-1]]:[[row,1]]).forEach(([row,s],i)=>put(`kit.${area}.${i}`,row,s))
  return parts
}
