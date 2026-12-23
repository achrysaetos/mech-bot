import {Vector3} from 'three'
import {clip} from '../../mech/clip.js'
import {mix, O} from '../../mech/forge.js'
import {pod, cradle, tubes, PIVOT} from '../../mechs/broadside/guns.js'
// The pods lean back at rest. One ram on each lifts them.
const TILT=.2,LUG=[0,-.62,.92],LIFT=[0,.3,.34]
const leant=p=>new Vector3(...p).applyAxisAngle(new Vector3(1,0,0),-TILT).toArray(),on=p=>leant(p).map((n,i)=>n+PIVOT[i])
// The body goes down under the salvo and stays there until the last rocket is out. Then the pods tip back on their feet,
// the next load drops in, and they come down with a bang.
const both=x=>({'elbow.L':[x,0,0],'elbow.R':[x,0,0]}),pods=(l,r=l)=>({'rockets.L:pods':{kick:[l,0,0]},'rockets.R:pods':{kick:[r,0,0]}})
const hunch={base:{move:[0,-.62,-.14]},chest:[-.05,0,0],neck:[.08,0,0],...both(-.3)}
const handling={
  salvo:clip({keys:[{t:0},{t:.3,ease:'soft',...hunch},{t:1,...hunch}]}),
  reload:clip({keys:[
    {t:0,...hunch},{t:.05,ease:'out',base:{move:[0,-.32,-.08]},chest:[-.1,0,0]},{t:.14},{t:.46},
    {t:.58,ease:'soft',...pods(-.62),chest:[.05,0,0],neck:[.05,0,0]},{t:.8,...pods(-.62),chest:[.05,0,0],neck:[.05,0,0]},
    {t:.86,ease:'hit',...pods(.04,-.55),chest:[-.03,0,.03],base:{move:[0,-.08,0]}},
    {t:.92,ease:'hit','rockets.R:pods':{kick:[.04,0,0]},chest:[-.03,0,-.03],base:{move:[0,-.1,0]}},
    {t:.97},{t:1}
  ]})
}
export default {id:'rockets',handling,name:'Rocket pods',slot:'shoulders',pair:true,mass:5,hp:190,text:'They fly straight. Tap for a row, hold for all eighteen.',good:'big mechs, walls',cost:'distance, flak',
  finishes:{light:[0x5b2013,.4,.5],armor:[0x38140f,.42,.52],white:[0xa8a190,.22,.5],warhead:[0x8f6a24,.4,.42],graphite:[0x34353b,.5,.48],mid:[0x55524f,.5,.46],frame:[0x3b3c42,.62,.42]},
  weapon:{kind:'missile',damage:11.9,burst:18,row:6,gap:.07,cooldown:9,speed:55,range:100,homing:.001,splash:2,spread:.05,heat:40},
  muzzle:tubes.map(on),dir:leant([0,0,1]),tip:'pod',
  joints:{pods:{at:PIVOT,aim:{by:4,pitch:[-.3,.3],rate:1.6}},lift:{at:LIFT,look:'rod'},rod:{parent:'pods',at:on(LUG),look:'lift'}},
  parts:{
    body:{draw:cradle,hit:[{box:[[0,.45,0],[2.1,1,.8]]}]},
    pod:{joint:'pods',draw:f=>pod(f.at(PIVOT,[-TILT,0,0])),hit:[{box:[on([0,.24,.42]),[1.65,1.65,2.5]],turn:[-TILT,0,0]}]},
    lift:{joint:'lift',draw:f=>f.barrel(f.joint('lift'),f.joint('rod'),.09)},
    rod:{joint:'rod',draw:f=>f.rod(f.joint('lift'),f.joint('rod'),.09)}
  }}
