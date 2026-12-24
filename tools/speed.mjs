// npm run speed [-- --mechs=a,b]    What a fight asks of the graphics card, against the budget.
// A mech with other gear on: --mechs=broadside+left:flamethrower+armor:heavy,kestrel+shoulders:napalm
// Counts only: this may run on a machine that draws in software, where times mean nothing.
// The numbers and the reasons are in src/speed/README.md. It fails when a limit is passed.
import {statSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'
import {read} from '../src/armory/loadout.js'

const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const duel=flags.mechs?.split(',')??['kestrel','thunderhead']
const entries=duel.map(words=>{const [id,...wear]=words.split('+');return wear.length?{id,loadout:read(wear.join())}:{id}})
const LIMITS={triangles:600e3,calls:100,shaders:0,geometries:0,textures:0,'card memory, MB':400,'page, MB':12}
// How much memory every texture and target takes on the card. Counted where the browser hands them over.
function ledger(){
  const gl=WebGL2RenderingContext.prototype,held=new Map(),bound=new WeakMap(),slots=new WeakMap()
  const SIZE={[0x8058]:4,[0x8C43]:4,[0x881A]:8,[0x8814]:16,[0x8C3A]:4,[0x8229]:1,[0x822B]:2,[0x822D]:2,[0x822F]:4,[0x822E]:4,[0x8230]:8,[0x81A5]:2,[0x81A6]:4,[0x8CAC]:4,[0x88F0]:4,[0x8CAD]:8,[0x8D62]:2}
  const size=f=>SIZE[f]??4
  const wrap=(name,after)=>{const own=gl[name];gl[name]=function(...a){const out=own.apply(this,a);after.call(this,...a);return out}}
  const at=(ctx,target)=>{const k=target>=0x8515&&target<=0x851A?0x8513:target;return slots.get(ctx)?.get(bound.get(ctx)??0)?.[k]}
  wrap('activeTexture',function(unit){bound.set(this,unit)})
  wrap('bindTexture',function(target,t){
    if(!slots.has(this))slots.set(this,new Map())
    const units=slots.get(this),unit=bound.get(this)??0
    if(!units.has(unit))units.set(unit,{})
    units.get(unit)[target]=t
  })
  wrap('texStorage2D',function(target,levels,f,w,h){const t=at(this,target);if(t)held.set(t,w*h*size(f)*(levels>1?4/3:1)*(target===0x8513?6:1))})
  wrap('texStorage3D',function(target,levels,f,w,h,d){const t=at(this,target);if(t)held.set(t,w*h*d*size(f)*(levels>1?4/3:1))})
  wrap('texImage2D',function(target,level,f,w,h){const t=at(this,target);if(t&&level===0&&typeof h==='number')held.set(t,Math.max(held.get(t)??0,w*h*size(f)))})
  wrap('deleteTexture',function(t){held.delete(t)})
  let buffer=null
  wrap('bindRenderbuffer',function(_,b){buffer=b})
  wrap('renderbufferStorage',function(_,f,w,h){if(buffer)held.set(buffer,w*h*size(f))})
  wrap('renderbufferStorageMultisample',function(_,n,f,w,h){if(buffer)held.set(buffer,w*h*size(f)*Math.max(1,n))})
  wrap('deleteRenderbuffer',function(b){held.delete(b)})
  window.cardMemory=()=>[...held.values()].reduce((a,b)=>a+b,0)/1048576
}
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:480,height:300}})
  page.on('pageerror',e=>console.error(e.stack))
  await page.addInitScript(ledger)
  await page.goto(pageURL('?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match&&document.body.classList.contains('ready'),null,{timeout:120000})
  // Sample the fight four times a second, and look where it draws the most.
  const found=await page.evaluate(async duel=>{
    arena.suspend(true);await speed.begin(duel,7)
    const {r}=speed,made=()=>({shaders:r.info.programs.length,geometries:r.info.memory.geometries,textures:r.info.memory.textures})
    const start=made(),news=[]
    let had=start,most={triangles:0},recent=[]
    for(let at=0;at<70&&arena.match.phase!=='over';at+=.5){
      const {events}=speed.skip(.5)
      recent=events
      const {steps}=speed.steps(1),all=steps.filter(s=>s.triangles>4),main=all.toSorted((a,b)=>b.triangles-a.triangles)[0]
      if(main.triangles>most.triangles)most={at,...main,steps}
      const now=made(),more=Object.keys(now).filter(k=>now[k]>had[k])
      if(more.length)news.push({at,what:more.map(k=>now[k]-had[k]+' '+k).join(', '),after:recent.join(' ')})
      had=now
    }
    return {most,news,grew:Object.fromEntries(Object.keys(had).map(k=>[k,had[k]-start[k]])),total:had,memory:cardMemory()}
  },entries)
  const {most,grew}=found,page_=statSync('index.html').size/1048576
  const rows={triangles:most.triangles,calls:most.steps.filter(s=>s.name===most.name).reduce((n,s)=>n+s.calls,0),...grew,'card memory, MB':found.memory,'page, MB':page_}
  console.log(duel.join(' against ')+', busiest picture at '+most.at+' s:')
  for(const s of most.steps)if(s.calls)console.log('  '+s.name.padEnd(24)+String(s.calls).padStart(5)+' calls'+s.triangles.toLocaleString('en').padStart(11)+' triangles')
  for(const n of found.news)console.log('  made at '+n.at+' s: '+n.what+(n.after?'   after '+n.after:''))
  let over=0
  for(const [k,limit] of Object.entries(LIMITS)){
    const bad=rows[k]>limit
    over+=bad
    console.log((bad?'OVER ':'ok   ')+(k+(k in grew?' made during the fight':'')).padEnd(36)+(+rows[k].toFixed(1)).toLocaleString('en').padStart(10)+'  of '+limit.toLocaleString('en'))
  }
  if(over&&!('loose' in flags))process.exitCode=1
}finally{await browser.close()}
