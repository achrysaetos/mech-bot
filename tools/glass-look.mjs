// Pictures of the display in a real fight, for one mech in any loadout.
//   node tools/glass-look.mjs kestrel right:grenades,back:drones          both cameras, standing still
//   --foe=broadside  --size=1280x720  --phone  --view=high|shoulder  --at=0,34 the enemy, metres to the side and ahead
//   --worn=knee.L:.7,feed.pike:1  machinery that is worn before the picture, and --hurt=… the same for the enemy
//   --hold=primary   that trigger is down for --for=.6 seconds before the picture    --tag=name  --hud=.dk-guns  only this part, large
import {mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
const [id='kestrel',...sets]=args.filter(a=>!a.startsWith('--')),read=t=>Object.fromEntries((t||'').split(',').filter(Boolean).map(r=>{const [k,v]=r.split(':');return [k,v==='none'?null:v]}))
const [width,height]=(flags.size||(flags.phone?'852x393':'1280x720')).split('x').map(Number),browser=await launch()
mkdirSync('checks/glass',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:+(flags.dpr||1),hasTouch:!!flags.phone,isMobile:!!flags.phone})
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,1500)))
  await page.goto(pageURL('?verify&full#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(()=>document.querySelector('[data-arena]').click());await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000});await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(()=>window.scansReady?.())
  for(const [n,set] of (sets.length?sets:['']).entries()){
    await page.evaluate(()=>arena.suspend(true))
    await page.evaluate(({id,foe,loadout})=>arena.start({entries:[{id,pilot:'player',loadout},{id:foe,pilot:{skill:.5}}],seed:5}),{id,foe:flags.foe||'broadside',loadout:read(set)})
    await page.evaluate(()=>arena.suspend(true))
    for(const view of (flags.view||'high,shoulder').split(',')){
      await page.evaluate(({view,at,hold,time,worn})=>{
        const {match,hands,panel}=arena,[me,foe]=match.battle.fighters
        if(hands.view!==view)hands.look(view)
        while(match.phase==='ready')arena.advance(1/30)
        me.station({at:[-20,-34],yaw:0});foe.station({at:[at[0]-20,at[1]-34],yaw:Math.PI})
        worn.forEach((works,i)=>match.battle.fighters[i].wound(works))
        // The rival stands still and holds its fire.
        foe.drive.step=()=>{};hands.sight.begin()
        const deaf=match.battle.step;if(!match.battle.quiet){match.battle.quiet=true;match.battle.step=function(inputs){inputs[1]={};return deaf.call(this,inputs)}}
        document.body.classList.remove('scene')
        for(let i=0;i<30;i++)arena.advance(1/60)
        if(hold){const {input}=hands;hands.input=m=>({...input(m),[hold]:true})}
        for(let i=0;i<time*60;i++)arena.advance(1/60)
        for(let i=0;i<8;i++)arena.paint(1)
      },{view,at:(flags.at||'0,36').split(',').map(Number),hold:flags.hold,time:+(flags.for||.6),worn:[flags.worn,flags.hurt].map(t=>Object.fromEntries((t||'').split(',').filter(Boolean).map(r=>{const at=r.lastIndexOf(':');return [r.slice(0,at),+r.slice(at+1)]})))})
      const name=`checks/glass/${flags.tag||id}${sets.length>1?'-'+n:''}-${view}.png`
      const clip=flags.hud&&await page.evaluate(q=>{const b=document.querySelector(q).getBoundingClientRect();return {x:b.x-16,y:b.y-16,width:b.width+32,height:b.height+32}},flags.hud)
      await page.screenshot({path:name,...clip&&{clip},timeout:120000});console.log(name)
    }
  }
}finally{await browser.close()}
