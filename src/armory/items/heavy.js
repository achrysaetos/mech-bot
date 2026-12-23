// Thick steel slabs that hang off the hull, see plates/. Each is a part of its own: it takes dents and holes, it hangs loose
// and falls, and what it cannot stop goes on into the body behind it. A plate on the floor weighs nothing, so the mech gets
// back some of its speed.
import {PLATES, wearSlabs} from '../plates/index.js'
import {PAINT} from '../plates/shop.js'
import {weigh, LAG} from '../loadout.js'

export default {id:'heavy',draft:true,name:'Heavy armor',slot:'armor',mass:8,
  text:'Thick steel. You take far more, and you walk like it.',good:'machine guns, a straight shootout',cost:'getting behind you, plasma',
  outfit:(spec,{loadout,mech})=>{
    const worn=wearSlabs(spec,{id:mech.id,mass:8,tonnes:weigh(mech,loadout).tonnes,lag:LAG})
    return {...worn,finishes:{...worn.finishes,...PAINT,'plate/coat':(PLATES[mech.id]??PLATES.kestrel).coat}}
  }}
