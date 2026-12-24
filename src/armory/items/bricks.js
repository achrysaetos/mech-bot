// The bricks are drawn by src/mech/support.js. Where they lie and what they do is in src/armory/plates/.
import {family} from '../../combat/family.js'
import {PLATES} from '../plates/index.js'
import {bricks as rules} from '../plates/rules.js'
export default {id:'bricks',name:'Reactive armor',slot:'armor',mass:3,text:'Eight bricks. Each one blows outward and eats a rocket or a big shell.',good:'rockets, grenades',cost:'a machine gun strips it, two hits on one spot',
  gear:{full:8},rules,answers:s=>family(s)!=='stream',outfit:(spec,{mech})=>({...spec,support:{...spec.support,bricks:PLATES[mech.id].bricks}})}
