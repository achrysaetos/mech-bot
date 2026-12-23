import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mechs as roster } from 'mechs'
import {carrying, gunNamed} from './arsenal/index.js'
import {read} from './armory/loadout.js'
import {ITEMS} from './armory/index.js'
import {gunMech} from './arsenal/view.js'
import {stand} from './arsenal/stand.js'
import {tackle} from './arsenal/tackle.js'
import { createArena } from 'arena'
import { MechView } from './mech/view.js'
import { createPilot } from './pilot.js'
import { createGarage, TITLE } from './garage/garage.js'
import { inspector } from './lab.js'
import { studio } from './studio.js'
import './render/scans/sheets.js'
import {scansReady} from './render/scans.js'

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const params=new URLSearchParams(location.search)
const lab=params.has('test')
const deg=Math.PI/180,FOV=12
// ?gun=breach puts that gun in the hand of the mech, and ?wear=left:plasma,back:none changes its loadout.
// ?prop=rack shows the gun rack, ?prop=tackle the hook above it, and ?prop=breach that gun on its own.
// Some guns of the armory have the name of one that the crane brings: ?prop=item:breach shows the one from the armory.
const prop=params.get('prop')
const mechs=prop?[{rack:stand,tackle}[prop]??gunMech(prop.startsWith('item:')?ITEMS[prop.slice(5)]:gunNamed(prop,roster))]:roster.map(m=>params.has('gun')?carrying(m,params.get('gun'),roster):m.wear(read(params.get('wear'))))
const wanted=params.get('mech'),mech=mechs.find(m=>m.id===wanted)||mechs[0]
const file=mech.name.trim().replace(/\W+/g,'-')
// Framing for a mech without camera presets of its own: the box around its geometry for the whole mech,
// and its joints for the close shots, because tall gear moves the middle of the box.
function frames({min,max}){
  const [w,h,d]=max.map((n,i)=>n-min[i]),[x,,z]=max.map((n,i)=>(n+min[i])/2),wide=Math.hypot(w,d)
  const [,neck,front]=mech.joints.neck.at,hip=mech.joints['hip.L'].at[1],span=mech.joints['shoulder.L'].at[0]-mech.joints['shoulder.R'].at[0],stand=mech.joints['ankle.L'].at[0]-mech.joints['ankle.R'].at[0]
  return {main:[32,16,h*1.18,[x,h*.47,z],wide*1.08],front:[0,5,h*1.17,[x,h*.48,z],w*1.1],back:[180,9,h*1.17,[x,h*.49,z],w*1.1],
    upper:[28,15,1.55*(neck-hip)+1.8,[0,neck-.1*(neck-hip),front],1.6*span],head:[26,15,3.5,[0,neck+.25,front+.7],3.5],legs:[32,14,1.43*hip,[0,.55*hip,.4],1.8*stand]}
}
const v=a=>new T.Vector3().fromArray(a)
async function boot(){
  performance.mark('load Starting')
  if(wanted&&wanted!==mech.id)throw Error('There is no mech '+wanted+'. Known: '+mechs.map(m=>m.id).join(', '))
  // The tools open the page with a query and read its pictures later. For a player the browser can hand over
  // each picture without a copy, which counts when the canvas has every pixel of a 4K screen.
  const r=new T.WebGLRenderer({canvas,alpha:true,premultipliedAlpha:false,powerPreference:'high-performance',preserveDrawingBuffer:params.size>0})
  r.setClearColor(0,0)
  const gl=r.getContext(), inf=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!inf&&/swiftshader|llvmpipe|basic render/i.test(gl.getParameter(inf.UNMASKED_RENDERER_WEBGL))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(FOV,innerWidth/innerHeight,.25,240)
  const controls=new OrbitControls(camera,canvas)
  controls.minDistance=7.25*Math.min(1,mech.scale);controls.maxDistance=297
  controls.rotateSpeed=.76;controls.zoomSpeed=1.105;controls.zoomToCursor=true
  document.querySelectorAll('[data-name]').forEach(e=>e.textContent=e.dataset.name.replace('*',mech.name))
  canvas.setAttribute('aria-label',mech.name+'. Drag to orbit, scroll to zoom. Press the question mark key for controls.')
  // Building the geometry blocks for about a second. Let the loading screen appear first.
  await new Promise(ok=>setTimeout(ok,30))
  const pipeline=studio(r,scene,Number(params.get('seed')||7007)),settings=pipeline.settings
  // Without a graphics card the page draws the plain picture. ?full draws everything, for pictures and tests.
  if(software&&!params.has('full'))Object.assign(pipeline.quality,{scale:1,taa:false,ao:false,reflections:false,shafts:false,motionBlur:false,shadeTaps:4,shadowSize:1024,bloomLevels:4,smoke:10})
  // The full-detail model, which only the inspector and the pilot need.
  let view=null,shots=null
  function model(){
    if(view)return view
    view=new MechView(mech,{detail:'full'});shots=mech.shots||frames(view.stats)
    scene.add(view.root);pipeline.adopt(view);pipeline.stage(view)
    return view
  }
  // The garage, the pilot or the arena, while one of them has the screen. Null in the inspector.
  let stage=null,garage,pilot,arena,gallerySettings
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
    const [yaw,pitch,h,target,width]=shots[shot]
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
  function queue(){if(stage)return;dirty=true;if(!request)request=requestAnimationFrame(frame)}
  function frame(now){
    request=0
    if(stage)return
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
  if(lab){
    model()
    document.body.classList.add('clean','ready','test')
    Object.assign(window,inspector({r,scene,pipeline,view,shots,setLook,render,camera}))
    return
  }
  const record=params.has('film')
  const stages={
    garage:()=>garage??=createGarage({scene,r,canvas,pipeline,software,select,mechs,arena:()=>stages.arena()}),
    pilot:()=>pilot??=createPilot({view:model(),scene,r,canvas,pipeline,software,select,record}),
    // The garage comes first, so that its result hears a key before the arena behind it does.
    arena:()=>{const {over}=stages.garage();return arena??=createArena({scene,r,canvas,pipeline,software,select,mechs,over})}
  }
  // 'garage', 'pilot', 'arena', or false for the inspector. `setup` is what the next one starts with.
  function select(name,setup){
    if(!name)model()
    const next=name?stages[name]():null
    if(next&&next===stage){if(setup)stage.start(setup);return}
    if(stage){
      stage.switchOn(false)
      Object.assign(settings,gallerySettings)
      document.body.classList.toggle('light',settings.light)
    }else gallerySettings={...settings}
    stage=next
    const fight=name==='arena'
    if(view)view.root.visible=!name||name==='pilot'
    document.title=name==='garage'||fight?TITLE:mech.name
    document.querySelector('h1 span').textContent=fight?'Arena':mech.name
    document.body.classList.toggle('garageMode',!stage)
    document.body.classList.toggle('inArena',fight)
    controls.enabled=!stage
    if(stage){
      auto(false);transition=null;clearTimeout(fullTimer)
      stage.switchOn(true,setup)
    }else{focus('main',true);render();dirty=false}
    document.activeElement?.blur()
  }
  let resume=false
  function help(){
    resume=stage&&!stage.paused
    if(resume)stage.suspend(true)
    $('manual').showModal()
  }
  $('manual').addEventListener('close',()=>{if(resume)stage.suspend(false);waitFocus()})
  function waitFocus(){document.activeElement?.blur()}
  $('help').onclick=help
  $('closeHelp').onclick=()=>$('manual').close()
  $('pilot').onclick=()=>select('pilot')
  $('garage').onclick=()=>select(false)
  for(const b of document.querySelectorAll('[data-arena]')){b.hidden=!createArena;b.onclick=()=>select('arena')}
  $('hangar').hidden=mechs.length<2
  $('mech').append(...mechs.map(m=>new Option(m.name,m.id,false,m===mech)))
  $('mech').onchange=e=>{location.href='?mech='+e.target.value+'#gallery'}
  // The browser can bring this page back with the menu still on the mech that was picked next.
  addEventListener('pageshow',()=>{$('mech').value=mech.id})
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
    const a=document.createElement('a');a.download=file+'.png';a.href=URL.createObjectURL(blob);a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  addEventListener('keydown',e=>{
    if($('manual').open)return
    if(e.key==='?'&&!document.body.classList.contains('clean')){help();return}
    if(stage)return
    if(e.key.toLowerCase()==='g'){e.stopImmediatePropagation();select('pilot');return}
    if(e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key.toLowerCase()==='h')$('hide').click()
    if(e.key.toLowerCase()==='r')focus('main')
    if(e.key==='Escape')document.body.classList.remove('clean')
    if(+e.key>=1&&+e.key<=buttons.length)buttons[+e.key-1].click()
  })
  canvas.addEventListener('dblclick',()=>{if(!stage)focus('main')})
  addEventListener('resize',()=>{if(stage){stage.resize();return}if(active)focus(active,true);else queue()})
  const door=record?'#pilot':location.hash
  if(door==='#pilot'||door==='#gallery')document.body.classList.add('ready')
  select(door==='#arena'&&createArena?'arena':door==='#pilot'?'pilot':door!=='#gallery'&&'garage')
  if(record)document.body.classList.add('test','clean')
  if(params.has('verify'))Object.assign(window,{pilotState:()=>pilot?.state(),pipeline,scansReady})
}
boot().catch(e=>{
  console.error(e.stack)
  const message=document.querySelector('#loading')
  if(message)message.textContent='Unable to load the model. '+(/webgl/i.test(e.message)?'Open this page in a browser with WebGL 2 enabled.':e.message)
  document.body.dataset.error=e.message
})
