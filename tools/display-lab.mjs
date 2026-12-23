// The display without the 3D scene: pictures in a few seconds.
//   node tools/display-lab.mjs script.mjs [name]
// The script exports default(page,snap). In the page, figures(mech,states,options) draws the cutaway in
// many states, and fight([mech,mech],options) puts a real fight behind the instruments, see display-lab.js.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {mechsPlugin} from './mechs.mjs'
import {launch, pageURL} from './browser.mjs'

const [file]=process.argv.slice(2),[width,height]=(process.env.SIZE||'1280x720').split('x').map(Number);mkdirSync('checks',{recursive:true})
const {outputFiles:[code]}=await build({entryPoints:['tools/display-lab.js'],bundle:true,write:false,format:'iife',target:'es2022',loader:{'.avif':'binary','.woff2':'dataurl'},plugins:[mechsPlugin]})
writeFileSync('checks/display.html','<!doctype html><meta charset=utf-8><style>'+readFileSync('src/hud.css')+'</style><body><script>'+code.text.replace(/<\/script/gi,'<\\/script')+'</script>')
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:+(process.env.DPR||1)})
  page.on('pageerror',e=>console.error(e.stack||e));page.on('console',m=>console.log(m.text().slice(0,2000)))
  await page.goto(pageURL('','checks/display.html'));await page.waitForFunction(()=>window.figures)
  await (await import(pathToFileURL(file))).default(page,async(name,clip)=>{await page.screenshot({path:'checks/display-'+name+'.png',clip});console.log(name)})
}finally{await browser.close()}
