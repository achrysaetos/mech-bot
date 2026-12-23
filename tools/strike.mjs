// node tools/strike.mjs [--fight=kestrel,thunderhead] [--seed=7] [--play] [--at=8,8.1] [--hide]
// Pictures of a duel in the real page at the given seconds, in checks/strike-<seconds>.png.
import {mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const flag=(name,or)=>{const a=process.argv.find(a=>a.split('=')[0]==='--'+name);return a?a.split('=')[1]??true:or}
const ids=flag('fight','kestrel,thunderhead').split(','),times=flag('at','4,8,12').split(',').map(Number)
const browser=await launch()
mkdirSync('checks',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:+flag('w',1280),height:+flag('h',720)}})
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,3000)))
  await page.goto(pageURL('?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000})
  await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(async({ids,seed,play,hide})=>{
    arena.suspend(true)
    await arena.start({seed,entries:ids.map((id,i)=>({id,pilot:play&&!i?'player':{skill:.9}}))})
    arena.suspend(true)
    if(hide)document.head.insertAdjacentHTML('beforeend','<style>#arenaHud,#arenaPad,header,footer{display:none!important}</style>')
  },{ids,seed:+flag('seed',7),play:flag('play',false),hide:flag('hide',false)})
  let now=0
  for(const t of times){
    const started=Date.now()
    await page.evaluate(d=>{for(let i=0;i<Math.round(d*60);i++)arena.advance(1/60);arena.paint()},t-now);now=t
    await page.screenshot({path:`checks/strike-${t}.png`,timeout:90000})
    console.log(t,Date.now()-started+' ms',await page.evaluate(()=>JSON.stringify({pace:arena.eye.pace,clouds:arena.cast[0].body.fx.gas.geometry.instanceCount,screens:+arena.cast[0].body.fx.gas.cover.toFixed(1),hp:arena.match.battle.fighters.map(f=>+f.health.toFixed(2))})))
  }
}finally{await browser.close()}
