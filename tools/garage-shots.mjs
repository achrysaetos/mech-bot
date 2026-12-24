// Pictures of the garage: node tools/garage-shots.mjs [names...] [--size=1280x720,393x852] [--mech=2] [--out=checks/garage] [--page=index.html]
// Names: loading, title, walk, near, gun, look (from --at=x,z,yaw,pitch), fit, launch, result, prize. Run `npm run page` first.
// fit:shoulders opens the choices of a place, fit:shoulders:mortars also puts that on, and fit:shoulders:mortars@.5 shows it half a second later.
// Sizes under 500 px on one side are phones: touch, no hover. --guns=4 adds guns that were won. --lost shows a defeat.
import {mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const opt=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d
const names=process.argv.slice(2).filter(a=>!a.startsWith('--')),out=opt('out','checks/garage'),sizes=opt('size','1280x720').split(',').map(s=>s.split('x').map(Number))
const mech=+opt('mech','0'),at=opt('at','').split(',').map(Number),won=+opt('guns','0'),lost=process.argv.includes('--lost')
mkdirSync(out,{recursive:true})
const browser=await launch()
try{
  // The two kinds of device differ from the first moment, so each kind gets a page of its own.
  for(const phone of [false,true]){
    const mine=sizes.filter(s=>Math.min(...s)<500===phone)
    if(!mine.length)continue
    const [[width,height]]=mine,context=await browser.newContext({viewport:{width,height},...phone&&{hasTouch:true,isMobile:true}}),page=await context.newPage()
    page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&!/GPU stall/.test(m.text()))console.error(m.text())})
    if(won)await page.addInitScript(n=>localStorage.setItem('mech-bot.garage',JSON.stringify({won:['pike','autocannon','rail','smgR','rotaryR'].slice(0,n),beaten:['ibarra','sable']})),won)
    await page.goto(pageURL('?verify&full',opt('page','index.html')))
    await page.waitForFunction(()=>window.garage?.state?.().built||document.body.dataset.error,null,{timeout:240000})
    await page.evaluate(()=>garage.suspend(true))
    const run=(seconds,step=.05)=>page.evaluate(([s,d])=>{for(let t=0;t<s;t+=d)garage.advance(d);for(let i=0;i<12;i++)garage.paint(1)},[seconds,step])
    for(const [width,height] of mine){
      await page.setViewportSize({width,height})
      for(const job of names.length?names:['title','walk','near','fit']){
        const start=Date.now(),[name,place,want='']=job.split(':'),[item,after]=want.split('@')
        const sign=on=>page.evaluate(on=>{document.body.classList.toggle('ready',!on);document.querySelector('#loading').classList.toggle('plain',!on);garage.screens.loading(on?'Building Thunderhead 60':'')},on)
        if(name==='loading')await sign(true)
        if(name==='title')await page.evaluate(()=>{garage.screens.show('title');garage.pose('title')})
        if(name==='walk')await page.evaluate(()=>{garage.pose('title');garage.screens.show('walk',{});garage.pose('walk',{at:[2.6,17],yaw:Math.PI-.14,pitch:.09})})
        if(name==='near')await page.evaluate(i=>{const left=i%2===0,z=-4-20*(i>>1);garage.me.near=null;garage.screens.show('walk',{});garage.pose('walk',{at:[left?-2.5:2.5,z+2],yaw:left?-1.72:1.72,pitch:.42})},mech)
        if(name==='look')await page.evaluate(([x,z,yaw,pitch])=>{garage.screens.show('walk',{});garage.pose('walk',{at:[x,z],yaw,pitch})},at)
        if(name==='gun')await page.evaluate(()=>{garage.screens.show('walk',{});garage.pose('walk',{at:[2,9],yaw:.06,pitch:.24})})
        if(name==='fit'){
          await page.evaluate(([i,place])=>{garage.screens.open(null);garage.pose('fit',{mech:i});if(place)garage.screens.open(place)},[mech,place])
          if(item){await run(1.6);await page.evaluate(([place,item])=>garage.act.pick(place,item==='none'?null:item),[place,item])}
        }
        if(name==='launch')await page.evaluate(i=>{garage.pose('fit',{mech:i});garage.screens.key({code:'Enter'})},mech)
        // A fight that ended this way. In the game the arena is behind the words, here it is the garage.
        if(name==='result'||name==='prize')await page.evaluate(([i,lost,prize])=>{
          const side=(team,dealt,landed)=>({team,zones:{},works:{},mech:{name:team?'Thunderhead 60':'you'},t:{dealt,fired:100,landed}}),both=[side(0,2140,34),side(1,1386,21)]
          garage.pose('fit',{mech:i});garage.book.change({won:[],record:{won:2,lost:2}})
          garage.over({winner:lost?1:0,player:0,clock:4,tally:both.map(s=>s.t),battle:{fighters:both,time:88},entries:[{},{rival:'brandt'}],prize:lost?null:{weapon:'autocannon'}})
          if(prize){garage.pose('prize');garage.screens.show('prize',{name:'Autocannon',good:'Steady fire that wears armour down.',cost:'Needs you to stay on target.'})}
        },[mech,lost,name==='prize'])
        await run(after?+after:name==='launch'?+opt('t','2.4'):name==='prize'?4:place?2.4:1.5)
        await page.waitForFunction(()=>!document.querySelector('.gm .gone')&&!document.querySelector('.gm').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getTiming().iterations===1),null,{timeout:60000})
        const file=`${out}/${[name,place,item].filter(Boolean).join('-')}${after?'@'+after:''}${['near','fit','launch'].includes(name)?'-'+mech:''}${width===1280?'':'-'+width}.png`
        await page.screenshot({path:file,timeout:120000});console.log(file,Date.now()-start+'ms')
        if(name==='loading')await sign(false)
      }
    }
    console.log(JSON.stringify(await page.evaluate(()=>garage.info?.()??{})))
    await context.close()
  }
}finally{await browser.close()}
