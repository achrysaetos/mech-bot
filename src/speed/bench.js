// The speed test. It plays the same fight on every machine and measures what a picture costs,
// not how often the screen shows one: pictures are drawn without waiting for the screen, and one
// pixel is read back so that the card has to finish.
import {meter} from './meter.js'

const sleep=ms=>new Promise(ok=>setTimeout(ok,ms))
const sorted=list=>[...list].sort((a,b)=>a-b),share=(list,p)=>sorted(list)[Math.min(list.length-1,Math.floor(p*list.length))]
const round=(n,d=2)=>+n.toFixed(d)
const TICK=1/60

export function bench({mode,r,pipeline,canvas}){
  const gl=r.getContext(),pixel=new Uint8Array(4),clock=meter(r)
  const finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  function card(){
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  }
  // How long each step of loading took, from the marks that viewer.js and arena.js leave.
  function loading(){
    const marks=performance.getEntriesByType('mark').filter(m=>m.name.startsWith('load '))
    const end=marks.findIndex(m=>m.name==='load ready')
    return marks.slice(0,end+1).map((m,i,all)=>[m.name.slice(5),Math.round((all[i+1]?.startTime??m.startTime)-m.startTime)]).concat([['page to ready',Math.round(marks[end]?.startTime??0)]])
  }
  // Milliseconds for one picture of the present moment.
  function cost(times=6){
    mode.paint();finish()
    const t=performance.now()
    for(let i=0;i<times;i++)mode.paint()
    finish()
    return (performance.now()-t)/times
  }
  // Milliseconds per step. The card has to be idle before each picture, or a step is also charged
  // for the pictures that wait in front of it.
  async function steps(times=12){
    clock.start()
    for(let i=0;i<times;i++){clock.picture();mode.paint();finish()}
    clock.stop()
    for(let i=0;i<60&&clock.collect();i++)await sleep(16)
    return clock.read(times)
  }
  // Move the fight on without drawing it.
  function skip(seconds){
    const t=performance.now(),n=Math.round(seconds/TICK)
    for(let i=0;i<n;i++)mode.advance(TICK)
    return (performance.now()-t)/n
  }
  async function begin(entries,seed){
    const t=performance.now()
    await mode.start({entries:entries.map(id=>({id,pilot:{skill:.9}})),seed})
    mode.suspend(true)
    return performance.now()-t
  }
  // What each picture of a whole fight costs, sampled every `every` seconds.
  async function fight({entries=['kestrel','thunderhead'],seed=7,every=1,limit=70}={}){
    const loading=await begin(entries,seed),moves=[],draws=[]
    for(let at=0;at<limit&&mode.match.phase!=='over';at+=every){
      moves.push(skip(every));draws.push({at,ms:cost(4)})
      if(at%8===0)await sleep(0)
    }
    const ms=draws.map(d=>d.ms),worst=[...draws].sort((a,b)=>b.ms-a.ms).slice(0,3)
    return {entries,seed,loading:Math.round(loading),seconds:draws.length*every,
      picture:{median:round(share(ms,.5)),p95:round(share(ms,.95)),worst:worst.map(d=>({at:d.at,ms:round(d.ms)}))},
      move:{mean:round(moves.reduce((a,b)=>a+b,0)/moves.length),worst:round(Math.max(...moves))},
      curve:ms.map(n=>round(n,1))}
  }
  return {card,loading,cost,steps,skip,begin,fight,finish,r,gl,pipeline,canvas,
    size:()=>[canvas.width,canvas.height]}
}
