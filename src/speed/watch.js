// Keeps the arena smooth and knows how smooth it is. The page tells it when a picture starts and
// ends. It chooses the level of quality behind the loading screen, lets the pacer change the number
// of pixels during the fight, and writes down how each fight ran.
import {LEVELS, ORDER, cost} from './quality.js'
import {pacer, fit, GOAL} from './pacer.js'
import {log} from './log.js'

const KEY='mech-bot quality'
const MARGIN=1.1               // a fight has smoke and wrecks that the first picture lacks
const POOR=24                  // milliseconds at the fewest pixels that make a level too much for a machine
const {sqrt,min}=Math
// Storage is closed to pages in some frames.
const recall=()=>{try{return JSON.parse(localStorage.getItem(KEY))??{}}catch{return {}}}
const keep=value=>{try{localStorage.setItem(KEY,JSON.stringify(value))}catch{}}

export function watch({r,pipeline,canvas,software}){
  const gl=r.getContext(),pixel=new Uint8Array(4),pace=pacer(),book=log(),fights=[]
  const wait=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  let {choice='auto'}=recall(),level='medium',began=0,busy=0,board=null,told=0,ended=null,settled=false,held=false
  if(!LEVELS[choice])choice='auto'
  function apply(name){
    level=name
    const {pixels,least,...values}=LEVELS[name]
    Object.assign(pipeline.quality,values);tune()
  }
  const tune=()=>{pipeline.quality.scale=LEVELS[level].scale*pace.scale}
  const floor=()=>LEVELS[level].least/LEVELS[level].scale
  // Pixels of the canvas per CSS pixel.
  function ratio(width,height){
    if(software)return min(.68,640/height)
    return min(devicePixelRatio,2,sqrt(LEVELS[level].pixels/(width*height)))
  }
  // The fight has just been drawn once, so every shader is made. Find out what this machine can hold.
  function settle(paint){
    // Later fights go on from where the last one ended, unless that was not enough.
    if(software||held||settled&&pace.scale>floor()+.02)return
    settled=true
    const time=()=>{
      pace.set(1,floor());tune();paint();paint();wait()
      const t=performance.now()
      for(let i=0;i<3;i++)paint()
      wait()
      return (performance.now()-t)/3*MARGIN
    }
    apply(choice==='auto'?'medium':choice)
    let ms=time()
    if(choice==='auto'){
      const at=()=>ORDER.indexOf(level)
      while(at()>0&&ms*cost(floor())>POOR){apply(ORDER[at()-1]);ms=time()}
      if(level!==ORDER.at(-1)&&ms<GOAL*.4){
        const now=level
        apply(ORDER[at()+1])
        const more=time()
        if(more<=GOAL)ms=more
        else apply(now)
      }
    }
    pace.set(fit(1,ms,GOAL,floor()));tune()
  }
  // Everything about one fight, once it is decided or left.
  function close(match){
    if(!match||ended===match)return
    ended=match
    const ran=book.read()
    if(ran.pictures<300)return
    fights.push({when:new Date().toISOString(),card:cardName(),level,choice,window:[innerWidth,innerHeight,devicePixelRatio],canvas:[canvas.width,canvas.height],
      mechs:match.battle.fighters.map(f=>f.mech.id),played:match.player>=0,...ran})
    send(fights.at(-1))
  }
  // An artifact that declares a database keeps the last hundred fights, so that a slow build is
  // noticed without asking anyone for numbers. Nothing leaves the page anywhere else.
  async function send(fight){
    try{
      const db=await window.claude?.use('db')
      await db?.doc('speed/fight-'+Math.floor(Date.now()/1000)%100).set(fight)
    }catch{}
  }
  function cardName(){
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  }
  // One line in the corner, off until someone asks for it.
  function show(on=!board){
    if(!on){board?.remove();board=null;return}
    if(board)return
    board=document.createElement('output')
    board.style.cssText='position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:30;padding:3px 9px;font:500 13px/1.4 ui-monospace,monospace;color:#ece8dd;background:#07090acc;pointer-events:none;white-space:pre'
    document.body.append(board)
  }
  function tell(){
    const now=performance.now()
    if(!board||now-told<500)return
    told=now
    const {perSecond,busy:page}=book.recent()
    board.textContent=`${perSecond} pictures a second   page ${page} ms   ${canvas.width} x ${canvas.height}   solids ${pipeline.quality.scale.toFixed(2)}   ${level}`
  }
  // Without a card, viewer.js has already switched everything off.
  if(!software)apply(level)
  addEventListener('keydown',e=>{if(e.code==='Backquote'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)show()})
  return {ratio,settle,show,fights,
    reset(match){book.reset();ended=null},
    event:e=>book.event(e),
    // `gap` is the time since the picture before this one, or 0 after a pause.
    start(gap,match){
      if(gap>0&&!document.hidden){book.frame(gap,busy,match.battle.time,pace.scale);pace.frame(gap);tune()}
      began=performance.now()
    },
    end(match){
      busy=performance.now()-began
      if(match.phase==='over')close(match)
      tell()
    },
    close,
    // For a menu: 'auto' or the name of a level. A change shows from the next fight on, or at once
    // when `paint` is given, behind whatever covers the picture.
    get choice(){return choice},get level(){return level},choices:['auto',...ORDER],
    choose(name,paint){
      if(name!=='auto'&&!LEVELS[name])throw Error('No quality '+name)
      choice=name;keep({choice})
      if(name!=='auto')apply(name)
      settled=false
      if(paint)settle(paint)
    },
    // The same picture on every machine, for a measurement.
    hold(name='medium',scale=1){held=true;apply(name);pace.set(scale,0);tune()}}
}
