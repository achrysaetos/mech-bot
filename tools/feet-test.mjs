// Feet move, they never jump: a change of mind, a stance, a hit or another mech in the way must not
// carry a foot off in one tick, nor leave it behind. Run on every mech, with a stance of its own or a borrowed one.
import assert from 'node:assert/strict'
import {Battle} from '../src/combat/battle.js'
import {Drive, SKID, turned} from '../src/mech/drive.js'
import {loadMech, mechIds} from './mechs.mjs'

// Metres an ankle may move in one tick, seen from the mech, and how far the hips may sink, on both feet and on a knee.
const TICK=120,JUMP=.35,LOW=.68,DEEP=.5
const plain={start:'hold',speed:0,turn:0,stop:1,limit:2,bite:null,move:null,feet:null,gives:{},carried:{}}
const kneel={...plain,name:'Kneel',kind:'kneel',in:.9,out:1,feet:{L:{at:[1.7,0,1.7]},R:{at:[-1.6,0,-2.6],heel:1.05}}}
const guard={...plain,name:'Trade',kind:'trade',in:.35,out:.25,speed:.45,turn:.6,feet:{R:{at:[-2.35,0,-1.55],yaw:-.3}}}

function watch(d){
  const hip=d.legs[0].spec.joints[0],tall=d.joints[hip].p.y;let last=null
  const w={kneels:d.mech.brace?.kind==='kneel',jump:0,low:1,off:0,see(){
    const now=d.legs.map(l=>l.ankle.clone())
    if(last)now.forEach((p,i)=>w.jump=Math.max(w.jump,p.distanceTo(last[i])))
    last=now;w.low=Math.min(w.low,(d.joints[hip].p.y-d.altitude)/tall)
    if(d.stand.set&&d.stand.locked)for(const l of d.legs)w.off=Math.max(w.off,d.walker.off(l))
  }}
  return w
}
function drive(mech,seconds,input,act){
  const d=new Drive(mech),w=watch(d)
  for(let i=0;i<seconds*TICK;i++){act?.(d,i);d.step(input(i/TICK));d.pose();w.see()}
  return {w,d}
}
const smooth=({w},what,low=LOW)=>{assert.ok(w.jump<JUMP,what+': a foot jumps '+w.jump.toFixed(2)+' m');assert.ok(w.low>low,what+': the hips sink to '+Math.round(w.low*100)+'%')}
// Moments of a stride at which something happens.
const moments=[...Array(9)].map((_,i)=>2+i*.17)
const shove=(at,far)=>(d,i)=>{if(i===Math.round(at*TICK))d.push.x+=far*SKID}

const tests={
  'when the pilot lets go, turns back or steps aside'(m){
    for(const t of moments)for(const to of [{},{forward:-1},{side:1}])smooth(drive(m,t+1.2,s=>s<t?{forward:1}:to),m.id+' '+JSON.stringify(to))
  },
  'when a hit shoves a walking mech'(m){
    for(const t of moments)smooth(drive(m,t+1.2,()=>({forward:1}),shove(t,.3)),m.id)
  },
  'on the way into a stance, from a walk and from the thrusters'(m){
    for(const brace of [kneel,guard,m.brace].filter(Boolean)){
      for(const t of moments)smooth(drive({...m,brace},t+1.8,s=>s<t?{forward:1}:{brace:true}),m.id+' '+brace.name,DEEP)
      smooth(drive({...m,brace},4,s=>s<1?{forward:1,boost:true}:{brace:true}),m.id+' '+brace.name+' after a dash',DEEP)
    }
  },
  'when a hit shoves a mech in its stance, and the kneeling foot still ends up right'(m){
    for(const t of [.1,.3,.5,.8,3]){
      const run=drive({...m,brace:kneel},5,()=>({brace:true}),shove(t,.3));smooth(run,m.id+' at '+t,DEEP)
      assert.ok(Math.abs(run.d.walker.leg('R').roll-1.05)<.02,m.id+' at '+t+': heel at '+run.d.walker.leg('R').roll)
    }
  },
  'when another mech walks into one that has locked its feet'(m,other){
    for(const brace of [kneel,m.brace?.speed===0&&m.brace].filter(Boolean)){
      const b=new Battle({fighters:[{mech:{...m,brace}},{mech:other,at:[0,12],yaw:Math.PI}],toughness:99}),w=watch(b.fighters[0].drive)
      for(let i=0;i<900;i++){b.step([{brace:true},{forward:+(i>240)}]);w.see()}
      smooth({w},m.id+' '+brace.name,DEEP);assert.ok(w.off<.12,m.id+' '+brace.name+': a foot is left '+w.off.toFixed(2)+' m behind')
    }
  },
  'when it sidesteps, from standing and from a walk: no foot in the other one, and the hips stay up'(m){
    const wide=Math.max(...m.hit.filter(h=>h.shape==='box'&&/^ankle/.test(h.joint)).map(h=>2*h.half[0]))
    for(const first of [{},{forward:1}])for(const then of [{side:1},{side:-1},{forward:1,side:1},{forward:-1,side:1}]){
      let near=9,drop=0
      drive(m,8,s=>s<2?first:then,(d,i)=>{
        const [a,b]=d.legs,aside=turned(a.sole.clone().sub(b.sole),-d.yaw)
        drop=Math.max(drop,-d.walker.drop)
        if(i>4*TICK&&!d.walker.active)near=Math.min(near,aside.x*(a.s-b.s)/2)
      })
      const what=m.id+' '+JSON.stringify([first,then])
      assert.ok(near>wide,what+': feet '+near.toFixed(2)+' m apart, a foot is '+wide.toFixed(2)+' m wide');assert.ok(drop<.45,what+': the legs pull the hips down '+drop.toFixed(2)+' m')
    }
  }
}
const mechs=await Promise.all(mechIds().map(loadMech)),other=mechs.find(m=>m.id==='kestrel')
let failed=0
for(const [name,test] of Object.entries(tests))for(const m of mechs){
  try{test(m,other);console.log('ok  ',m.id,name)}catch(e){failed++;console.log('FAIL',m.id,name+'\n    ',e.message)}
}
process.exitCode=failed?1:0
