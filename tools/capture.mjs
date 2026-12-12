import {chromium} from 'playwright'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {DEMO} from '../src/drive.js'
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const browser=await chromium.launch({executablePath:existsSync(exe)?exe:undefined,args:['--enable-gpu','--use-angle=d3d11','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']})
const fps=Number(process.env.FPS||25),width=Number(process.env.W||960),height=Number(process.env.H||800)
const full=process.argv.includes('--full')
const times=full?Array.from({length:fps*DEMO},(_,i)=>i/fps):[0,.57,1.76,2.16,3.83,5.71,6.27,7.23,8]
const dest=full?'checks/run':'checks'
mkdirSync(dest,{recursive:true})
const output=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width,height},offline:true})
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text());errors.push(m.text())}})
 const url=pathToFileURL(process.cwd()+'/index.html').href
 await page.goto(url+'?film')
 await page.waitForFunction(()=>!!window.film,null,{timeout:25000})
 console.log(await page.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 const t0=Date.now()
 for(let [i,t] of times.entries()){
   const {png,data}=await page.evaluate(t=>({data:window.film.stepTo(t),png:document.querySelector('canvas').toDataURL('image/png')}),t)
   writeFileSync(dest+'/frame'+String(i).padStart(4,'0')+'.png',Buffer.from(png.split(',')[1],'base64'))
   output.push(data)
   if(!full||i%25===0)console.log(i,t,Math.round(Date.now()-t0),data.action,data.steps)
   if(errors.length)throw Error('Render failure')
 }
 writeFileSync(full?'checks/sequence.json':'checks/keyframes.json',JSON.stringify(output,null,1))
 if(!full){
    await page.setViewportSize({width:1344,height:870});await page.goto(url+'?verify')
    await page.waitForSelector('body.ready')
    await page.screenshot({path:'checks/pilot.png'})
    await page.setViewportSize({width:393,height:852})
    await page.waitForTimeout(400)
    await page.screenshot({path:'checks/touch.png'})
 }
 console.log('Frames',times.length,'in',Date.now()-t0,'ms')
}finally{await browser.close()}
