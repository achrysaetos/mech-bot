import {O} from '../../mech/forge.js'
import {pod} from '../../mechs/kestrel/shoulderguns.js'
// The two cassettes stand side by side, the outer one a little further forward.
const AT=[-1,1].map(s=>[s*.5116,0,s*.0384]),on=(at,p)=>p.map((n,i)=>n+at[i])
export default {id:'rack',name:'Guided missiles',slot:'shoulders',mass:4,hp:110,text:'Keep them in view and the missiles follow.',good:'runners, leapers',cost:'a wall, smoke, flak',
  weapon:{kind:'missile',damage:16,cooldown:6,burst:6,gap:.09,speed:42,range:110,homing:2.4,splash:2.2,spread:.2,heat:26},
  muzzle:AT.map(at=>on(at,[0,.1,1.25])),
  joints:{pods:{at:O,move:{z:{recoil:-.09}}}},
  parts:Object.fromEntries(['body','outer'].map((part,i)=>[part,{joint:'pods',draw:f=>pod(f.at(AT[i]),i),hit:[{box:[AT[i],[1,1.6,2.6]]}]}]))}
