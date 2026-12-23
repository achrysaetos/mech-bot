// Heavy armor for Broadside: a second skin round the front of the breast, over the shoulders, the thighs and the shins. The
// belt of the right gun runs down the outside of its shoulder, so that side has no plate.
import {skin, field, bolts, seats} from './shop.js'

// ---- Chest: along the breast to both sides of the grille, and the slope below it ----
const breast=skin({
  a:[.5,8.92,1.885],b:[1.3,8.96,1.82],c:[1.68,9.01,1.65],d:[2.14,9.05,1.41],e:[.5,8.49,1.97],f:[1.3,8.53,1.9],g:[1.68,8.63,1.7],h:[2.14,8.77,1.47],
  i:[.5,8.12,1.63],j:[1.3,8.2,1.55]
},{front:'a e f b',turn:'b f g c',wing:'c g h d',under:'e i j f'},{core:[0,8.6,0],out:.16,t:.14,pair:true})
function drawChest(f){
  const g=breast.draw(f,'light')
  for(const s of ['',"'"]){bolts(g['front'+s],[[-.32,.14],[.32,.14],[-.32,-.14],[.32,-.14]]);bolts(g['wing'+s],[[0,.09],[0,-.1]])}
}
// ---- Shoulders: the slope in front and the corner beside it, and the side on the left ----
const brow=skin({a:[2.93,9.84,.68],b:[3.05,9.53,1.5],c:[3.89,9.645,1.5],d:[4.08,10.07,.66],e:[4.19,9.43,1.5],f:[4.46,9.78,.66]},{slope:'a b c d',corner:'d c e f'},{core:[3.4,9,0],out:.17,t:.15})
const side=skin({a:[4.47,9.02,.28],b:[4.47,9.02,-1],c:[4.54,9.76,-1],d:[4.53,9.74,.28]},{side:'a b c d'},{core:[3.4,9,0],out:.17,t:.15})
function drawShoulder(f,s){
  const {slope,corner}=brow.draw(f,'light')
  bolts(slope,[[-.4,.34],[.44,.34],[-.36,-.34],[.32,-.34]]);bolts(corner,[[0,.3],[0,-.3]])
  if(s==='L')field(side.draw(f,'light').side,.12)
}
// ---- Thighs, under the skirts, and shins ----
const thigh=skin({
  a:[1.63,5.46,1.19],b:[1.73,5.12,1.34],c:[2.4,5.1,1.03],d:[2.36,5.45,.87],e:[.98,5.4,.94],f:[1.04,5.0,1.12],
  g:[2.44,4.88,.45],h:[2.35,5.36,-.08],i:[2.34,5.66,.44]
},{left:'a b c d',right:'e f b a',side:'d c g h i'},{core:[1.7,5.2,0],out:.16,t:.14})
function drawThigh(f){
  const {left,right}=thigh.draw(f,'light')
  bolts(left,[[-.28,.1],[.28,.1]]);bolts(right,[[-.24,.1],[.24,.12]])
}
const front=skin({a:[1.5,3.28,1.85],b:[1.62,2.67,1.65],c:[1.95,2.12,1.47],d:[2.22,2.14,1.48],e:[2.4,2.77,1.68],f:[2.34,3.4,1.89],g:[2.05,3.7,1.98],h:[1.7,3.66,1.97]},{front:'a b c d e f g h'},{core:[1.9,2.8,0],out:.16,t:.14})
const ankle=skin({
  a:[2.13,1.84,1.18],b:[2.2,1.27,.89],c:[2.94,1.45,.65],d:[2.9,2.04,.93],e:[1.36,1.86,.86],f:[1.47,1.3,.58],g:[2.97,1.8,-.3],h:[2.94,2.4,-.12]
},{left:'a b c d',right:'e f b a',side:'d c g h'},{core:[2.1,1.6,-.2],out:.16,t:.14})
function drawShin(f){
  field(front.draw(f,'light').front,.13)
  const {left,right,side:s}=ankle.draw(f,'light')
  for(const g of [left,right])bolts(g,[[-.26,.2],[.26,.2]]);bolts(s,[[-.3,.2],[.3,.24]])
}

export const broadside={
  slabs:{
    chestplate:{joint:'chest',hp:180,draw:drawChest,hit:breast.hit},
    shoulderplate:{pair:true,joint:'pauldron',hp:100,draw:drawShoulder,hit:s=>s==='L'?[...brow.hit,...side.hit]:brow.hit},
    thighplate:{pair:true,joint:'hip',hp:70,draw:drawThigh,hit:thigh.hit},
    shinplate:{pair:true,joint:'knee',hp:80,draw:drawShin,hit:[...front.hit,...ankle.hit]}
  },
  bricks:seats([
    {joint:'chest',on:[[.49,8.88,1.91],[.61,8.53,1.96],[1.32,8.53,1.91],[1.3,8.94,1.83]],scale:.95},
    {joint:'chest',on:[[1.6,9.0,1.68],[1.6,8.6,1.72],[2.14,8.77,1.47],[2.14,9.05,1.41]],scale:.8},
    {joint:'pauldron',on:[[2.93,9.84,.68],[3.05,9.53,1.5],[3.89,9.645,1.5],[4.08,10.07,.66]],scale:1.2},
    {joint:'hip',on:[[1.63,5.46,1.19],[1.73,5.12,1.34],[2.4,5.1,1.03],[2.36,5.45,.87]],scale:.9}
  ])
}
