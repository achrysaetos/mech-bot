// Films the shots of the README from the real page, into checks/readme/. Needs ffmpeg, and `npm run page` first.
//   node tools/readme.mjs                all of them. About a quarter of an hour without a graphics card
//   node tools/readme.mjs swap crew      only these. `list` prints the names
//   --try=2                              a sheet of small pictures instead, two a second, as checks/readme/<name>.jpg
//   --from=3 --to=5                      only these seconds of it
//   --hands=4                            how many at once
// The shots are in readme/shots.mjs. readme/cut.mjs makes the files of render/game/ from what this leaves.
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {launch, pageURL} from './browser.mjs'
import {SHOTS} from './readme/shots.mjs'
import {kit} from './readme/kit.js'

const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
const names=args.filter(a=>!a.startsWith('--'))
if(names[0]==='list'){for(const [name,{what}] of Object.entries(SHOTS))console.log(name.padEnd(12),what);process.exit()}
const text=f=>typeof f==='function'?f.toString().replace(/^(async )?(\w+)\(/,(_,a='',n)=>n==='function'?_:a+'function('):null
const ffmpeg=(...a)=>execFileSync('ffmpeg',['-y','-loglevel','error',...a])

async function take(name){
  const {place='arena',seconds=0,at=[],fps=24,size=[1280,720],sharp=1.5,ui=false,phone=false,scale=1,...shot}=SHOTS[name]
  const draft=+(flags.try||0),out='checks/readme/'+name,film=seconds>0
  const [width,height]=draft&&!ui?size.map(n=>n/2):size
  const from=+(flags.from??0),to=+(flags.to??(film?seconds:Math.max(...at)))
  rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true})
  const browser=await launch(),began=Date.now()
  try{
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:draft?1:scale,...phone&&{hasTouch:true,isMobile:true}}),page=await context.newPage()
    page.on('pageerror',e=>console.error(name,e.stack.slice(0,1500)));page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('·'))console.log(name,m.text().slice(0,1500))})
    // The same smoke and the same wreck every time.
    await page.addInitScript(()=>{let a=20267;Math.random=()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}})
    if(shot.stored)await page.addInitScript(s=>localStorage.setItem('mech-bot.garage',JSON.stringify(s)),shot.stored)
    await page.goto(pageURL('?verify&full'+(place==='arena'?'#arena':place==='garage'?'':place)))
    if(place==='arena')await page.waitForFunction(()=>window.arena?.match,null,{timeout:240000})
    if(place==='garage')await page.waitForFunction(()=>window.garage?.state?.().built,null,{timeout:240000})
    await page.waitForSelector('body.ready',{state:'attached',timeout:240000});await page.evaluate(()=>window.scansReady?.())
    if(!ui)await page.addStyleTag({content:'button,#sound,.ui:not(#scene),#scene>:not(.sc-black),#arenaHud,#arenaGlass,#crew,.gm,dialog{opacity:0!important}dialog::backdrop{display:none}'})
    await page.evaluate(kit,{place})
    const wrap=k=>shot[k]?'('+text(shot[k])+')':'null'
    await page.evaluate(`(async()=>{Object.assign(A,{tick:${wrap('tick')},camera:${wrap('camera')},frame:${wrap('frame')}});await (${wrap('setup')})?.(A);A.t=0})()`)
    const keep=async file=>writeFileSync(file,await page.screenshot({type:'jpeg',quality:94,timeout:120000}))
    const paint=(n=1)=>page.evaluate(([n,s])=>{for(let i=0;i<n;i++)A.paint(s)},[n,draft?1:sharp])
    let k=0
    if(draft||!film){
      const step=1/fps,moments=film?Array.from({length:Math.floor((to-from)*draft)+1},(_,i)=>from+i/draft):at.filter(t=>t>=from&&t<=to)
      for(const [i,moment] of moments.entries()){
        await page.evaluate(([to,step])=>{while(A.t<to-1e-6)A.advance(step)},[moment,step])
        await paint(draft?5:12)
        await keep(film||draft?`${out}/${String(k).padStart(4,'0')}.jpg`:`${out}${at.length>1?'-'+(i+1):''}.jpg`);k++
      }
      if(draft){
        const columns=Math.min(k,5)
        ffmpeg('-framerate','1','-i',out+'/%04d.jpg','-vf',`scale=480:-2,drawtext=text='%{eif\\:(n/${draft}+${from})*10\\:d}':x=6:y=6:fontsize=18:fontcolor=white:box=1:boxcolor=black@.6,tile=${columns}x${Math.ceil(k/columns)}`,'-frames:v','1','-q:v','3',out+'.jpg')
      }
    }else{
      // The page plays into an offline context, which stops for every picture.
      await page.evaluate(([from,step])=>{while(A.t<from-1e-6)A.advance(step)},[from,1/fps]);await paint(12)
      await page.exposeFunction('keep',()=>keep(`${out}/${String(k++).padStart(4,'0')}.jpg`))
      const sides=await page.evaluate(async([fps,seconds,sharp])=>{
        const count=Math.round(seconds*fps),next=async()=>{A.advance(1/fps);A.paint(sharp);await keep()}
        await A.listen()
        const context=new OfflineAudioContext(2,Math.ceil((count+1)/fps*44100),44100);sound.into(context)
        let i=0
        const go=async()=>{await next();if(++i<count)context.suspend((i+1)/fps).then(go);context.resume()}
        context.suspend(1/fps).then(go)
        const b=await context.startRendering()
        return [0,1].map(c=>{const x=b.getChannelData(c),n=new Int16Array(x.length);for(let i=0;i<n.length;i++)n[i]=Math.max(-1,Math.min(1,x[i]))*32767;const u=new Uint8Array(n.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})
      },[fps,to-from,sharp])
      sides.forEach((s,i)=>writeFileSync(`${out}/${i}.pcm`,Buffer.from(s,'base64')))
      const raw=i=>['-f','s16le','-ar','44100','-ac','1','-i',`${out}/${i}.pcm`]
      ffmpeg(...raw(0),...raw(1),'-filter_complex','[0][1]join=inputs=2:channel_layout=stereo',out+'/sound.wav')
    }
    console.log(name.padEnd(12),k,'pictures',((Date.now()-began)/1000).toFixed(0)+' s')
  }finally{await browser.close()}
}
const queue=names.length?names:Object.keys(SHOTS),hands=+(flags.hands||4)
for(const n of queue)if(!SHOTS[n])throw Error('No shot called '+n)
await Promise.all(Array.from({length:Math.min(hands,queue.length)},async()=>{while(queue.length){const n=queue.shift();try{await take(n)}catch(e){console.error(n,e.message.slice(0,1500));process.exitCode=1}}}))
