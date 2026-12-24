// Heavy armor for Longreach: a second skin on both sides of the keel of its breast, over the shoulders, the thighs and the
// shins. Its shoulders differ: a tall shield on the left, a hood on the right, where the rifle is.
import {skin, field, bolts, seats} from './shop.js'

const thin={out:.14,t:.12}
// ---- Chest ----
const breast=skin({a:[.16,9.74,1.49],b:[.16,8.8,1.35],c:[.82,9.08,1.1],d:[.8,9.84,1.22],e:[1.26,9.32,.83],f:[1.25,9.85,.91]},{front:'a b c d',flank:'d c e f'},{core:[0,9.2,0],pair:true,...thin})
function drawChest(f){
  const g=breast.draw(f,'light')
  for(const s of ['',"'"]){field(g['front'+s],.09,'light');bolts(g['flank'+s],[[-.18,.2],[.18,.2],[-.18,-.2],[.18,-.12]])}
}
// ---- Shoulders ----
const shield=skin({
  a:[3.53,10.22,.4],b:[3.55,9.02,.36],c:[3.57,8.98,-.48],d:[3.58,10.32,-.52],e:[3.23,9.36,.77],f:[3.21,10.08,.78],g:[3.27,10.86,-.42],h:[3.23,10.72,.2]
},{side:'a b c d',front:'a f e b',top:'a d g h'},{core:[2.6,9.6,0],...thin})
// The hood is on the right. Like every right side it is written down as its mirror image.
const hood=skin({
  a:[3.33,9.72,-.3],b:[3.25,9.64,.47],c:[2.99,10.18,.57],d:[3.06,10.3,-.3],e:[2.88,9.64,1.22],g:[2.61,9.88,1.33],f:[2.52,10.33,.61],h:[2.52,10.46,-.3]
},{side:'a b c d',corner:'b e c',front:'c e g f',top:'d c f h'},{core:[2.4,9.6,0],...thin})
function drawShoulder(f,s){
  if(s==='L'){const {side,front,top}=shield.draw(f,'light');field(side,.12,'light');bolts(front,[[0,.36],[0,-.36]]);bolts(top,[[-.24,.12],[.24,.12]])}
  else {const {side,top}=hood.draw(f,'light');bolts(side,[[-.3,.2],[.3,.2],[-.3,-.2],[.3,-.2]]);bolts(top,[[-.16,.34],[.16,.34],[-.16,-.34],[.16,-.34]])}
}
// ---- Thighs and shins ----
const thigh=skin({a:[.8,6.12,.69],b:[.95,5.42,.99],c:[1.06,6.15,.89],d:[1.165,5.45,1.16],e:[1.35,5.46,1.155],f:[1.31,6.17,.885],g:[1.57,5.46,.98],h:[1.56,6.16,.67]},{inside:'a b d c',front:'c d e f',outside:'f e g h'},{core:[1.2,5.8,0],...thin})
function drawThigh(f){const {outside,inside}=thigh.draw(f,'light');for(const g of [outside,inside])bolts(g,[[0,.28],[0,-.28]])}
const shin=skin({
  a:[1.42,2.97,1.52],b:[1.445,2.57,1.36],c:[1.49,1.8,.82],d:[1.01,2.95,1.12],e:[1.08,2.66,1.0],f:[1.21,1.86,.58],g:[1.83,2.98,1.13],h:[1.81,2.7,1.0],i:[1.78,1.98,.6]
},{inhigh:'a d e b',outhigh:'a b h g',inside:'b e f c',outside:'b c i h'},{core:[1.45,2.2,-.2],...thin})
function drawShin(f){const {outside,inside}=shin.draw(f,'light');for(const g of [outside,inside])bolts(g,[[0,.3],[0,-.32]])}

export const longreach={
  slabs:{
    chestplate:{joint:'chest',hp:130,draw:drawChest,hit:breast.hit},
    shoulderplate:{pair:true,joint:'pauldron',hp:{L:90,R:60},draw:drawShoulder,hit:s=>s==='L'?shield.hit:hood.hit},
    thighplate:{pair:true,joint:'hip',hp:55,draw:drawThigh,hit:thigh.hit},
    shinplate:{pair:true,joint:'knee',hp:60,draw:drawShin,hit:shin.hit}
  },
  bricks:seats([
    {joint:'chest',on:[[.16,9.74,1.49],[.16,8.8,1.35],[.82,9.08,1.1],[.8,9.84,1.22]],at:[0,.23],scale:.74},
    {joint:'chest',on:[[.16,9.74,1.49],[.16,8.8,1.35],[.82,9.08,1.1],[.8,9.84,1.22]],at:[-.04,-.24],scale:.66},
    {joint:'pauldron',on:[[2.09,10.26,.51],[2.57,10.23,.51],[2.58,10.42,.17],[2.1,10.45,.17]],scale:.72},
    {joint:'hip',on:[[1.06,6.15,.89],[1.165,5.45,1.16],[1.35,5.46,1.155],[1.57,5.46,.98],[1.56,6.16,.67]],scale:.7}
  ])
}
