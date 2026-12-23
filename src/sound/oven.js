// The worker: bakes the sounds of a match while the page goes on drawing.
import {bake} from './bake.js'
import {shelf} from './dsp.js'
onmessage=({data:{wanted,skip,raw}})=>{
  Object.assign(shelf,raw)
  for(const sound of bake(wanted,skip))postMessage(sound,sound.takes.map(x=>x.buffer))
  postMessage(null)
}
