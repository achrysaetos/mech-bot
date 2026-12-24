import {writeFileSync, mkdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {launch, pageURL} from './browser.mjs'

// Pictures of a gun swap in the arena, step by step.
//   node tools/swap-look.mjs --mech=kestrel --gun=craneBreach fall drop reach lock wake done spare
//   `after` is half a second after the picture before it.
//   --rival=thunderhead   --side=-6,2  the rack from the mech, on the side of the hand that takes it when left out   --size=1200x800   --eye=x,y,z --at=x,y,z  from the mech
//   --film  the whole swap and the first shot as checks/swap/<mech>-<gun>.mp4, at --fps=24. --fps=1 gives single pictures to try it.
const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
const names=args.filter(a=>!a.startsWith('--')),[width,height]=(flags.size||'1200x800').split('x').map(Number),list=s=>s.split(',').map(Number)
const left=['longreach','broadside','stiletto'].includes(flags.mech)
const setup={mech:flags.mech||'kestrel',rival:flags.rival||'thunderhead',gun:flags.gun||'craneBreach',side:list(flags.side||(left?'6,2':'-6,2')),place:list(flags.place||'-40,30'),yaw:+(flags.yaw||.6)}
const eye=list(flags.eye||(left?'15,7,15':'-15,7,15')),look=list(flags.at||(left?'2.5,5,1.5':'-2.5,5,1.5')),fov=+(flags.fov||38)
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
  if(flags.film)await film()
  const seen={}
  for(const name of names.length||flags.film?names:Object.keys(steps)){
    const [test,more=0]=steps[name];seen[name]=(seen[name]??0)+1
    if(['fire','blast','eject','open','brass'].includes(name)){await page.evaluate(()=>{swapLook.press={swap:true}});await until(steps.done[0])}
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
  // Three shots: the rack lands, the arm takes the gun, the gun fires past the camera. Each moves from one place to another.
  async function film(){
    const shots=[{end:2.9,eye:[[-13.5,1.9,15],[-12.5,2.2,14]],at:[[-3.5,8,1.5],[-3.5,5,1.5]],fov:50},{end:5.35,eye:[[-13.5,6,10],[-11.5,5.4,9.5]],at:[[-3.6,5,1.6],[-3.2,5.4,1.6]],fov:42},{end:8.4,eye:[[8.5,2.2,18],[7.6,2.6,16.5]],at:[[-1.4,6,2],[-1.4,6,2]],fov:40}]
    const fps=+(flags.fps||24),file=`checks/swap/${setup.mech}-${setup.gun}`,video=fps<8?null:spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',fps,'-c:v','mjpeg','-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',file+'.mp4'],{stdio:['pipe','inherit','inherit']})
    await until("rack.phase==='falling'&&rack.left<2.2")
    for(let i=0,shot=0;i/fps<shots.at(-1).end;i++){
      const t=i/fps
      while(t>=shots[shot].end)shot++
      const {eye,at,fov,end}=shots[shot],from=shots[shot-1]?.end??0
      const out=await page.evaluate(({t,fps,eye,at,fov,part})=>{
        const {match}=arena,[f]=match.battle.fighters,mix=([a,b])=>a.map((v,i)=>v+(b[i]-v)*part),steps=Math.max(1,Math.round(24/fps)),dt=1/fps/steps
        for(let k=0;k<steps;k++){
          const now=t+(k+1-steps)*dt,slot=f.weapons[f.hand.gun?.id]?.spec.slot
          swapLook.press={swap:now>2.9&&now<3.2,...slot&&now>6.1&&now<6.4&&{[slot]:true}}
          if(steps>1&&k===steps-1)arena.paint(.05)
          arena.advance(dt)
        }
        // The floor under the camera is that of the mech at the start, so that a kick is seen.
        const {camera}=arena.eye,{drive}=f,yaw=.6,o=window.filmAt??=drive.pos.clone(),to=([x,y,z])=>[o.x+x*Math.cos(yaw)+z*Math.sin(yaw),y,o.z+z*Math.cos(yaw)-x*Math.sin(yaw)]
        camera.position.set(...to(mix(eye)));camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(...to(mix(at)));camera.updateMatrixWorld()
        arena.paint(1)
        return document.querySelector('canvas').toDataURL('image/jpeg',.95)
      },{t,fps,eye,at,fov,part:(t-from)/(end-from)})
      const picture=Buffer.from(out.split(',')[1],'base64')
      video?video.stdin.write(picture):writeFileSync(`${file}-film-${t.toFixed(1)}.jpg`,picture)
    }
    video?.stdin.end();if(video)await new Promise(ok=>video.on('close',ok))
    console.log(file)
  }
}finally{await browser.close()}
