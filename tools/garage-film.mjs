// A film of the garage without its text: walk up to a mech, take it, walk out. Run `npm run page` first.
// node tools/garage-film.mjs [--mech=1] [--size=1280x720] [--fps=24] [--out=checks/garage/film.mp4]. Needs ffmpeg.
import {spawn} from 'node:child_process'
import {launch, pageURL} from './browser.mjs'

const opt=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d
const mech=+opt('mech','1'),fps=+opt('fps','24'),out=opt('out','checks/garage/film.mp4'),[width,height]=opt('size','1280x720').split('x').map(Number)
// [seconds, what the player does at the start]
const SCENES=[
  [3.6,i=>{const left=i%2===0,z=-4-20*(i>>1);garage.screens.show('walk',{});garage.pose('walk',{at:[left?3:-3,z+15],yaw:left?-2.5:2.5,pitch:.1});dispatchEvent(new KeyboardEvent('keydown',{key:String(i+1),code:'Digit'+(i+1)}))}],
  [5.2,i=>garage.screens.key({code:'KeyE'})],
  [4.5,()=>garage.screens.key({code:'Enter'})]
]
const browser=await launch(),page=await (await browser.newContext({viewport:{width,height}})).newPage()
page.on('pageerror',e=>console.error(e.stack))
await page.goto(pageURL('?verify&full'));await page.waitForFunction(()=>window.garage?.state?.().built,null,{timeout:240000})
await page.evaluate(()=>{garage.suspend(true);document.querySelector('.gm').style.visibility='hidden'})
const film=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']})
const start=Date.now();let n=0
for(const [seconds,act] of SCENES){
  await page.evaluate(act,mech)
  for(let i=0;i<seconds*fps;i++){
    await page.evaluate(dt=>{garage.advance(dt/2);garage.advance(dt/2);garage.paint(1)},1/fps)
    film.stdin.write(await page.screenshot({type:'jpeg',quality:95,timeout:120000}))
    if(++n%24===0)console.log(n+' pictures, '+Math.round((Date.now()-start)/1000)+' s')
  }
}
film.stdin.end();await new Promise(ok=>film.on('close',ok));await browser.close();console.log(out)
