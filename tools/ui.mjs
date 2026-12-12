import { chromium } from 'playwright'
import {pathToFileURL} from 'node:url'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const installed=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const browser=await chromium.launch({executablePath:existsSync(installed)?installed:undefined,args:['--enable-gpu','--use-angle=d3d11','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']})
try{
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
const errors=[],requests=[]
page.on('pageerror',e=>errors.push(e.message)&&console.error(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())&&console.error(m.text())})
page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
const snap=async name=>{
  await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
  await page.screenshot({path:'checks/ui-'+name+'.png',timeout:60000})
  console.log(name,'OK')
}
await page.goto(pathToFileURL(process.cwd()+'/index.html').href+'#gallery')
await page.waitForSelector('body.ready',{state:'attached',timeout:60000})
await snap('desktop')
await page.click('[data-view=head]')
await snap('head')
await page.click('#theme')
await snap('light')
await page.click('#hide')
await page.waitForSelector('#restore')
await page.click('#restore')
await page.setViewportSize({width:393,height:852})
await page.click('#reset')
await snap('mobile')
await page.click('[data-view=back]')
await snap('back')
await page.selectOption('#mode','clay')
await snap('clay')
await page.selectOption('#mode','final')
await page.click('#rotate')
await page.waitForTimeout(700)
await page.click('#rotate')
assert.equal(await page.getAttribute('#rotate','aria-pressed'),'false')
await page.mouse.move(197,370);await page.mouse.down();await page.mouse.move(267,405);await page.mouse.up()
await page.mouse.wheel(0,-229)
await snap('orbit')
const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#capture')])
assert.equal(dl.suggestedFilename(),'Kestrel-07.png')
assert.equal(await dl.failure(),null)
assert.deepEqual(errors,[])
assert.deepEqual(requests,[])
console.log('Page interactions, offline requests, console and PNG download checked')
}finally{await browser.close()}
