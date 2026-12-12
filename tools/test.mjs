import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { existsSync,writeFileSync } from 'node:fs'
const installed=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const executablePath=existsSync(installed)?installed:undefined
const browser=await chromium.launch({executablePath,args:['--enable-gpu','--use-angle=d3d11','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']})
const width=+(process.env.W||1100),height=+(process.env.H||1200)
const page=await browser.newPage({viewport:{width,height}})
page.on('pageerror',e=>console.error(e))
page.on('console',m=>{if(m.type()!=='debug')!m.text().includes('GPU stall')&&console.log(m.text().slice(0,1800))})
const presets={
  main:{},hero:{},cutout:{cutout:true},dorsal:{yaw:150,pitch:15,span:15.88,target:[.135,6.543,-.125],light:true},detail:{yaw:32,pitch:16,span:6.17,target:[0,8.206,.53]},front:{yaw:0,pitch:6},back:{yaw:168,pitch:12},side:{yaw:90,pitch:3},left:{yaw:-83,pitch:5},alt:{yaw:-36,pitch:14},
  upper:{yaw:30,pitch:16,target:[0,8.206,.427],span:6.32},face:{yaw:31,pitch:15,target:[0,8.719,.946],span:3.7},
  legs:{yaw:38,pitch:14,target:[0,3.022,.293],span:7.47},bottom:{yaw:-145,pitch:-70},top:{yaw:36,pitch:72},rear:{yaw:147,pitch:12,target:[0,8.366,-1.19],span:7.8},
  tail:{yaw:-37,pitch:13,target:[0,10.546,-1.436],span:6.8},far:{span:22.5},near:{span:8.42}
}
for(let i=0;i<=5;i++){
  const offset=i*.3*15.88/height,theta=32.2*Math.PI/180
  presets['pan'+i]={target:[-.663+Math.cos(theta)*offset,6.268,.32-Math.sin(theta)*offset]}
}
try{
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href+'?test&seed='+(process.env.SEED||7007))
 await page.waitForFunction(()=>typeof window.inspectModel==='function',null,{timeout:60000})
 console.log(await page.evaluate(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 for(let item of process.argv.slice(2).length?process.argv.slice(2):['main:final']){
   const [shot,mode]=item.split(':')
   const config={...presets[shot],mode:mode||'clay',...JSON.parse(process.env.PARAM||'{}')}
   const t=Date.now()
   let details=await page.evaluate(q=>window.inspectModel(q),config)
   const path=(process.env.DIR||'checks')+'/'+(process.env.FILE||item.replace(':','-'))+'.png'
   if(config.cutout){
     const uri=await page.evaluate(()=>document.querySelector('canvas').toDataURL())
     writeFileSync(path,Buffer.from(uri.split(',')[1],'base64'))
   }else await page.screenshot({path,timeout:60000})
   console.log(item,Date.now()-t,JSON.stringify(details))
 }
}finally{await browser.close()}
