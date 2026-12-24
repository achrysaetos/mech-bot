// Feet move, they never jump: a change of mind, a stance, a hit, another mech in the way or worn machinery must
// not carry a foot off in one tick, nor leave it behind. Run on every mech, with a stance of its own or a borrowed one.
// node tools/feet-test.mjs [words of a test]
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {Drive, SKID, turned} from '../src/mech/drive.js'
import {loadMech, mechIds} from './mechs.mjs'
import {wound} from './motion/wound.mjs'

// Metres an ankle may move in one tick, seen from the mech, and how far the legs may pull the hips down, as a
// share of their height.
const TICK=120,JUMP=.35,PULL=.08
const plain={start:'hold',speed:0,turn:0,stop:1,limit:2,bite:null,move:null,feet:null,gives:{},carried:{}}
const kneel={...plain,name:'Kneel',kind:'kneel',in:.9,out:1,feet:{L:{at:[1.7,0,1.7]},R:{at:[-1.6,0,-2.6],heel:1.05}}}
const guard={...plain,name:'Trade',kind:'trade',in:.35,out:.25,speed:.45,turn:.6,feet:{R:{at:[-2.35,0,-1.55],yaw:-.3}}}

function watch(d){
  let last=null
  const tall=d.legs[0].h.y
  const w={jump:0,drop:0,off:0,see(){
    const now=d.legs.map(l=>l.ankle.clone())
    if(last)now.forEach((p,i)=>w.jump=Math.max(w.jump,p.distanceTo(last[i])))
    last=now;w.drop=Math.max(w.drop,-d.walker.drop/tall)
    if(d.stand.set&&d.stand.locked)for(const l of d.legs)w.off=Math.max(w.off,d.walker.off(l))
  }}
  return w
}
function drive(mech,seconds,input,act){
  const d=new Drive(mech),w=watch(d)
  for(let i=0;i<seconds*TICK;i++){act?.(d,i);d.step(input(i/TICK));d.pose();w.see()}
  return {w,d}
}
const size=mech=>(mech.joints['hip.L'].at[1])/5.5
const smooth=({w},what)=>{assert.ok(w.jump<JUMP,what+': a foot jumps '+w.jump.toFixed(2)+' m');assert.ok(w.drop<PULL,what+': the legs pull the hips down '+Math.round(w.drop*100)+'%')}
// Moments of a stride at which something happens.
const moments=[...Array(9)].map((_,i)=>2+i*.17)
const shove=(at,far)=>(d,i)=>{if(i===Math.round(at*TICK))d.push.x+=far*SKID}

// A walk with worn machinery. `see` gets every tick from the third second on.
const STAGES=[0,.3,.6,1]
function march(mech,wear,seconds,input,see){
  return drive(mech,seconds,input,(d,i)=>{if(!i)wound(d,wear);if(i>3*TICK)see?.(d,i)})
}
const hip=(d,s)=>d.joints['hip.'+s].p.y,across={L:'R',R:'L'}

