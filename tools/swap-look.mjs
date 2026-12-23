import {writeFileSync, mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

// Pictures of a gun swap in the arena, step by step.
//   node tools/swap-look.mjs --mech=kestrel --gun=breach fall drop reach lock wake done spare
//   `after` is half a second after the picture before it.
//   --rival=thunderhead   --side=-6,2  the rack from the mech   --size=1200x800   --eye=x,y,z --at=x,y,z  from the mech
const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
const names=args.filter(a=>!a.startsWith('--')),[width,height]=(flags.size||'1200x800').split('x').map(Number),list=s=>s.split(',').map(Number)
const setup={mech:flags.mech||'kestrel',rival:flags.rival||'thunderhead',gun:flags.gun||'breach',side:list(flags.side||'-6,2'),place:list(flags.place||'-40,30'),yaw:+(flags.yaw||.6)}
const eye=list(flags.eye||'-15,7,15'),look=list(flags.at||'-2.5,5,1.5'),fov=+(flags.fov||38)
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,3000)))
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(ids=>{window.wantedMechs=ids},[setup.mech,setup.rival])
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000});await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(async({mech,rival,gun,side,place,yaw})=>{
    await arena.start({entries:[{id:mech,pilot:'player',call:gun},{id:rival,pilot:{skill:0}}],seed:5});arena.suspend(true)
    const {match}=arena,{battle}=match,[f,e]=battle.fighters,step=match.step.bind(match),far=[Math.sin(yaw)*60,Math.cos(yaw)*60]
    const turn=([x,z])=>[place[0]+x*Math.cos(yaw)+z*Math.sin(yaw),place[1]+z*Math.cos(yaw)-x*Math.sin(yaw)]
    // The mechs stand where they are put, and nobody shoots.
    window.swapLook={press:{},go:()=>{f.drive.pos.set(place[0],0,place[1]);f.drive.yaw=yaw;e.drive.pos.set(place[0]+far[0],0,place[1]+far[1])}}
    match.supply.step=()=>{};match.pilots[1]=null
    match.step=()=>step({aim:e.centre.toArray(),...window.swapLook.press})
    for(let i=0;i<120;i++)arena.advance(1/30)
    swapLook.go();battle.drop(gun,{at:turn(side),yaw:yaw+.5})
  },setup)
  // Run the fight until something is true, and then a little further.
  const until=(test,more=0)=>page.evaluate(([test,more])=>{
    const {match}=arena,{battle}=match,[f]=battle.fighters,rack=battle.racks[0],ok=new Function('f','rack','battle','return '+test)
    for(let i=0;i<2400&&!ok(f,rack,battle);i++)arena.advance(1/60)
    // The lamps of every step since the last picture would shine at once, so a tiny picture goes before the last step.
    for(let i=1;i<more*60;i++)arena.advance(1/60)
    arena.paint(.05);arena.advance(1/60)
    return f.swap?.phase??rack.phase
  },[test,more])
  const steps={fall:["rack.phase==='falling'&&rack.left<1.05"],land:["rack.phase==='ready'",.12],ready:["rack.phase==='ready'",3],
    drop:["f.swap",.2],reach:["f.swap?.phase==='reach'",.3],near:["f.swap?.phase==='reach'&&f.swap.left<.12"],lock:["f.swap?.phase==='lock'",.12],wake:["f.swap?.phase==='wake'",.05],done:["f.hand.gun&&f.hand.gun!==f.hand.own&&!f.swap",.1],pick:["rack.load>1.9"],spare:["rack.gun&&rack.phase==='ready'&&!rack.spare",.6],
    fire:["f.weapons[f.hand.gun.id].phase==='firing'",.03],blast:["f.weapons[f.hand.gun?.id]?.shots===0",.1],after:['true',.5],eject:["f.weapons[f.hand.gun.id].phase==='firing'",.62],open:["f.weapons[f.hand.gun.id].phase==='firing'",.8],brass:["f.weapons[f.hand.gun.id].phase==='firing'",1.5]}
  mkdirSync('checks/swap',{recursive:true})
  const seen={}
  for(const name of names.length?names:Object.keys(steps)){
    const [test,more=0]=steps[name];seen[name]=(seen[name]??0)+1
    if(['fire','blast','eject','open','brass'].includes(name))await until(steps.done[0])
    await page.evaluate(name=>{if(['drop','reach','near','lock','wake','done'].includes(name))swapLook.press={swap:true};if(['fire','blast','eject','open','brass'].includes(name)){const [f]=arena.match.battle.fighters;swapLook.press={[f.weapons[f.hand.gun.id].spec.slot]:true}}},name)
    const phase=await until(test,more)
    const out=await page.evaluate(([eye,look,fov])=>{
      const {camera}=arena.eye,{drive}=arena.match.battle.fighters[0],yaw=.6,at=([x,y,z])=>[drive.pos.x+x*Math.cos(yaw)+z*Math.sin(yaw),y,drive.pos.z+z*Math.cos(yaw)-x*Math.sin(yaw)]
      camera.position.set(...at(eye));camera.fov=fov;camera.lookAt(...at(look));camera.updateProjectionMatrix();camera.updateMatrixWorld()
      arena.paint(1)
      return document.querySelector('canvas').toDataURL('image/png')
    },[eye,look,fov])
    const file=`checks/swap/${setup.mech}-${setup.gun}-${name}${seen[name]>1?seen[name]:''}${flags.tag?'-'+flags.tag:''}.png`
    writeFileSync(file,Buffer.from(out.split(',')[1],'base64'));console.log(file,phase)
  }
}finally{await browser.close()}
