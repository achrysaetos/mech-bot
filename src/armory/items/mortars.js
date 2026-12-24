import {O} from '../../mech/forge.js'
import {PAINT} from '../../arsenal/gunsmith.js'
import {rules} from './mortars/rules.js'
import {handling} from './mortars/handling.js'
import {base, battery, tube, load, tipped, PIVOT, TILT, PIPES, SINK, FEED, reach} from './mortars/model.js'

const {cos, sin, min, max}=Math,clamp=(n,a=0,b=1)=>max(a,min(b,n))
// Along the pipes, in the frame of the seat.
const along=[0,sin(TILT),cos(TILT)],sunk={y:-SINK*along[1],z:-SINK*along[2]}
export default {id:'mortars',rules,handling,name:'Mortar',slot:'shoulders',mass:4.5,hp:120,kick:7,text:'Six shells over the wall, onto the spot you mark.',good:'snipers, anyone who stays put',cost:'walking on',
  finishes:{...PAINT,olive:[0x4a4b33,.2,.58],bomb:[0x8a5a1e,.25,.48]},
  weapon:{kind:'shell',round:'mortar',damage:26,cooldown:9,burst:6,gap:.16,windup:.35,recover:.3,lob:true,speed:80,drop:85,range:120,splash:7,heat:28,spread:.012,gimbal:.35,kick:.3},
  // Further in and higher on Stiletto, so that the block can tip without touching the fin.
  seats:{stiletto:{at:[1,10.2,-1.5]}},
  muzzle:PIPES.map(([x,y])=>tipped([x,y,reach(y)])),dir:along,tip:PIPES.map((_,i)=>'pipe'+i),
  joints:{
    battery:{at:PIVOT,aim:{lobs:true,pitch:[-2.3+TILT,.5+TILT],yaw:[-.12,.12],rate:2.4}},
    ...Object.fromEntries(PIPES.map(([x,y],i)=>['pipe'+i,{parent:'battery',at:tipped([x,y,0]),move:{y:{['down'+i]:sunk.y},z:{['down'+i]:sunk.z}}}])),
    load:{at:PIVOT,move:{z:{feed:FEED}}}
  },
  signals:{...Object.fromEntries(PIPES.map((_,i)=>['down'+i,at=>clamp(at('sunk')-i)*(1-clamp((at('load')-1)*7-i))])),feed:at=>at('load')<=1?at('load'):0},
  parts:{
    body:{draw:base,hit:[{box:[[0,.95,-.6],[1.7,1.5,1.85]]}]},
    battery:{joint:'battery',draw:battery,hit:[{box:[tipped([0,0,.4]),[1.5,1.05,2.2]],turn:[-TILT,0,0]}]},
    ...Object.fromEntries(PIPES.map((_,i)=>['pipe'+i,{joint:'pipe'+i,draw:f=>tube(f,i)}])),
    load:{joint:'load',draw:load}
  }}
