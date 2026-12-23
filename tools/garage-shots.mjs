// Pictures of the garage: node tools/garage-shots.mjs [names...] [--size=1280x720] [--mech=2] [--out=checks/garage] [--page=index.html]
// Names: title, walk, near, look (from --at=x,z,yaw,pitch), fit, launch, prize, result. Run `npm run page` first.
import {mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const opt=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d
const names=process.argv.slice(2).filter(a=>!a.startsWith('--')),out=opt('out','checks/garage'),[width,height]=opt('size','1280x720').split('x').map(Number)
const mech=+opt('mech','0'),at=opt('at','').split(',').map(Number)
mkdirSync(out,{recursive:true})
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>{if(['error','warning'].includes(m.type())&&!m.text().includes('GPU stall'))console.error(m.text())})
  await page.goto(pageURL('?verify&full',opt('page','index.html')))
  await page.waitForFunction(()=>window.garage?.state().built===5||document.body.dataset.error,null,{timeout:240000})
  await page.evaluate(()=>garage.suspend(true))
  const run=(seconds,step=.05)=>page.evaluate(([s,d])=>{for(let t=0;t<s;t+=d)garage.advance(d);for(let i=0;i<12;i++)garage.paint(1)},[seconds,step])
  for(const name of names.length?names:['title','walk','near','fit']){
    const start=Date.now()
    if(name==='title')await page.evaluate(()=>{garage.screens.show('title');garage.pose('title')})
    if(name==='walk')await page.evaluate(()=>{garage.pose('title');garage.screens.show('title')||0;garage.screens.show('walk',{});garage.pose('walk',{at:[2.6,17],yaw:Math.PI-.14,pitch:.09})})
    if(name==='near')await page.evaluate(i=>{const left=i%2===0,z=-4-20*(i>>1);garage.screens.show('walk',{});garage.pose('walk',{at:[left?-2.5:2.5,z+2],yaw:left?-1.72:1.72,pitch:.42})},mech)
    if(name==='look')await page.evaluate(([x,z,yaw,pitch])=>{garage.screens.show('walk',{});garage.pose('walk',{at:[x,z],yaw,pitch})},at)
    if(name==='fit')await page.evaluate(i=>garage.pose('fit',{mech:i}),mech)
    if(name==='launch')await page.evaluate(i=>{garage.pose('fit',{mech:i});garage.screens.key({code:'Enter'})},mech)
    await run(name==='launch'?+opt('t','2.4'):1.5)
    await page.waitForTimeout(400)
    const file=`${out}/${name}${['near','fit','launch'].includes(name)?'-'+mech:''}${width===1280?'':'-'+width}.png`
    await page.screenshot({path:file,timeout:120000});console.log(file,Date.now()-start+'ms')
  }
  console.log(JSON.stringify(await page.evaluate(()=>garage.info?.()??{})))
}finally{await browser.close()}
