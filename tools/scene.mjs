// Film a scene in the real page: a strip of frames, and an mp4.
//   node tools/scene.mjs entrance kestrel thunderhead          the first mech is yours, the second the rival
//   node tools/scene.mjs finish kestrel thunderhead --film     frames for a clip, not only for a strip
// --at=3.2,4 full pictures at these seconds  --from=1 --to=6  --fps=30  --size=960x540  --every=.25 for the strip
// --short the second time you see it  --seed=7  --log where the mechs are, twice a second
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {launch, pageURL} from './browser.mjs'

const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const [scene='entrance',you='kestrel',foe='thunderhead']=args.filter(a=>!a.startsWith('--'))
const [width,height]=(flags.size??(flags.film||flags.at?'960x540':'480x270')).split('x').map(Number)
const fps=Number(flags.fps??30),every=Number(flags.every??.25),from=Number(flags.from??0),to=Number(flags.to??30),stills=flags.at?.split(',').map(Number)
const name=[scene,you,foe].join('-')+(flags.short?'-short':''),out='checks/scenes/',frames=out+name+'/'
rmSync(frames,{recursive:true,force:true});mkdirSync(frames,{recursive:true})

const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  await page.goto(pageURL('?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000})
  await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(async({scene,you,foe,seed,short})=>{
    arena.suspend(true)
    await arena.start({seed,entrance:true,short,entries:[{id:you,pilot:scene==='finish'?{skill:.5}:'player'},{id:foe,line:'The rival',pilot:{skill:.5}}]})
    arena.suspend(true)
    if(scene==='entrance')return
    // Straight to the last hit of a fight that has gone on for a while.
    arena.skip()
    const {match}=arena
    while(match.phase==='ready')match.step()
    for(let i=0;i<600;i++)arena.advance(1/120)
    match.tally[1].last={by:0,time:match.battle.time}
    match.count=()=>{delete match.count;match.finish(match.battle.fighters[1],'count',Infinity)}
    arena.advance(1/120)
  },{scene,you,foe,seed:Number(flags.seed??7),short:!!flags.short})
  const log=[],pictures=[]
  let clock=0,k=0,stage=null
  for(let t=0;t<=to;t+=1/fps){
    const now=await page.evaluate(dt=>{
      arena.advance(dt);const s=arena.scene
      return s&&{name:s.name,stage:s.stage,mechs:arena.match.battle.fighters.map(f=>{const {drive:d}=f,act=d.body?.act;return [...d.pos.toArray(),d.altitude].map(v=>+v.toFixed(1)).join(' ')+(act?' '+act.kind:'')})}
    },1/fps)
    if(!now||now.name==='victory'&&(clock+=1/fps)>4)break
    if(now.name+now.stage!==stage){stage=now.name+now.stage;log.push(t.toFixed(2)+' '+now.name+' '+now.stage)}
    if(flags.log&&Math.round(t*fps)%(fps/2)===0&&now.name!=='dark')log.push('  '+t.toFixed(2)+' '+now.mechs.join('   |   '))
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
