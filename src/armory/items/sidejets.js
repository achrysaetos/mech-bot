import {smith} from '../../arsenal/gunsmith.js'
import {cradle, block, gill, paint, CORE, HINGE, SLIDE, GILL} from './sidejets/model.js'
import {rules} from './sidejets/rules.js'

const [,Y,Z]=CORE,gills=['A','B'].flatMap((side,i)=>[['T',1],['B',-1]].map(([end,v])=>({name:'gill'+side+end,side,s:i?-1:1,v})))
export default smith({id:'sidejets',name:'Side thrusters',slot:'back',mass:2.5,hp:80,text:'One jolt sideways, far quicker than a dash, paid for in heat.',good:'railgun, heavy cannon, bazooka',cost:'tricking you into it early, a shotgun',
  gear:{full:null},rules},{
  finishes:paint,
  joints:{
    block:{at:CORE,move:{x:{shift:SLIDE}}},
    ...Object.fromEntries(gills.map(({name,side,s,v})=>[name,{parent:'block',at:[s*(HINGE.out+.02),Y+v*HINGE.up,Z],turn:{z:{['door'+side]:s*v*GILL}}}]))
  },
  parts:{
    body:{draw:cradle,hit:[{box:[[0,.42,-.4],[1.6,1.5,.7]]}]},
    block:{joint:'block',draw:block,hit:[{box:[CORE,[3.4,.95,1.1]]}]},
    ...Object.fromEntries(gills.map(({name,s,v})=>[name,{joint:name,draw:f=>gill(f,s,v)}]))
  },
  signals:{shift:level=>level('shift'),doorA:level=>level('left'),doorB:level=>level('right')},
  seats:{
    kestrel:{at:[0,9,-2.65]},
    broadside:{at:[0,9.75,-3.45]},
    thunderhead:{at:[0,11.2,-2.1],scale:.9},
    longreach:{at:[0,11.35,-2.35],scale:.7},
    stiletto:{at:[0,9.35,-2.8],turn:[-.3,0,0],scale:.8}
  }
})
