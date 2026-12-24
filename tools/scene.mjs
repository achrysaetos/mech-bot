// Film a scene in the real page: a strip of frames, and an mp4.
//   node tools/scene.mjs entrance kestrel thunderhead          the first mech is yours, the second the rival
//   node tools/scene.mjs finish kestrel thunderhead --film     frames for a clip, not only for a strip
//   node tools/scene.mjs trophy longreach kestrel            the winner takes the gun, without the finish before it. --lose=armR does it with a dead arm
//   node tools/scene.mjs break kestrel thunderhead --job=patch --lose=armL --pick=4    the crews after the first round.
//     --job=patch|rearm, --lose=<zone> shot away before, --pick=<second> of your choice, --ready does not wait after it, --across looks at the rival
// --at=3.2,4 full pictures at these seconds  --from=1 --to=6  --fps=30  --size=960x540  --every=.25 for the strip
// --after=2 goes on for two seconds after the scene
// --clean without the text and marks  --full with haze and beams, which a machine without a graphics card leaves out
//     --camera=x,y,z,ax,ay,az,fov  from there to there, in the frame of your corner  --short the second time you see it  --seed=7  --log where the mechs are, twice a second
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {launch, pageURL} from './browser.mjs'

const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const [scene='entrance',you='kestrel',foe='thunderhead']=args.filter(a=>!a.startsWith('--'))
const [width,height]=(flags.size??(flags.film||flags.at?'960x540':'480x270')).split('x').map(Number)
const fps=Number(flags.fps??30),every=Number(flags.every??.25),from=Number(flags.from??0),to=Number(flags.to??30),stills=flags.at?.split(',').map(Number)
const name=[scene,you,foe,...flags.tag?[flags.tag]:[]].join('-')+(flags.short?'-short':''),out='checks/scenes/',frames=out+name+'/'
rmSync(frames,{recursive:true,force:true});mkdirSync(frames,{recursive:true})

