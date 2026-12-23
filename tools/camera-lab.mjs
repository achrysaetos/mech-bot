// node tools/camera-lab.mjs [--fight=kestrel,thunderhead] [--seed=7] [--from=6] [--to=60] [--every=3] [--play]
// One small picture every few seconds of a duel on one sheet, checks/camera-<seed>.png, with the name of
// the shot, its height above the floor and its lens. Shows at a glance whether the camera does its job.
import {mkdirSync, writeFileSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const flag=(name,or)=>{const a=process.argv.find(a=>a.split('=')[0]==='--'+name);return a?a.split('=')[1]??true:or}
const ids=flag('fight','kestrel,thunderhead').split(','),seed=+flag('seed',7),from=+flag('from',6),to=+flag('to',54),every=+flag('every',3)
const browser=await launch()
mkdirSync('checks',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  page.on('pageerror',e=>console.error(e.stack))
  await page.goto(pageURL('?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000})
  await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(async({ids,seed,play})=>{
    arena.suspend(true)
    await arena.start({seed,entries:ids.map((id,i)=>({id,pilot:play&&!i?'player':{skill:.9}}))})
    arena.suspend(true)
    document.head.insertAdjacentHTML('beforeend','<style>#arenaHud,#arenaPad,header,footer{display:none!important}</style>')
  },{ids,seed,play:flag('play',false)})
  const shots=[]
  for(let t=from,now=0;t<=to;t+=every){
    const note=await page.evaluate(d=>{
      for(let i=0;i<Math.round(d*60);i++)arena.advance(1/60)
      arena.paint()
      const {camera,kind}=arena.eye
      return `${kind} ${camera.position.y.toFixed(1)} m, ${camera.fov.toFixed(0)}°`
    },t-now)
    now=t
    shots.push({note:`${t} s  ${note}`,src:'data:image/jpeg;base64,'+(await page.screenshot({type:'jpeg',quality:85,timeout:90000})).toString('base64')})
  }
  const sheet=await browser.newPage({viewport:{width:1920,height:100}})
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(4,1fr);background:#000;font:600 16px sans-serif;color:#fff}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:6px;top:4px;text-shadow:0 0 3px #000,0 0 3px #000}</style>`+shots.map(s=>`<figure><img src="${s.src}"><figcaption>${s.note}</figcaption></figure>`).join(''))
  writeFileSync(`checks/camera-${seed}.png`,await sheet.screenshot({fullPage:true}))
}finally{await browser.close()}
