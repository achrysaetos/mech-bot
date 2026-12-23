// The crew's crane arm welds one broken part while the mech stands still. Once.
import {smith} from '../../arsenal/gunsmith.js'
import {model} from './repair/model.js'
import {rules} from './repair/rules.js'
export default smith({id:'repair',name:'Repair kit',slot:'hip',mass:1,hp:60,text:'Stand still for four seconds and one broken part works again. Once.',good:'a limp, a jammed gun',cost:'pushing at once',
  gear:{full:1},loads:['bottle'],rules,
  seats:{
    kestrel:{side:'R',at:[1.35,5.95,-1.9],turn:[0,.95,0]},thunderhead:{at:[1.75,5.35,-1.8],turn:[0,.9,0],scale:1.1},
    longreach:{at:[1,6.2,-1.2],turn:[0,1,0],scale:1},broadside:{at:[1.3,5.9,-2],turn:[0,1,0],scale:1.05},stiletto:{at:[1,6.5,-1.05],turn:[0,1,0],scale:.8}
  }},model)
