import {smith} from '../../arsenal/gunsmith.js'
import {frame, core, rotor, shutter, rods, pin, paint, AXIS, SHUTTERS, OPEN, RISE, LOW, HIGH} from './overdrive/model.js'
import {rules} from './overdrive/rules.js'

const blades=SHUTTERS.map((a,i)=>({name:'shutter'+'ABCDEFG'[i],a})),middle=[AXIS[0],(LOW+HIGH)/2,AXIS[2]]
export default smith({id:'overdrive',name:'Overdrive',slot:'back',mass:2.5,hp:90,text:'Press it and your legs and guns run wild, until you cook.',good:'a mech you can finish now',cost:'hiding until it burns out',
  gear:{full:1,runs:true},rules},{
  finishes:paint,
  joints:{
    rotor:{at:middle,turn:{y:{spin:1}}},
    rods:{at:[0,HIGH,AXIS[2]],move:{y:{rods:RISE}}},
    ...Object.fromEntries(blades.map(({name,a})=>[name,{at:[pin(a)[0],middle[1],pin(a)[2]],turn:{y:{open:OPEN}}}]))
  },
  parts:{
    body:{draw:frame,hit:[{box:[[0,.3,-.8],[1.5,2.1,1.5]]}]},
    core:{draw:core},rotor:{joint:'rotor',draw:rotor},rods:{joint:'rods',draw:rods},
    ...Object.fromEntries(blades.map(({name,a})=>[name,{joint:name,draw:f=>shutter(f,a)}]))
  },
  heats:{core:'glow'},
  signals:{glow:level=>level('glow'),open:level=>level('open'),rods:level=>level('rods'),spin:level=>level('spin')},
  seats:{
    kestrel:{at:[0,8.45,-2.8]},
    broadside:{at:[0,9.65,-2.75],scale:.85},
    thunderhead:{at:[0,9.35,-2.2],turn:[.2,0,0],scale:.85},
    longreach:{at:[0,10.6,-2],scale:.7},
    stiletto:{at:[0,9,-2.1],scale:.85}
  }
})
