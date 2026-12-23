// Battle damage without a browser: whole fights with real bodies, repairs and saved damage.
//   node tools/damage-test.mjs [seed] [a,b]
import assert from 'node:assert/strict'
import {Group, Vector3} from 'three'
import './assets.mjs'
import {Match} from '../src/arena/match.js'
import {MechView} from '../src/mech/view.js'
import {loadMech} from './mechs.mjs'

const {Body}=await import('../src/arena/wreck.js')
const [seed='5',pair='kestrel,thunderhead']=process.argv.slice(2),mechs=await Promise.all(pair.split(',').map(loadMech))
const same=(a,b,what)=>{for(let i=0;i<b.length;i++)if(a[i]!==b[i])assert.fail(what+' differs at '+i+': '+a[i]+' instead of '+b[i])}
function stage(match){
  const bursts={},root=new Group(),fx={match,burst(kind,at){bursts[kind]=(bursts[kind]||0)+1;assert(Number.isFinite(at.x+at.y+at.z),kind+' at no place')}}
  return {bursts,root,bodies:match.battle.fighters.map(fighter=>{
    const view=new MechView(fighter.mech);root.add(view.root)
    return new Body(fighter,view,{lamp:null,root:new Group(),update(){}},fx)
  })}
}
const sound=body=>{
  const {shell}=body.hull,{view}=body
  if(!shell)return
  const total=view.names.length+view.spares.length,{index,position,bone,used}=shell
  for(let i=0;i<used;i++)assert(index[i]*3<position.length,'index out of range')
  for(let i=0;i<used;i++){const v=index[i];if(!Number.isFinite(position[v*3]+position[v*3+1]+position[v*3+2])||bone[v*4]>=total)assert.fail('bad vertex '+v)}
}
const whole=body=>{
  const {shell}=body.hull,{base}=shell
  same(shell.index,base.index.array,'index');same(shell.bone,base.attributes.skinIndex.array,'bone')
  assert.equal(shell.index.subarray(base.index.count).findIndex(n=>n),-1,'triangles left over after repairs')
  assert.equal(body.hull.free.length,body.view.spares.length,'bones still in use after repairs')
  assert.equal(body.view.loose.size,0);assert.equal(body.pieces.length,0)
}

const match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.7}})),seed:+seed}),{bursts,bodies}=stage(match)
const cost={event:[],update:[]},time=(list,f,what)=>{const t=performance.now();f();const ms=performance.now()-t;list.push([ms,what])}
let ticks=0,hits=0,real=0,over=0
while(over<120*8&&ticks++<120*400){
  for(const e of match.step()){
    time(cost.event,()=>{for(const b of bodies)b.event(e,match)},e.type+' '+(e.zone??'')+' '+(e.weapon??''))
    if(e.type==='hit'&&e.weapon&&match.battle.fighters[e.by]?.weapons[e.weapon]){
      hits++
      if(e.surface){real++;assert(e.surface.at.every(Number.isFinite)&&Math.abs(new Vector3(...e.surface.normal).length()-1)<1e-3)}
    }
  }
  if(ticks%2===0)time(cost.update,()=>{for(const b of bodies)b.update(1/60)},'')
  if(match.phase==='over')over++
}
const worst=l=>l.sort((a,b)=>b[0]-a[0]).slice(0,5).map(([ms,w])=>ms.toFixed(1)+' '+w).join(', '),mean=l=>(l.reduce((s,[ms])=>s+ms,0)/l.length).toFixed(2)
console.log('seed',seed,Math.round(match.battle.time)+' s,',hits,'hits,',real,'on real armour')
bodies.forEach((b,i)=>{
  sound(b)
  const {hull}=b,stages=[0,0,0,0,0];for(const p of hull.plates)stages[p.stage]++
  console.log(b.view.mech.id,JSON.stringify({plates:{whole:stages[0],bent:stages[1],holed:stages[2],hanging:stages[3],gone:stages[4]},marks:hull.scars.list.length,pieces:b.pieces.length,ropes:hull.ropes.length,bones:hull.free.length,
    lost:Object.values(b.zones).filter(z=>z.gone||z.lost).map(z=>z.name),room:hull.shell&&+(hull.shell.used/hull.shell.index.length).toFixed(2)}))
})
console.log('events: mean',mean(cost.event.filter(c=>c[0]>.05)),'ms, worst',worst(cost.event));console.log('updates: mean',mean(cost.update),'ms, worst',worst(cost.update));console.log('effects',JSON.stringify(bursts))
assert(real/hits>.9,'most hits must find the armour')

// Saved damage comes back on another body in the same shape.
for(const [i,b] of bodies.entries()){
  const text=JSON.stringify(b.save()),other=stage(new Match({entries:mechs.map(mech=>({mech})),seed:+seed})).bodies[i]
  other.load(JSON.parse(text));sound(other)
  const off=body=>new Set([...body.hull.plates.filter(p=>p.stage>3).flatMap(p=>p.pieces),...body.hull.log.flatMap(l=>l.also??[])]),gone=body=>{const plates=off(body);return body.hull.shell.owned.map((o,id)=>o.gone&&!plates.has(id)?id:-1).filter(id=>id>=0).join()},stages=body=>body.hull.plates.map(p=>Math.min(p.stage,2)+(p.stage>3)).join('')
  assert.equal(gone(other),gone(b));assert.equal(stages(other),stages(b))
  assert.equal(JSON.stringify(other.save().hull.marks.length),JSON.stringify(b.save().hull.marks.length))
  console.log(mechs[i].id,'saves',Math.round(text.length/1024)+' KiB')
  for(const z of Object.keys(other.zones))other.mend(z)
  other.update(1/60);whole(other)
}
for(const b of bodies){for(const z of Object.keys(b.zones))b.mend(z);whole(b);sound(b)}
console.log('damage ok')
