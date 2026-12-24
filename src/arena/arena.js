// The arena mode of the page. It owns the loop: the match decides what happens, everything else shows it.
import * as T from 'three'
import {MechView} from '../mech/view.js'
import {Wake} from '../mech/wake.js'
import {TIMESTEP} from '../mech/drive.js'
import {hull} from '../mech/hull.js'
import {keep} from './cutaway.js'
import {Match} from './match.js'
import {gunNamed} from '../arsenal/index.js'
import {grounds} from './grounds.js'
import {scenery} from './scenery.js'
import {effects} from './effects.js'
import {Body} from './wreck.js'
import {director} from './director.js'
import {player} from './player.js'
import {hud} from './hud.js'
import {glass} from './glass.js'
import {watch} from '../speed/watch.js'
import {bench} from '../speed/bench.js'
import {launch, launched, warm} from '../speed/warm.js'
import {thinner} from '../speed/thin.js'
import {broken} from './condition.js'
import {layers} from './layers.js'
import {stage} from '../scenes/stage.js'
import {DUSK} from '../render/lights.js'

const clamp=T.MathUtils.clamp,ASIDE=1000
export function createArena({scene,r,canvas,pipeline,software,mechs,select,over}){
  const root=new T.Group();root.name='arena';root.visible=false;scene.add(root)
  const eye=director({canvas}),hands=player({canvas,pause:()=>{if(!paused)panel.menu(true)},resume:()=>panel.menu(false)}),stills=new Map()
  const panel=hud({mechs,stills,actions:{start:next=>{over?.(null);start(next)},leave:()=>select('garage'),over,pause:on=>{suspend(on);hands.rest(on)},camera:()=>{hands.look();look()},follow:id=>{eye.follow(eye.followed===id?null:id);look()}}})
  const front=glass(),steady=watch({r,pipeline,canvas,software}),thin=thinner()
  const {classList}=document.body,sign=document.querySelector('#loading div'),made=new Set()
  let raised=null,place=null,fx=null,extras=[],scenes=null,match=null,cast=[],setup=null,running=false,paused=false,loading=false,request=0,last=0,awake=0,spare=0,drawn=0,lapse=0,before=null

  // Everyone, or six copies while there is no real line-up.
  const open=()=>({entries:Array.from({length:mechs.length<3?6:mechs.length},(_,i)=>({id:mechs[i%mechs.length].id}))})
  // A picture of a mech on a clear ground for the dialogs, taken beside the arena in the light of the hall.
  const lens=new T.PerspectiveCamera(20,240/300,1,120),spot=new T.Vector3(),box=new T.Box2()
  function still({mech,root,model}){
    const {settings}=pipeline,was={...settings},{position}=model.geometry.attributes,{height}=mech
    lens.position.set(.53,.12,.85).multiplyScalar(height*3.4).setY(height*.9)
    lens.lookAt(0,height*.5,0);lens.updateMatrixWorld();lens.updateProjectionMatrix()
    // Slide and scale the picture until the mech fills it, with its feet on the lower edge.
    box.makeEmpty()
    for(let i=0;i<position.count;i++)box.expandByPoint(spot.fromBufferAttribute(position,i).project(lens))
    const {min,max}=box,zoom=1.96/Math.max(max.x-min.x,max.y-min.y)
    lens.projectionMatrix.premultiply(new T.Matrix4().makeScale(zoom,zoom,1).setPosition(-(min.x+max.x)/2*zoom,-.98-min.y*zoom,0))
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
    root.position.x=ASIDE;lens.position.x+=ASIDE;lens.updateMatrixWorld()
    scene.background=null;pipeline.light();Object.assign(settings,{cutout:true,bloom:0})
    r.setSize(480,600,false);pipeline.shadow(root.position,height);pipeline.draw(lens)
    const small=document.createElement('canvas');small.width=240;small.height=300
    small.getContext('2d').drawImage(canvas,0,0,240,300)
    stills.set(mech.id,small.toDataURL())
    Object.assign(settings,was);root.position.x=0
  }
  // Some steps block the page for up to half a second the first time. Each gets a frame of its own,
  // behind the loading screen.
  async function announce(key,text){
    if(made.has(key))return
    made.add(key);performance.mark('load '+text)
    if(running){classList.remove('ready');panel.show(false);sign.textContent=text}
    await new Promise(ok=>setTimeout(ok,30))
  }
  // Builds the arena and starts its shaders. Another mode can call this early, while its own picture stands
  // still for a third of a second. It then has to set its light again with pipeline.light.
  const raise=()=>raised??=(async()=>{
    await announce(root,'Raising the arena')
    place=scenery(grounds[0],{software});fx=effects({software,pipeline,weather:place.weather});root.add(place.root,fx.root)
    await Promise.all([fx.load(r),thin.ready]);eye.through((from,to,tv)=>fx.gas.hides(from,to,tv));fx.gas.sights=eye.sights
    extras=layers.map(make=>make({root,place,fx,eye,ground:grounds[0],software,pipeline,r}))
    extras.push(scenes=stage({root,place,fx,eye,ground:grounds[0],software,pipeline}))
    prepare()
  })()
  // setup: {entries:[{id, team?, pilot?}], seed?}. pilot is 'player' or Autopilot options.
  async function start(next=setup||open()){
    if(loading)return
    loading=true;setup=next
    await raise()
    const plan={entries:next.entries.map(e=>({...e,mech:mechs.find(m=>m.id===e.id),loan:gunNamed(e.call,mechs)})),ground:grounds[0],seed:next.seed??Math.floor(Math.random()*2**31)}
    const fight=new Match(plan),first=next.entrance&&fight.mode==='duel'&&!scenes.calm()?new Match(plan):null
    // They go after the new ones have been drawn, or three.js would drop the shaders and compile them again.
    const old=cast
    cast=[]
    for(const f of fight.battle.fighters){
      await announce(f.mech,'Building '+f.mech.name)
      const view=new MechView(f.mech,{detail:fight.battle.fighters.length>4?'crowd':'fight'}),wake=new Wake(f.mech)
      hull(f.mech);keep(f.mech,view.base);thin.prepare(view)
      pipeline.adopt(view);root.add(view.root,wake.root)
      cast.push({view,wake})
      prepare()
    }
    await announce(eye,'Opening the gates')
    await launched(r)
    if(running)for(const {view} of cast)if(!stills.has(view.mech.id))still(view)
    steady.close(match);loading=false
    for(const c of old)root.remove(c.view.root,c.wake.root)
    mount(first??fight)
    // The entrance is played in a match of its own, so the fight that follows starts untouched.
    if(first)scenes.play('entrance',{entries:next.entries,short:next.short},()=>mount(fight))
    if(running)enter()
    for(const c of old){c.body.dispose();c.view.dispose();c.wake.dispose()}
  }
  // Put a match on the page, with the mechs that stand there already.
  function mount(next){
    scenes.stop()
    match=next;spare=0
    // The bodies are made once, behind the loading screen. Nothing is damaged in an entrance.
    cast=cast.map(({view,wake,body},i)=>{
      const fighter=next.battle.fighters[i]
      if(body)body.fighter=fighter
      return {fighter,view,wake,body:body??new Body(fighter,view,wake,fx)}
    })
    fx.reset();eye.reset(match);hands.reset(match);panel.reset(match);front.reset(match);steady.reset(match)
    thin.reset(cast.map(({view,body})=>({view,skin:()=>body.hull.shell})))
    // Whoever is beaten here goes down in the finish.
    if(filmed()&&!scenes.calm())for(const f of match.battle.fighters)f.drive.spared=true
    for(const l of extras)l.reset?.(match,cast)
  }
  // Whether this is a duel with an entrance and an ending.
  const filmed=()=>match.mode==='duel'&&!!setup.entrance
  // Its light is a copy, so that the first real picture finds a new light and starts afresh.
  function prepare(){
    pipeline.light({...place.light||DUSK},place.weather)
    launch(r,root,()=>pipeline.draw(eye.camera,fx.root))
    const {probe}=pipeline.frame
    probe.result?.dispose();probe.result=null
  }
  // The first picture is drawn while the loading screen still covers it.
  function enter(){
    pipeline.light(place.light||DUSK,place.weather)
    eye.enable(true);hands.enable(true);panel.show(true);front.show(true);suspend(document.querySelector('#manual').open)
    advance(0)
    warm(root,paint);thin.warm(paint);paint();steady.settle(paint);classList.add('ready');performance.mark('load ready')
  }
  // Move the fight on by dt seconds of real time. The camera may slow the fight down for a knockout.
  function advance(dt){
    const world=dt*eye.pace
    drawn+=dt;lapse+=world
    spare=Math.min(.1,spare+world)
    while(spare>=TIMESTEP){
      spare-=TIMESTEP
      const input=match.player<0?undefined:hands.input(match)
      for(const e of scenes.on?scenes.step(hands.trigger()):[...match.step(input),...scenes.crews.said()]){
        for(const c of cast)c.body.event(e,match)
        fx.event(e,match);eye.event(e,match);panel.event(e,match);front.event(e)
        steady.event(e)
        for(const l of extras)l.event?.(e,match)
      }
    }
    for(const c of cast)c.body.update(world)
    fx.update(world,match)
    eye.update(dt,match,hands)
    place.update(dt,match,world)
    for(const l of extras)l.update?.(world,match,dt)
    if(!scenes.on&&match.phase==='over'&&!match.shown&&filmed())close()
  }
  // The end of a duel: the finishing blow, the rival's gun, and the winner behind the result.
  function close(){
    match.shown=true
    // The finish does damage of its own, and that is not for the result.
    match.harm=match.battle.fighters.map(f=>broken(f))
    const win=()=>scenes.play('victory')
    scenes.calm()?win():scenes.play('finish',{},skipped=>skipped||!match.prize?win():scenes.play('trophy',{},win))
  }
  // `sharp` sets the pixels per CSS pixel, for pictures.
  function paint(sharp){
    const ratio=sharp||steady.ratio(innerWidth,innerHeight)
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h)r.setSize(w,h,false)
    const {camera}=eye
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();camera.updateMatrixWorld()
    fx.face(camera)
    for(const l of extras)l.face?.(camera)
    pipeline.shadow(eye.focus,eye.span,190);thin.during(camera,steady.rows(w,h),()=>pipeline.draw(camera,fx.root,{lapse,pace:eye.pace}))
    panel.update(match,{camera,hands,dt:drawn,watch:eye.watch,paused})
    front.update(drawn,{hands,camera,hidden:panel.clean||scenes.on,floor:panel.words});drawn=lapse=0
  }
  function frame(now){
    request=0
    if(!running||loading)return
    // Asked for first, so that a mistake in one picture does not stop the fight for good.
    if(!paused||now<awake)request=requestAnimationFrame(frame)
    const gone=last?clamp((now-last)/1000,0,.1):0
    if(paused)eye.update(gone,match,hands)
    else{steady.start(last&&now-last,match);advance(gone)}
    last=now
    paint()
    if(!paused)steady.end(match)
  }
  // While the fight is paused the camera still follows the hand, and rests when the hand does.
  function look(){
    if(!running||!paused||loading)return
    awake=performance.now()+1200
    if(!request){last=0;request=requestAnimationFrame(frame)}
  }
  for(const type of ['pointerdown','pointermove','wheel'])canvas.addEventListener(type,e=>{if(type!=='pointermove'||e.buttons)look()},{passive:true})
  function suspend(value){
    paused=value;last=0
    for(const l of extras)l.enable?.(running&&!paused)
    if(!running||loading)return
    if(paused){hands.free();paint()}
    else request||=requestAnimationFrame(frame)
  }
  // `next` starts that fight. Without it the last one goes on.
  async function switchOn(on,next){
    running=on;root.visible=on
    if(on){
      steady.resume()
      before={background:scene.background,fog:scene.fog}
      pipeline.pilot(true);classList.remove('light')
      Object.assign(pipeline.settings,{mode:'final',occlusion:1,light:false,shadow:true,bloom:.42})
      if(match&&!loading&&!next)enter()
      else await start(next)
    }else{
      cancelAnimationFrame(request);request=0
      scenes?.stop()
      eye.enable(false);hands.enable(false);panel.show(false);front.show(false);classList.add('ready')
      for(const l of extras)l.enable?.(false)
      if(before)Object.assign(scene,before)
      pipeline.pilot(false)
    }
  }
  const mode={switchOn,suspend,raise,start,advance,paint,
    resize(){if(running&&paused&&!loading)paint()},
    get running(){return running},get paused(){return paused},get match(){return match},get cast(){return cast},get place(){return place},eye,hands,steady,thin,get scenes(){return scenes},get scene(){return scenes?.state??null},skip:()=>scenes?.skip(),close,
    state:()=>({running,paused,phase:match?.phase,clock:match?.clock,tick:match?.battle.tick,winner:match?.winner,watch:eye.watch,...match?.battle.snapshot()})}
  if(new URLSearchParams(location.search).has('verify')){window.arena=mode;window.speed=bench({mode,r,pipeline,canvas})}
  return mode
}