const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>{console.error(e.stack.slice(0,1500));process.exitCode=1;browser.close()})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  // The same smoke and the same wreck every time, so that a film can be made in parts.
  await page.addInitScript(()=>{let a=20267;Math.random=()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}})
  await page.goto(pageURL(flags.full?'?verify&full#arena':'?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000})
  await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(async({scene,you,foe,seed,short,lose,across})=>{
    arena.suspend(true)
    await arena.start({seed,entrance:scene!=='break',short,entries:[{id:you,pilot:['finish','trophy'].includes(scene)?{skill:.5}:'player'},{id:foe,line:'The rival',pilot:{skill:.5}}]})
    arena.suspend(true)
    if(scene==='entrance')return
    // This puts another match in its place.
    if(scene!=='break')arena.skip()
    const {match}=arena,{battle}=match,[f,g]=battle.fighters,gone=(lose??'').split(',').filter(Boolean),hurt=(x,z,n)=>battle.damage(x,x,z,n,'count',x.centre,x.centre.clone().normalize())
    // Inside a tick, so that everyone hears of it.
    const within=fn=>{const {step}=battle;battle.step=function(...a){delete battle.step;const events=step.apply(this,a);fn();return events}}
    if(scene==='break'){
      while(match.phase!=='fight')arena.advance(1/60)
      for(let i=0;i<30;i++)arena.advance(1/60)
      within(()=>{
        const core=Object.values(f.zones).find(z=>z.vital)
        for(const z of gone)hurt(f,z,9999)
        hurt(f,core.name,core.max*.3)
        for(const x of [f,g])for(const s of x.support)s.rounds=Math.floor(s.full/3)
      })
      for(let i=0;i<120;i++)arena.advance(1/60)
      match.clock=.05
      while(match.phase!=='break')arena.advance(1/60)
      if(across)arena.eye.follow(1)
      return
    }
    // Straight to the last hit of a fight that has gone on for a while.
    while(match.phase==='ready')match.step()
    for(let i=0;i<600;i++)arena.advance(1/120)
    within(()=>{for(const z of gone)hurt(f,z,9999)})
    for(let i=0;i<120;i++)arena.advance(1/120)
    match.tally[1].last={by:0,time:match.battle.time}
    match.count=()=>{delete match.count;match.finish(match.battle.fighters[1],'count',Infinity)}
    arena.advance(1/120)
    if(scene==='trophy')for(let i=0;i<2400&&arena.scene?.name!=='trophy';i++)arena.advance(1/120)
  },{scene,you,foe,seed:Number(flags.seed??7),short:!!flags.short,lose:flags.lose,across:!!flags.across})
  if(flags.clean)await page.addStyleTag({content:'.ui:not(#scene),#scene>:not(.sc-black),#arenaHud,#arenaGlass,#crew,dialog{visibility:hidden!important}dialog::backdrop{display:none}'})
  // A camera of your own, in the frame of the corner: x,y,z, the point to look at, and the angle.
  if(flags.camera)await page.evaluate(([x,y,z,a,b,c,fov=30])=>{
    const {eye,match}=arena,{at,yaw}=match.corners[eye.watch??0],put=(x,y,z)=>[at[0]+x*Math.cos(yaw)+z*Math.sin(yaw),y,at[1]-x*Math.sin(yaw)+z*Math.cos(yaw)]
    eye.guest(()=>({at:put(x,y,z),to:put(a,b,c),fov,focus:[at[0],0,at[1]],span:34}))
  },flags.camera.split(',').map(Number))
  const pick=Number(flags.pick??4)
  const log=[],pictures=[]
  let clock=0,k=0,stage=null,rest=Number(flags.after??0)
  for(let t=0;t<=to;t+=1/fps){
    if(scene==='break'&&t>=pick)await page.evaluate(([kind,ready])=>{const m=arena.match,c=m.crew?.corners[0];if(c?.phase==='picks')m.choose(0,(c.jobs.find(j=>j.kind===kind)??c.jobs[0]).id);if(c&&ready)c.ready=true},[flags.job??'patch',!!flags.ready])
    const now=await page.evaluate(dt=>{
      arena.advance(dt);const {crews}=arena.scenes,s=arena.scene??(crews.on?{name:'break',stage:crews.plan}:null)
      return s&&{name:s.name,stage:s.stage,mechs:arena.match.battle.fighters.map(f=>{const {drive:d}=f,act=d.body?.act;return [...d.pos.toArray(),d.altitude].map(v=>+v.toFixed(1)).join(' ')+(act?' '+act.kind:'')})}
    },1/fps)
    if(now?.name==='victory'&&(clock+=1/fps)>4||!now&&(rest-=1/fps)<0)break
    if(now&&now.name+now.stage!==stage){stage=now.name+now.stage;log.push(t.toFixed(2)+' '+now.name+' '+now.stage)}
    if(flags.log&&now&&Math.round(t*fps)%(fps/2)===0&&now.name!=='dark')log.push('  '+t.toFixed(2)+' '+now.mechs.join('   |   '))
    const due=stills?stills.some(s=>Math.abs(s-t)<.5/fps):t>=from&&(flags.film||t>=from+k*every-1e-6)
    if(!due)continue
    await page.evaluate(k=>arena.paint(k),Number(flags.sharp??1))
    const file=frames+String(++k).padStart(4,'0')+'.jpg'
    await page.screenshot({path:file,quality:92,type:'jpeg',timeout:90000});pictures.push([file,t])
  }
  console.log(log.join('\n'))
  writeFileSync(frames+'log.txt',log.join('\n'))
  if(stills)console.log(pictures.map(p=>p[0]).join('\n'))
  else{
    if(flags.film){
      execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',frames+'%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out+name+'.mp4'])
      console.log(out+name+'.mp4')
    }
    const step=flags.film?Math.max(1,Math.round(every*fps)):1,columns=6,rows=Math.ceil(k/step/columns)
    execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','1','-i',frames+'%04d.jpg','-vf',`select=not(mod(n\\,${step})),scale=400:-1,drawtext=text='%{eif\\:(n*${every}+${from})*100\\:d}':x=6:y=6:fontsize=15:fontcolor=white:box=1:boxcolor=black@.5,tile=${columns}x${rows}`,'-frames:v','1','-q:v','3',out+name+'.jpg'])
    console.log(out+name+'.jpg',k,'frames')
  }
}finally{await browser.close()}
