// Cuts the frames that tools/readme.mjs left in checks/readme into the files of the README. Needs ffmpeg.
//   node tools/readme/cut.mjs            all that are filmed, into render/game/
//   node tools/readme/cut.mjs swap film  only these. `film` is the long one with sound
import {existsSync, mkdirSync, statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {CUTS, STILLS, INSPECTOR, FILM} from './cuts.mjs'
import {SHOTS} from './shots.mjs'
import {moving} from './webp.mjs'

const from='checks/readme/',into='render/game/',FPS=24
const ffmpeg=(...a)=>execFileSync('ffmpeg',['-y','-loglevel','error',...a])
const size=file=>console.log(file.padEnd(34),(statSync(file).size/1e6).toFixed(2),'MB')
mkdirSync(into,{recursive:true})
const only=process.argv.slice(2),wanted=n=>!only.length||only.includes(n)
const filmed=(name,shot,file)=>{const there=existsSync(from+file);if(!there)console.log(name.padEnd(34),`film it first: node tools/readme.mjs ${shot}`);return there}

// GitHub drops every <video>, so the films on the page are moving pictures.
for(const [name,{at=0,seconds,fps=12,crop,wide=800}] of Object.entries(CUTS)){
  if(!wanted(name)||!filmed(name,name,name+'/0000.jpg'))continue
  const out=`${into}${name}.webp`,rate=SHOTS[name].fps??FPS
  moving(['-framerate',rate+'','-start_number',Math.round(at*rate)+'','-t',seconds+'','-i',`${from}${name}/%04d.jpg`],(crop?`crop=${crop},`:'')+`scale=${wide}:-2:flags=lanczos`,{fps,quality:60},out)
  size(out)
}
for(const name of STILLS){
  if(!wanted(name)||!filmed(name,name,name+'.jpg'))continue
  const out=`${into}${name}.jpg`
  ffmpeg('-i',`${from}${name}.jpg`,'-vf','scale=1600:-2:flags=lanczos','-q:v','4',out)
  size(out)
}
if(wanted('inspector')){
  const parts=INSPECTOR.map(mode=>`checks/upper-${mode}.png`),out=into+'inspector.jpg'
  if(parts.every(existsSync)){
    ffmpeg(...parts.flatMap(p=>['-i',p]),'-filter_complex',`hstack=inputs=${parts.length},scale=1600:-2:flags=lanczos`,'-q:v','4',out)
    size(out)
  }else console.log('inspector'.padEnd(34),'render it first: W=800 H=900 npm run render -- '+INSPECTOR.map(m=>'upper:'+m).join(' '))
}
if(wanted('film')&&FILM.every(({shot})=>filmed('film',shot,shot+'/sound.wav'))){
  const inputs=FILM.flatMap(({shot})=>['-framerate',FPS+'','-i',`${from}${shot}/%04d.jpg`,'-i',`${from}${shot}/sound.wav`])
  const soft=.12,parts=FILM.map(({at=0,seconds},i)=>
    `[${i*2}]trim=${at}:${at+seconds},setpts=PTS-STARTPTS,scale=1280:720,setsar=1,format=yuv420p[v${i}];`+
    `[${i*2+1}]atrim=${at}:${at+seconds},asetpts=PTS-STARTPTS,afade=t=in:d=${soft},afade=t=out:st=${seconds-soft}:d=${soft}[a${i}];`)
  // GitHub does not play it, only offers it as a download, so it is kept small.
  const long=FILM.reduce((n,{seconds})=>n+seconds,0),out=into+'film.mp4'
  ffmpeg(...inputs,'-filter_complex',parts.join('')+FILM.map((_,i)=>`[v${i}][a${i}]`).join('')+`concat=n=${FILM.length}:v=1:a=1[v][s];[s]loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${long-1.2}:d=1.2[a]`,
    '-map','[v]','-map','[a]','-c:v','libx264','-preset','slow','-crf','30','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-ar','44100','-movflags','+faststart',out)
  size(out)
}
