// Pictures of one weapon in flight, on a fixed lane of the real arena, at the full quality of the page.
//   npm run page && node tools/volley.mjs <mech> <weapon> [--view=side] [--at=.05,.2,.5] [--range=50]
//     [--foe=kestrel] [--size=1280x720] [--slow=1] [--hold] [--out=checks/volley] [--cam=x,y,z,tx,ty,tz,fov]
// `--hold` keeps the trigger down. `--slow=.25` shows the slow motion of a knockout.
import {mkdirSync, writeFileSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const words=process.argv.slice(2).filter(a=>!a.startsWith('--')),flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const [mech='kestrel',weapon]=words,list=s=>s.split(',').map(Number)
const {view='side',foe=mech==='kestrel'?'thunderhead':'kestrel',out='checks/volley'}=flags
const at=list(flags.at??'.05,.15,.35,.8'),range=+(flags.range??50),slow=+(flags.slow??1),[W,H]=(flags.size??'1280x720').split('x').map(Number)
const cam=flags.cam&&list(flags.cam)

const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:W,height:H}})
  page.on('pageerror',e=>{console.error(e.stack);process.exitCode=1})
  page.on('console',m=>{if(['error','warning'].includes(m.type()))console.error(m.text().slice(0,2500))})
  // The page draws less on a software renderer. These pictures must show what a graphics card gets.
  await page.addInitScript(()=>{
    for(const C of [WebGLRenderingContext,WebGL2RenderingContext]){
      const get=C.prototype.getParameter
      C.prototype.getParameter=function(p){return p===37446?'volley':get.call(this,p)}
    }
  })
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(async({mech,foe})=>{await arena.start({entries:[{id:mech},{id:foe}],seed:5})},{mech,foe})
  await page.evaluate(()=>{arena.suspend(true);for(const id of ['arenaHud','arenaPad'])document.getElementById(id)?.style.setProperty('visibility','hidden')})
  await page.evaluate(q=>{
    const {match}=arena,[me,foe]=match.battle.fighters,Z=36.5,spec=me.mech.weapons[q.weapon],stage=window.stage={fired:null,events:[]}
    if(!spec)throw Error('no weapon '+q.weapon+': '+Object.keys(me.mech.weapons))
    me.drive.pos.set(-q.range/2,0,Z);me.drive.yaw=Math.PI/2
    foe.drive.pos.set(q.range/2,0,Z);foe.drive.yaw=-Math.PI/2
    let armed=false
    match.pilots[1].step=()=>({})
    match.pilots[0].step=()=>{
      const press=armed&&(q.hold||stage.fired===null)
      // Two weapons can share a trigger. Only the one in the picture may fire.
      for(const w of Object.values(me.weapons))if(w.id!==q.weapon)w.clock=9
      return {aim:foe.centre.toArray(),target:1,[spec.slot]:press}
    }
    const step=match.step.bind(match)
    match.step=i=>{const events=step(i);for(const e of events){stage.events.push(e);if(['fire','beam'].includes(e.type)&&stage.fired===null)stage.fired=match.battle.time};return events}
    while(match.phase==='ready')arena.advance(1/60)
    for(let i=0;i<120;i++)arena.advance(1/60)
    armed=true
    for(let i=0;i<400&&stage.fired===null;i++)arena.advance(1/240)
  },{weapon,range,hold:'hold' in flags})
  mkdirSync(out,{recursive:true})
  for(const [i,t] of at.entries()){
    const shot=await page.evaluate(async q=>{
      const {match,eye}=arena,{stage}=window,c=eye.camera,mid=[0,8,36.5],a=q.range/2
      const want=stage.fired+q.t
      // Whole pictures at 60 a second, so that everything that depends on the frame looks as in the game.
      while(match.battle.time<want-1e-6)arena.advance(Math.min(1/60,Math.max(1/480,(want-match.battle.time)/q.slow)))
      const first=match.battle.shots.find(s=>s.who===0),p=first?first.at.toArray():null
      const views={
        side:[[0,9,36.5-Math.max(26,q.range*.62)],mid,46],
        chase:[[-a-14,11.5,36.5+5.5],[a,6,36.5],45],
        incoming:[[a-6,8,36.5+7],[-a,9,36.5],40],
        muzzle:[[-a+9,9,36.5-13],[-a+6,8.4,36.5],44],
        round:p?[[p[0]+2.6,p[1]+.7,p[2]-4.6],[p[0]-1.6,p[1],p[2]],40]:[[0,9,10],mid,46],
        wake:p?[[p[0]-26,p[1]+3,p[2]-13],[p[0]-6,p[1],p[2]],42]:[[0,9,10],mid,46],
        cam:q.cam&&[q.cam.slice(0,3),q.cam.slice(3,6),q.cam[6]??45]
      }
      const [from,to,fov]=views[q.cam?'cam':q.view]
      c.position.set(...from);c.up.set(0,1,0);c.fov=fov;c.lookAt(...to)
      arena.paint()
      return {png:document.querySelector('canvas').toDataURL('image/jpeg',.93),time:match.battle.time-stage.fired,shots:match.battle.shots.length,at:p}
    },{t,view,range,cam,slow})
    const file=`${out}/${mech}-${weapon}-${cam?'cam':view}${slow<1?'-slow':''}-${i}.jpg`
    writeFileSync(file,Buffer.from(shot.png.split(',')[1],'base64'))
    console.log(file,'t='+shot.time.toFixed(3),'shots='+shot.shots,shot.at?.map(n=>n.toFixed(1)).join(',')??'')
  }
}finally{await browser.close()}