const tests={
  'on a worn knee: the hips dip on its side in every step, deeper the more it is worn'(m){
    for(const side of ['L','R']){
      let sound=0,before=null
      for(const wear of STAGES){
        // How high the hip of this side rides, on average, each time that its foot is on the floor.
        const rides=[];let sum=0,n=0
        march(m,{['knee.'+side]:wear},12,()=>({forward:1}),d=>{
          const {active,legs}=d.walker
          if(!active||legs[active.id].id!==side){sum+=hip(d,side);n++}else if(n){rides.push(sum/n);sum=n=0}
        })
        const now=rides.slice(1).reduce((a,b)=>a+b)/(rides.length-1),what=m.id+' '+side+' at '+wear
        assert.ok(rides.length>2,what+' walks')
        if(!wear)sound=now
        else{
          assert.ok(rides.slice(1).every(y=>sound-y>.3*wear*size(m)),what+' dips '+rides.slice(1).map(y=>(sound-y).toFixed(2))+' m')
          assert.ok(before-now>.05*size(m),what+' dips only '+(before-now).toFixed(2)+' m further than before')
        }
        before=now
      }
      assert.ok(sound-before<1.5*size(m),m.id+' '+side+' sinks '+(sound-before).toFixed(2)+' m onto a dead knee')
    }
  },
  'a dead ankle stands turned out, hangs its toes, and stays where it stands'(m){
    const pose=(wear)=>{
      const o={out:0,n:0,toe:0,air:0,slide:0},fore=new Vector3();let last=null
      march(m,wear,8,()=>({forward:1}),d=>{
        const l=d.legs.find(l=>l.id==='R'),air=d.walker.active?.id!==undefined&&d.legs[d.walker.active.id]===l;fore.set(0,0,1).applyQuaternion(d.joints['ankle.R'].q)
        if(air){last=null;o.toe+=fore.y;o.air++;return}
        o.out+=Math.atan2(-fore.x,fore.z);o.n++;if(last)o.slide=Math.max(o.slide,l.sole.distanceTo(last));last=l.sole.clone()
      })
      return {...o,out:o.out/o.n,toe:o.toe/o.air}
    }
    const a=pose({}),b=pose({'ankle.R':1}),by=b.out-a.out
    assert.ok(by>.3,m.id+' turns it out '+by.toFixed(2));assert.ok(b.toe<a.toe-.1,`${m.id} toes ${b.toe.toFixed(2)} after ${a.toe.toFixed(2)}`);assert.ok(b.slide<.02,m.id+' slides '+b.slide.toFixed(3)+' m in one tick')
  },
  'put somewhere on two dead knees, it is as low as it was'(m){
    let before=0,most=0
    const wear={'knee.L':1,'knee.R':1}
    drive(m,6.5,()=>({}),(d,i)=>{if(!i)wound(d,wear);const {y}=d.joints.base.p;if(i===5*TICK){before=y;d.place({at:[4,0]})}if(i>5*TICK)most=Math.max(most,Math.abs(y-before))})
    assert.ok(most<.5,m.id+' moves '+most.toFixed(2)+' m')
  },
  'whatever is worn, no foot jumps and nothing jerks'(m){
    const go=t=>t<3?{forward:1}:t<4.2?{}:t<6?{side:1}:t<7?{forward:-1}:t<8?{forward:1,steer:1}:{}
    const sets=side=>[['knee'],['hip'],['ankle'],['knee','hip','ankle']].map(kinds=>kinds.map(k=>k+'.'+side)).concat([['knee.L','knee.R','hip.L','hip.R'],['gyro','knee.'+side]])
    let usual=0
    for(const [i,wear] of STAGES.entries())for(const works of wear?sets(i%2?'L':'R'):[[]]){
      let last=null,fast=null,jerk=0
      const run=march(m,Object.fromEntries(works.map(id=>[id,wear])),9.5,go,d=>{
        const at=hip(d,'L'),v=last===null?null:at-last
        if(fast!==null)jerk=Math.max(jerk,Math.abs(v-fast)*TICK)
        fast=v;last=at
        for(const n in d.joints)assert.ok(Number.isFinite(d.joints[n].p.y),m.id+' '+works+' at '+wear+' loses its '+n)
      })
      const what=m.id+' '+works+' at '+wear
      smooth(run,what)
      if(!wear)usual=jerk
      // A gun that touches the floor may move the hips by up to 2 cm in one tick.
      assert.ok(jerk<1.9*usual+1.6,what+': the hips change their speed by '+jerk.toFixed(1)+' m/s in a tick, walking whole by '+usual.toFixed(1))
    }
  },
  'standing still it rests on the good leg, with the bad knee bent, and a mended leg leaves no trace'(m){
    const rest=drive(m,14,()=>({})).d
    for(const side of ['L','R']){
      const {d}=drive(m,5,()=>({}),(d,i)=>{if(!i)wound(d,{['knee.'+side]:.7})}),{legs}=d.walker
      const load=s=>legs.find(l=>l.id===s).load
      assert.ok(load(across[side])>load(side)+.4,m.id+' puts its weight on the bad '+side)
      assert.ok(hip(d,across[side])-hip(d,side)>.04*size(m),m.id+' '+side+': the hips are level')
      wound(d);for(let i=0;i<9*TICK;i++){d.step({});d.pose()}
      assert.ok(d.ails.leg[side].knee<.001&&Math.abs(hip(d,side)-hip(rest,side))<.12*size(m),m.id+' still limps')
    }
  },
  'when the pilot lets go, turns back or steps aside'(m){
    for(const t of moments)for(const to of [{},{forward:-1},{side:1}])smooth(drive(m,t+1.2,s=>s<t?{forward:1}:to),m.id+' '+JSON.stringify(to))
  },
  'when it comes off its thrusters: it walks on another way, or is off again before its feet have settled'(m){
    for(const go of [{forward:1},{side:-1},{forward:-1,side:1}]){
      const what=m.id+' '+JSON.stringify(go),on={...go,boost:true}
      for(const to of [{forward:1,side:1},{side:1}])smooth(drive(m,3.4,t=>t<.3?{}:t<1.3?on:to),what+' then '+JSON.stringify(to))
      for(const gap of [.78,.82])smooth(drive(m,1.2+gap,t=>t<.3?{}:t<.9?on:t<.9+gap?{}:{side:1,boost:true}),what+' again after '+gap+' s')
    }
  },
  'when a hit shoves a walking mech'(m){
    for(const t of moments)smooth(drive(m,t+1.2,()=>({forward:1}),shove(t,.3)),m.id)
  },
  'on the way into a stance, from a walk and from the thrusters'(m){
    for(const brace of [kneel,guard,m.brace].filter(Boolean)){
      for(const t of moments)smooth(drive({...m,brace},t+1.8,s=>s<t?{forward:1}:{brace:true}),m.id+' '+brace.name)
      smooth(drive({...m,brace},4,s=>s<1?{forward:1,boost:true}:{brace:true}),m.id+' '+brace.name+' after a dash')
    }
  },
  'when a hit shoves a mech in its stance, and the kneeling foot still ends up right'(m){
    for(const t of [.1,.3,.5,.8,3]){
      const run=drive({...m,brace:kneel},5,()=>({brace:true}),shove(t,.3));smooth(run,m.id+' at '+t)
      assert.ok(Math.abs(run.d.walker.leg('R').roll-1.05)<.02,m.id+' at '+t+': heel at '+run.d.walker.leg('R').roll)
    }
  },
  'when another mech walks into one that has locked its feet'(m,other){
    for(const brace of [kneel,m.brace?.speed===0&&m.brace].filter(Boolean)){
      const b=new Battle({fighters:[{mech:{...m,brace}},{mech:other,at:[0,12],yaw:Math.PI}],toughness:99}),w=watch(b.fighters[0].drive)
      for(let i=0;i<900;i++){b.step([{brace:true},{forward:+(i>240)}]);w.see()}
      smooth({w},m.id+' '+brace.name);assert.ok(w.off<.12,m.id+' '+brace.name+': a foot is left '+w.off.toFixed(2)+' m behind')
    }
  },
  'when it sidesteps, from standing and from a walk: no foot in the other one, and the hips stay up'(m){
    const wide=Math.max(...m.hit.filter(h=>h.shape==='box'&&/^ankle/.test(h.joint)).map(h=>2*h.half[0]))
    for(const first of [{},{forward:1}])for(const then of [{side:1},{side:-1},{forward:1,side:1},{forward:-1,side:1}]){
      let near=9,drop=0
      drive(m,8,s=>s<2?first:then,(d,i)=>{
        const [a,b]=d.legs,aside=turned(a.sole.clone().sub(b.sole),-d.yaw)
        drop=Math.max(drop,-d.walker.drop/a.h.y)
        if(i>4*TICK&&!d.walker.active)near=Math.min(near,aside.x*(a.s-b.s)/2)
      })
      const what=m.id+' '+JSON.stringify([first,then])
      assert.ok(near>wide,what+': feet '+near.toFixed(2)+' m apart, a foot is '+wide.toFixed(2)+' m wide');assert.ok(drop<PULL,what+': the legs pull the hips down '+Math.round(drop*100)+'%')
    }
  }
}
const mechs=await Promise.all(mechIds().map(loadMech)),other=mechs.find(m=>m.id==='kestrel')
const only=process.argv.slice(2).join(' ');let failed=0
for(const [name,test] of Object.entries(tests))if(name.includes(only))for(const m of mechs){
  try{test(m,other);console.log('ok  ',m.id,name)}catch(e){failed++;console.log('FAIL',m.id,name+'\n    ',e.message)}
}
process.exitCode=failed?1:0
