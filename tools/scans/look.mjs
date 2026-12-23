import {writeFileSync, mkdirSync} from 'node:fs'
import {build} from 'esbuild'
import {launch, pageURL} from '../browser.mjs'

// node tools/scans/look.mjs [NAME ...]   pictures of the scanned surfaces in checks/scans-<name>.png
const names=process.argv.slice(2)
mkdirSync('checks',{recursive:true})
const {outputFiles:[code]}=await build({entryPoints:['tools/scans/look.js'],bundle:true,write:false,format:'iife',target:'es2022',loader:{'.avif':'binary'}})
writeFileSync('checks/scans.html','<!doctype html><meta charset=utf-8><body style="margin:0"><script>'+code.text.replace(/<\/script/gi,'<\\/script')+'</script>')
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:1500,height:1000}})
  page.on('pageerror',e=>console.error(e));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,2000)))
  await page.goto(pageURL('','checks/scans.html'));await page.waitForFunction(()=>window.look)
  for(const name of names.length?names:await page.evaluate(()=>window.names)){
    const start=Date.now(),png=await page.evaluate(n=>window.look(n),name)
    writeFileSync('checks/scans-'+name.toLowerCase()+'.png',Buffer.from(png.split(',')[1],'base64'));console.log(name,Date.now()-start,'ms')
  }
  console.log('decode and unpack, ms',await page.evaluate(()=>window.time))
}finally{await browser.close()}
