// A second skin of steel over the front of the mech, see plates/. Each plate is a part of its own: it takes dents and holes, it
// hangs loose and falls, and what it cannot stop goes on into the body behind it. A plate on the floor weighs nothing, so the
// mech gets back some of its speed.
import {wearSlabs} from '../plates/index.js'
import {plates as rules} from '../plates/rules.js'
import {weigh, LAG} from '../loadout.js'
import {family} from '../../combat/family.js'

export default {id:'heavy',draft:true,name:'Heavy armor',slot:'armor',mass:8,
  text:'Thick steel. You take far more, and you walk like it.',good:'machine guns, a straight shootout',cost:'getting behind you, plasma',
  gear:{full:7},rules,answers:s=>family(s)==='stream',
  outfit:(spec,{loadout,mech})=>wearSlabs(spec,{id:mech.id,mass:8,tonnes:weigh(mech,loadout).tonnes,lag:LAG})}
