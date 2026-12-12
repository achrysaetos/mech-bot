import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPilot } from './pilot.js'
import { studio } from './studio.js'

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const params=new URLSearchParams(location.search)
const lab=params.has('test')
const deg=Math.PI/180,FOV=12
const shots={
  main:[32.2,17.3,15.88,[-.663,6.268,.32]],
  front:[0,5,15.81,[.343,6.523,0]],
  back:[180,9,15.78,[.267,6.676,0]],
  upper:[28,15,6.62,[0,8.28,.611]],
  head:[26,15,3.45,[0,8.819,.964]],
  legs:[32,14,7.86,[0,3.01,.462]]
}
const v=a=>new T.Vector3().fromArray(a)
async function boot(){
  const r=new T.WebGLRenderer({canvas,alpha:true,premultipliedAlpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
  r.setClearColor(0,0)
  const gl=r.getContext(), inf=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!inf&&/swiftshader|llvmpipe|basic render/i.test(gl.getParameter(inf.UNMASKED_RENDERER_WEBGL))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(FOV,innerWidth/innerHeight,.25,240)
  const controls=new OrbitControls(camera,canvas)
  controls.minDistance=7.25;controls.maxDistance=297
  controls.rotateSpeed=.76;controls.zoomSpeed=1.105;controls.zoomToCursor=true
  const binString=atob($('mesh').textContent)
  $('mesh').remove()
  const packed=new Uint8Array(binString.length)
  for(let i=0;i<packed.length;i++)packed[i]=binString.charCodeAt(i)
  const bytes=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const model=(await new GLTFLoader().parseAsync(bytes,'')).scene
  scene.add(model)
  const pipeline=studio(r,scene,model,Number(params.get('seed')||7007)),settings=pipeline.settings
  let pilot, gallerySettings
  let turning=false,transition=null,dirty=false,active='main',viewLocked=false,dragging=false
  let request=0,lastTime=0,fullTimer=0
  const motionOK=!matchMedia('(prefers-reduced-motion:reduce)').matches&&!software
  const heightToDistance=h=>h*.5/Math.tan(FOV*deg*.5)
  function setLook(yaw,pitch,span,target){
    const p=pitch*deg,a=yaw*deg
    camera.position.set(Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)).multiplyScalar(heightToDistance(span)).add(v(target))
    controls.target.fromArray(target)
    viewLocked=true;controls.update();viewLocked=false
  }
  function resize(moving=false){
    let ratio=lab?1:Math.min(devicePixelRatio,2,Math.sqrt(4900000/(innerWidth*innerHeight)))
    if(moving&&software)ratio=Math.min(.55,ratio)
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h)r.setSize(w,h,false)
    camera.aspect=w/h
    camera.near=Math.max(.18,camera.position.distanceTo(controls.target)-24)
    camera.far=Math.max(45,camera.near+60)
    camera.updateProjectionMatrix()
  }
  function render(moving=false){
    resize(moving);return pipeline.draw(camera)
  }
  function fit(shot){
    let [yaw,pitch,h,target]=shots[shot]
    const width={main:13.713,front:12.328,back:12.647,upper:8.4,head:3.48,legs:8.49}[shot]
    const compact=innerWidth<=720&&innerHeight>550
    const gallery=['main','front','back'].includes(shot)
    const reserve=compact?165:innerHeight<=550?81:117
    const maxSpan=h*(gallery?Math.max(1.081,(innerHeight*.906)/Math.max(200,innerHeight-reserve)):1.064)
    const span=Math.max(width*innerHeight/innerWidth,maxSpan)
    // Keep the toes clear of the toolbar without wasting room above the shoulder modules.
    const rise=(compact?30:innerHeight<550?15:28)*span/innerHeight
    const anchor=[target[0],target[1]-(gallery?rise:0),target[2]]
    return [yaw,pitch,span,anchor]
  }
  function focus(shot,instant=false){
    auto(false);active=shot
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===shot)))
    const [yaw,pitch,h,target]=fit(shot)
    if(!instant&&motionOK){
      const startYaw=controls.getAzimuthalAngle()/deg,diff=yaw-startYaw
      transition={start:performance.now(),from:[startYaw,90-controls.getPolarAngle()/deg,controls.getDistance()/heightToDistance(1),controls.target.toArray()],to:[startYaw+Math.atan2(Math.sin(diff*deg),Math.cos(diff*deg))/deg,pitch,h,target]}
    }else{transition=null;setLook(yaw,pitch,h,target)}
    if(!lab)queue()
  }
  function clearShot(){document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'))}
  function auto(state){
    turning=state
    $('rotate')?.setAttribute('aria-pressed',String(turning))
    if(turning){transition=null;active=null;clearShot();queue()}
  }
  function queue(){if(pilot?.running)return;dirty=true;if(!request)request=requestAnimationFrame(frame)}
  function frame(now){
    request=0
    if(pilot?.running)return
    const dt=lastTime?Math.min(.15,(now-lastTime)*.001):.016
    lastTime=now
    if(transition){
      let {start,from,to}=transition
      let t=T.MathUtils.clamp((now-start)/647,0,1);t=t*t*(3-2*t)
      let lerp=(a,b)=>a+(b-a)*t
      setLook(lerp(from[0],to[0]),lerp(from[1],to[1]),lerp(from[2],to[2]),from[3].map((q,i)=>lerp(q,to[3][i])))
      if(t===1)transition=null
    }else if(turning){
      viewLocked=true
      controls.autoRotate=true;controls.autoRotateSpeed=.967;controls.update(dt);controls.autoRotate=false
      viewLocked=false
    }
    if(dirty||turning||transition){dirty=false;render(dragging||turning||!!transition)}
    if(transition||turning)queue()
  }
  const matrixValues=()=>({pos:camera.position.toArray(),target:controls.target.toArray(),width:canvas.width,height:canvas.height})
  if(lab){
    document.body.classList.add('clean','ready','test')
    window.inspectModel=({yaw,pitch,span,target,mode='final',light=false,ao=1,bloom=.32,cutout=false,shadow=true,shot='main'})=>{
      const [a,p,h,t]=shots[shot]
      setLook(yaw??a,pitch??p,span??h,target??t)
      Object.assign(settings,{mode,light,occlusion:ao,bloom,shadow,cutout})
      return {...render(),...matrixValues()}
    }
    return
  }
  const record=params.has('film')
  function select(flight){
    if(flight){
      if(!pilot)pilot=createPilot({model,scene,r,canvas,pipeline,software,select,record})
      if(pilot.running)return
      auto(false);transition=null;clearTimeout(fullTimer)
      controls.enabled=false;enabledGarage(false)
      gallerySettings={...settings}
      pilot.switchOn(true)
    }else{
      if(pilot?.running){
        pilot.switchOn(false)
        Object.assign(settings,gallerySettings)
        document.body.classList.toggle('light',settings.light)
      }
      enabledGarage(true)
      controls.enabled=true;focus('main',true);render();dirty=false
    }
    document.activeElement?.blur()
  }
  function enabledGarage(enabled){
    document.body.classList.toggle('garageMode',enabled)
  }
  let resume=false
  function help(){
    resume=pilot?.running&&!pilot.paused
    if(resume)pilot.suspend(true)
    $('manual').showModal()
  }
  $('manual').addEventListener('close',()=>{if(resume)pilot.suspend(false);waitFocus()})
  function waitFocus(){document.activeElement?.blur()}
  $('help').onclick=help
  $('closeHelp').onclick=()=>$('manual').close()
  $('pilot').onclick=()=>select(true)
  controls.addEventListener('start',()=>{dragging=true;auto(false);transition=null;active=null;clearShot()})
  controls.addEventListener('end',()=>{clearTimeout(fullTimer);fullTimer=setTimeout(()=>{dragging=false;queue()},130)})
  controls.addEventListener('change',()=>{if(!viewLocked)queue()})
  const buttons=document.querySelectorAll('[data-view]')
  buttons.forEach(b=>b.onclick=()=>focus(b.dataset.view))
  $('rotate').onclick=()=>{auto(!turning);queue()}
  $('theme').onclick=()=>{
    settings.light=!settings.light
    $('theme').setAttribute('aria-pressed',String(settings.light))
    document.body.classList.toggle('light',settings.light);queue()
  }
  $('mode').onchange=e=>{settings.mode=e.target.value;$('finish').textContent=e.target.selectedOptions[0].textContent;queue()}
  $('reset').onclick=()=>focus('main')
  $('hide').onclick=$('restore').onclick=()=>document.body.classList.toggle('clean')
  $('capture').onclick=async()=>{
    auto(false);transition=null
    render()
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
    const a=document.createElement('a');a.download='Kestrel-07.png';a.href=URL.createObjectURL(blob);a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  addEventListener('keydown',e=>{
    if($('manual').open)return
    if(e.key==='?'&&!document.body.classList.contains('clean')){help();return}
    if(pilot?.running)return
    if(e.key.toLowerCase()==='g'){e.stopImmediatePropagation();select(true);return}
    if(e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key.toLowerCase()==='h')$('hide').click()
    if(e.key.toLowerCase()==='r')focus('main')
    if(e.key==='Escape')document.body.classList.remove('clean')
    if(+e.key>=1&&+e.key<=buttons.length)buttons[+e.key-1].click()
  })
  canvas.addEventListener('dblclick',()=>{if(!pilot?.running)focus('main')})
  addEventListener('resize',()=>{if(pilot?.running){pilot.resize();return}if(active)focus(active,true);else queue()})
  select(record||location.hash!=='#gallery')
  if(record)document.body.classList.add('test','clean')
  if(params.has('verify'))window.pilotState=()=>pilot?.state()
  document.body.classList.add('ready')
}
boot().catch(e=>{
  console.error(e.stack)
  const message=document.querySelector('#loading')
  if(message)message.textContent='Unable to load the model. Open this page in a browser with WebGL 2 enabled.'
})
