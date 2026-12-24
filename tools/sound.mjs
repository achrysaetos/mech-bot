// Listen to the sounds without the game.
//   node tools/sound.mjs                              every sound of a duel, with its level and length
//   node tools/sound.mjs wav gun.howitzer kestrel.    matching sounds as checks/sound/<name>.wav
//       --wear=shoulders:mortars (what the mechs carry)
//   node tools/sound.mjs fight --seconds=30           a whole fight as the page mixes it, checks/sound/fight.wav
//       --mechs=kestrel,thunderhead --seed=7 --from=0 --watch=0 (seat of one mech) --player --film (with the picture)
//       --round=2 (its sky and weather) --sharp (every pixel, slow) --bare (without the interface) --skill=.75
//       --scene=entrance (from the first mech on), --scene=ending (from the last hit to the victory)
//       --solo='^gun' (only the sounds whose names match) --name=file
//       --stage=file.mjs: its default export gets (seconds, match) before each picture, to hurt a mech at a set moment. Leave out the countdown with --from=4
import {mkdirSync, writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {order, others, recipes, cook} from '../src/sound/bake.js'
import {RATE, peak} from '../src/sound/dsp.js'
import {loadMech} from './mechs.mjs'
import {load} from './clips.mjs'
import {read} from '../src/armory/loadout.js'

const args=process.argv.slice(2),words=args.filter(a=>!a.startsWith('--')),opts=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
const names=(opts.mechs||'kestrel,thunderhead').split(','),out='checks/sound'
mkdirSync(out,{recursive:true})
export function wav(channels,rate=RATE){
  const n=channels[0].length,c=channels.length,b=Buffer.alloc(44+n*c*2)
  b.write('RIFF',0);b.writeUInt32LE(36+n*c*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(c,22)
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*c*2,28);b.writeUInt16LE(c*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*c*2,40)
  for(let i=0;i<n;i++)for(let k=0;k<c;k++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,channels[k][i]))*32767),44+(i*c+k)*2)
  return b
}
if(words[0]==='fight')await fight()
else{
  await load()
  const wanted=order((await Promise.all(names.map(loadMech))).map(m=>m.wear(read(opts.wear))))
  wanted.guns.push(...others(wanted))
  const all=recipes(wanted),save=words[0]==='wav',like=words.slice(save?1:0)
  for(const name of Object.keys(all).filter(n=>!like.length||like.some(l=>n.includes(l)))){
    const from=performance.now(),s=cook(name,all[name]),took=performance.now()-from
    console.log(name.padEnd(30),(s.db>0?'+':'')+s.db.toFixed(1).padStart(5)+' dB',String(s.takes.length).padStart(3)+(s.loops?' loop':' take'),(s.takes[0].length/RATE).toFixed(2).padStart(6)+' s','peak',Math.max(...s.takes.map(peak)).toFixed(2),took.toFixed(0).padStart(5)+' ms')
    if(save)s.takes.forEach((x,i)=>writeFileSync(`${out}/${name}${s.takes.length>1?'-'+(i+1):''}.wav`,wav([x])))
  }
}
// The real page plays the fight into an offline context, picture by picture.
async function fight(){
  const {launch,pageURL}=await import('./browser.mjs'),browser=await launch(),fps=+(opts.fps||(opts.film?30:60)),seconds=+(opts.seconds||30),from=+(opts.from||0)
  try{
    const page=await browser.newPage({viewport:opts.film?{width:1280,height:720}:{width:320,height:180}})
    page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>{if(['error','log'].includes(m.type()))console.log(m.text())})
    await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
    const frames=[]
    if(opts.film)await page.exposeFunction('keep',async i=>{frames[i]=await page.screenshot({type:'jpeg',quality:92,timeout:120000})})
    await page.evaluate(()=>document.querySelector('[data-arena]').dispatchEvent(new MouseEvent('click',{bubbles:true})))
    await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
    const data=await page.evaluate(async({names,seed,fps,seconds,from,player,watch,film,solo,round,sharp,bare,skill,scene,stage})=>{
      if(film)await scansReady()
      arena.suspend(true)
      await arena.start({seed,...scene&&{entrance:true,rounds:1},entries:names.map((id,i)=>({id,pilot:player&&i===0?'player':{skill}}))})
      arena.suspend(true)
      await sound.bank.fill(arena.match.battle.fighters.map(f=>f.mech),{radius:arena.match.ground.wall?.r??arena.match.ground.radius})
      if(round)arena.place.show(round)
      if(bare)document.body.append(Object.assign(document.createElement('style'),{textContent:'body>:not(canvas){visibility:hidden!important}'}))
      if(solo)for(const name of [...sound.bank.stock.keys()])if(!RegExp(solo).test(name)&&name!=='place.echo')sound.bank.stock.delete(name)
      if(watch>=0)arena.eye.follow(watch)
      if(scene==='ending'){
        while(arena.scene||arena.match.phase==='ready')arena.advance(1/60)
        for(let i=0;i<180;i++)arena.advance(1/60)
        for(const z of Object.values(arena.match.battle.fighters[1].zones))if(z.vital)z.hp=.01
        while(arena.match.phase==='fight')arena.advance(1/60)
      }
      for(let i=0;i<from*60;i++)arena.advance(1/60)
      const context=new OfflineAudioContext(2,seconds*44100,44100)
      sound.into(context)
      let i=0
      const act=stage?new Function('return '+stage)():()=>{}
      // A picture that fails has to end the render, or it would wait for ever.
      const b=await new Promise((done,fail)=>{
        const next=async()=>{act(i/fps,arena.match);arena.advance(1/fps);if(film){arena.paint(sharp);await keep(i)}i++;if((i+1)/fps<seconds)picture();context.resume()}
        const picture=()=>context.suspend((i+1)/fps).then(next).catch(fail)
        picture();context.startRendering().then(done)
      })
      const pack=x=>{const n=new Int16Array(x.length);for(let i=0;i<n.length;i++)n[i]=Math.max(-1,Math.min(1,x[i]))*32767;const u=new Uint8Array(n.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}
      return {sides:[0,1].map(c=>pack(b.getChannelData(c))),state:arena.match.phase+' '+arena.match.battle.time.toFixed(1)}
    },{names,seed:+(opts.seed||7),fps,seconds,from,player:!!opts.player,watch:+(opts.watch??-1),film:!!opts.film,solo:opts.solo||'',round:+(opts.round||0),sharp:opts.sharp?1:undefined,bare:!!opts.bare,skill:+(opts.skill||.75),scene:opts.scene||'',stage:opts.stage?String((await import(pathToFileURL(opts.stage))).default):''})
    const sides=data.sides.map(s=>{const b=Buffer.from(s,'base64');return Float32Array.from(new Int16Array(b.buffer,b.byteOffset,b.length/2),v=>v/32767)}),file=`${out}/${opts.name||'fight'}`
    writeFileSync(file+'.wav',wav(sides));console.log(file+'.wav',data.state,'peak',Math.max(...sides.map(peak)).toFixed(3))
    if(opts.film){
      const dir=file+'-frames';mkdirSync(dir,{recursive:true});frames.forEach((f,i)=>f&&writeFileSync(`${dir}/${String(i).padStart(5,'0')}.jpg`,f))
      const r=spawnSync('ffmpeg',['-y','-loglevel','error','-framerate',fps,'-i',dir+'/%05d.jpg','-i',file+'.wav','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',file+'.mp4'],{encoding:'utf8'})
      console.log(r.status===0?file+'.mp4':r.stderr)
    }
  }finally{await browser.close()}
}
