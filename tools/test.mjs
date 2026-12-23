import { mkdirSync,writeFileSync } from 'node:fs'
import { launch,open } from './browser.mjs'
import { pick, platesOf } from './mechs.mjs'

// npm run render -- [--mech=id] [shot:mode ...]   Pictures of a mech under checks/. Build the page first.
// PARAM='{"fight":true}' shows the fight version. PARAM='{"pose":{"cues":{"strike.blade":-1}}}' poses it.
// PARAM='{"support":["smoke","bricks"]}' puts those support systems on, and [{"id":"smoke","left":1}] shows what is left.
// --gun=breach puts another gun in its hand.
// --plates=steel bolts that kind on everywhere, --plates=chest:cage,legs:skin on some places.
// --prop=rack shows the gun rack, --prop=tackle the hook above it, and --prop=breach a gun on its own.
const {id:mech,gun,prop,plates,rest}=pick(),id=prop||mech,kestrel=id==='kestrel'
const browser=await launch()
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
// The presets are framed on Kestrel. Other mechs use the page's own six shots, and the angles that need no framing.
const own=['main','front','back','upper','head','legs']
const frame=shot=>{
  if(kestrel&&presets[shot])return presets[shot]
  if(own.includes(shot))return {shot}
  const {target,span,...angle}=presets[shot]||{}
  if(!presets[shot]||target||span)throw Error('No shot '+shot+' for '+id+'. Use one of '+own.join(', ')+', left, side, alt, top, bottom')
  return angle
}
try{
 await open(page,'?test'+(prop?'&prop='+prop:'&mech='+id+(plates?'&fit='+encodeURIComponent(JSON.stringify({plates:platesOf(plates),...gun&&{gun}})):gun?'&gun='+gun:''))+'&seed='+(process.env.SEED||7007),'inspectModel')
 await page.waitForSelector('body[data-scans]')
 console.log(await page.evaluate(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 mkdirSync(process.env.DIR||'checks',{recursive:true})
 for(let item of rest.length?rest:['main:final']){
   const [shot,mode]=item.split(':')
   const config={...frame(shot),mode:mode||'clay',...JSON.parse(process.env.PARAM||'{}')}
   const t=Date.now()
   let details=await page.evaluate(q=>window.inspectModel(q),config)
   const path=(process.env.DIR||'checks')+'/'+(process.env.FILE||(kestrel?'':id+'-')+(gun?gun+'-':'')+(plates?plates.replace(/\W+/g,'-')+'-':'')+item.replace(':','-'))+'.png'
   if(config.cutout){
     const uri=await page.evaluate(()=>document.querySelector('canvas').toDataURL())
     writeFileSync(path,Buffer.from(uri.split(',')[1],'base64'))
   }else await page.screenshot({path,timeout:60000})
   console.log(item,Date.now()-t,JSON.stringify(details))
 }
}finally{await browser.close()}
