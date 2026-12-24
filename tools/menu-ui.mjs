// The menu in the real page: at every moment of a duel its button is on the screen, Escape opens it, and it leads back to the hangar.
//   node tools/menu-ui.mjs [scenes] [fight] [end] [touch]: only these, or all without a name.
import {launch, pageURL} from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch(),errors=[],parts=process.argv.slice(2)
const WAYS=['Continue','Controls','New fight','Back to hangar']

async function visit(options){
  const page=await (await browser.newContext(options)).newPage(),touch=!!options.hasTouch
  page.on('pageerror',e=>errors.push(e.message)&&console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())&&console.error(m.text())})
  await page.goto(pageURL('?verify'))
  await page.waitForFunction(()=>window.garage?.state?.().built,null,{timeout:240000})
  const run=seconds=>page.evaluate(s=>{for(let i=0;i<s*30;i++)arena.advance(1/30);arena.paint()},seconds)
  // Which of these a person sees with nothing in front of them, all on the screen.
  const seen=q=>page.evaluate(q=>[...document.querySelectorAll(q)].filter(n=>{
    const {left,top,right,bottom}=n.getBoundingClientRect()
    return n.checkVisibility({visibilityProperty:true})&&left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight&&n.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))
  }).map(n=>n.firstChild.textContent.trim()||n.textContent.trim()),q)
  const state=()=>page.evaluate(()=>({open:!!document.querySelector('.ar-paused[open]'),paused:arena.paused,scene:arena.scene?.name??null,phase:arena.match.phase}))
  // Time goes on, as it does for a person.
  const live=async()=>{await page.evaluate(()=>{arena.steady.hold('low');arena.suspend(false)});await page.waitForFunction(()=>!document.querySelector('.ar-halted'))}
  const go={page,run,seen,state,live,
    // From the hangar to the entrance of the next duel, on the way that a person takes.
    async fly(){
      await page.evaluate(()=>{garage.suspend(true);garage.pose('fit')});await page.keyboard.press('Enter')
      await page.evaluate(()=>{for(let i=0;i<30&&garage.running;i++)garage.advance(1/30)});if(await page.evaluate(()=>garage.running))await page.keyboard.press('Space')
      await page.waitForFunction(()=>window.arena?.scene?.name==='entrance'&&document.body.classList.contains('ready')&&!arena.paused,null,{timeout:120000})
      await page.evaluate(()=>arena.suspend(true));await run(1)
    },
    skip:()=>page.evaluate(()=>{arena.skip();arena.advance(1/30)}),
    until:phase=>page.evaluate(phase=>{const {match}=arena;for(let i=0;i<9000&&match.phase!==phase;i++){for(const f of match.battle.fighters)f.zones.core.hp=f.zones.core.max;arena.advance(1/30)}return match.phase},phase),
    // The last hit, which this side lands.
    async win(gun){
      await page.evaluate(gun=>{
        const {match}=arena,out=match.battle.fighters[1-match.player]
        if(gun)Object.defineProperty(match,'prize',{get:()=>({mech:out.mech.id,weapon:gun}),set(){}})
        match.finish(out,'test',Infinity)
      },gun);await run(1.5)
    },
    async home(name){
      await page.waitForFunction(()=>garage.running&&document.body.classList.contains('ready'),null,{timeout:120000})
      const left=await page.evaluate(()=>[...document.body.classList].filter(c=>/^scene|inArena/.test(c)).concat([...document.querySelectorAll('#scene.on,#arenaHud.ar-on,#crew:not([hidden]),#arenaPad:not([hidden]),dialog[open]')].map(n=>n.id||n.className),document.pointerLockElement?['the mouse']:[]))
      assert.deepEqual(left,[],name+' stays behind in the hangar')
      console.log('ok  ',name)
    },
    // Everything that a person can do with the menu at this moment. It ends in the hangar.
    async menu(name){
      const before=await state(),press=()=>touch?page.tap('.ar-menu'):page.keyboard.press('Escape')
      assert.equal((await seen('.ar-menu')).length,1,name+': the button is not on the screen')
      await live();await press();let now=await state()
      assert.ok(now.open&&now.paused,name+': the menu does not open');assert.equal(now.scene,before.scene,name+': the key skips the scene')
      assert.deepEqual((await seen('.ar-paused button')).filter(w=>!w.startsWith('Camera')),WAYS,name+': the choices')
      const at=()=>page.evaluate(()=>[arena.match.battle.tick,arena.scene?.clock,arena.eye.camera.position.toArray()]),was=await at()
      await page.waitForTimeout(350);assert.deepEqual(await at(),was,name+': it goes on behind the menu')
      if(!touch){
        for(const key of ['Space','r'])await page.keyboard.press(key);now=await state();assert.ok(now.open&&now.scene===before.scene,name+': a key reaches what lies behind the menu')
        await page.keyboard.press('n');assert.equal((await seen('.ar-setup .ar-foot .ar-go')).length,1,name+': New fight does not show')
        await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('.ar-setup').open);assert.ok((await state()).open,name+': the way back from New fight does not lead to the menu')
      }
      await press();now=await state();assert.ok(!now.open&&!now.paused,name+': the menu does not close')
      await page.evaluate(()=>arena.suspend(true));await live()
      await (touch?page.tap('.ar-menu'):page.click('.ar-menu'));assert.ok((await state()).open,name+': the button does not open the menu')
      await page.evaluate(()=>arena.paint());await page.screenshot({path:`checks/menu-${touch?'touch-':''}${name}.png`,timeout:90000})
      const way=page.locator('.ar-way',{hasText:'Back to hangar'});await (touch?way.tap():way.click());await go.home(name)
    }}
  return go
}
const DESK={viewport:{width:960,height:540}},HAND={viewport:{width:393,height:852},hasTouch:true,isMobile:true}
const record=page=>page.evaluate(()=>garage.state().record)
const TESTS={
  async scenes(){
    const go=await visit(DESK),{page}=go
    await go.fly();await go.menu('entrance')
    await go.fly();await go.skip();await go.menu('countdown')
    // A key that a scene does listen to still skips it, and the menu starts another fight out of one.
    await go.fly();await go.live();await page.keyboard.press('Space');assert.equal((await go.state()).scene,null,'Space does not skip the entrance')
    await page.evaluate(()=>arena.suspend(true));await go.until('fight');await go.win();assert.equal((await go.state()).scene,'finish')
    const {won}=await record(page);await go.live();await page.keyboard.press('Escape');await page.keyboard.press('n');await page.click('.ar-setup .ar-foot .ar-go')
    await page.waitForFunction(()=>document.body.classList.contains('ready')&&!arena.paused&&!arena.scene&&arena.match.phase!=='over',null,{timeout:120000})
    assert.ok(!await page.evaluate(()=>garage.screens.screen),'the result lies over the next fight');assert.equal((await record(page)).won,won+1,'the win is lost')
  },
  async fight(){
    const go=await visit(DESK),{page}=go
    await go.fly();await go.skip();assert.equal(await go.until('fight'),'fight')
    // A captured mouse: the browser takes it back for Escape and may keep the key for itself, or send it too.
    await go.live();await page.mouse.click(640,300);await page.waitForFunction(()=>document.pointerLockElement)
    await page.evaluate(()=>new Promise(ok=>{document.addEventListener('pointerlockchange',()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}));ok()},{once:true});document.exitPointerLock()}));assert.ok((await go.state()).open,'the key closes what it has opened')
    await page.click('.ar-paused .ar-go');assert.ok(!(await go.state()).paused)
    // The help of a fight with a captured mouse gives the fight back to the hands.
    await go.live();await page.mouse.click(640,300);await page.waitForFunction(()=>document.pointerLockElement);await page.keyboard.press('?');await page.waitForSelector('#manual[open]')
    await page.waitForFunction(()=>!document.pointerLockElement);await page.keyboard.press('Escape');await page.waitForFunction(()=>!arena.paused&&document.querySelector('canvas').style.cursor==='none')
    assert.ok(!(await go.state()).open,'the help opens the menu behind it')
    // Only the mouse goes, without a key, while the display is hidden.
    await page.mouse.click(640,300);await page.waitForFunction(()=>document.pointerLockElement);await page.keyboard.press('h');await page.evaluate(()=>document.exitPointerLock())
    await page.waitForSelector('.ar-paused[open]');assert.equal((await go.seen('.ar-menu')).length,1,'the menu of a hidden display does not show');await page.click('.ar-paused .ar-go')
    // Whoever still holds the jump key does not press a button with it.
    await page.keyboard.down('Space');await page.keyboard.press('Escape');await page.keyboard.down('Space');await page.keyboard.up('Space');assert.ok((await go.state()).open,'the jump key goes on')
    await page.keyboard.press('ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Back to hangar')
    for(let i=0;i<2;i++)await page.keyboard.press('ArrowDown');assert.match(await page.evaluate(()=>document.activeElement.textContent),/^Camera/)
    // The hidden display comes back with the menu.
    await page.keyboard.press('h');assert.deepEqual(await go.seen('.ar-paused button,.ar-menu'),[]);await page.keyboard.press('ArrowDown');await page.keyboard.press('Escape');assert.equal((await go.seen('.ar-menu')).length,1)
    await page.waitForTimeout(350);await page.keyboard.press('Escape');assert.ok(!(await go.state()).paused);await page.evaluate(()=>arena.suspend(true))
    await go.menu('fight')
    await go.fly();await go.skip();assert.equal(await go.until('break'),'break');await go.run(1);await go.menu('break')
  },
  async end(){
    const go=await visit(DESK),{page}=go,{won}=await record(page)
    await go.fly();await go.skip();await go.until('fight');await go.win();assert.equal((await go.state()).scene,'finish');await go.menu('finish')
    assert.equal((await record(page)).won,won+1,'a win does not count when you leave before the result')
    await go.fly();await go.skip();await go.until('fight');await go.win('craneSiege');await go.run(1);await page.evaluate(()=>arena.skip());assert.equal((await go.state()).scene,'victory');await go.menu('victory')
    assert.equal(await page.evaluate(()=>garage.screens.screen),'prize','the gun is lost')
    await go.fly();await go.skip();await go.until('fight');await go.win();await go.run(1);await page.evaluate(()=>arena.skip());await go.run(2)
    await page.waitForFunction(()=>garage.screens.screen==='result');await page.waitForTimeout(1500)
    // Nothing of the result can be pressed through the menu, a hidden menu leaves its way back, and Enter on its button opens it.
    await go.live();await page.keyboard.press('p');const {x,y,width,height}=await page.locator('.gm-foot button',{hasText:'Rematch'}).boundingBox()
    await page.mouse.click(x+width/2,y+height/2);assert.equal(await page.evaluate(()=>garage.screens.screen),'result','a click goes through the menu')
    await page.keyboard.press('h');assert.equal((await go.seen('.ar-restore')).length,1,'no way back to the menu');await page.keyboard.press('Escape');await page.keyboard.press('p')
    await page.focus('.ar-menu');await page.keyboard.press('Enter');assert.ok((await go.state()).open,'Enter on the menu button does something else');await page.click('.ar-paused .ar-go')
    await page.evaluate(()=>arena.suspend(true));await go.menu('result')
    assert.equal((await record(page)).won,won+3)
  },
  async touch(){
    const go=await visit(HAND),{page}=go
    await go.fly();await go.menu('entrance')
    await go.fly();await go.skip();await go.until('fight');await page.touchscreen.tap(200,330);await go.run(.2)
    for(const [width,height] of [[320,568],[568,320],[852,393],[393,852]]){
      await page.setViewportSize({width,height});await go.run(.1);assert.equal((await go.seen('.ar-menu')).length,1,width+' x '+height)
      await go.live();await page.tap('.ar-menu');assert.deepEqual((await go.seen('.ar-paused button')).filter(w=>!w.startsWith('Camera')),WAYS,width+' x '+height)
      await page.tap('.ar-paused .ar-go');await page.evaluate(()=>arena.suspend(true))
    }
    await go.menu('fight')
    await go.fly();await go.skip();await go.until('break');await go.run(1);await go.menu('break')
    await go.fly();await go.skip();await go.until('fight');await go.win();await go.menu('finish')
  }
}
try{
  for(const name in TESTS)if(!parts.length||parts.includes(name)){await TESTS[name]();assert.deepEqual(errors,[])}
  console.log('Menu: '+(parts.join(', ')||Object.keys(TESTS).join(', '))+' checked, no errors')
}finally{await browser.close()}
