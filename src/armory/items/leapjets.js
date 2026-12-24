import {smith} from '../../arsenal/gunsmith.js'
import {pack, engine, bell, paint, TRUNNION, FOLD} from './leapjets/model.js'
import {rules} from './leapjets/rules.js'

const side=(name,s)=>({
  joints:{['engine'+name]:{at:TRUNNION.map((n,i)=>i?n:s*n),turn:{x:{fold:FOLD}}}},
  parts:{
    ['engine'+name]:{joint:'engine'+name,draw:f=>engine(f,s)},
    ['bell'+name]:{joint:'engine'+name,draw:f=>bell(f,s),hit:[{capsule:[[s*.98,.7,-.92],[s*.98,-.8,-.92]],r:.5}]}
  }
})
const [L,R]=[side('A',1),side('B',-1)]
export default smith({id:'leapjets',name:'Leap jets',slot:'back',mass:3,hp:90,text:'Your normal jump is a hop. This one clears a wall.',good:'fire on the floor, someone in cover',cost:'flak, aiming at the landing',
  gear:{full:null},rules},{
  weapon:{kind:'gear',family:'explosive',damage:38,push:1.7,splash:9,breach:2,cooldown:4},
  finishes:paint,
  joints:{...L.joints,...R.joints},
  parts:{body:{draw:pack,hit:[{box:[[0,.35,-.7],[1.3,1.7,1]]}]},...L.parts,...R.parts},
  heats:{bellA:'glow',bellB:'glow'},
  signals:{fold:level=>1-level('swing'),glow:level=>.72*level('glow')},
  seats:{
    kestrel:{at:[0,8.5,-2.95],turn:[.3,0,0],scale:.9},
    broadside:{at:[0,9.6,-3.35]},
    thunderhead:{at:[0,10,-1.75],turn:[.3,0,0],scale:.7},
    longreach:{at:[0,10.8,-2.1],turn:[.3,0,0],scale:.7},
    stiletto:{at:[0,9.6,-2.1],scale:.85}
  }
})
