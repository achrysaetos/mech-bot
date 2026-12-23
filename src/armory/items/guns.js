import {clip} from '../../mech/clip.js'
import {O} from '../../mech/forge.js'
import {boom, tubes, front, FRONT} from '../../mechs/kestrel/shoulderguns.js'
// Nobody can reach them when they jam. They tip up, the barrels are drawn back once, and all of it is thrown forward.
const boomed=(...kick)=>({'guns:boom':{kick}})
const handling={cycle:{recoil:[[.3,0],[.58,1],[.66,1],[.72,0]]},jam:clip({keys:[
  {t:0},{t:.07,ease:'out',...boomed(.07,0,0),neck:[-.05,-.15,0]},
  {t:.34,ease:'soft',...boomed(-.5,0,.1),chest:[-.04,-.04,0],neck:[-.16,-.3,0]},{t:.64,...boomed(-.54,0,.1),chest:[-.06,-.04,0],neck:[-.16,-.3,0]},
  {t:.84,ease:'hit',...boomed(.08,0,0),base:{move:[0,-.1,.06]},chest:[.08,0,0],neck:[-.04,-.1,0]},{t:1}
]})}
export default {id:'guns',handling,name:'Twin guns',slot:'shoulders',mass:3,hp:120,text:'Two quick shots, the instant you press.',good:'whoever peeks',cost:'armor',
  weapon:{kind:'beam',damage:19,cooldown:1.1,burst:2,gap:.12,range:85,heat:15},
  muzzle:[[0,-.317,4.33],[0,.317,4.33]],tip:'front',
  joints:{boom:{at:O,aim:{pitch:[-.2,1.1],rate:1.8}},tubes:{parent:'boom',at:O,move:{z:{recoil:-.42}}},front:{parent:'tubes',at:[0,0,FRONT]}},
  parts:{
    body:{joint:'boom',draw:boom,hit:[{box:[[0,0,.1],[1.4,1.5,2.9]]},{box:[[0,0,2.9],[.6,1.2,2.9]]}]},
    tubes:{joint:'tubes',draw:tubes},front:{joint:'front',draw:front}
  }}
