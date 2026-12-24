// The arena in the real page: watching, playing, the dialogs, phones, and the way back.
import {launch, pageURL} from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch(),errors=[],requests=[]
const PHONES=[[393,852],[852,393]]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  page.on('pageerror',e=>errors.push(e.message)&&console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())&&console.error(m.text())})
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
  const state=()=>page.evaluate(()=>arena.state())
  const ready=()=>page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  // The fight stands still and moves on only by run(), so that a slow machine sees the same one.
  const hold=()=>page.evaluate(()=>arena.suspend(true))
  const run=seconds=>page.evaluate(s=>{for(let i=0;i<s*60;i++)arena.advance(1/60);arena.paint()},seconds)
  const finish=()=>page.evaluate(()=>{const {match}=arena;while(match.phase!=='over'||match.clock<5)arena.advance(1/30);arena.paint()})
  const snap=async name=>{await page.screenshot({path:'checks/arena-'+name+'.png',timeout:90000});console.log(name,'OK')}
  const begin=async()=>{await page.click('.ar-setup .ar-foot .ar-go');await page.waitForFunction(()=>!arena.paused&&arena.match.battle.tick<400,null,{timeout:120000});await ready();await hold()}

  await page.goto(pageURL('?verify#gallery'));await ready()
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await ready()
  assert.ok(await page.evaluate(()=>document.body.classList.contains('inArena')))
  await hold();await run(6);await snap('brawl')
  const first=await state()
  assert.equal(first.phase,'fight');assert.ok(first.fighters.length>=5)
  const view=()=>page.evaluate(()=>[...arena.eye.camera.position]),still=await view()
  await page.mouse.move(640,360);await page.mouse.down();await page.mouse.move(900,380,{steps:4});await page.mouse.up()
  await page.waitForFunction(p=>arena.eye.camera.position.distanceTo({x:p[0],y:p[1],z:p[2]})>2,still,{timeout:60000})
  assert.equal((await state()).tick,first.tick,'looking around moves the paused fight')
  await finish()
  assert.notEqual((await state()).winner,undefined)
  await page.waitForSelector('.ar-result[open]');await snap('result')
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.ar-art img,.ar-winner img')].slice(-1)[0].naturalWidth>0),'the winner has a picture')
  await page.click('.ar-result .ar-plain:has-text("New fight")');await page.waitForSelector('.ar-setup[open]');await snap('setup')

  await page.click('.ar-setup label:has-text("Duel")');await page.click('.ar-setup label:has-text("Take the controls")')
  await begin()
  const me=await page.evaluate(()=>arena.match.player),at=async()=>(await state()).fighters[me].pos
  assert.ok(me>=0);await run(3.2)
  const from=await at()
  await page.keyboard.down('w');await page.keyboard.down('j');await run(2);await page.keyboard.up('w');await page.keyboard.up('j')
  const to=await at()
  assert.ok(Math.hypot(to[0]-from[0],to.at(-1)-from.at(-1))>4,'W does not move the mech')
  assert.ok(await page.evaluate(i=>arena.match.tally[i].fired,me)>0,'J does not fire')
  // The display follows the fight: a broken arm, an open rack in reach, and the swap.
  const shown=q=>page.evaluate(q=>{const n=document.querySelector(q);return !!n&&n.checkVisibility({visibilityProperty:true})},q),words=q=>page.textContent(q)
  assert.ok(await shown('.dk-guns')&&await shown('.dk-own canvas'))
  // No bar and no number says how a mech is doing. The core has a word.
  assert.match(await words('.dk-hull'),/^Core (holds|cracked)$/);assert.ok(!/%|\d(?!.* s$)/.test(await words('.dk-foe .dk-state'))&&!/%|\d/.test(await words('.dk-foe .dk-harm'))&&!await page.$('.dk-top .bar,.dk-core'))
  assert.ok(!await shown('#arenaPad')&&await shown('.ar-menu')&&!await shown('.ar-leave'),'someone who plays sees the menu button alone')
  const gun=await page.evaluate(()=>{
    const {battle,player}=arena.match,me=battle.fighters[player],foe=battle.fighters[1-player],arm=foe.zones.armL??Object.values(foe.zones).find(z=>!z.vital)
    // The blow lands within a step, so that the display hears of it.
    window.broken=arm.name;battle.systems.push({before(){if(!foe.zones[arm.name].lost)battle.damage(me,foe,arm.name,1e4,'test',foe.centre,foe.centre.set(0,0,1))}})
    const {home,guns}=me.mech.hand
    window.fresh=Object.keys(guns).find(id=>id!==home&&guns[id].shots>1);battle.drop(fresh,{at:[me.drive.pos.x+4,me.drive.pos.z+4]}).left=.01
    return guns[fresh].name.toLowerCase()
  })
  await run(.1);await page.evaluate(()=>arena.match.battle.racks.forEach(r=>r.left=.01));await run(.2)
  assert.match(await words('.dk-foe .dk-harm'),/arm (gone|is dead)/,'the gunner does not see that the arm is lost')
  // What is wrong with the own mech stands beside its figure: three lines at most, the worst among them, and none once it is mended.
  const faults=()=>page.$$eval('.dk-faults p',list=>list.map(p=>[p.textContent,+p.dataset.stage])),own=works=>page.evaluate(([i,works])=>arena.match.battle.fighters[i].wound(works),[me,works])
  await own({'knee.R':.6,cooling:1,'barrel.pike':.7,'hip.L':.3,'ankle.L':.2});await run(.4)
  assert.deepEqual((await faults()).map(f=>f[0]).sort(),['Heavy cannon barrel bent, shoots left','Radiator dead','Right knee slipping']);await snap('hurt')
  await own({'knee.R':0,cooling:0,'barrel.pike':0,'hip.L':0,'ankle.L':0});await run(.4);assert.deepEqual(await faults(),[])
  assert.ok((await words('.dk-ask')).includes('Take the '+gun),'the rack in reach is not offered')
  await page.keyboard.down('g');await run(.4);await page.keyboard.up('g');assert.match(await words('.dk-ask'),/Reaching|Locking|away/)
  await run(2.6);assert.ok((await words('.dk-guns')).toLowerCase().includes(gun),'the new gun is not in the list')
  const shots=await page.evaluate(i=>arena.match.battle.fighters[i].hand.gun.shots,me)
  await snap('play')
  for(const [width,height] of PHONES){
    await page.setViewportSize({width,height});await run(.2);await snap('play-'+width)
    const off=await page.evaluate(()=>[...document.querySelectorAll('#arenaPad button,#arenaHud button')].filter(b=>b.offsetParent&&getComputedStyle(b).visibility!=='hidden').filter(b=>{const r=b.getBoundingClientRect();return r.width&&(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)}).map(b=>b.title||b.ariaLabel||b.textContent))
    assert.deepEqual(off,[],'buttons outside a '+width+' px screen')
    if(width===PHONES[0][0]){
      // The longest words about the rival stay on the screen, and a finger hides neither them nor the core.
      await page.evaluate(i=>{const [me,foe]=[i,1-i].map(n=>arena.match.battle.fighters[n]);for(const f of [me,foe]){f.kept=f.zones.core.hp;f.zones.core.hp=f.zones.core.max*.3}for(const w of Object.values(foe.works))if(w.spec.kind==='barrel')foe.wound({[w.id]:1})},me)
      await page.touchscreen.tap(200,330);await run(.3);assert.ok(await words('.dk-foe .dk-harm'))
      assert.deepEqual(await page.$$eval('.dk-side',list=>list.map(n=>[n.querySelector('.dk-grade').textContent,Math.max(...[...n.querySelectorAll('div,span,strong')].map(k=>k.scrollWidth>k.clientWidth+1&&k.clientWidth?innerWidth+1:k.getBoundingClientRect().right))<=innerWidth])),[['Core breached',true],['Core breached',true]])
      await page.evaluate(()=>{for(const f of arena.match.battle.fighters)f.zones.core.hp=f.kept})
      assert.ok(await shown('#arenaPad')&&!await shown('.dk-guns'),'a finger brings the buttons');assert.equal(await words('#arenaPad [data-of=primary] b'),String(shots),'the trigger does not count the shots');await snap('touch')
    }
  }
  await page.setViewportSize({width:1280,height:720})
  // The view from above: Q and E turn it, the mouse moves only the crosshair, and V goes down to the shoulder.
  const look=()=>page.evaluate(()=>{const {sight:s,view}=arena.hands;return {view,yaw:s.yaw,x:s.x,y:s.y,up:s.eye.y}})
  // The first move comes off the enemy that held the crosshair, the second one is free.
  for(const x of [900,400]){await page.mouse.move(x,300);await run(.2)}const rest=await look();assert.equal(rest.view,'high')
  await page.mouse.move(900,250,{steps:6});await run(.1);const aside=await look()
  assert.ok(aside.x>rest.x+200,'the crosshair does not follow the mouse');assert.ok(Math.abs(aside.yaw-rest.yaw)<1e-6,'the mouse turns the view from above')
  await page.keyboard.down('q');await run(.5);await page.keyboard.up('q');await run(.4);const turned=await look()
  assert.ok(Math.abs(turned.yaw-aside.yaw)>.6,'Q does not turn the view')
  await page.keyboard.press('v');await run(.8);const low=await look();assert.equal(low.view,'shoulder');assert.ok(low.up<turned.up-10,'V does not bring the camera down')
  await page.keyboard.press('v');await run(.8);assert.equal((await look()).view,'high')
  // A pause gives the mouse back, and the hands rest until it ends.
  await page.mouse.move(300,300);await page.keyboard.press('w');await run(.1);assert.equal(await page.evaluate(()=>document.querySelector('canvas').style.cursor),'none')
  await page.evaluate(()=>arena.suspend(false));await page.waitForSelector('#arenaHud:not(.ar-halted)');await page.keyboard.press('p')
  assert.ok(await shown('.ar-paused .ar-go')&&(await state()).paused);assert.equal(await page.evaluate(()=>document.querySelector('canvas').style.cursor+!!document.pointerLockElement),'false')
  await page.keyboard.press('Space');await page.mouse.click(300,300);assert.ok(!(await state()).paused,'a click on the picture goes on')
  await hold();await run(.6);assert.equal((await state()).fighters[me].altitude,0,'a key from the pause makes the mech jump')
  await page.keyboard.press('?');await page.waitForSelector('#manual[open]')
  await page.keyboard.press('n');assert.ok(await page.evaluate(()=>!document.querySelector('.ar-setup').open),'N works behind the help')
  await page.keyboard.press('Escape');await hold()
  // The rival falls. The sound button comes back, and the list of guns makes room for it.
  await page.evaluate(i=>{const {battle}=arena.match,f=battle.fighters[1-i];battle.damage(battle.fighters[i],f,Object.values(f.zones).find(z=>z.vital).name,1e6,'test',f.centre,f.centre.set(0,0,1))},me);await run(.2)
  // All in one look, and the fight stands still again in the same moment, because the result comes up a few seconds later and hides both.
  await page.evaluate(()=>arena.suspend(false));await page.waitForFunction(()=>{
    const guns=document.querySelector('#arenaHud:not(.ar-halted):not(.ar-playing) .dk-guns'),sound=document.querySelector('#sound button')
    const good=guns?.checkVisibility({visibilityProperty:true})&&sound.checkVisibility({visibilityProperty:true})&&guns.getBoundingClientRect().bottom<=sound.getBoundingClientRect().top
    if(good)arena.suspend(true)
    return good
  },null,{timeout:60000}).catch(()=>assert.fail('the sound button is gone, or covers a gun'))
  // Two of the same mech, seen from one side and the other, in the gear that they came with.
  await page.evaluate(()=>arena.start({entries:[{id:'kestrel'},{id:'kestrel'}],seed:3}));await hold();await run(.1)
  for(const side of [0,1,0]){await page.click('.dk-side >> nth='+side);await run(.1)}
  assert.match(await words('.dk-guns'),/Smoke/)
  await page.click('.ar-menu');await page.click('.ar-way:has-text("Back to hangar")');await page.waitForSelector('body.inGarage',{timeout:120000})
  assert.ok(await page.isHidden('#arenaHud'));assert.ok(await page.isHidden('#arenaPad'));assert.ok(await page.isVisible('.gm-title'),'the way out of a fight does not lead to the garage')
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  console.log('Arena mode, dialogs, controls, phone screens, offline requests and console checked')
}finally{await browser.close()}
