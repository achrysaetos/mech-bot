import {PAINT} from '../../arsenal/gunsmith.js'
import {signals} from './shoulder/barrels.js'
import {rules} from './flak/rules.js'
import {handling} from './flak/handling.js'
import {post, cradle, barrel, drum, PIVOT, BARRELS, MUZZLE, KICK, DRUM, DRUMS} from './flak/model.js'

const on=([x,y,z])=>[x+PIVOT[0],y+PIVOT[1],z+PIVOT[2]],drums={L:1,R:-1}
export default {id:'flak',rules,handling,family:'stream',name:'Flak gun',slot:'shoulders',mass:4,hp:120,kick:2,text:'Shells that burst beside the target. Clears missiles and drones out of the air.',good:'leapers, missiles',cost:'armor, walls',
  finishes:{...PAINT,grey:[0x566068,.25,.55],orange:[0x9a4a1c,.2,.5],ivory:[0xb9b3a2,.12,.55],'spring/bronze':[0x5a3a2a,.8,.4]},
  weapon:{kind:'shell',round:'flak',damage:5.2,burst:4,gap:.12,cooldown:1.8,speed:130,range:85,fuse:4,heat:12,spread:.02},
  // Higher on Stiletto, so that the lower barrels clear its missile pod.
  seats:{stiletto:{at:[1.32,10.02,-1.28]}},
  muzzle:BARRELS.map(([x,y])=>on([x,y,MUZZLE])),tip:BARRELS.map((_,i)=>'barrel'+i),
  joints:{
    guns:{at:PIVOT,aim:{pitch:[-1.25,.5],yaw:[-.16,.16],rate:3}},
    ...Object.fromEntries(BARRELS.map(([x,y],i)=>['barrel'+i,{parent:'guns',at:on([x,y,0]),move:{z:{['back'+i]:-KICK}}}])),
    ...Object.fromEntries(Object.entries(drums).map(([s,k])=>['drum'+s,{parent:'guns',at:on([k*DRUM[0],DRUM[1],DRUM[2]]),turn:{x:{turned:Math.PI/DRUMS}}}]))
  },
  signals:signals(BARRELS.length),
  parts:{
    body:{draw:post,hit:[{box:[[0,.5,0],[.8,1,.8]]}]},
    guns:{joint:'guns',draw:cradle,hit:[{box:[on([0,0,-.05]),[1.9,.9,1.4]]},{box:[on([0,0,1.8]),[1.2,.6,2.4]]}]},
    ...Object.fromEntries(BARRELS.map((_,i)=>['barrel'+i,{joint:'barrel'+i,draw:f=>barrel(f,i)}])),
    ...Object.fromEntries(Object.entries(drums).map(([s,k])=>['drum'+s,{joint:'drum'+s,draw:f=>drum(f,k)}]))
  }}
