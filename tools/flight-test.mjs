import { chromium } from 'playwright'
import { existsSync,mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const browser=await chromium.launch({executablePath:existsSync(exe)?exe:undefined,args:['--enable-gpu','--use-angle=d3d11','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']})
const remote=process.env.SITE
const url=(remote||pathToFileURL(process.cwd()+'/docs/index.html').href)+'?verify'
mkdirSync('checks',{recursive:true})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,offline:!remote})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 const state=()=>p.evaluate(()=>window.pilotState())
 const ticks=async n=>{const end=(await state()).tick+n;await p.waitForFunction(k=>window.pilotState().tick>=k,end,{timeout:20000})}
 const shot=async name=>p.screenshot({path:'checks/'+(remote?'live-':'flight-')+name+'.png'})
 const key=k=>p.keyboard.press(k)
 await p.goto(url,{timeout:80000})
 await p.waitForSelector('body.ready.inFlight',{timeout:60000})
 await ticks(13)
 assert.equal(await p.locator('html').getAttribute('lang'),'en')
 assert.ok(!/[\u3040-\u30ff\u3400-\u9fff]/.test(await p.locator('body').innerText()))
 const controls=await p.locator('[data-code]').evaluateAll(els=>els.map(e=>e.dataset.code).sort())
 assert.deepEqual(controls,['KeyA','KeyD','KeyE','KeyQ','KeyS','KeyW','ShiftLeft','Space'])
 await shot('start')
 await key('f')
 await p.mouse.click(812,362)
 await ticks(50)
 const idle=await state()
 assert.equal(idle.status,'Idle')
 assert.equal(idle.speed,0)
 assert.equal(idle.steps,0)
 assert.equal(await p.locator('#score,#lock,#fire').count(),0)
 await p.mouse.move(575,401);await p.mouse.down();await p.mouse.move(789,432,{steps:7});await p.mouse.up()
 await ticks(13)
 assert.equal((await state()).status,'Idle')
 await key('r');await ticks(8)
 await p.click('#help');await p.waitForSelector('#manual[open]')
 assert.ok((await state()).paused)
 await shot('help')
 await key('Escape');await p.waitForFunction(()=>!window.pilotState().paused)
 await key('g');await p.waitForSelector('body.garageMode')
 await shot('viewer')
 await key('g');await p.waitForSelector('body.inFlight')
 await p.setViewportSize({width:390,height:844});await ticks(10)
 await shot('phone')
 await p.touchscreen.tap(338,344)
 await ticks(43)
 assert.equal((await state()).status,'Idle')
 await p.locator('[data-code=Space]').tap();await ticks(63)
 assert.ok((await state()).altitude>1)
 await p.locator('#restart').tap();await ticks(12)
 assert.equal((await state()).altitude,0)
 await p.locator('#demoplay').tap();await ticks(101)
 const playback=await state()
 assert.ok(playback.demo&&playback.speed>1)
 await p.locator('#restart').tap()
 for(const [width,height] of [[320,568],[360,800],[768,1024],[812,375],[1024,740],[1366,768]]){
   await p.setViewportSize({width,height});await ticks(8)
   const fits=await p.evaluate(()=>{
     const box=id=>document.querySelector(id).getBoundingClientRect()
     return box('.drive').right<=box('#actionPad').left&&box('h1').right<=box('.rack').left&&box('.rack').right<=innerWidth&&box('#actionPad').right<=innerWidth
   })
   if(!fits)await shot('fit-'+width)
   assert.ok(fits,'Control overlap at '+width)
 }
 assert.deepEqual(errors,[])
 console.log('Movement controls, idle input, camera, help, demo, viewports and touch checks passed.')
}finally{await browser.close()}
