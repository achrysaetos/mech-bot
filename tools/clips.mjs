// Put the recordings on the shelf for tools that bake sounds in Node. Needs ffmpeg; the page decodes them by itself.
import {readdirSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {shelf} from '../src/sound/dsp.js'
import {trim} from '../src/sound/clips.js'

const run=promisify(execFile),dir=new URL('../src/sound/clips/',import.meta.url).pathname
export async function load(){
  await Promise.all(readdirSync(dir).filter(f=>f.endsWith('.mp3')).map(async f=>{
    const {stdout:b}=await run('ffmpeg',['-loglevel','error','-i',dir+f,'-f','f32le','-ac','1','-ar','44100','-'],{encoding:'buffer',maxBuffer:1<<28})
    shelf[f.slice(0,-4)]=trim(new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))
  }))
  return shelf
}
