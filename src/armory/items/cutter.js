import {laser} from '../../arsenal/cutter.js'
import {cutter} from '../../arsenal/numbers.js'

export default laser(cutter,{slot:'hand',mass:4.5,shots:null,name:'Laser',text:'Hits where you point, at once. Hold it on a bare part to burn through, and in the end it cuts it off.',good:'fast mechs, bare parts',cost:'smoke, fresh armor, your own heat',
  weapon:{...cutter.weapon,damage:3.2,range:90,windup:.2,cooldown:.8,heat:24}})
