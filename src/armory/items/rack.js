import {O} from '../../mech/forge.js'
import {clip} from '../../mech/clip.js'
import {pod, missile, COLS, ROWS} from '../../mechs/kestrel/shoulderguns.js'
import {MAST, EYE, LENS, HIGH, mast, fork, eye, tell, lid, stand} from './rack/model.js'
import {painted, post, METAL} from './launchers.js'
import {rules} from './rack/rules.js'

// The two cassettes stand side by side, the outer one a little further forward.
const AT=[-1,1].map(s=>[s*.5116,0,s*.0384]),on=(at,p)=>p.map((n,i)=>n+at[i])
// Every other tube first, from the top down and from box to box: half of them is one salvo.
const TUBES=[0,1].flatMap(half=>ROWS.flatMap((y,j)=>AT.map((at,i)=>{const s=i?1:-1;return on(at,[s*(COLS[(j+half)%2]+.03),y,0])})))
const each=draw=>Object.fromEntries(TUBES.map((at,i)=>draw(at,i+1)))
const paint=painted('rack',{kestrel:['stand','post'],broadside:['post'],stiletto:['post']})
// It gives way under the shoulder that fires, and stands up again. Then six new missiles go home, one jolt each.
const give={base:{move:[-.1,-.34,-.1]},chest:[-.07,.05,-.05],neck:[.07,-.04,.03]}
const handling={
  salvo:clip({keys:[{t:0},{t:.25,ease:'out',...give},{t:1,...give}]}),
  reload:clip({keys:[{t:0,...give},{t:.14,ease:'soft'},{t:.49},
    ...[0,1,2,3,4,5].flatMap(k=>[{t:.525+k*.07,ease:'hit',chest:[.018,0,-.022],base:{move:[0,-.03,0]}},{t:.56+k*.07}]),{t:1}]})
}
export default {id:'rack',rules,handling,name:'Guided missiles',slot:'shoulders',mass:4,hp:110,text:'The eye on the launcher guides them. Lose sight and they fly straight on.',good:'runners, leapers',cost:'a wall, smoke, flak',
  weapon:{kind:'missile',round:'guided',back:0,damage:15,cooldown:6,burst:6,gap:.09,speed:42,range:110,homing:2.4,splash:2.2,spread:.2,heat:26},
  finishes:METAL,
  // The last one is where the eye looks from.
  muzzle:[...TUBES.map(at=>on(at,[0,0,1.25])),LENS],
  heats:{tell:'sees'},
  signals:{shut:level=>level('shut'),sees:level=>level('sees'),...each((_,n)=>['gone'+n,level=>level('gone'+n)])},
  joints:{
    pods:{at:O,move:{z:{recoil:-.09}}},
    fork:{parent:'pods',at:MAST,aim:{by:12,yaw:[-1.3,1.3],pitch:[0,0],rate:5}},eye:{parent:'fork',at:EYE,aim:{by:12,pitch:[-.7,.7],yaw:[0,0],rate:5}},
    ...Object.fromEntries([1,-1].map(s=>[s>0?'upper':'lower',{parent:'eye',at:EYE,turn:{x:{shut:s*.62}}}])),
    ...each((_,n)=>['tube'+n,{parent:'pods',at:O,move:{z:{['gone'+n]:-.7}}}])
  },
  parts:{
    ...Object.fromEntries(['body','outer'].map((part,i)=>[part,{joint:'pods',draw:f=>{pod(f.at(AT[i]),i);if(!i)mast(f)},hit:[{box:[AT[i],[1,1.6,2.6]]}]}])),
    post:{draw:f=>post(f.at([0,-HIGH,0]))},stand:{draw:stand},fork:{joint:'fork',draw:fork},eye:{joint:'eye',draw:eye},tell:{joint:'eye',draw:tell},upper:{joint:'upper',draw:f=>lid(f.at(EYE,[-.62,0,0]).at(EYE.map(n=>-n)),1)},lower:{joint:'lower',draw:f=>lid(f.at(EYE,[.62,0,0]).at(EYE.map(n=>-n)),-1)},
    ...each((at,n)=>['tube'+n,{joint:'tube'+n,draw:f=>missile(f.at(at))}])
  },
  // Lifted onto its stand. A chest that leans gets it level.
  seats:{broadside:{at:[1.8,9.72+HIGH,-1.6]},longreach:{at:[1.5,10.6+HIGH*.85,-1.7]},stiletto:{at:[1.3,9.7+HIGH*.75,-1.3],turn:[0,0,0]}},
  outfit:(spec,{mech})=>{
    const out=paint(spec,mech)
    out.weapons={...out.weapons,rack:{...out.weapons.rack,mount:TUBES.map((_,i)=>'rack.'+(i+1))}}
    // The two joints under the eye are one piece of machinery.
    out.works={...out.works,'motor.rack:fork':null,'motor.rack:eye':{name:'launcher eye'}}
    return out
  }
}
