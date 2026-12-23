import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {launch, pageURL} from './browser.mjs'

// node tools/damage.mjs script.mjs [name]   Hurt a mech in the arena and take pictures of it.
// The script exports `ids`, two mechs, with `loadouts` for what they carry if that matters, and `default(page,snap)`. In the page, window.arena is the
// arena, `lab.eye(yaw,pitch,distance,height,fov,who)` places the camera, and lab.run(seconds) lets time pass.
// SHARP=1 or 2 draws everything, at so many pixels per CSS pixel, for finished pictures. Set DPR to the same.
const [file]=process.argv.slice(2),script=await import(pathToFileURL(file)),browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:+(process.env.W||1280),height:+(process.env.H||800)},deviceScaleFactor:+(process.env.DPR||1)})
  page.on('pageerror',e=>console.error(e.stack||e));page.on('console',m=>{if(['error','warning','log'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text()))console.log(m.text().slice(0,2500))})
  await page.goto(pageURL('?verify&nowarmup'+(process.env.SHARP?'&full':'')+'#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(async({ids,loadouts,seed,sharp})=>{
    await scansReady()
    arena.suspend(true);await arena.start({entries:ids.map((id,i)=>({id,loadout:loadouts[i]})),seed});arena.suspend(true)
    document.head.insertAdjacentHTML('beforeend','<style>body *:not(canvas):not(:has(canvas)){display:none!important}</style>')
    const V=arena.eye.camera.position.constructor
    window.lab={
      eye(yaw=30,pitch=8,distance=22,height=7,fov=36,who=0){
        const {camera}=arena.eye,{fighter}=arena.cast[who].body,{pos,yaw:own,altitude}=fighter.drive,p=pitch*Math.PI/180,{battle}=arena.match
        const to=new V(pos.x,altitude+height,pos.z)
        // Turn aside until no cover is in the way.
        for(const more of [0,20,-20,40,-40,60,-60,90,-90,130,180]){
          const a=own+(yaw+more)*Math.PI/180
          camera.position.set(Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)).multiplyScalar(distance).add(to)
          if(Math.hypot(camera.position.x,camera.position.z)<battle.arena.radius&&arena.match.pilots.find(Boolean).sees(camera.position,to))break
        }
        camera.fov=fov;camera.lookAt(to);camera.updateProjectionMatrix()
        // The picture sharpens over several frames.
        for(let i=0;i<(sharp?8:1);i++)arena.paint(sharp)
      },
      place(who,x,z,yaw){const {drive}=arena.cast[who].body.fighter;drive.pos.set(x,0,z);drive.yaw=yaw;arena.advance(1/60)},
      hull:who=>arena.cast[who].body.hull,
      // Shots at one zone from a direction, spread over its real size. The rules of the battle decide what they do.
      shoot(who,zone,count,{damage=20,kind='shell',splash=0,yaw=30,pitch=4,spread=.7}={}){
        const {body}=arena.cast[who],{battle}=arena.match,by=battle.fighters[1-who],{spec}=Object.values(by.weapons)[0],{root}=body.view,a=body.fighter.drive.yaw+yaw*Math.PI/180,p=pitch*Math.PI/180
        const dir=new V(-Math.sin(a)*Math.cos(p),-Math.sin(p),-Math.cos(a)*Math.cos(p))
        body.view.apply(body.fighter.drive);root.updateMatrixWorld(true)
        const parts=body.zones[zone].parts
        for(let i=0;i<count;i++){
          const part=parts[Math.floor(Math.random()*parts.length)],node=body.view.node(part.name),size=part.box.getSize(new V())
          const at=part.box.getCenter(new V()).add(new V((Math.random()-.5)*size.x*spread,(Math.random()-.5)*size.y*spread,(Math.random()-.5)*size.z*spread)).applyMatrix4(node.matrixWorld)
          at.addScaledVector(dir,-Math.max(size.x,size.z)*.5)
          battle.blows.push([by,{...spec,damage,kind,splash,push:0},{who,zone,t:0},at,dir.clone(),{}]);arena.advance(1/60)
        }
      },
      run(seconds){for(let i=0;i<Math.round(seconds*60);i++)arena.advance(1/60)}
    }
  },{ids:script.ids||['kestrel','thunderhead'],loadouts:script.loadouts||[],seed:script.seed??5,sharp:+process.env.SHARP||0})
  mkdirSync('checks',{recursive:true})
  const snap=async name=>{await page.screenshot({path:'checks/dmg-'+name+'.png',timeout:90000});console.log(name)}
  await script.default(page,snap)
}finally{await browser.close()}
