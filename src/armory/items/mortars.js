import {O, PI} from '../../mech/forge.js'
import {mortars, TUBES} from '../../mechs/thunderhead/arsenal.js'
import mech from '../../mechs/thunderhead/autocannon.js'
export default {id:'mortars',name:'Mortar',slot:'shoulders',mass:4.5,hp:120,text:'Six shells over the wall, onto the spot you mark.',good:'snipers, anyone who stays put',cost:'walking on',
  finishes:{...mech.finishes,warhead:[0x6b2614,.3,.42]},
  weapon:{kind:'shell',damage:18,cooldown:9,burst:6,gap:.16,lob:true,speed:80,drop:85,range:100,splash:7,heat:28,spread:.05,gimbal:.3,kick:.3},
  muzzle:[0,0,TUBES],
  joints:{box:{at:O,aim:{lobs:true,pitch:[-2.3,.5],yaw:[-.3,.3],rate:2.4}}},
  parts:{body:{joint:'box',draw:f=>mortars(f.at(O,[-PI/2,0,0])),hit:[{box:[[0,0,.1],[1.05,1.3,2.3]]}]}}}
