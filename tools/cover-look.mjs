import {writeFileSync, mkdirSync} from 'node:fs'
import {build} from 'esbuild'
import {launch, pageURL} from './browser.mjs'

// node tools/cover-look.mjs [NAME ...]   pictures of single pieces of cover in checks/cover-<name>.png
const VIEWS={
  whole:[[{kind:'rampart',at:[-8,0]},{kind:'pylon',at:[9,-2],yaw:-.2},{kind:'bulwark',at:[-14,13],yaw:.3},{kind:'barrier',at:[3,14],yaw:-.15}],[-6,9,42],[-2,5.4,2],40],
  rampart:[[{kind:'rampart',hurt:[[4,1,null,0],[5,1,null,0],[5,2,null,0],[4,2,1,0],[6,2,1,.3],[3,1,1,.35],[8,3,1,.5],[8,4,1,.7],[1,2,1,.2],[9,4,null,0]]}],[-7,4.6,17],[0,4.4,0],42],
  close:[[{kind:'rampart',hurt:[[4,1,null,0],[5,1,null,0],[5,2,null,0],[4,2,1,0],[6,2,1,.3],[3,1,1,.35],[8,3,1,.5],[8,4,1,.7],[1,2,1,.2],[9,4,null,0]]}],[-3.4,3.2,8.4],[1,3.4,0],45],
  pylon:[[{kind:'pylon',hurt:[[0,1,null,0],[1,1,1,0],[1,2,1,.25],[2,2,1,.4],[3,5,1,0],[3,6,1,.3]]}],[-9,4,17],[0,7,0],48],
  bulwark:[[{kind:'bulwark',hurt:[[2,1,1,0],[2,2,null,0],[3,2,1,0],[3,1,1,.3],[4,2,1,.2],[0,3,null,0],[2,3,null,0]]}],[-5,4,12],[0,3,0],42],
  barrier:[[{kind:'barrier',hurt:[[3,1,null,0],[3,2,null,0],[4,2,null,0],[4,1,1,.3],[2,2,1,.3],[6,1,1,.4],[7,2,null,.15]]}],[-6,3.6,13],[0,2.2,0],42]
}
const names=process.argv.slice(2);mkdirSync('checks',{recursive:true})
const {outputFiles:[code]}=await build({entryPoints:['tools/cover-look.js'],bundle:true,write:false,format:'iife',target:'es2022',loader:{'.avif':'binary','.woff2':'dataurl'}})
writeFileSync('checks/cover.html','<!doctype html><meta charset=utf-8><body style="margin:0"><script>'+code.text.replace(/<\/script/gi,'<\\/script')+'</script>')
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  page.on('pageerror',e=>console.error(e));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,3000)))
  await page.goto(pageURL('','checks/cover.html'));await page.waitForFunction(()=>window.look)
  for(const name of names.length?names:Object.keys(VIEWS)){
    const start=Date.now(),png=await page.evaluate(v=>window.look(...v),VIEWS[name])
    writeFileSync('checks/cover-'+name+'.png',Buffer.from(png.split(',')[1],'base64'));console.log(name,Date.now()-start,'ms')
  }
}finally{await browser.close()}
