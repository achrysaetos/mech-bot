import {writeFileSync, mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

// Pictures of the arena from fixed places, for looking at the scenery.
//   node tools/arena-look.mjs wide floor seats    these views. `list` prints them all
//   --stage=1      as it stands in that round    --time=4  seconds of fight before the picture
//   --mechs=kestrel,kestrel   who stands in it   --size=1600x900   --clean  without the display
//   --eye=x,y,z --at=x,y,z --fov=40              a place of your own, saved as `own`
const VIEWS={
  wide:[[0,64,-150],[0,2,10],46],
  floor:[[46,2.2,-62],[-6,13,20],58],
  seats:[[-92,17,34],[10,6,-6],50],
  top:[[0,235,-1],[0,0,0],58],
  gate:[[20,5,30],[0,20,120],55],
  core:[[17,3,-21],[0,7,0],52],
  cover:[[13,4.5,56],[24,5,42],50],
  roof:[[30,3,-40],[-10,70,40],70]
}
const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
let names=args.filter(a=>!a.startsWith('--'))
if(names[0]==='list'){console.log(Object.keys(VIEWS).join(' '));process.exit()}
if(flags.eye){VIEWS.own=[flags.eye.split(',').map(Number),flags.at.split(',').map(Number),+(flags.fov||45)];names.push('own')}
if(!names.length)names=['wide','floor']
const [width,height]=(flags.size||'1600x900').split('x').map(Number),browser=await launch()
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,3000)))
  const t0=Date.now()
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(ids=>{window.wantedMechs=ids},(flags.mechs||'kestrel,kestrel').split(','))
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000});await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(ids=>arena.start({entries:ids.map(id=>({id,pilot:{skill:.8}})),seed:5}),(flags.mechs||'kestrel,kestrel').split(','))
  await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(({time,stage})=>{
    if(stage)arena.place.show?.(+stage)
    for(let i=0;i<time*30;i++)arena.advance(1/30)
  },{time:+(flags.time||4),stage:flags.stage})
  console.log('ready after',((Date.now()-t0)/1000).toFixed(1),'s')
  mkdirSync('checks/look',{recursive:true})
  for(const name of names){
    const t=Date.now()
    const out=await page.evaluate(([eye,at,fov])=>{
      const {camera}=arena.eye
      camera.position.set(...eye);camera.fov=fov;camera.lookAt(...at);camera.updateProjectionMatrix();camera.updateMatrixWorld()
      arena.paint(1)
      return document.querySelector('canvas').toDataURL('image/png')
    },VIEWS[name])
    writeFileSync(`checks/look/${name}${flags.tag?'-'+flags.tag:''}.png`,Buffer.from(out.split(',')[1],'base64'))
    console.log(name,((Date.now()-t)/1000).toFixed(1),'s')
  }
}finally{await browser.close()}
