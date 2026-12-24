// Heavy armor for Kestrel: a second skin over the snout and the yoke, the shoulders, the thighs and the shins. It follows the
// faces of the hull. The eye in the chest, the crew hatches, the lamps and the whole back stay as they are.
import {skin, bolts, seats} from './shop.js'

// ---- Chest: the brow over the eye, a cheek on each side of it, the chin, and the tops of the yoke ----
const snout=skin({b:[.47,8.17,1.93],c:[.4,7.82,2.3],e:[.64,7.95,1.96],f:[.48,7.42,2.18],g:[.71,7.42,1.9],i:[.36,7.4,2.21],j:[.27,7.05,1.72]},
  {brow:"b c c' b'",cheek:'b e g f c',chin:"i j j' i'"},{core:[0,7.6,.6],out:.17,t:.14,pair:true})
const yoke=skin({a:[.84,8.61,1.38],b:[1.27,8.54,1.38],c:[1.45,8.66,1.03],d:[1.45,8.87,.53],e:[.74,8.98,.53],f:[.74,8.77,1.04]},{top:'a b c d e f'},{core:[0,8,.6],out:.17,t:.14,pair:true})
const flank=skin({a:[1.24,7.4,1.4],b:[1.64,7.3,.5],c:[1.64,7.74,.5],d:[1.24,7.7,1.4]},{side:'a b c d'},{core:[0,7.5,.6],out:.15,t:.12,pair:true})
function drawChest(f){
  const {brow}=snout.draw(f);bolts(brow,[[-.34,.12],[.34,.12]])
  for(const top of Object.values(yoke.draw(f)))bolts(top,[[-.24,.3],[.24,.3],[-.22,-.24],[.22,-.24]])
  for(const side of Object.values(flank.draw(f)))bolts(side,[[-.36,.1],[.36,.1]])
}
// ---- Shoulders: over the nose and up the slope to the hatch, and the door on the outside ----
const cap=skin({
  a:[2.07,8.91,1.38],b:[2.17,8.57,1.94],c:[2.49,8.585,1.97],d:[2.73,8.955,1.43],e:[2.645,8.42,1.97],f:[2.93,8.74,1.43],
  k:[2.9,9.115,1.06],l:[3.14,8.85,1.06],m:[3.34,9.28,-.06],j:[3.18,9.51,-.03],i:[1.98,9.44,0]
},{nose:'a b c d',beak:'c e f d',slope:'a d k j i',bevel:'d f l k',edge:'k l m j'},{core:[2.5,8.4,-.4],out:.22,t:.18})
const door=skin({a:[3.4,8.4,1.32],b:[3.43,8.14,1.18],c:[3.57,8.1,-.1],d:[3.71,8.4,-1.3],e:[3.67,9.2,-1.25],f:[3.61,9.2,-.86]},{door:'a b c d e f'},{core:[2.6,8.7,0],out:.2,t:.16})
function drawShoulder(f){
  const {nose,slope,edge}=cap.draw(f)
  bolts(nose,[[-.2,-.2],[.16,-.2]]);bolts(slope,[[-.42,.5],[.42,.5]]);bolts(edge,[[0,.4],[0,-.4]])
  bolts(door.draw(f).door,[[-1,.32],[-.2,.34],[-1.05,-.2],[.1,-.3],[.9,-.24]])
}
// ---- Thighs and shins: round the front, from the inside to the outside ----
const thigh=skin({
  a:[1.22,5.01,.89],b:[1.34,4.565,1.1],c:[1.98,4.71,1.035],d:[1.85,5.16,.82],e:[1.44,4.25,1.12],f:[2.04,4.39,1.05],
  g:[1.04,4.86,.68],h:[1.17,4.42,.9],o:[2.3,4.4,.45],p:[2.2,4.95,.2]
},{front:'a b c d',low:'b e f c',inside:'g h b a',side:'d c f o p'},{core:[1.7,4.6,-.1],out:.2,t:.16})
function drawThigh(f){
  const {front,side}=thigh.draw(f)
  bolts(front,[[-.26,.14],[.26,.14]]);bolts(side,[[-.24,.2],[.2,.2]])
}
const shin=skin({
  a:[1.62,1.62,.63],b:[1.9,1.45,.96],c:[2.2,1.4,1.07],d:[2.49,1.55,.97],e:[2.73,1.79,.67],
  f:[1.61,2.29,.82],g:[1.83,2.17,1.11],h:[2.07,2.17,1.22],i:[2.32,2.25,1.12],j:[2.51,2.43,.85]
},{inside:'a b g f',left:'b c h g',right:'c d i h',side:'d e j i'},{core:[2.1,1.9,0],out:.2,t:.16})
function drawShin(f){
  const {left,right}=shin.draw(f)
  for(const g of [left,right])bolts(g,[[0,.28],[0,-.28]])
}

export const kestrel={
  slabs:{
    chestplate:{joint:'chest',hp:150,draw:drawChest,hit:[...snout.hit,...yoke.hit,...flank.hit]},
    shoulderplate:{pair:true,joint:'pauldron',hp:75,draw:drawShoulder,hit:[...cap.hit,...door.hit]},
    thighplate:{pair:true,joint:'hip',hp:65,draw:drawThigh,hit:thigh.hit},
    shinplate:{pair:true,joint:'knee',hp:65,draw:drawShin,hit:shin.hit}
  },
  bricks:seats([
    {joint:'chest',on:[[.84,8.61,1.38],[1.27,8.54,1.38],[1.45,8.87,.53],[.74,8.98,.53]],scale:.94},
    {joint:'chest',on:[[.02,8.17,1.93],[.47,8.17,1.93],[.4,7.82,2.3],[.02,7.82,2.3]],at:[.06,0],scale:.72},
    {joint:'pauldron',on:[[2.07,8.91,1.38],[2.73,8.955,1.43],[3.18,9.51,-.03],[1.98,9.44,0]],at:[0,-.2,.08],scale:1.15},
    {joint:'hip',on:[[1.22,5.01,.89],[1.34,4.565,1.1],[1.98,4.71,1.035],[1.85,5.16,.82]],scale:.95}
  ])
}
