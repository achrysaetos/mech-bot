// Where baked sounds are kept. A worker bakes them while the page draws; without workers the page does it bit by bit.
import oven from 'worker:./oven.js'
import {RATE} from './dsp.js'
import {bake, order, recipes} from './bake.js'

const buffer=(channels,rate=RATE)=>{
  const b=new AudioBuffer({length:channels[0].length,numberOfChannels:channels.length,sampleRate:rate})
  channels.forEach((x,i)=>b.copyToChannel(x,i))
  return b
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
    for(const name of this.stock.keys())if(!needed.has(name))this.stock.delete(name)
    const skip=[...this.stock.keys()]
    if(skip.length===names.length)return
    try{await this.work({wanted,skip})}
    catch{
      if(run!==this.run)return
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
      worker.postMessage(job)
    })
  }
}
