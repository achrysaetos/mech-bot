// Three clouds to stand in. The rules are in src/combat/support.js.
import {smith} from '../../arsenal/gunsmith.js'
import {family} from '../../combat/family.js'
import {model} from './smoke/model.js'
export default smith({id:'smoke',name:'Smoke',slot:'hip',mass:1,hp:60,text:'Three clouds to vanish in. Fire from inside and you light up.',good:'railgun, laser, missiles',cost:'anything that explodes in the cloud',
  gear:{full:3},loads:['canister0','canister1','canister2'],answers:s=>family(s)==='stream',
  seats:{
    kestrel:{side:'R',at:[1.3,5.8,-1.6],turn:[0,.95,0]},thunderhead:{joint:'waist',at:[1.75,5.3,-1.8],turn:[0,.9,0],scale:1.15},
    longreach:{side:'L',mirror:false,at:[.95,6,-1.1],turn:[0,1,0],scale:.95},broadside:{side:'L',mirror:false,at:[1.3,5.8,-1.7],turn:[0,1,0],scale:1.05},stiletto:{at:[.95,6.35,-1],turn:[0,1.05,0],scale:.8}
  }},model)
