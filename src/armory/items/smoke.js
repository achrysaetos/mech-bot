// Its box is drawn by src/mech/support.js and its rules are in src/combat/support.js.
import {family} from '../../combat/family.js'
export default {id:'smoke',name:'Smoke',slot:'hip',mass:1,text:'Three clouds to vanish in. Fire from inside and you light up.',good:'railgun, laser, missiles',cost:'anything that explodes in the cloud',
  gear:{full:3},answers:s=>family(s)==='stream',outfit:(spec,{seat})=>({...spec,support:{...spec.support,smoke:seat}})}
