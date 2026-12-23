// Motions to look at. A play is {seconds, input(t,drive), start?(drive), step?(t,drive), view?}. Yours can
// live in any file: node tools/motion.mjs --script=mine.mjs, with the play as its default export.
import {DEMO, sequence} from '../../src/mech/demo.js'
import {wound} from './wound.mjs'

const go=(from,to,what)=>t=>t>=from&&t<to?what:{}
const all=(...parts)=>t=>Object.assign({},...parts.map(p=>p(t)))
// Machinery that wears out while it walks on, from whole at 2 seconds to dead at 14. Then it stops.
const wears=(works,view)=>({seconds:19,input:go(0,16,{forward:1}),step:(t,d)=>{if(!Math.round(t*120%12))wound(d,Object.fromEntries(works.map(id=>[id,Math.min(1,Math.max(0,(t-2)/12))])))},view})
export const plays={
  demo:{seconds:DEMO,input:sequence,view:'quarter'},
  idle:{seconds:8,input:()=>({}),view:'quarter'},
  walk:{seconds:6.4,input:()=>({forward:1}),view:'side',skip:3},
  start:{seconds:4,input:go(.5,4,{forward:1}),view:'side'},
  stop:{seconds:5,input:go(-1,2.4,{forward:1}),view:'side',skip:1.6},
  back:{seconds:6,input:()=>({forward:-1}),view:'side',skip:2},
  strafe:{seconds:6,input:()=>({side:1}),view:'front',skip:2},
  turn:{seconds:5,input:go(.4,3.6,{steer:1}),view:'quarter'},
  curve:{seconds:7,input:()=>({forward:1,steer:.6}),view:'quarter',skip:2},
  boost:{seconds:5,input:all(go(.5,2.6,{forward:1,boost:true}),go(2.6,3.2,{forward:0})),view:'side'},
  dodge:{seconds:4,input:go(.5,1.3,{side:1,boost:true}),view:'front'},
  jump:{seconds:4,input:go(.5,.8,{jump:true}),view:'quarter'},
  leap:{seconds:5,input:all(go(0,4,{forward:1}),go(1.2,1.5,{jump:true})),view:'side'},
  tour:{seconds:16,input:all(go(1.2,5.5,{forward:1}),go(3.4,5,{steer:.8}),go(6.5,8.2,{steer:-1}),go(8.8,10.2,{forward:1,boost:true}),go(11.4,11.6,{jump:true})),view:'quarter'},
  limp:wears(['knee.L'],'front'),
  hobble:wears(['knee.L','hip.L','ankle.L'],'front'),
  wade:wears(['knee.L','knee.R','hip.L','hip.R'],'front'),
  sway:wears(['gyro'],'front'),
  slump:wears(['reactor','optics'],'quarter')
}
