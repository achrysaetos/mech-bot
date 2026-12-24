// Three limpet charges that you throw and set off with the same button.
import {smith} from '../../arsenal/gunsmith.js'
import {model} from './charges/model.js'
import {rules} from './charges/rules.js'
export default smith({id:'charges',name:'Remote charges',slot:'hip',mass:1,hp:60,text:'Three sticky bombs. You press the button.',good:'corners, a chaser, walls',cost:'shooting the red lamp',
  gear:{full:3},loads:['bomb0','bomb1','bomb2'],rules,
  weapon:{kind:'gear',family:'explosive',damage:110,splash:6,shove:1.4},
  // Behind the hip, facing out and back: that is where the legs leave it room and where you see how many are left.
  seats:{
    kestrel:{side:'R',at:[1.35,5.95,-1.85],turn:[0,.95,0],scale:1.1},thunderhead:{at:[1.75,5.35,-2],turn:[0,.9,0],scale:1.2},
    longreach:{at:[.95,6.3,-1.1],turn:[0,1,0],scale:1.05},broadside:{at:[1.3,5.9,-1.95],turn:[0,1,0],scale:1.15},stiletto:{at:[.95,6.4,-1],turn:[0,1.05,0],scale:.9}
  }},model)
