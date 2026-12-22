import {writeFileSync, mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

// node tools/crowd.mjs [count] [id,id]   several mechs moving at once: a picture and what a frame costs
const [count=6,ids]=process.argv.slice(2),browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:+(process.env.W||1280),height:+(process.env.H||720)}})
  page.on('pageerror',e=>console.error(e));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,1500)))
  await page.goto(pageURL('?test'));await page.waitForFunction(()=>window.crowd,null,{timeout:60000})
  const {png,stats}=await page.evaluate(q=>({stats:window.crowd(q),png:document.querySelector('canvas').toDataURL()}),{count:+count,ids:ids?.split(','),...JSON.parse(process.env.PARAM||'{}')})
  mkdirSync('checks',{recursive:true});writeFileSync('checks/crowd.png',Buffer.from(png.split(',')[1],'base64'))
  console.log(JSON.stringify(stats))
}finally{await browser.close()}
