// Heavy armor for Stiletto, the lightest: a thin second skin on the breast beside the keel, on the blades of its shoulders,
// over the thighs and down the shins. Pods, fins and vanes stay free, because it lives by them.
import {skin, field, bolts, seats} from './shop.js'

const thin={out:.13,t:.11}
const breast=skin({a:[.31,8.79,1.11],b:[.37,7.73,1.17],c:[.51,7.61,1.1],d:[1.2,8.47,.74],e:[1.32,8.82,.65],f:[.97,8.93,.8]},{front:'a b c d e f'},{core:[0,8.2,0],pair:true,...thin})
function drawChest(f){for(const g of Object.values(breast.draw(f,'light')))field(g,.1)}
const blade=skin({a:[2.9,8.91,.96],b:[2.8,8.59,.75],c:[2.76,8.54,.5],d:[2.71,8.62,-.1],e:[2.78,9.46,-.86],f:[2.88,9.8,-.62],g:[2.93,9.6,-.06],h:[2.95,9.26,.7]},{side:'a b c d e f g h'},{core:[2.2,9,0],...thin})
function drawShoulder(f){field(blade.draw(f,'light').side,.12)}
const thigh=skin({a:[.63,5.55,.75],b:[.76,5.0,1.05],c:[1.19,5.11,1.185],d:[1.11,5.72,.83],e:[1.64,5.07,1.01],f:[1.63,5.67,.66]},{inside:'a b c d',outside:'d c e f'},{core:[1.1,5.3,0],...thin})
function drawThigh(f){for(const g of Object.values(thigh.draw(f,'light')))bolts(g,[[-.12,.22],[.12,-.2]])}
const shin=skin({
  a:[1.22,2.9,1.41],b:[1.24,2.25,1.08],c:[1.36,1.52,.69],d:[1.52,1.56,.72],e:[1.55,2.28,1.1],f:[1.48,2.92,1.43],
  g:[1.8,1.64,.17],h:[1.82,2.9,1.02],i:[1.8,1.9,-.18],j:[1.82,3.16,.36]
},{front:'a b c d e f',corner:'f e d g h',side:'h g i j'},{core:[1.4,2.2,-.2],...thin})
function drawShin(f){
  const {corner,side}=shin.draw(f,'light')
  bolts(corner,[[0,.5],[0,-.5]]);bolts(side,[[-.2,.44],[.16,.5],[-.16,-.4]])
}

export const stiletto={
  slabs:{
    chestplate:{joint:'chest',hp:110,draw:drawChest,hit:breast.hit},
    shoulderplate:{pair:true,joint:'pauldron',hp:50,draw:drawShoulder,hit:blade.hit},
    thighplate:{pair:true,joint:'hip',hp:45,draw:drawThigh,hit:thigh.hit},
    shinplate:{pair:true,joint:'knee',hp:45,draw:drawShin,hit:shin.hit}
  },
  bricks:seats([
    {joint:'chest',on:[[.31,8.79,1.11],[.37,7.73,1.17],[1.2,8.47,.74],[1.32,8.82,.65]],at:[0,.24],scale:.84},
    {joint:'chest',on:[[.31,8.79,1.11],[.37,7.73,1.17],[1.2,8.47,.74],[1.32,8.82,.65]],at:[-.14,-.27],scale:.66},
    {joint:'pauldron',on:[[1.62,9.33,1.07],[2.08,8.98,1.23],[2.42,9.21,1.13],[1.74,9.51,.98]],scale:.82},
    {joint:'hip',on:[[.63,5.55,.75],[.76,5.0,1.05],[1.19,5.11,1.185],[1.11,5.72,.83]],scale:.7}
  ])
}
