// A wide net for a pose that jumps. Every mech goes through a whole fight with every kind of wear: the largest turn
// of a joint and the largest step of the hips in one tick, and how deep its arms go. The whole mech is the measure.
//   node tools/motion/net.mjs [mech,mech] [set,set]
import {Quaternion} from 'three'
import {Battle} from '../../src/combat/battle.js'
import {hull} from '../../src/mech/hull.js'
import {crane} from '../../src/arsenal/index.js'
import {loadMech, mechIds} from '../mechs.mjs'

const both=(...kinds)=>kinds.flatMap(k=>[k+'.L',k+'.R']),dead=(...ids)=>Object.fromEntries(ids.map(id=>[id,1]))
export const SETS={
  whole:()=>({}),...Object.fromEntries(['hip.L','knee.L','knee.R','ankle.L','shoulder.L','shoulder.R','elbow.R','gyro','reactor','optics','thruster.L'].map(id=>[id,()=>dead(id)])),
  knees:()=>dead(...both('knee')),ankles:()=>dead(...both('ankle')),core:()=>dead(...both('knee'),'gyro','reactor'),shoulders:()=>dead(...both('shoulder')),
  arms:()=>dead(...both('shoulder','elbow','knee')),most:m=>Object.fromEntries(Object.keys(m.works).map(id=>[id,.7])),all:m=>dead(...Object.keys(m.works))
}
// What it does, and from which second on.
const PLAY=[['walk',1,{forward:1}],['zigzag',3.5,t=>({forward:t%1.4<.7?1:-1,side:t%2.2<1.1?1:-1,steer:t%3<1.5?1:-1})],['boost',7,{forward:1,boost:true}],['stop',9.2,{}],['jump',10.6,t=>({forward:1,jump:t<10.8})],
  ['idle',13,{aim:null}],['stroll',14.6,{aim:null,forward:1}],['raise',17.5,{}],['guns',18.5,t=>({primary:true,secondary:true,special:t>21})],['jam',24,t=>({primary:t<24.6,secondary:t<24.6})],['stance',28,{brace:true}],['up',31.5,{}],['swap',33,{swap:true}]]
const FAR=[4,26],arm=(mech,n)=>{for(;n;n=mech.joints[n].parent)if(/^(shoulder|elbow)\.[LR]$/.test(n))return n.at(-1);return null}
export function net(mech,foe,wear,{until=37,see}={}){
  const battle=new Battle({seed:1,toughness:400,arena:{radius:300,solids:[]},fighters:[{mech,team:0,at:[0,-60],yaw:0},{mech:foe,team:1,at:[0,140],yaw:Math.PI}]}),[f,e]=battle.fighters,{drive}=f
  const names=Object.keys(mech.joints).filter(n=>/^(base|waist|chest|neck|(shoulder|pauldron|elbow|wrist|hip|knee|ankle)\.[LR])$/.test(n)||mech.joints[n].aim),parts=Object.values(hull(mech)).map(p=>({p,side:arm(mech,p.joint)})).filter(o=>o.side),q=new Quaternion()
  const turn={by:0},step={by:0},low={L:{by:9},R:{by:9}},joints={};let last=null,mark=''
  f.wound(wear)
  for(let i=0;i<until*120;i++){
    const t=i/120,row=PLAY.findLast(r=>r[1]<=t),was=mark;mark=row?.[0]??'stand'
    if(mark==='jam'&&was!=='jam')for(const w of Object.values(f.weapons))if(w.spec.kind!=='missile'){w.jam={left:1.6,time:1.6};w.phase='ready';w.left=0}
    if(mark==='swap'&&was!=='swap')battle.drop?.('cutter',{at:[f.drive.pos.x+Math.sin(drive.yaw)*FAR[0]+3,f.drive.pos.z+Math.cos(drive.yaw)*FAR[0]],yaw:2.4})
    battle.step([{aim:e.centre.toArray(),...typeof row?.[2]==='function'?row[2](t):row?.[2]},{}])
    if(!f.alive)break
    f.heat=Math.min(f.heat,60)
    const now=names.map(n=>{const {q:to}=drive.joints[n],{parent}=mech.joints[n];return parent?q.copy(drive.joints[parent].q).invert().multiply(to).clone():to.clone()}),y=drive.joints.base.p.clone();y.y-=drive.altitude
    if(last&&t>.2){
      now.forEach((to,k)=>{const by=to.angleTo(last.now[k])*180/Math.PI,n=names[k];if(by>(joints[n]?.by??0))joints[n]={by,t,mark};if(by>turn.by)Object.assign(turn,{by,what:n,t,mark})})
      const by=y.distanceTo(last.y);if(by>step.by)Object.assign(step,{by,t,mark})
    }
    last={now,y}
    see?.({t,f,mark,battle})
    if(i%6===0)for(const {p,side} of parts){const by=drive.rig.lowest(p);if(by<low[side].by)Object.assign(low[side],{by,t,mark})}
  }
  return {turn,step,low,joints}
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  const [ids,sets]=process.argv.slice(2).map(a=>a.split(',')),foe=await loadMech('stiletto'),n=(o,k,unit)=>`${o.by.toFixed(k)} ${unit} (${o.what?o.what+', ':''}${o.mark} ${o.t?.toFixed(1)})`
  for(const id of ids?.[0]?ids:mechIds()){
    const own=await loadMech(id),mech=own.hand?own.refit([crane.cutter]):own
    for(const set of sets??Object.keys(SETS)){
      const o=net(mech,foe,SETS[set](mech))
      console.log(id.padEnd(11),set.padEnd(10),'turn',n(o.turn,1,'deg').padEnd(38),'hips',n(o.step,2,'m').padEnd(22),'low',n(o.low.L,2,'m').padEnd(22),n(o.low.R,2,'m'))
    }
  }
}
