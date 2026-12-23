// The bricks are drawn by src/mech/support.js and their rules are in src/combat/support.js.
import {family} from '../../combat/family.js'
import {PLATES} from '../plates/index.js'
export default {id:'bricks',name:'Reactive armor',slot:'armor',mass:3,text:'Every brick blows outward and eats one rocket or shell.',good:'rockets, grenades',cost:'a machine gun strips it',
  gear:{full:4},answers:s=>family(s)!=='stream',outfit:(spec,{mech})=>({...spec,support:{...spec.support,bricks:PLATES[mech.id].bricks}})}
