// Everything around the fight: the title, the garage you walk through, the fitting of a mech, the way
// out to the arena and the result. It is a mode of the page, like the arena, and owns its own loop.
import * as T from 'three'
import {MechView} from '../mech/view.js'
import {RIVALS} from '../arena/rivals.js'
import {BERTHS, BLOCKS, EYE, START, WALL, beside, clear, lineUp} from './plan.js'
import {SYSTEMS, gunsOf} from './catalogue.js'
import {garageBook, setupOf, sheetOf} from './save.js'
import {hangar} from './hangar.js'
import {lamps} from './lamps.js'
import {life} from './life.js'
import {menu} from './menu.js'

export const TITLE='The Crucible'
const {clamp,damp,lerp}=T.MathUtils,D=Math.PI/180,V=(...a)=>new T.Vector3(...a)
const ease=t=>t*t*t*(t*(t*6-15)+10),around=a=>Math.atan2(Math.sin(a),Math.cos(a))
const WALK=2.6,JOG=5.6,REACH=13,LAUNCH=4.6
const tell=(type,detail={})=>dispatchEvent(new CustomEvent('garage',{detail:{type,...detail}}))
const pause=ms=>new Promise(ok=>setTimeout(ok,ms))

export function createGarage({scene,r,canvas,pipeline,software,mechs:all,select}){
  const mechs=lineUp(all),known={mechs,guns:gunsOf(mechs),systems:SYSTEMS,rivals:RIVALS},book=garageBook(globalThis.localStorage,known)
  const root=new T.Group();root.name='garage';root.visible=false;scene.add(root)
  const lens=new T.PerspectiveCamera(50,1,.12,220),{classList}=document.body
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
  // The person in the garage: feet, view and speed.
  const me={at:[...START.at],yaw:0,pitch:0,pace:0,stride:0,goal:null,near:null}
  const keys=new Set()
  let place=null,lights=null,crew=[],building=null,running=false,paused=false,request=0,last=0,clock=0,before=null,shake=0

  // ---- where the camera is ----
  // Every phase gives its own picture. A change of phase moves the camera from the last picture to the new one.
  const shot={at:V(),yaw:0,pitch:0,fov:50,free:[0,0,1,1]},from={at:V(),yaw:0,pitch:0,fov:50,free:[0,0,1,1]}
  let phase='title',since=0,blend=1,span=1
  const aim=(at,to)=>{const d=V().subVectors(to,at);return {yaw:Math.atan2(d.x,d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))}}
  // Keeps the width of the picture on a tall screen.
  const wide=(fov,least=1.5)=>Math.min(78,2*Math.atan(Math.tan(fov*D/2)*Math.max(1,least/lens.aspect))/D)
  const index=()=>mechs.findIndex(m=>m.id===book.state.mech)
  const PICTURES={
    title(){
      const t=calm?0:clock,at=V(1.1+Math.sin(t*.05)*.5,1.15,21-Math.min(t*.05,3))
      return {at,...aim(at,V(-.4,6.4,-30)),fov:wide(36,1.2)}
    },
    walk(){
      const step=Math.abs(Math.sin(me.stride*Math.PI)),v=calm?0:me.pace/WALK
      return {at:V(me.at[0],EYE+.035*v*(step-.5),me.at[1]),yaw:me.yaw,pitch:me.pitch,fov:wide(58,1.1)}
    },
    fit(){
      const b=BERTHS[index()],free=screens.free(),w=free[2]-free[0],h=free[3]-free[1],sway=calm?0:clock,fov=36
      const tall=15.4/2/Math.tan(fov*D/2)/h,broad=13.5/2/Math.tan(fov*D/2)/w/lens.aspect,far=Math.max(tall,broad)
      const [x,y,z]=beside(b,-far*.2+Math.sin(sway*.21)*.5,6.2+Math.sin(sway*.16)*.35,far),at=V(x,y,z)
      return {at,...aim(at,V(b.at[0],6.75,b.at[1])),fov,free}
    },
    launch(){
      const b=BERTHS[index()],[x,,z]=beside(b,-7.5,0,17),at=V(x,1.5,z),{pos}=crew[index()].life.drive
      return {at,...aim(at,V(pos.x,7.4,pos.z)),fov:wide(52,1.2)}
    },
    prize(){
      const [x,y,z]=WALL.slots[wall()].at,at=V(x+1.5,y*.72,z-10.5)
      return {at,...aim(at,V(x,y+.3,z)),fov:wide(38,1.3)}
    }
  }
  function enter(name,seconds=1.5){
    Object.assign(from,{...shot,at:shot.at.clone(),free:[...shot.free]})
    phase=name;since=0;span=seconds;blend=seconds?0:1
  }
  function film(dt){
    const p=PICTURES[phase](),k=ease(blend=Math.min(1,blend+(span?dt/span:1)))
    p.free??=[0,0,1,1]
    shot.at.lerpVectors(from.at,p.at,k);shot.yaw=from.yaw+around(p.yaw-from.yaw)*k;shot.pitch=lerp(from.pitch,p.pitch,k);shot.fov=lerp(from.fov,p.fov,k)
    shot.free=p.free.map((n,i)=>lerp(from.free[i],n,k))
    shake=damp(shake,0,5,dt)
    lens.position.copy(shot.at);lens.position.y+=Math.sin(clock*61)*shake*.05
    lens.rotation.set(shot.pitch+Math.sin(clock*47)*shake*.004,shot.yaw+Math.PI,0,'YXZ');lens.fov=shot.fov
  }

  // ---- what the screens can ask for ----
  const now=()=>sheetOf(book.state,known)
  const screens=menu({title:TITLE,act:{
    begin(){if(phase!=='title'||!ready())return;tell('ui',{kind:'pick'});stroll();},
    watch(){leave(()=>select('arena'))},
    inspect(){leave(()=>select(false))},
    back(){tell('ui',{kind:'back'});stroll()},
    fit(step){tell('ui',{kind:'move'});fit(step?(index()+step+mechs.length)%mechs.length:me.near??index())},
    pick(what,id){
      const old=foe()
      if(what==='guns')book.ask(id);else if(what==='systems')book.carry(id);else book.change({rival:id})
      if(what==='rivals'){mood(old);mood(foe());mood(index())}
      if(what==='systems')wear(index())
      tell('fit',{what,id});screens.show('fit',now())
    },
    launch,rematch(){screens.show(null);tell('ui',{kind:'pick'});select('arena',setupOf(book.state,known))},
    garage(){select('garage')}
  }})
  const ready=()=>crew.length===mechs.length
  const foe=()=>mechs.findIndex(m=>m.id===RIVALS.find(q=>q.id===book.state.rival).mech)
  function mood(i){
    if(i<0)return
    const chosen=phase==='fit'||phase==='launch'
    place.berth(i,chosen&&i===index()?'you':chosen&&i===foe()?'foe':'idle')
    crew[i].life.wake(chosen&&i===index())
  }
  const wear=i=>crew[i].view.equip?.(book.state.fits[mechs[i].id].support)
  // Go where the last mech stands, or to the entrance on the first visit.
  function stroll(){
    if(phase==='fit'||phase==='prize'){
      const b=BERTHS[index()],[x,,z]=beside(b,-2,0,12.5)
      me.at=[x,z];Object.assign(me,aim(V(x,EYE,z),V(b.at[0],7,b.at[1])))
    }else{me.at=[...START.at];Object.assign(me,aim(V(START.at[0],EYE,START.at[1]),V(...START.look)))}
    me.goal=null;me.near=null;me.pace=0
    enter('walk',phase==='title'?2.6:1.6);mechs.forEach((_,i)=>mood(i));screens.show('walk',{})
  }
  function fit(i){
    if(!ready())return
    const old=index(),rival=foe()
    if(mechs[i].id!==book.state.mech){
      book.change({mech:mechs[i].id});tell('near',{mech:mechs[i].id})
      const {rival:r}=book.state
      if(RIVALS.find(q=>q.id===r).mech===mechs[i].id)book.change({rival:RIVALS.find(q=>q.mech!==mechs[i].id).id})
    }
    enter('fit',phase==='fit'?1.3:2);wear(i)
    for(const k of new Set([old,rival,foe(),i]))mood(k)
    screens.show('fit',now())
  }
  function launch(){
    if(phase!=='fit')return
    enter('launch',0);screens.show('dark');place.door(1);crew[index()].life.launch();tell('launch')
  }
  function away(){
    classList.remove('ready');select('arena',setupOf(book.state,known))
  }
  const leave=go=>{tell('ui',{kind:'pick'});go()}
  const wall=()=>Math.min(WALL.slots.length-1,Object.keys(known.guns).indexOf(prize))
  let prize=null
  // The fight is over and the arena still shows it. The words come up over that picture.
  function over(match){
    const {winner,player,tally}=match,{fighters}=match.battle
    if(player<0||fighters.length!==2)return false
    const me=fighters[player],other=fighters[1-player],won=winner===null?null:winner===me.team,mine=tally[player],theirs=tally[1-player]
    const rival=RIVALS.find(q=>q.id===match.entries[1-player].rival),gun=book.settle({won,rival:rival?.id,prize:match.prize?.weapon})
    prize=gun
    const share=t=>t.fired?Math.round(t.landed/t.fired*100)+'%':'0%'
    screens.show('result',{won,title:won===null?'Draw':won?'You won':'You lost',rival:rival?.name??other.mech.name,mech:other.mech.name,seconds:Math.round(match.battle.time-match.clock),
      line:won===null?'Nobody is left standing.':won?(rival?.name??'Your rival')+' is down.':(rival?.name??'Your rival')+' is still standing.',
      stats:[['Damage',Math.round(mine.dealt),Math.round(theirs.dealt)],['Hits',share(mine),share(theirs)]],record:book.state.record,gun:gun&&known.guns[gun]})
    return true
  }

  // ---- walking ----
  const ray=new T.Raycaster(),spot=new T.Vector2(),floor=new T.Plane(V(0,1,0),0),hit=V()
  function pointAt(e){
    spot.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(spot,lens)
    let best=null,near=Infinity
    crew.forEach((c,i)=>{const p=ray.ray.intersectBox(c.box,hit),d=p?p.distanceTo(lens.position):Infinity;if(d<near){near=d;best=i}})
    return {mech:best,floor:ray.ray.intersectPlane(floor,hit)?[hit.x,hit.z]:null}
  }
  function tap(e){
    if(phase!=='walk')return
    const {mech,floor}=pointAt(e)
    if(mech!==null){
      if(mech===me.near){fit(mech);return}
      const b=BERTHS[mech],[x,,z]=beside(b,-2,0,12.5);me.goal={at:[x,z],look:V(b.at[0],7,b.at[1])}
    }else if(floor)me.goal={at:floor}
  }
  const held=(...codes)=>codes.some(c=>keys.has(c))?1:0
  function walk(dt){
    let f=held('KeyW','ArrowUp')-held('KeyS','ArrowDown'),s=held('KeyD')-held('KeyA')
    me.yaw-=(held('ArrowRight')-held('ArrowLeft'))*1.7*dt
    let pace=held('ShiftLeft','ShiftRight')?JOG:WALK,dir=null
    if(f||s){me.goal=null;dir=me.yaw+Math.atan2(-s,f)}
    else if(me.goal){
      const dx=me.goal.at[0]-me.at[0],dz=me.goal.at[1]-me.at[1],d=Math.hypot(dx,dz)
      if(d<.35)me.goal=null
      else{dir=Math.atan2(dx,dz);pace=Math.min(JOG,1.2+d*.9)}
    }
    me.pace=damp(me.pace,dir===null?0:pace,7,dt)
    if(dir!==null)me.dir=dir
    if(me.pace>.02&&me.dir!==undefined){
      const was=me.at,to=clear([was[0]+Math.sin(me.dir)*me.pace*dt,was[1]+Math.cos(me.dir)*me.pace*dt],.45,blocks)
      const moved=Math.hypot(to[0]-was[0],to[1]-was[1])
      if(me.goal&&moved<me.pace*dt*.15)me.goal=null
      me.at=to
      const beat=Math.floor(me.stride);me.stride+=moved/.78
      if(Math.floor(me.stride)!==beat)tell('step',{at:[to[0],0,to[1]]})
    }
    if(me.goal?.look){
      const a=aim(V(me.at[0],EYE,me.at[1]),me.goal.look);me.yaw+=around(a.yaw-me.yaw)*(1-Math.exp(-2.6*dt));me.pitch=damp(me.pitch,a.pitch,2.6,dt)
    }
    // What stands in front of you.
    let near=null,least=REACH
    crew.forEach((c,i)=>{
      const b=BERTHS[i],dx=b.at[0]-me.at[0],dz=b.at[1]-me.at[1],d=Math.hypot(dx,dz)
      if(d<least+2.5&&Math.cos(Math.atan2(dx,dz)-me.yaw)>.55){least=d-2.5;near=i}
    })
    if(near!==me.near){
      me.near=near
      if(near!==null)tell('near',{mech:mechs[near].id})
      screens.show('walk',near===null?{}:{mech:{id:mechs[near].id,name:mechs[near].name,line:mechs[near].blurb}})
    }
  }
  let blocks=BLOCKS,drag=null
  canvas.addEventListener('pointerdown',e=>{if(running)drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}})
  addEventListener('pointermove',e=>{
    if(!running||!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,k=(e.pointerType==='touch'?.0052:.0034);drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy)
    if(phase!=='walk'||drag.moved<6)return
    if(me.goal)me.goal.look=null
    me.yaw+=dx*k;me.pitch=clamp(me.pitch+dy*k,-.9,1.25)
  })
  addEventListener('pointerup',e=>{if(running&&drag?.id===e.pointerId){if(drag.moved<6)tap(e);drag=null}})
  addEventListener('pointercancel',()=>drag=null)
  addEventListener('blur',()=>keys.clear())
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return
    if(!running){if(screens.screen==='result'&&!e.repeat&&screens.key(e)){e.preventDefault();e.stopImmediatePropagation()}return}
    if(!e.repeat&&screens.key(e)){e.preventDefault();e.stopImmediatePropagation();return}
    if(phase==='launch'&&!e.repeat&&since>.6){away();return}
    if(phase!=='walk')return
    if(+e.key>=1&&+e.key<=mechs.length){const b=BERTHS[+e.key-1],[x,,z]=beside(b,-2,0,12.5);me.goal={at:[x,z],look:V(b.at[0],7,b.at[1])};return}
    keys.add(e.code);if(e.code.startsWith('Arrow'))e.preventDefault()
  })

  // ---- the loop ----
  function advance(dt){
    clock+=dt;since+=dt
    if(phase==='walk')walk(dt)
    crew.forEach((c,i)=>{
      c.life.watch(phase==='walk'?V(me.at[0],EYE,me.at[1]):null)
      for(const e of c.life.update(dt)){
        if(e.type==='step'){shake=Math.min(1.6,shake+.7*e.mass);tell('stomp',{at:e.at,mass:e.mass})}
        else tell(e.type,{mech:mechs[i].id,...e})
      }
    })
    if(phase==='prize')place.seat(wall(),ease(clamp((since-.8)/2.6,0,1)))
    place.update(dt,{eye:lens.position,phase});lights?.update()
    film(dt)
    if(phase==='launch'&&since>LAUNCH)away()
  }
  function paint(){
    const ratio=software?Math.min(.68,640/innerHeight):Math.min(devicePixelRatio,1.6,Math.sqrt(2700000/(innerWidth*innerHeight)))
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h)r.setSize(w,h,false)
    lens.aspect=innerWidth/innerHeight
    const [a,b,c,d]=shot.free
    lens.setViewOffset(innerWidth,innerHeight,(.5-(a+c)/2)*innerWidth,(.5-(b+d)/2)*innerHeight,innerWidth,innerHeight)
    lens.updateProjectionMatrix();lens.updateMatrixWorld()
    pipeline.draw(lens,place.air)
  }
  function frame(now){
    request=0
    if(!running||paused)return
    const dt=last?clamp((now-last)/1000,0,.1):0
    last=now;lens.aspect=innerWidth/innerHeight
    advance(dt)
    if(!running)return
    paint();request=requestAnimationFrame(frame)
  }
  function suspend(value){
    paused=value;last=0;keys.clear()
    if(running&&!paused)request||=requestAnimationFrame(frame)
  }
  // The hangar, then one mech after the other. Each lights up its berth as soon as it stands there.
  async function build(){
    screens.loading('Opening the hangar');await pause(30)
    place=hangar({software});blocks=[...BLOCKS,...place.blocks]
    root.add(place.root,place.air)
    if(!pipeline.light){lights=lamps(place.light);root.add(lights.root)}
    Object.keys(known.guns).forEach((_,i)=>place.seat(i,1))
    if(running)dress(true)
    for(const [i,mech] of mechs.entries()){
      screens.loading('Building '+mech.name);await pause(running?120:20)
      const view=new MechView(mech),b=BERTHS[i]
      pipeline.adopt(view);root.add(view.root)
      crew.push({view,life:life(view,b),box:new T.Box3(V(b.at[0]-5.5,0,b.at[1]-5.5),V(b.at[0]+5.5,mech.height,b.at[1]+5.5))})
      wear(i);crew[i].life.update(0);place.berth(i,'idle');tell('lamp',{at:beside(b,0,20,12)})
      if(running&&i===0){place.update(0,{eye:lens.position,phase});film(0);paint();classList.add('ready');suspend(paused)}
    }
    screens.loading('');tell('built')
  }
  function dress(on){
    if(!place)return
    root.visible=on
    if(on){
      before??={background:scene.background,fog:scene.fog,env:scene.environmentIntensity,lights:scene.children.filter(o=>o.isLight&&o.visible)}
      for(const l of before.lights)l.visible=false
      scene.background=place.background;scene.fog=place.fog;scene.environmentIntensity=.12
      pipeline.light?.(place.light)
      Object.assign(pipeline.settings,{mode:'final',occlusion:software?0:1,light:false,shadow:true,bloom:.42})
    }else if(before){
      for(const l of before.lights)l.visible=true
      scene.background=before.background;scene.fog=before.fog;scene.environmentIntensity=before.env;before=null
    }
  }
  async function switchOn(on,next){
    running=on;classList.toggle('inGarage',on)
    if(!on){
      cancelAnimationFrame(request);request=0;keys.clear();drag=null
      dress(false);screens.show(null);tell('leave');return
    }
    pipeline.pilot(true);tell('enter')
    if(!building){
      phase='title';blend=1;screens.show('title')
      building=build();return
    }
    dress(true);place.door(0);for(const c of crew)c.life.home()
    since=0;blend=1
    if(prize){place.seat(wall(),0);enter('prize',0);screens.show('prize',known.guns[prize]);tell('prize',{gun:prize});prize=prize}
    else if(next==='title'){enter('title',0);screens.show('title')}
    else{phase='walk';fit(index());blend=1}
    mechs.forEach((_,i)=>mood(i));for(let i=0;i<30;i++)place.update(.1,{eye:lens.position,phase})
    film(0);classList.add('ready');suspend(false)
  }
  const mode={switchOn,suspend,over,resize(){if(running&&paused&&ready())paint()},
    get running(){return running},get paused(){return paused},book,screens,me,advance,paint,
    state:()=>({running,phase,since,screen:screens.screen,built:crew.length,at:[...me.at],yaw:me.yaw,near:me.near,...book.state}),
    // For the tools: put the camera of a phase up at once.
    pose(name,set){Object.assign(me,set);if(name==='fit')fit(set?.mech??index());else enter(name,0);blend=1;advance(0);paint()}}
  if(new URLSearchParams(location.search).has('verify'))window.garage=mode
  return mode
}
