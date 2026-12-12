import * as T from 'three'
import {Drive, TIMESTEP, sequence, DEMO} from './drive.js'
import {practiceRange} from './range.js'
import {deck} from './deck.js'

const $=id=>document.getElementById(id)
const deg=Math.PI/180,clamp=T.MathUtils.clamp,damp=T.MathUtils.damp
const aliases={ArrowLeft:'KeyQ',ArrowRight:'KeyE',ArrowUp:'KeyW',ArrowDown:'KeyS',ShiftRight:'ShiftLeft'}
const accepted=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Space','ShiftLeft','KeyF'])
const cycle=DEMO/TIMESTEP
function waitCursor(){document.activeElement?.blur()}
export function createPilot({model,scene,r,canvas,pipeline,software,select,record}){
  const drive=new Drive(model)
  const room=deck(scene,model)
  const range=practiceRange(room.root)
  let attack=null,tap=null
  room.root.visible=false
  const camera=new T.PerspectiveCamera(33,1,.23,245)
  const keys=new Set(),fingers=new Map(),pointers=new Map(),edge=new Map()
  // Keep brief taps until the fixed-step loop has consumed the rising edge.
  function press(code){edge.set(code,sim+(code==='Space'?2:8))}
  const buttons=[...document.querySelectorAll('[data-code]')]
  let running=false,request=0,lastTime=0,acc=0,chase=false,demo=false,paused=false
  let yaw=.603,pitch=.274,zoom=1,offset=0,steadyY=0,sim=0
  function reset(){
    keys.clear();fingers.clear();pointers.clear();edge.clear()
    drive.reset();acc=0;sim=0;lastTime=0
    range.reset();attack=tap=null
    yaw=.603;pitch=.274;zoom=1;offset=0;steadyY=0;chase=false
    $('chase').setAttribute('aria-pressed','false')
    $('chase').querySelector('span').textContent='Chase'
    buttons.forEach(b=>b.classList.remove('held'))
  }
  function intro(on){
    demo=on
    if(on){
      reset()
      // Warm start the repeating walk so both contact and acceleration match at the edit.
      for(let i=0;i<cycle;i++)drive.step(sequence(i*TIMESTEP))
    }
    $('demoplay').setAttribute('aria-pressed',String(on))
    $('demoplay').querySelector('span').textContent=on?'Take over':'Demo'
    $('demoplay').setAttribute('aria-label',on?'Take over':'Play demo')
    $('demoplay').title=on?'Take over':'Play demo'
  }
  function follow(){
    chase=!chase
    if(demo)intro(false)
    offset=0;zoom=1
    if(!chase)yaw=drive.yaw+.603
    $('chase').setAttribute('aria-pressed',String(chase))
    $('chase').querySelector('span').textContent=chase?'Orbit':'Chase'
  }
  function suspend(value){
    paused=value;lastTime=0
    if(value){keys.clear();fingers.clear();pointers.clear();edge.clear()}
    $('pause').setAttribute('aria-pressed',String(value))
    $('pause').title=value?'Resume (P)':'Pause (P)'
    $('pause').setAttribute('aria-label',value?'Resume':'Pause')
    if(!paused&&running&&!request&&!record)request=requestAnimationFrame(frame)
  }
  function switchOn(on){
    running=on
    if(request)cancelAnimationFrame(request)
    request=0
    reset();intro(false)
    room.root.visible=on
    pipeline.pilot(on)
    document.body.classList.toggle('inFlight',on)
    scene.background=on?new T.Color(0x566576):null
    scene.fog=on?room.fog:null
    if(on){
      Object.assign(pipeline.settings,{mode:'final',occlusion:software&&!record?0:1,light:false,shadow:true,bloom:.37})
      document.body.classList.remove('light','clean')
      suspend(false)
      if(!record)paint()
    }else{
      model.quaternion.identity()
      for(const assembly of model.children[0].children){assembly.quaternion.identity();assembly.position.set(0,0,0)}
    }
  }
  function manual(){
    if(demo){yaw=.711+.25*Math.sin(Math.PI*sim*TIMESTEP/4);pitch=.223+.078*Math.sin(Math.PI*(sim*TIMESTEP+.3)/4);intro(false)}
    if(paused)suspend(false)
  }
  function control(){
    const pressed=k=>keys.has(k)||[...fingers.values()].includes(k)||(edge.get(k)??0)>sim
    return {forward:+pressed('KeyW')-pressed('KeyS'),side:+pressed('KeyA')-pressed('KeyD'),
      steer:+pressed('KeyQ')-pressed('KeyE'),jump:pressed('Space'),boost:pressed('ShiftLeft'),attack:pressed('KeyF')}
  }
  function tick(){
    const input=demo?sequence(sim%cycle*TIMESTEP):control()
    drive.step(input)
    if(input.attack&&!attack)attack=true
    sim++
    steadyY=damp(steadyY,drive.altitude,9,TIMESTEP)
    if(chase){
      const angle=drive.yaw+Math.PI+offset
      yaw+=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))*(1-Math.exp(-10*TIMESTEP))
      pitch=damp(pitch,.248,5,TIMESTEP)
    }
  }
  function compose(){
    const t=sim*TIMESTEP
    const aspect=innerWidth/innerHeight
    const narrow=aspect<.91
    const compact=innerHeight<=540
    const a=demo?.711+.25*Math.sin(Math.PI*t/4):yaw
    const el=demo?.223+.078*Math.sin(Math.PI*(t+.3)/4):pitch
    const span=demo?Math.max(18.68,15.5/aspect):Math.max(compact?20.21:18.94,(narrow?16.62:15.63)/aspect)
    const h=span*zoom+drive.boost*1.17+drive.altitude*.262
    // Targets remain in the floating frame of the chassis. The moving floor and
    // wall segments carry world travel, leaving the shadow frustum near the origin.
    const height=6.587+steadyY*.682+(demo?0:narrow?-h*.053:0)
    const target=new T.Vector3(-.26*Math.cos(a),height,.26*Math.sin(a))
    const ux=Math.sin(a),uz=Math.cos(a),cx=drive.pos.x+target.x,cz=drive.pos.z+target.z
    const ahead=ux*cx+uz*cz
    const maxDistance=(Math.sqrt(ahead*ahead+103*103-cx*cx-cz*cz)-ahead)/Math.cos(el)
    const radius=Math.min(h*.5/Math.tan(16.5*deg),maxDistance)
    camera.aspect=aspect
    camera.fov=2*Math.atan(h/(2*radius))/deg
    camera.far=Math.max(240,radius+155)
    camera.position.set(ux*Math.cos(el),Math.sin(el),uz*Math.cos(el)).multiplyScalar(radius).add(target)
    camera.lookAt(target);camera.updateProjectionMatrix()
  }
  function paint(){
    const ratio=record?1:software?Math.min(.68,640/innerHeight):Math.min(devicePixelRatio,1.6,Math.sqrt(2700000/(innerWidth*innerHeight)))
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h)r.setSize(w,h,false)
    drive.pose();room.update(drive);compose()
    range.update(drive,camera,attack)
    attack=null
    pipeline.draw(camera,room.root)
    if(!record){
      const input=demo?sequence(sim%cycle*TIMESTEP):control()
      const states={KeyW:input.forward>0,KeyS:input.forward<0,KeyA:input.side>0,KeyD:input.side<0,KeyQ:input.steer>0,KeyE:input.steer<0,Space:input.jump,ShiftLeft:input.boost,KeyF:input.attack}
      for(const b of buttons)b.classList.toggle('held',!!states[b.dataset.code])
      $('speed').textContent=String(Math.round(drive.vel.length()*3.6)).padStart(2,'0')
      $('state').textContent=paused?'Paused':drive.status
      $('throttle').style.transform='scaleX('+Math.min(1,.047+drive.vel.length()/18.3)+')'
      $('readout').classList.toggle('ignited',drive.jet>.12)
    }
  }
  function frame(now){
    request=0
    if(!running)return
    if(!paused){
      acc+=lastTime?clamp((now-lastTime)/1000,0,.15):0
      lastTime=now
      while(acc>=TIMESTEP){tick();acc-=TIMESTEP}
    }
    paint()
    if(!paused)request=requestAnimationFrame(frame)
  }
  function resize(){if(running&&paused)paint()}
  function down(e){
    const k=aliases[e.code]||e.code
    if($('manual').open||!running||e.ctrlKey||e.altKey||e.metaKey)return
    if(accepted.has(k)){
      e.preventDefault();manual();if(!e.repeat)press(k);keys.add(k);return
    }
    if(e.repeat)return
    if(k==='KeyC')follow()
    if(k==='KeyR'){reset();intro(false);suspend(false)}
    if(k==='KeyP'||k==='Escape')suspend(!paused)
    if(k==='KeyH')document.body.classList.toggle('clean')
    if(k==='KeyG')select(false)
  }
  window.addEventListener('keydown',down)
  window.addEventListener('keyup',e=>keys.delete(aliases[e.code]||e.code))
  function release(){tap=attack=null;keys.clear();fingers.clear();pointers.clear();edge.clear();lastTime=0;acc=0}
  window.addEventListener('blur',release)
  document.addEventListener('visibilitychange',release)
  for(const b of buttons){
    b.addEventListener('pointerdown',e=>{
      if(!running)return
      e.preventDefault();manual();press(b.dataset.code);b.setPointerCapture(e.pointerId);fingers.set(e.pointerId,b.dataset.code)
    })
    for(const event of ['lostpointercapture','pointercancel','pointerup'])b.addEventListener(event,e=>fingers.delete(e.pointerId))
    b.addEventListener('contextmenu',e=>e.preventDefault())
  }
  function distance(){const [one,two]=[...pointers.values()];return one&&two?one.distanceTo(two):0}
  canvas.addEventListener('pointerdown',e=>{
    if(!running)return
    if(demo)manual()
    tap=!pointers.size&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
  })
  canvas.addEventListener('pointermove',e=>{
    if(!running||!pointers.has(e.pointerId))return
    if(tap&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>6)tap=null
    const prev=pointers.get(e.pointerId),len=distance()
    const deltaX=(e.clientX-prev.x)*4/innerHeight,deltaY=(e.clientY-prev.y)*2/innerHeight
    prev.set(e.clientX,e.clientY)
    if(len>0){zoom=clamp(zoom*len/Math.max(.01,distance()),.47,1.49)}
    else{
      if(chase)offset-=deltaX
      yaw-=deltaX;pitch=clamp(pitch+deltaY,.017,1.12)
    }
    if(paused)paint()
  })
  for(const evt of ['lostpointercapture','pointerup','pointercancel'])canvas.addEventListener(evt,e=>{
    if(running&&evt==='pointerup'&&tap?.id===e.pointerId&&!paused)attack=tap
    if(tap?.id===e.pointerId)tap=null
    pointers.delete(e.pointerId)
  })
  canvas.addEventListener('wheel',e=>{
    if(!running)return
    e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.47,1.49)
    if(paused)paint()
  },{passive:false})
  $('garage').onclick=()=>select(false)
  $('chase').onclick=()=>{follow();suspend(false);waitCursor()}
  $('restart').onclick=()=>{reset();intro(false);suspend(false);waitCursor()}
  $('demoplay').onclick=()=>{intro(!demo);suspend(false);waitCursor()}
  $('pause').onclick=()=>{suspend(!paused);waitCursor()}
  if(record){
    window.film={
      stepTo(t){
        const goal=Math.round(t/TIMESTEP)
        if(!demo||goal<sim)intro(true)
        while(sim<goal)tick()
        paint()
        return {clock:sim/120,action:drive.status,height:drive.altitude,speed:drive.vel.length(),location:drive.pos.toArray(),yaw:drive.yaw,steps:drive.steps}
      }
    }
  }
  return {switchOn,resize,suspend,get paused(){return paused},get running(){return running},state:()=>({...range.state(),running,paused,demo,chase,steps:drive.steps,speed:drive.vel.length(),pos:drive.pos.toArray(),yaw:drive.yaw,altitude:drive.altitude,status:drive.status,tick:drive.tick})}
}
