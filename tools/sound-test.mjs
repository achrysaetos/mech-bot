// Every recipe gives clean samples, and the page plays them: it starts with the first click, bakes without a
// request, stands still with the fight, follows M, and stays below full scale.
import assert from 'node:assert/strict'
import {readdirSync, readFileSync, statSync} from 'node:fs'
import {cook, order, recipes} from '../src/sound/bake.js'
import {peak, loudness} from '../src/sound/dsp.js'
import {GUNS} from '../src/sound/guns.js'
import {loadMech, mechIds} from './mechs.mjs'
import {launch, pageURL} from './browser.mjs'
import {load} from './clips.mjs'

// Every recording has to be ours to use, and all of them together have to stay small.
const folder='src/sound/clips/',credits=JSON.parse(readFileSync(folder+'credits.json','utf8')),files=readdirSync(folder).filter(f=>f.endsWith('.mp3'))
assert.deepEqual(files.map(f=>f.slice(0,-4)).sort(),Object.keys(credits).sort(),'recordings and credits do not match')
for(const [name,c] of Object.entries(credits))assert.ok(c.licence==='CC0 1.0'&&c.freesound&&c.by,name+' is not credited as public domain')
assert.ok(files.reduce((sum,f)=>sum+statSync(folder+f).size,0)<1100*1024,'the recordings are too big for the page')
await load()
const mechs=await Promise.all(mechIds().map(loadMech)),wanted=order(mechs)
// A gun that nobody has written a recipe for still has to sound like something.
wanted.guns.push(...[['shell',90,1,.1,150,1],['beam',12,3,.1,0,0],['missile',10,8,.05,40,0]].map(([kind,damage,burst,gap,speed,windup],i)=>({id:'new'+i,kind,damage,burst,gap,speed,windup,cooldown:2,windups:[windup]})))
const all=recipes(wanted)
for(const m of mechs)for(const w of Object.values(m.weapons))assert.ok(all['gun.'+(GUNS[w.id]?w.id:w.id.replace(/[LR]$/,''))+'.shot'],'no shot for '+w.id)
for(const [name,recipe] of Object.entries(all)){
  const {takes,loops}=cook(name,recipe)
  for(const x of takes){
    assert.ok(x.every(Number.isFinite),name+' has a sample that is not a number')
    assert.ok(x.length>400,name+' is empty')
    if(name==='place.echo')continue
    assert.ok(Math.abs(loudness(x)+18)<.5,name+' is not levelled')
    if(loops){
      let step=0;for(let i=1;i<x.length;i++)step=Math.max(step,Math.abs(x[i]-x[i-1]))
      assert.ok(Math.abs(x[0]-x.at(-1))<=step*1.05+1e-3,name+' clicks where it goes round')
    }else assert.ok(Math.abs(x.at(-1))<peak(x)*.02,name+' is cut off')
  }
}
console.log(Object.keys(all).length,'sounds OK')

const browser=await launch(),errors=[],requests=[]
try{
  const page=await browser.newPage({viewport:{width:640,height:360}})
  page.on('pageerror',e=>errors.push(e.message)&&console.error(e.stack));page.on('console',m=>{if(['error','warning'].includes(m.type())&&/audio|sound/i.test(m.text()))errors.push(m.text())})
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  assert.equal(await page.evaluate(()=>sound.context),null,'sound before the first click')
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match&&document.body.classList.contains('ready'),null,{timeout:120000})
  const until=(what,f)=>page.waitForFunction(f,null,{timeout:60000}).catch(()=>assert.fail(what))
  await until('it never starts',()=>sound.context?.state==='running')
  await until('the worker never finishes',()=>sound.bank.stock.has('place.roar'))
  // Listen at the very end of the chain.
  await page.evaluate(()=>{
    const {mixer,context}=sound,a=context.createAnalyser();a.fftSize=32768;mixer.stop.connect(a)
    window.level=()=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return x.reduce((m,v)=>Math.max(m,Math.abs(v)),0)}
  })
  await until('the arena is silent',()=>level()>.01)
  await page.keyboard.press('m');await until('M does not turn it off',()=>level()<.0005)
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('mech-bot.sound')).off),'the choice is not kept')
  await page.keyboard.press('m');await until('M does not turn it on',()=>level()>.01)
  await page.keyboard.press('p');await until('it goes on while the fight is paused',()=>sound.context.state==='suspended')
  await page.keyboard.press('p');await until('it does not come back',()=>sound.context.state==='running')
  const top=await page.evaluate(()=>{let top=0;for(let i=0;i<600;i++){arena.advance(1/60);top=Math.max(top,level())}return [top,sound.mixer.voices.size]})
  assert.ok(top[0]<=1,'it clips');assert.ok(top[1]<=60,'too many voices: '+top[1])
  // A sound without a place would stop the fight: play every step of a crane drop.
  await page.evaluate(()=>{
    const {battle}=arena.match,rack=battle.drop('breach',{at:[12,9]})
    for(let k=0;k<3;k++){rack.left=.01;for(let i=0;i<4;i++)arena.advance(1/60)}
    battle.lift(rack);for(let i=0;i<4;i++)arena.advance(1/60)
  })
  assert.deepEqual(await page.evaluate(()=>sound.score.place.noises.map(n=>'place.'+n.kind).filter(n=>!sound.bank.stock.has(n))),[],'machines of the arena without a sound')
  await page.click('.ar-leave');await until('it plays outside the arena',()=>sound.context.state==='suspended')
  // The garage takes over from a fight that only stands still.
  const garage=type=>page.evaluate(type=>{document.body.classList.toggle('inGarage',type==='enter');dispatchEvent(new CustomEvent('garage',{detail:{type}}))},type)
  await garage('enter');await until('the hall does not hum',()=>sound.context.state==='running'&&sound.hall.beds.length===2)
  assert.deepEqual(await page.evaluate(()=>[sound.score.beds.size,sound.score.actors.flatMap(a=>Object.values(a.loops)).length,sound.mixer.pace]),[0,0,1],'the fight goes on in the garage')
  assert.ok(await page.isVisible('#sound button'),'no sound button in the garage')
  await garage('leave');await until('it plays outside the garage',()=>sound.context.state==='suspended')
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  console.log('First click, worker, mute, pause, level, leaving and the garage OK')
}finally{await browser.close()}
