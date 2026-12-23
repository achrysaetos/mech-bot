// Keeps the arena smooth and knows how smooth it is. The page tells it when a picture starts and
// ends. It chooses the level of quality behind the loading screen, lets the pacer change the number
// of pixels during the fight, and writes down how each fight ran.
import {CANVAS, LEVELS, ORDER, cost} from './quality.js'
import {pacer, fit, GOAL, STILL} from './pacer.js'
import {log} from './log.js'

const KEY='mech-bot quality'
const MARGIN=1.1               // a fight has smoke and wrecks that the first picture lacks
const POOR=24                  // milliseconds at the fewest pixels that make a level too much for a machine
const {sqrt,min}=Math
// Storage is closed to pages in some frames.
const recall=()=>{try{return JSON.parse(localStorage.getItem(KEY))??{}}catch{return {}}}
const keep=value=>{try{localStorage.setItem(KEY,JSON.stringify(value))}catch{}}

// Each mode of the page has its own watch, because each has its own cost. `key` is off for all but one of them.
export function watch({r,pipeline,canvas,software,key=true}){
  const gl=r.getContext(),pixel=new Uint8Array(4),pace=pacer(),book=log(),fights=[]
  const wait=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  let {choice='auto'}=recall(),level='medium',began=0,busy=0,board=null,told=0,ended=null,settled=false,held=false,resting=false,rested=0,still=STILL[1],quick=false
  if(!LEVELS[choice])choice='auto'
  // Half as many pictures, unless this machine can draw them all with every pixel.
  const half=()=>resting&&!quick&&!held
  function tune(){[pipeline.quality.pixels,pipeline.quality.scale]=half()?LEVELS[level].steps[rested]:pace.step}
  function use(){
    const {steps,...values}=LEVELS[level]
    Object.assign(pipeline.quality,values);tune()
  }
  function apply(name){level=name;rested=0;pace.set(LEVELS[name].steps);use()}
  // Pixels of the canvas per CSS pixel. It never changes in a fight.
  function ratio(width,height){
    if(software)return min(.68,640/height)
    return min(devicePixelRatio,2,sqrt(CANVAS/(width*height)))
  }
  // How many lines of pixels the solids get on a canvas of this size.
  const rows=(width,height)=>height*pipeline.quality.scale*min(1,sqrt(pipeline.quality.pixels/(width*height)))
  // The fight has just been drawn once, so every shader is made. Find out what this machine can hold.
  function settle(paint){
    // Later fights go on from where the last one ended, unless that was not enough.
    if(software||held||settled&&!pace.lowest)return
    settled=true
    // What a picture of this level takes with every pixel.
    const time=name=>{
      apply(name);paint();paint();wait()
      const t=performance.now()
      for(let i=0;i<3;i++)paint()
      wait()
      return (performance.now()-t)/3*MARGIN
    }
    let ms=time(choice==='auto'?'medium':choice)
    if(choice==='auto'){
      const least=()=>{const {steps}=LEVELS[level];return ms*cost(steps.at(-1))/cost(steps[0])}
      while(level!==ORDER[0]&&least()>POOR)ms=time(ORDER[ORDER.indexOf(level)-1])
      if(ms<GOAL*.4){
        const more=time('high')
        if(more<=GOAL)ms=more
        else apply('medium')
      }
    }
    const {steps}=LEVELS[level]
    pace.set(steps,fit(steps,0,ms));rested=fit(steps,0,ms,STILL[1]);quick=ms<=GOAL
    still=ms*cost(steps[rested])<=STILL[0]*cost(steps[0])?STILL[0]:STILL[1]
    tune()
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
    board.textContent=`${perSecond} pictures a second   page ${page} ms   screen ${canvas.width} x ${canvas.height}   picture ${(pipeline.quality.pixels/1e6).toFixed(2)} million   solids ${pipeline.quality.scale}   ${level}`
  }
  // Without a card, viewer.js has already switched everything off.
  if(!software)apply(level)
  if(key)addEventListener('keydown',e=>{if(e.code==='Backquote'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)show()})
  return {ratio,rows,settle,show,fights,
    // Another mode had the screen, and may have left another level behind.
    resume(){if(!software)use()},
    reset(match){book.reset();ended=null},
    event:e=>book.event(e),
    // While the picture hardly moves, it can be drawn half as often, evenly and with more pixels.
    rest(on){
      if(on===resting)return
      resting=on;if(!on)pace.again()
      if(!software)tune()
    },
    // Whether it is time for the next picture, `gap` milliseconds after the last one.
    due:gap=>!half()||!gap||gap>=still,
    // `gap` is the time since the picture before this one, or 0 after a pause.
    start(gap,match){
      if(gap>0&&!document.hidden){book.frame(gap,busy,match.battle.time,pace.at);if(!software){if(!half())pace.frame(gap);tune()}}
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
    hold(name='medium',step=0){held=true;apply(name);pace.set(LEVELS[name].steps,step);tune()}}
}
