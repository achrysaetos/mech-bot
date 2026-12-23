// Heavy armor for Thunderhead: a second skin over the glacis, the cheeks, the shoulders, the thighs and the shins. The glacis
// plate stops beside the hull machine gun, which needs its room to turn.
import {skin, field, bolts, seats} from './shop.js'

// ---- Chest ----
const glacis=skin({a:[-.42,7.33,2.235],b:[.55,7.33,2.235],c:[1.05,7.41,2.19],d:[1.3,7.6,2.08],e:[1.32,7.8,1.965],f:[1.26,8.14,1.77],g:[1.1,8.36,1.64],h:[-.42,8.44,1.59]},{front:'a b c d e f g h'},{core:[0,7.6,0],out:.17,t:.15})
const cheeks=skin({a:[1.56,7.5,1.7],b:[1.7,7.23,1.56],c:[1.98,7.16,1.2],d:[2.1,7.36,.98],e:[2.06,8.06,.82],f:[1.96,8.26,.9],g:[1.7,8.34,1.22],h:[1.56,8.16,1.47]},{side:'a b c d e f g h'},{core:[0,7.6,0],out:.17,t:.15,pair:true})
function drawChest(f){
  bolts(glacis.draw(f,'light').front,[[-.72,.5],[-.72,-.5],[.62,.44],[.6,-.4],[0,.52],[0,-.54]])
  for(const g of Object.values(cheeks.draw(f,'light')))field(g,.12)
}
// ---- Shoulders: the slope over the lamp, and a cap over the outer edge. The left forearm comes up beside it in the stance ----
const shoulder=skin({
  a:[2.96,8.83,1.46],b:[3.8,8.68,1.46],c:[3.95,8.9,.83],d:[2.84,9.1,.83],e:[4.36,8.43,.83],
  p:[3.97,8.88,.78],q:[4.4,8.4,.78],r:[4.4,8.4,-1.22],s:[3.97,8.88,-1.22],t:[4.55,7.96,.78],u:[4.55,7.96,-1.22]
},{brow:'a b c d',corner:'b e c',slope:'p q r s',side:'q t u r'},{core:[3.4,8,0],out:.17,t:.15})
function drawShoulder(f){
  const {brow,slope,side}=shoulder.draw(f,'light')
  bolts(brow,[[-.4,.22],[.4,.22],[-.34,-.24],[.3,-.24]]);field(slope,.1);bolts(side,[[-.88,.02],[0,.02],[.88,.02]])
}
// ---- Thighs, beside the skirts, and shins, round the front ----
const thigh=skin({a:[1.76,5.2,.9],b:[1.72,4.34,1.35],c:[2.52,4.68,1.15],d:[2.36,5.34,.8],e:[1.76,4.17,1.27],f:[2.5,4.36,1.15]},{front:'a b c d',lip:'b e f c'},{core:[2,4.6,0],out:.16,t:.13})
function drawThigh(f){bolts(thigh.draw(f,'light').front,[[-.22,.34],[.2,.34],[.26,-.2]])}
const shin=skin({
  a:[1.97,1.8,1.31],b:[1.99,1.24,1.155],c:[2.18,1.1,1.12],d:[2.98,1.16,1.14],e:[3.08,1.32,1.2],f:[2.92,1.92,1.37],g:[2.67,2.12,1.42],h:[2.12,2.04,1.38],
  i:[1.65,1.16,.72],j:[1.62,1.84,.92],k:[3.53,1.32,.84],l:[3.42,2.1,.96],m:[3.76,1.34,-.1],n:[3.6,2.24,0]
},{front:'a b c d e f g h',inside:'a j i b',corner:'e k l f',side:'k m n l'},{core:[2.6,1.5,-.1],out:.17,t:.15})
function drawShin(f){
  const {front,side:s}=shin.draw(f,'light')
  field(front,.15);bolts(s,[[-.3,.3],[.3,.26],[-.3,-.3],[.3,-.26]])
}

export const thunderhead={
  slabs:{
    chestplate:{joint:'chest',hp:200,draw:drawChest,hit:[...glacis.hit,...cheeks.hit]},
    shoulderplate:{pair:true,joint:'pauldron',hp:110,draw:drawShoulder,hit:shoulder.hit},
    thighplate:{pair:true,joint:'hip',hp:80,draw:drawThigh,hit:thigh.hit},
    shinplate:{pair:true,joint:'knee',hp:90,draw:drawShin,hit:shin.hit}
  },
  bricks:seats([
    {joint:'chest',on:[[1.56,7.5,1.7],[1.98,7.16,1.2],[2.06,8.06,.82],[1.7,8.34,1.22]],scale:1.05},
    {joint:'chest',on:[[0,7.02,1.97],[1.13,7.02,1.97],[.62,6.44,1.64],[0,6.44,1.64]],at:[0,.06],scale:1},
    {joint:'pauldron',on:[[2.94,8.83,1.48],[3.8,8.68,1.48],[3.93,8.91,.85],[2.8,9.11,.85]],scale:1.2},
    {joint:'hip',on:[[1.55,4.91,1.07],[1.69,4.49,1.3],[2.3,4.64,1.21],[2.3,5,1.02]],at:[.2,.04],scale:1.05}
  ])
}
