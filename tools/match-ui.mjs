// The three rounds of a duel in the real page: a part breaks off, the crew puts it back, and the fight goes on.
import {launch, pageURL} from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch(),errors=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message)&&console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())&&console.error(m.text())})
  const snap=async name=>{await page.evaluate(()=>arena.paint());await page.screenshot({path:'checks/match-'+name+'.png',timeout:90000});console.log(name,'OK')}
  const run=seconds=>page.evaluate(s=>{for(let i=0;i<s*30;i++)arena.advance(1/30)},seconds)
  const until=(phase,round)=>page.evaluate(([phase,round])=>{const {match}=arena;for(let i=0;i<30*200&&!(match.phase===phase&&match.round===round);i++)arena.advance(1/30);return match.phase},[phase,round])
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(()=>arena.start({entries:[{id:'kestrel',pilot:'player'},{id:'thunderhead',pilot:{skill:.35}}],seed:4}))
  await page.evaluate(()=>arena.suspend(true))
  assert.equal(await until('fight',1),'fight')
  const hurt=(who,zone,n)=>page.evaluate(([who,zone,n])=>{const {battle}=arena.match,f=battle.fighters[who],by=battle.fighters[1-who];battle.damage(by,f,zone,n,'pike',f.centre,f.centre.sub(by.centre).normalize())},[who,zone,n])
  await run(1);await hurt(0,'legR',1e4);await hurt(0,'core',300);await hurt(1,'armL',1e4)
  // Plates come off first. The arm itself is cut free over the next pictures.
  const lies=await page.evaluate(()=>{
    const {match,cast}=arena,{battle}=match,f=battle.fighters[0],by=battle.fighters[1]
    battle.events=[];battle.damage(by,f,'armR',1e4,'autocannon',f.centre,f.centre.sub(by.centre).normalize());for(const e of battle.events)cast[0].body.event(e)
    for(let i=0;i<300&&!cast[0].body.pieces.some(p=>!p.plate);i++)arena.advance(1/30)
    return cast[0].body.pieces.some(p=>!p.plate)
  })
  assert.ok(lies,'the arm lies on the floor')
  // From here on nobody is hurt, so that the round goes on until the bell.
  await page.evaluate(()=>arena.match.battle.systems.push({blow:()=>0}))
  await run(2);await snap('lost')
  assert.equal(await until('bell',1),'bell');await run(.5);await snap('bell')
  // The rival had a minute with a player who stood still. Only the arm shall count when the crew gives its advice.
  await page.evaluate(()=>arena.match.battle.fighters[0].mend('core',1))
  // The mouse is free for the buttons of the break, and the next round takes it back.
  await page.evaluate(()=>arena.suspend(false));await page.mouse.click(640,300);await page.waitForFunction(()=>document.pointerLockElement)
  await page.evaluate(()=>arena.hands.sight.turn(2.5,.3));assert.equal(await until('break',2),'break')
  await page.waitForFunction(()=>!document.pointerLockElement);await page.evaluate(()=>arena.suspend(true))
  const mine=()=>page.evaluate(()=>{const {phase,job,ready}=arena.match.crew.corners[0];return [phase,job?.id??null,ready]})
  const press=async code=>{await page.evaluate(()=>arena.suspend(false));await page.keyboard.press(code);await page.evaluate(()=>arena.suspend(true))}
  await run(1);await snap('break')
  // The player is hurt more, so the rival's crew chooses first.
  // Every line is on the screen, in low windows and on phones too. The pause sign has the picture to itself.
  const shown=()=>page.evaluate(()=>[...document.querySelectorAll('#crew :is(.mine,.theirs,.act)>*,#crew .job,#arenaDash>*')].filter(e=>e.checkVisibility({visibilityProperty:true})).map(e=>{const {top,left,right,bottom}=e.getBoundingClientRect();return [e.className||e.tagName,top>=-.5&&left>=-.5&&bottom<=innerHeight+.5&&right<=innerWidth+.5]}))
  for(const [width,height] of [[1024,600],[844,390],[375,667],[1280,720]]){
    await page.setViewportSize({width,height});const lines=await shown()
    assert.ok(lines.length>8&&!lines.some(([name])=>/^dk-/.test(name)));assert.deepEqual(lines.filter(([,fits])=>!fits),[],width+' x '+height)
  }
  await page.evaluate(()=>arena.suspend(false));await page.waitForFunction(()=>!document.querySelector('#arenaHud.ar-halted'))
  await page.keyboard.press('KeyP');assert.deepEqual(await shown(),[]);await page.keyboard.press('KeyP');assert.ok((await shown()).length);await page.evaluate(()=>arena.suspend(true))
  assert.deepEqual(await mine(),['waits',null,false]);await press('Enter');assert.deepEqual((await mine())[1],null)
  await run(2.5);await press('Digit2');await snap('rearm')
  await press('Digit1');await press('ArrowRight');await press('ArrowLeft');await snap('choose')
  await press('Enter');assert.deepEqual(await mine(),['works','patch:armR',false])
  await run(1);await press('Tab');await run(1);await snap('across');await press('Tab')
  await run(5);await snap('patched');await press('Enter');assert.deepEqual(await mine(),['done','patch:armR',true])
  assert.deepEqual(await page.evaluate(()=>{const {body}=arena.cast[0],zone=body.zones.armR,own=new Set(zone.parts.map(p=>p.name));return [body.pieces.filter(p=>p.plate?own.has(body.hull.plates[p.id].part):p.parts.some(q=>own.has(q.name))).length,zone.gone,zone.parts.every(p=>!body.view.loose.has(p.name)&&body.view.node(p.name).scale.x===1)]}),[0,false,true])
  await page.evaluate(()=>arena.suspend(false));assert.equal(await until('fight',2),'fight');await run(.1)
  assert.ok(await page.evaluate(()=>{const {match,hands:{sight}}=arena;return sight.lock===1&&sight.off(match.battle.fighters[1].centre)<.2}),'the player looks at the rival again')
  await page.waitForFunction(()=>document.pointerLockElement,null,{timeout:20000});await page.evaluate(()=>arena.suspend(true))
  await run(1);await snap('round2')
  assert.equal(await until('fight',3)==='fight'||await page.evaluate(()=>arena.match.phase==='over'),true)
  await run(1);await snap('round3')
  // Two computer pilots: the clock stays, and Tab goes from one corner to the other.
  await page.evaluate(()=>arena.start({entries:[{id:'kestrel',pilot:{skill:.3}},{id:'kestrel',pilot:{skill:.3}}],seed:4,rules:{}}));await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(()=>{const {match}=arena;while(match.phase!=='break'&&match.phase!=='over'){for(const f of match.battle.fighters)f.zones.core.hp=f.zones.core.max;arena.advance(1/30)}});await run(1)
  assert.deepEqual(await page.evaluate(()=>[arena.match.phase,document.querySelector('.dk-top').checkVisibility({visibilityProperty:true}),...[...document.querySelectorAll('#crew h2')].filter(e=>e.checkVisibility()).map(e=>e.textContent)]),['break',true,'Kestrel 07 A','Kestrel 07 B'])
  const seen=[];for(let i=0;i<2;i++){await press('Tab');await run(.2);seen.push(await page.evaluate(()=>[arena.eye.watch,document.querySelector('#crew .across').textContent]))}
  assert.deepEqual(seen,[[1,'TabLook back'],[0,'TabLook across']]);await snap('watch')
  assert.deepEqual(errors,[])
  console.log('Rounds, bell and break in the page checked')
}finally{await browser.close()}
