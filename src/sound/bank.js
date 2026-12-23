// Where baked sounds are kept. A worker bakes them while the page draws; without workers the page does it bit by bit.
import oven from 'worker:./oven.js'
import {clips} from 'clips'
import {RATE, shelf} from './dsp.js'
import {trim} from './clips.js'
import {bake, order, recipes} from './bake.js'

const buffer=(channels,rate=RATE)=>{
  const b=new AudioBuffer({length:channels[0].length,numberOfChannels:channels.length,sampleRate:rate})
  channels.forEach((x,i)=>b.copyToChannel(x,i))
  return b
}
// The recordings are only unpacked while something is baked.
async function unpack(){
  const context=new OfflineAudioContext(1,1,RATE)
  return Object.fromEntries(await Promise.all(Object.entries(clips).map(async([name,text])=>{
    const sound=await context.decodeAudioData(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer)
    return [name,trim(sound.getChannelData(0))]
  })))
}
export class Bank{
  constructor(){this.stock=new Map();this.busy=null;this.run=0;this.changed=()=>{}}
  keep({name,takes,...rest}){
    this.stock.set(name,{name,...rest,last:-1,...name==='place.echo'?{room:buffer(takes),buffers:[]}:{buffers:takes.map(x=>buffer([x]))}})
    this.changed()
  }
  // Get everything ready for a match with these mechs. Resolves when all of it is there.
  async fill(mechs,place){
    const wanted=order(mechs,place),names=Object.keys(recipes(wanted)),needed=new Set(names),run=++this.run
    this.busy?.terminate();this.busy=null
    // The garage has no mechs yet and lets the last ones stay.
    if(mechs.length){
      for(const name of this.stock.keys())if(!needed.has(name))this.stock.delete(name)
      // Another place, another echo. The garage bakes one of its own when it comes first.
      if(wanted.radius!==this.radius){this.stock.delete('place.echo');this.radius=wanted.radius}
    }
    const skip=[...this.stock.keys()]
    if(names.every(n=>this.stock.has(n)))return
    let raw=await unpack()
    if(run!==this.run)return
    try{await this.work({wanted,skip,raw})}
    catch{
      if(run!==this.run)return
      raw=await unpack();Object.assign(shelf,raw)
      for(const sound of bake(wanted,[...this.stock.keys()])){
        this.keep(sound)
        await new Promise(ok=>setTimeout(ok,12))
        if(run!==this.run)return
      }
    }
  }
  work(job){
    return new Promise((ok,no)=>{
      const url=URL.createObjectURL(new Blob([oven],{type:'text/javascript'})),worker=this.busy=new Worker(url)
      const done=()=>{worker.terminate();URL.revokeObjectURL(url);if(this.busy===worker)this.busy=null}
      worker.onmessage=({data})=>{if(data)this.keep(data);else{done();ok()}}
      worker.onerror=e=>{e.preventDefault();done();no(Error('No sound worker'))}
      worker.postMessage(job,Object.values(job.raw).map(x=>x.buffer))
    })
  }
}
