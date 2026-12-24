import {clip} from '../../mech/clip.js'
import {PIVOT, LUG, LIFT, ROWS, TUBES, THROW, TILT, on, leant, mouth, yoke, cage, drawer, warhead} from './rockets/model.js'
import {palette} from '../../mech/palette.js'
import {painted, post, METAL} from './launchers.js'
import {rules} from './rockets/rules.js'
// The body goes down under the salvo and stays there until the last rocket is out. Loading is the work of the pods.
const both=x=>({'elbow.L':[x,0,0],'elbow.R':[x,0,0]}),hunch={base:{move:[0,-.62,-.14]},chest:[-.05,0,0],neck:[.08,0,0],...both(-.3)}
const handling={
  salvo:clip({keys:[{t:0},{t:.3,ease:'soft',...hunch},{t:1,...hunch}]}),
  reload:clip({keys:[{t:0,...hunch},{t:.05,ease:'out',base:{move:[0,-.32,-.08]},chest:[-.1,0,0]},{t:.14},{t:1}]})
}
const paint=painted('rockets',{broadside:['post'],stiletto:['post']}),rows=draw=>Object.fromEntries(ROWS.map(draw)),tubes=draw=>Object.fromEntries(TUBES.map((t,i)=>draw(t,i+1)))
const slide=(signal,way)=>Object.fromEntries('xyz'.split('').map((k,i)=>[k,{[signal]:way[i]}])),back=n=>leant([0,0,-n])
export default {id:'rockets',handling,rules,name:'Rocket pods',slot:'shoulders',pair:true,mass:5,hp:190,text:'They fly straight. Tap for a row, hold for all eighteen.',good:'big mechs, walls',cost:'distance, flak',
  finishes:{...METAL,warhead:[0x9a6d1c,.3,.42],ember:palette.ember},
  weapon:{kind:'missile',back:2.3,damage:11.9,burst:18,row:6,gap:.07,cooldown:9,speed:55,range:100,homing:.001,splash:2,spread:.05,heat:40},
  muzzle:TUBES.map(mouth),dir:leant([0,0,1]),tip:'pod',
  signals:{jolt:level=>level('jolt'),...rows(j=>['row'+j,level=>level('row'+j)]),...rows(j=>['hot'+j,level=>level('hot'+j)]),...tubes((_,n)=>['gone'+n,level=>level('gone'+n)])},
  heats:rows(j=>['row'+j,'hot'+j]),
  joints:{
    pods:{at:PIVOT,aim:{by:4,pitch:[-.3,.3],rate:1.6},turn:{x:{jolt:.05}}},lift:{at:LIFT,look:'rod'},rod:{parent:'pods',at:on(LUG),look:'lift'},
    ...rows(j=>['row'+j,{parent:'pods',at:PIVOT,move:slide('row'+j,back(THROW))}]),
    ...tubes(({row},n)=>['tube'+n,{parent:'row'+row,at:PIVOT,move:slide('gone'+n,back(.6))}])
  },
  parts:{
    post:{draw:post},body:{draw:yoke,hit:[{box:[[0,.45,0],[2.1,1,.8]]}]},
    pod:{joint:'pods',draw:cage,hit:[{box:[on([0,.27,.3]),[1.7,1.8,2.5]],turn:[-TILT,0,0]}]},
    ...rows(j=>['row'+j,{joint:'row'+j,draw:f=>drawer(f,j)}]),
    ...tubes((tube,n)=>['tube'+n,{joint:'tube'+n,draw:f=>warhead(f,tube)}]),
    lift:{joint:'lift',draw:f=>f.barrel(f.joint('lift'),f.joint('rod'),.09)},
    rod:{joint:'rod',draw:f=>f.rod(f.joint('lift'),f.joint('rod'),.09)}
  },
  outfit:(spec,{mech})=>{
    const out=paint(spec,mech)
    // Both pods fire the same drawer.
    out.weapons={...out.weapons,rockets:{...out.weapons.rockets,mount:TUBES.flatMap((_,i)=>['rockets.L'+(i+1),'rockets.R'+(i+1)])}}
    return out
  }
}
