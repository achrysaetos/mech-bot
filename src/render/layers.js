// Which pass draws what. three.js layers, one bit each.
//   SOLID  writes depth, casts and takes shadow, darkens corners. The default.
//   AIR    smoke, flashes, tracers, halos: drawn after the solids and the haze, with their depth readable.
//   VEIL   see-through things that stay: a crowd, glass, a screen of light. Drawn first of the three, and
//          smoothed over time like a solid. AIR is not, so that a flash of one picture keeps its light.
//   MIST   smoke, dust and gas: drawn before AIR at half size, which costs a quarter. Premultiplied colour.
//   WARP   heat haze: red and green shift the picture, in parts of its height.
//   DECAL  thin lit marks that lie on a solid, such as stencils.
//   FAR    what is too far away for shadow, occlusion and motion: sky and skyline.
// The pipeline sets two more itself: NEARBY casts a shadow, STILL casts one and never moves.
export const SOLID=0,AIR=1,WARP=2,DECAL=3,FAR=4,NEARBY=5,STILL=6,MIST=7,VEIL=8
const put=layer=>object=>{object.traverse(o=>o.layers.set(layer));return object}
export const air=put(AIR),mist=put(MIST),veil=put(VEIL),warp=put(WARP),decal=put(DECAL),far=put(FAR)
