// The speed test. It plays the same fight on every machine and measures what a picture costs,
// not how often the screen shows one: pictures are drawn without waiting for the screen, and one
// pixel is read back so that the card has to finish.
import {meter} from './meter.js'

// Let the page answer for a moment. A timer would wait a whole second while the page is hidden.
const breathe=()=>new Promise(ok=>{const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();ok()};port2.postMessage(0)})
const sorted=list=>[...list].sort((a,b)=>a-b),share=(list,p)=>sorted(list)[Math.min(list.length-1,Math.floor(p*list.length))]
const round=(n,d=2)=>+n.toFixed(d)
const TICK=1/60

export function bench({mode,r,pipeline,canvas}){
  const gl=r.getContext(),clock=meter(r),{finish}=clock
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
  const steps=(times=12)=>clock.run(times,()=>mode.paint())
  // Move the fight on without drawing it. Returns the milliseconds per picture and what happened.
  function skip(seconds){
    const n=Math.round(seconds/TICK),events=new Set(),{match}=mode
    const t=performance.now()
    for(let i=0;i<n;i++){mode.advance(TICK);for(const e of match.events??[])events.add(e.type)}
    return {ms:(performance.now()-t)/n,events:[...events]}
  }
  async function begin(entries,seed){
    const t=performance.now()
    mode.steady?.hold()
    await mode.start({entries:entries.map(e=>({...e.id?e:{id:e},pilot:{skill:.9}})),seed})
    mode.suspend(true)
    return performance.now()-t
  }
  // What each picture of a whole fight costs, sampled every `every` seconds.
  async function fight({entries=['kestrel','thunderhead'],seed=7,every=1,limit=70}={}){
    const loading=await begin(entries,seed),moves=[],draws=[]
    for(let at=0;at<limit&&mode.match.phase!=='over';at+=every){
      moves.push(skip(every).ms);draws.push({at,ms:cost(4)})
      if(at%8===0)await breathe()
    }
    const ms=draws.map(d=>d.ms),worst=[...draws].sort((a,b)=>b.ms-a.ms).slice(0,3)
    return {entries,seed,loading:Math.round(loading),seconds:draws.length*every,
      picture:{median:round(share(ms,.5)),p95:round(share(ms,.95)),worst:worst.map(d=>({at:d.at,ms:round(d.ms)}))},
      move:{mean:round(moves.reduce((a,b)=>a+b,0)/moves.length),worst:round(Math.max(...moves))},
      curve:ms.map(n=>round(n,1))}
  }
  // Every picture of a fight, one by one, to find the moments when the game would stutter: a new
  // shader, a new geometry, or too much work at once. `after` tells what the card still had to do.
  async function smooth({entries=['kestrel','thunderhead'],seed=7,limit=70,draw=true}={}){
    await begin(entries,seed)
    const {memory}=r.info,made=()=>[r.info.programs.length,memory.geometries,memory.textures]
    const all={move:[],submit:[],after:[]},stops=[],start=made()
    let had=start,seen=0
    for(let i=0;i<limit/TICK&&mode.match.phase!=='over';i++){
      const t0=performance.now();mode.advance(TICK)
      const t1=performance.now();if(draw)mode.paint()
      const t2=performance.now();if(draw)finish()
      const now=made(),t3=performance.now(),row=[t1-t0,t2-t1,t3-t2]
      all.move.push(row[0]);all.submit.push(row[1]);all.after.push(row[2])
      if(row[0]+row[1]>8||now.some((n,k)=>n>had[k]))stops.push({at:round(i*TICK,1),move:round(row[0],1),submit:round(row[1],1),after:round(row[2],1),
        ...(now.some((n,k)=>n>had[k])?{shaders:now[0]-had[0],geometries:now[1]-had[1],textures:now[2]-had[2]}:{})})
      had=now
      if(performance.now()-seen>200){await breathe();seen=performance.now()}
    }
    const line=list=>({mean:round(list.reduce((a,b)=>a+b,0)/list.length),p99:round(share(list,.99)),worst:round(Math.max(...list))})
    return {entries,pictures:all.move.length,move:line(all.move),submit:line(all.submit),after:line(all.after),before:start,end:had,
      stops:stops.sort((a,b)=>b.move+b.submit-a.move-a.submit).slice(0,25)}
  }
  return {card,loading,cost,smooth,steps,skip,begin,fight,finish,r,gl,pipeline,canvas,
    size:()=>[canvas.width,canvas.height]}
}
