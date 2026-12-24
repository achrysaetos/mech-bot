// node tools/motion.mjs --mech=id --play=walk [--view=side,front] [--frames=12] [--fps=30] [--size=480x480] [--zoom=1]
// node tools/motion.mjs --mech=id --script=mine.mjs
// --wear=back:leapjets puts something on the mech first.
// Films a motion: one strip of frames and one mp4 for each view, in checks/motion/. Also measures what
// the eye misses: planted feet that slide, joints that jump, and parts that go through the floor.
import {mkdirSync, writeFileSync, rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {pathToFileURL, fileURLToPath} from 'node:url'
import {resolve, basename} from 'node:path'
import {build} from 'esbuild'
import {launch} from './browser.mjs'
import {loadMech, mechIds} from './mechs.mjs'
import {plays} from './motion/plays.mjs'
import {read} from '../src/armory/loadout.js'
import {measure, report} from './motion/measure.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const flags=()=>Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))

async function film(jobs){
  const browser=await launch()
  try{
    await Promise.all(jobs.map(async ({id,script,name,play,views,frames,fps,size,zoom,video})=>{
      const {outputFiles:[{text}]}=await build({stdin:{contents:"import './page.js'",resolveDir:root+'tools/motion'},write:false,bundle:true,format:'iife',target:'es2022',define:{SIZE:JSON.stringify(size)},plugins:[{name:'motion',setup(b){
        b.onResolve({filter:/^mech$/},()=>({path:'mech',namespace:'mech'}))
        b.onLoad({filter:/.*/,namespace:'mech'},()=>({resolveDir:root,contents:`import mech from './src/mechs/${id}/mech.js'\nimport {read} from './src/armory/loadout.js'\nexport default mech.wear(read(${JSON.stringify(wear)}))`}))
        b.onResolve({filter:/^play$/},()=>({path:'play',namespace:'play'}))
        b.onLoad({filter:/.*/,namespace:'play'},()=>({resolveDir:root,contents:script?'export {default} from '+JSON.stringify(resolve(script)):`import {plays} from './tools/motion/plays.mjs'\nexport default plays[${JSON.stringify(name)}]`}))
      }}]})
      const page=await browser.newPage({viewport:{width:size[0],height:size[1]}})
      page.on('pageerror',e=>console.log(e.message));page.on('console',m=>m.type()==='error'&&console.log(m.text()))
      await page.setContent('<body style="margin:0"><canvas></canvas></body>');await page.addScriptTag({content:text})
      const skip=play.skip||0,length=play.seconds-skip,count=video?Math.round(length*fps):frames,dir='checks/motion/'+id+'-'+name
      rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true})
      for(let i=0;i<count;i++)for(const view of views){
        const data=await page.evaluate(([t,v,z])=>window.shoot(t,v,z),[skip+i*length/count,view,zoom])
        writeFileSync(`${dir}/${view}-${String(i).padStart(4,'0')}.jpg`,Buffer.from(data.split(',')[1],'base64'))
      }
      for(const view of views){
        const run=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i',`${dir}/${view}-%04d.jpg`,...args])
        const cols=Math.min(6,frames)
        run('-vf',`select='not(mod(n\\,${Math.max(1,Math.floor(count/frames))}))',scale=${Math.min(size[0],330)}:-1,tile=${cols}x${Math.ceil(frames/cols)}`,'-frames:v','1','-q:v','3',`${dir}-${view}.jpg`)
        if(video)run('-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-preset','fast','-movflags','+faststart',`${dir}-${view}.mp4`)
        console.log(`${dir}-${view}.jpg`,video?`${dir}-${view}.mp4`:'')
      }
      await page.close()
    }))
  }finally{await browser.close()}
}
const f=flags(),{wear=''}=f,ids=f.mech==='all'?mechIds():(f.mech||'kestrel').split(','),script=f.script,names=script?[basename(script).replace(/\.\w+$/,'')]:(f.play||'walk').split(',')
const jobs=[]
for(const id of ids){
  const mech=(await loadMech(id)).wear(read(wear))
  for(const name of names){
    const play=script?(await import(pathToFileURL(resolve(script)))).default:plays[name]
    if(!play)throw Error('No play '+name+'. Known: '+Object.keys(plays).join(', '))
    console.log(id+' '+name+': '+report(measure(mech,play)))
    jobs.push({id,script,name,play,views:(f.view||play.view||'quarter').split(','),frames:+(f.frames||12),fps:+(f.fps||30),size:(f.size||'480x480').split('x').map(Number),zoom:+(f.zoom||1),video:!f.strip})
  }
}
mkdirSync('checks/motion',{recursive:true})
if(!f.measure)await film(jobs)
