// Everything around the fight: the title, the garage you walk through, the fitting of a mech, the way
// out to the arena and the result. It is a mode of the page, like the arena, and owns its own loop.
import * as T from 'three'
import {RIVALS} from '../arena/rivals.js'
import {BERTHS, BLOCKS, EYE, START, beside, clear, lineUp} from './plan.js'
import {garageBook, seat, setupOf, sheetOf, stock} from './save.js'
import {hangar} from './hangar.js'
import {Fitted} from './fitted.js'
import {tackle} from './tackle.js'
import {life} from './life.js'
import {SHOW} from './poses.js'
import {menu} from './menu.js'
import {broken} from '../arena/condition.js'
import {watch} from '../speed/watch.js'
import {launch as compile, launched, warm} from '../speed/warm.js'
import {thinner} from '../speed/thin.js'

export const TITLE='The Crucible'
const {clamp,damp,lerp}=T.MathUtils,D=Math.PI/180,V=(...a)=>new T.Vector3(...a)
const ease=t=>t*t*t*(t*(t*6-15)+10),around=a=>Math.atan2(Math.sin(a),Math.cos(a))
const WALK=2.6,JOG=5.6,REACH=13,LAUNCH=4.6
// Half the height of the picture in metres, at a mech. Below the first number it gets its fine body, above the second the coarse one.
const FINE=10.5,COARSE=11.5
const tell=(type,detail={})=>dispatchEvent(new CustomEvent('garage',{detail:{type,...detail}}))
// What the sound of a choice goes by.
const SOUND={rival:'rivals',crane:'guns'}
const pause=ms=>new Promise(ok=>setTimeout(ok,ms))

export function createGarage({scene,r,canvas,pipeline,software,mechs:all,select,arena}){
  const steady=watch({r,pipeline,canvas,software,key:false}),thin=thinner(),pulse={phase:'garage',battle:{time:0}}
  const mechs=lineUp(all),known={mechs,guns:stock(mechs),rivals:RIVALS},book=garageBook(globalThis.localStorage,known)
  const root=new T.Group();root.name='garage';root.visible=false;scene.add(root)
  const lens=new T.PerspectiveCamera(50,1,.12,220),{classList}=document.body
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
  // The person in the garage: feet, view and speed.
  const me={at:[...START.at],yaw:0,pitch:0,pace:0,stride:0,goal:null,near:null}
  const keys=new Set()
  let place=null,hooks=null,crew=[],building=null,built=false,running=false,paused=false,request=0,last=0,clock=0,shake=0

  // ---- where the camera is ----
  // Every phase gives its own picture. A change of phase moves the camera from the last picture to the new one.
  const shot={at:V(),yaw:0,pitch:0,fov:50,free:[0,0,1,1]},from={at:V(),yaw:0,pitch:0,fov:50,free:[0,0,1,1]}
  let phase='title',since=0,blend=1,span=1
  const aim=(at,to)=>{const d=V().subVectors(to,at);return {yaw:Math.atan2(d.x,d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))}}
  // Keeps the width of the picture on a tall screen.
  const wide=(fov,least=1.5)=>Math.min(78,2*Math.atan(Math.tan(fov*D/2)*Math.max(1,least/lens.aspect))/D)
  const index=()=>mechs.findIndex(m=>m.id===book.state.mech)
  // What the camera shows while you fit a mech out: metres from its berth, how much has to fit in, and from which side.
  const WHOLE={side:-.7,up:6.75,ahead:0,tall:15.4,wide:13.5,turn:-.2,rise:-.02},MOST=1
  const seen={...WHOLE},orbit={yaw:0,pitch:0,to:[0,0]}
  let room=null            // the part of the screen without text, which grows and shrinks as lists come and go
  // `stand` is the berth in front of the camera, and `open` the place that you are choosing for.
  let stand=0,open=null,goal=WHOLE
  function view(what){
    if(what!==open)orbit.to=[0,0]
    open=what
    const {fitted,fitted:{mech}}=crew[index()],slot=mech.armory.slots[what],s=what==='left'?1:-1
    // The back shows on the side without a shield, the hip on the side where the thing hangs.
    const facing=what==='hip'&&Math.abs(slot&&fitted.where(what)?.[0]||0)>.3?Math.sign(fitted.where(what)[0]):mech.armory.slots.left?.fixed?-1:1
    const [x,y,z]=slot&&fitted.where(what)||slot?.at||[0,mech.height*.62,0],hand=mech.joints['wrist.'+(s>0?'L':'R')].at,near=(at,more)=>({side:at[0],up:at[1],ahead:at[2],tall:9.6,wide:8.6,rise:.05,...more})
    // Some gear for the hip stands up on the shoulders. For the rest of it the whole mech turns round.
    const seat=what==='hip'&&y>mech.joints.chest.at[1]+1?'shoulders':what,round=SHOW.hip.base[1]*facing
    goal={
      right:()=>near([-2.2,hand[1]+1.3,.8],{turn:-.5}),left:()=>near([2.2,hand[1]+1.3,.8],{turn:.5}),
      shoulders:()=>near([x*.6,Math.max(y-1.9,mech.height*.68),-.6],{turn:x>0?.42:-.42,rise:.16}),
      back:()=>near([0,Math.max(y,7.4),-1.2],{turn:.84*facing,rise:.12}),
      hip:()=>near([(x*Math.cos(round)+z*Math.sin(round))*.85,y+.5,0],{tall:7.8,wide:7,turn:facing*.7,rise:.08}),
      armor:()=>near([0,mech.height*.62,.4],{turn:-.16}),
      crane:()=>({...WHOLE,side:-3.4,up:7.2,ahead:1.5,wide:11.5,turn:-.22}),
      rival:()=>({...WHOLE,side:0,wide:10})
    }[seat]?.()??WHOLE
    stand=what==='rival'?foe():index()
    for(const [i,c] of crew.entries())c.life.show(i===index()?seat:null,facing)
    hang()
  }
  const PICTURES={
    title(){
      const t=calm?0:clock
      // A tall screen has no room for the aisle. It shows the first mech from its feet up.
      if(lens.aspect<1){const at=V(2.2+Math.sin(t*.05)*.5,1.3,13-Math.min(t*.05,3));return {at,...aim(at,V(-12,3.6,-7)),fov:60}}
      // In the light that comes through the gap of the door, so that it fans out to both sides.
      const at=V(Math.sin(t*.05)*.06,1.15,21-Math.min(t*.05,3))
      return {at,...aim(at,V(-.4,6.4,-30)),fov:wide(36,1.2)}
    },
    walk(){
      const step=Math.abs(Math.sin(me.stride*Math.PI)),v=calm?0:me.pace/WALK
      return {at:V(me.at[0],EYE+.035*v*(step-.5),me.at[1]),yaw:me.yaw,pitch:me.pitch,fov:wide(58,1.1)}
    },
    // Around the mech, at the height of what you are choosing for. `seen` moves from place to place, and your hand turns it.
    fit(){
      const free=[...room??screens.free()],w=free[2]-free[0],h=free[3]-free[1],sway=calm?0:clock,fov=36,half=Math.tan(fov*D/2)
      const {side,up,ahead,tall,wide:broad,turn,rise}=seen,far=Math.max(tall/2/half/h,broad/2/half/w/lens.aspect)
      const a=clamp(turn+orbit.yaw+Math.sin(sway*.21)*.02,-MOST,MOST),e=clamp(rise+orbit.pitch,-.12,.62),b=BERTHS[stand],[tx,ty,tz]=beside(b,side,up,ahead)
      const [x,y,z]=beside(b,side+Math.sin(a)*Math.cos(e)*far,Math.max(1.2,up+Math.sin(e)*far+Math.sin(sway*.16)*.3),Math.max(4.2,ahead+Math.cos(a)*Math.cos(e)*far)),at=V(x,y,clamp(z,-57,22))
      return {at,...aim(at,V(tx,ty,tz)),fov,free}
    },
    launch(){
      const b=BERTHS[index()],[x,,z]=beside(b,-7.5,0,17),at=V(x,1.5,z),{pos}=crew[index()].life.drive
      return {at,...aim(at,V(pos.x,7.4,pos.z)),fov:wide(52,1.2)}
    },
    prize(){
      const [x,y,z]=place.guns.middle(prize),k=calm?1:ease(clamp(since/5,0,1)),at=V(x+3.4-k*1.2,lerp(2.4,y*.7,k),z-11.5+k*1.2)
      return {at,...aim(at,V(x,y+.5,z)),fov:wide(40,1.3)}
    }
  }
  function enter(name,seconds=1.5){
    Object.assign(from,{...shot,at:shot.at.clone(),free:[...shot.free]})
    phase=name;since=0;span=seconds;blend=seconds?0:1
  }
  // From one place on the mech to the next, and round it as far as your hand has turned.
  function drift(dt){
    const free=screens.free()
    for(const k of Object.keys(seen))seen[k]=calm?goal[k]:damp(seen[k],goal[k],4.2,dt)
    room=room&&!calm?room.map((n,i)=>damp(n,free[i],4.2,dt)):[...free]
    const turn=(keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0);orbit.to[0]=clamp(orbit.to[0]+turn*1.5*dt,-MOST-seen.turn,MOST-seen.turn)
    orbit.yaw=damp(orbit.yaw,orbit.to[0],9,dt);orbit.pitch=damp(orbit.pitch,orbit.to[1],9,dt)
    const past=seen.turn+orbit.to[0]<-.5;if(past!==aside){aside=past;hang()}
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
  const act={
    begin(){if(phase!=='title'||!ready())return;tell('ui',{kind:'pick'});stroll();},
    // Two rivals against each other, with nobody at the controls.
    watch(){
      const [a,b]=RIVALS.map(r=>[Math.random(),r]).sort(([a],[b])=>a-b).map(([,r])=>r)
      leave(()=>select('arena',{entrance:true,entries:[a,b].map(seat)}))
    },
    inspect(){leave(()=>select(false))},
    back(){tell('ui',{kind:'back'});stroll()},
    fit(step){tell('ui',{kind:'move'});fit(step?(index()+step+mechs.length)%mechs.length:me.near??index())},
    // A place on the mech, or one of the other two things that you choose: the gun of the crane and the rival.
    open(what){if(phase==='fit'&&what!==open){const from=stand;view(what);if(stand!==from)enter('fit',1.5)}},
    pick(what,id){
      const old=foe()
      if(what==='crane'){book.ask(id);hang()}
      else if(what==='rival'){book.change({rival:wish=id});for(const i of new Set([old,foe(),index()]))mood(i);if(foe()!==old){enter('fit',1.5);stand=foe()}}
      else{book.wear(what,id);wear(index());view(open)}
      tell('fit',{what:SOUND[what]??what,id});screens.show('fit',now())
    },
    launch,rematch(){screens.show(null);tell('ui',{kind:'pick'});select('arena',again)},
    garage(){select('garage')}
  },screens=menu({title:TITLE,act})
  const ready=()=>crew.length===mechs.length&&crew.every(c=>c.fine)
  // Mechs that nobody looks at yet and that still have to change what they carry.
  const late=new Set()
  const foe=()=>mechs.findIndex(m=>m.id===RIVALS.find(q=>q.id===book.state.rival).mech)
  function mood(i){
    if(i<0)return
    if(crew[i].fine)late.add(i)
    const chosen=phase==='fit'||phase==='launch'
    place.berth(i,chosen&&i===index()?'you':chosen&&i===foe()?'foe':'idle')
    crew[i].life.wake(chosen&&i===index())
  }
  // The gun that the crane will bring. It is out of the way while you look at another part of the mech, or from its side.
  let aside=false
  const hang=()=>place.guns.hang(index(),open===null&&!aside||open==='crane'?book.state.fits[book.state.mech].call:null)
  // What the mech in berth i carries. The one you will meet carries what its pilot chose.
  function worn(i){
    const m=mechs[i],rival=RIVALS.find(q=>q.id===book.state.rival)
    return m.wear((phase==='fit'||phase==='launch')&&i===foe()&&i!==index()?rival.loadout:book.state.fits[m.id].loadout)
  }
  function put(i,detail){
    const mech=worn(i),b=BERTHS[i]
    const changed=()=>{if(crew[i])crew[i].life.dress(crew[i].fitted.views);thin.reset(skins());if(casting!==null)cast(casting)}
    const fitted=new Fitted(mech,{detail,changed,ready:view=>pipeline.adopt(view),carve:view=>thin.prepare(view)})
    root.add(fitted.root)
    crew[i]={fitted,life:life(fitted.view,b),fine:false,box:new T.Box3(V(b.at[0]-5.5,0,b.at[1]-5.5),V(b.at[0]+5.5,mech.height,b.at[1]+5.5))}
    changed()
  }
  const skins=()=>crew.flatMap(c=>c.fitted.views.map(view=>({view})))
  function wear(i,still=calm){
    const mech=worn(i),{fitted}=crew[i]
    if(fitted.mech!==mech)fitted.wear(mech,{still})
  }
  // Go where the last mech stands, or to the entrance on the first visit.
  function stroll(){
    if(phase==='fit'||phase==='prize'){
      const b=BERTHS[index()],[x,,z]=beside(b,-2,0,12.5)
      me.at=[x,z];Object.assign(me,aim(V(x,EYE,z),V(b.at[0],7,b.at[1])))
    }else{me.at=[...START.at];Object.assign(me,aim(V(START.at[0],EYE,START.at[1]),V(...START.look)))}
    me.goal=null;me.near=null;me.pace=0
    for(const id of book.state.won)place.guns.add(id)
    prize=null;place.guns.hang(null);enter('walk',phase==='title'?2.6:1.6);mechs.forEach((_,i)=>mood(i));screens.show('walk',{})
  }
  let wish=null
  function fit(i){
    if(!ready())return
    const old=index(),rival=foe()
    if(mechs[i].id!==book.state.mech){
      book.change({mech:mechs[i].id});tell('near',{mech:mechs[i].id})
      // The rival that you chose stands in one of the berths. Another one steps in while you look at that mech.
      wish??=book.state.rival
      book.change({rival:RIVALS.find(q=>q.id===wish&&q.mech!==mechs[i].id)?.id??RIVALS.find(q=>q.mech!==mechs[i].id).id})
    }
    const again=phase==='fit';enter('fit',again?1.3:2);wear(i,true);if(again)view(open);else{view(null);Object.assign(seen,goal);orbit.yaw=orbit.pitch=0;room=null}
    for(const k of new Set([old,rival,foe(),i]))mood(k)
    screens.show('fit',now())
  }
  function launch(){
    if(phase!=='fit')return
    if(now().weight.over){tell('ui',{kind:'back'});return}
    enter('launch',0);screens.show('dark');place.door(1);place.guns.hang(null);crew[index()].life.launch();tell('launch')
  }
  function away(){
    classList.remove('ready');select('arena',setupOf(book.state,known))
  }
  const leave=go=>{tell('ui',{kind:'pick'});go()}
  // The gun that the wall gets on your next visit, and the fight that a rematch repeats.
  let prize=null,shown=null,again=null
  // The fight is over and the arena still shows it. The words come up over that picture.
  // Without a match they go again, because the next fight begins.
  function over(match){
    if(!match){screens.show(null);return}
    const {winner,player,tally}=match,{fighters}=match.battle
    if(player<0||fighters.length!==2)return false
    const me=fighters[player],other=fighters[1-player],won=winner===null?null:winner===me.team,mine=tally[player],theirs=tally[1-player]
    const rival=RIVALS.find(q=>q.id===match.entries[1-player].rival)
    // What a rival wears may be a gun that anybody can order. The wall still promises the one that came with its mech.
    const gun=book.settle({won,rival:rival?.id,prize:match.prize&&Object.values(known.guns).find(g=>g.home===other.mech.id)?.id})
    prize=gun??prize
    again={entrance:!!match.entries[1-player].rival,entries:match.entries.map(({mech,loan,...e})=>e)}
    const share=t=>t.fired?Math.round(t.landed/t.fired*100)+'%':'0%'
    screens.show('result',{won,title:won===null?'Draw':won?'You won':'You lost',rival:rival?.name??other.mech.name,mech:other.mech.name,seconds:Math.round(match.fought),
      line:won===null?'Nobody is left standing.':won?(rival?.name??'Your rival')+' is down.':(rival?.name??'Your rival')+' is still standing.',
      broken:[me,other].map(f=>match.harm?.[f.id]??broken(f)),stats:[['Hits',share(mine),share(theirs)]],record:book.state.record,gun:gun&&known.guns[gun]})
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
  // The place that you point at on the mech in front of you: the one whose gear, or whose empty seat, is nearest.
  function placeAt(e){
    const {mech}=pointAt(e);if(mech!==stand)return null
    if(mech!==index())return 'rival'
    const {fitted,life:{drive}}=crew[mech],{armory:{slots},joints,height}=fitted.mech,at=[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2]
    let best=null,near=Infinity
    for(const slot of Object.keys(slots)){
      const joint={right:'wrist.R',left:'wrist.L'}[slot]??slots[slot].joint??'chest',spots=fitted.spots(slot,drive)
      if(!spots.length)spots.push(drive.locate(joint,slots[slot].at??(slot==='armor'?[0,height*.62,0]:joints[joint].at)))
      for(const p of spots){
        const {x,y}=p.project(lens),d=Math.hypot((x-at[0])*lens.aspect,y-at[1])
        if(d<near){near=d;best=slot}
      }
    }
    return best
  }
  function tap(e){
    if(phase==='fit'){screens.open(placeAt(e));return}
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
    const gun=near===null?place.guns.at(lens.position,lens.getWorldDirection(hit)):null
    if(near!==me.near||gun!==me.gun){
      me.near=near;me.gun=gun
      if(near!==null)tell('near',{mech:mechs[near].id})
      screens.show('walk',near!==null?{mech:{id:mechs[near].id,name:mechs[near].name,line:mechs[near].blurb}}:gun?{gun:label(known.guns[gun])}:{})
    }
  }
  // What the plate of a gun says. One that is not yours names the rival who has it.
  const label=g=>place.guns.has(g.id)?g:{...g,lines:[g.text,`${RIVALS.find(r=>r.mech===g.home)?.name??'A rival'} has it. Win a fight against that mech to keep it.`]}
  let blocks=BLOCKS,drag=null
  canvas.addEventListener('pointerdown',e=>{if(running)drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}})
  addEventListener('pointermove',e=>{
    if(!running||!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,k=(e.pointerType==='touch'?.0052:.0034);drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy)
    if(phase==='fit'){
      orbit.to[0]=clamp(orbit.to[0]-dx*k*1.5,-MOST-goal.turn,MOST-goal.turn);orbit.to[1]=clamp(orbit.to[1]+dy*k,-.12-goal.rise,.62-goal.rise);return
    }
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
    if(phase==='launch'&&!e.repeat&&since>.6&&e.code!=='KeyM'){away();return}
    if(phase==='fit'&&/^Key[QE]$/.test(e.code)){keys.add(e.code);return}
    if(phase!=='walk')return
    if(+e.key>=1&&+e.key<=mechs.length){const b=BERTHS[+e.key-1],[x,,z]=beside(b,-2,0,12.5);me.goal={at:[x,z],look:V(b.at[0],7,b.at[1])};return}
    keys.add(e.code);if(e.code.startsWith('Arrow'))e.preventDefault()
  })

  // ---- the loop ----
  let lapse=0
  const eyeOn=V()
  function advance(dt){
    lapse+=dt;clock+=dt;since+=dt
    if(phase==='walk')walk(dt)
    if(phase==='fit'){
      drift(dt)
      for(const i of late)if(since>2.2||i===stand){late.delete(i);wear(i,i!==stand);break}
    }
    const loads=[]
    crew.forEach((c,i)=>{
      c.life.watch(phase==='walk'?V(me.at[0],EYE,me.at[1]):null)
      for(const e of c.life.update(dt)){
        if(e.type==='step'){shake=Math.min(1.6,shake+.7*e.mass);tell('stomp',{mech:mechs[i].id,at:e.at,mass:e.mass})}
        else tell(e.type,{mech:mechs[i].id,...e})
      }
      for(const {type,joint,side,mass,at} of c.fitted.update(dt,c.life.drive)){
        c.life.bear(joint,type==='seat'?mass:-mass,side)
        if(type==='seat'){shake=Math.min(.5,shake+.05*mass);tell('clank',{mech:mechs[i].id,at,level:Math.min(1,.4+mass*.07)})}
      }
      loads.push(...c.fitted.loads)
    })
    hooks?.update(dt,loads)
    if(phase==='prize'&&since>.7&&prize!==shown)place.guns.win(shown=prize)
    for(const e of place.update(dt,lens,phase==='prize'?place.guns.middle(prize):null))tell(e.type,e)
    film(dt);refine()
    if(casting!==null&&casting!==place.gap>3)cast(!casting)
    if(phase==='launch'&&since>LAUNCH)away()
  }
  // Only what is close needs all its corners, and the mech that you fit out.
  function refine(){
    const half=Math.tan(lens.fov*D/2),mine=phase==='fit'||phase==='launch'?index():-1
    crew.forEach(({fitted,life,fine},i)=>{
      const far=Math.hypot(life.drive.pos.x-lens.position.x,life.drive.pos.z-lens.position.z)*half
      if(fine)fitted.refine(i===mine||far<(fitted.view.detail==='fight'?COARSE:FINE)?'fight':'crowd')
    })
  }
  // The key light comes in through the launch door. As long as that is shut, only its leaves can throw a shadow.
  // When it opens, the light falls on the steel of the berths and on the mech that walks out.
  let casting=null
  function cast(on){
    casting=on
    const mine=crew[index()].fitted.views.map(v=>v.model)
    root.traverse(o=>{if(o.castShadow||o.userData.mute){o.castShadow=!!o.userData.door||on&&(mine.includes(o)||o.name.startsWith('berth'));o.userData.mute=!o.castShadow}})
  }
  // `sharp` sets the pixels per CSS pixel, for pictures.
  function paint(sharp){
    const ratio=sharp??steady.ratio(innerWidth,innerHeight)
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h)r.setSize(w,h,false)
    lens.aspect=innerWidth/innerHeight
    const [a,b,c,d]=shot.free
    lens.setViewOffset(innerWidth,innerHeight,(.5-(a+c)/2)*innerWidth,(.5-(b+d)/2)*innerHeight,innerWidth,innerHeight)
    lens.updateProjectionMatrix();lens.updateMatrixWorld()
    // The sharp shadows lie around what the camera looks at.
    eyeOn.copy(lens.position).addScaledVector(lens.getWorldDirection(hit),14)
    pipeline.shadow(eyeOn,24);thin.during(lens,steady.rows(w,h),()=>pipeline.draw(lens,null,{lapse}));lapse=0
  }
  function frame(now){
    request=0
    if(!running||paused)return
    const gap=last&&now-last,dt=clamp(gap/1000,0,.1)
    // The title only creeps along. An M1 can't draw it 60 times a second, but evenly at 30 with every pixel.
    steady.rest(phase==='title')
    if(!steady.due(gap)){request=requestAnimationFrame(frame);return}
    pulse.battle.time=clock;steady.start(gap,pulse);last=now;lens.aspect=innerWidth/innerHeight
    advance(dt)
    if(!running)return
    paint();steady.end(pulse);request=requestAnimationFrame(frame)
  }
  function suspend(value){
    paused=value;last=0;keys.clear()
    if(running&&!paused)request||=requestAnimationFrame(frame)
  }
  // The hangar, then one mech after the other. Each lights up its berth as soon as it stands there. The
  // shaders are made in the meantime, and so is the arena, behind the title. The far mechs come with their coarse
  // body first, so that the hall fills up soon.
  const step=async(text,ms=20)=>{screens.loading(text);performance.mark('load '+text);await pause(ms)}
  async function build(){
    await step('Opening the hangar',30)
    place=hangar({software,known,adopt:view=>pipeline.adopt(view)});blocks=[...BLOCKS,...place.blocks]
    hooks=tackle(root);root.add(place.root,place.air);await thin.ready
    for(const [i,mech] of mechs.entries()){
      await step('Building '+mech.name)
      put(i,i?'crowd':'fight');const b=BERTHS[i]
      crew[i].life.update(0);place.berth(i,'idle');tell('lamp',{at:beside(b,0,20,12)})
      if(i)continue
      if(running){dress(true);place.update(0,lens);film(0);compile(r,root,paint)}
      await launched(r)
      if(running){warm(root,paint);paint();classList.add('ready');suspend(paused)}
      await step('Raising the arena')
      await arena().raise();dress(running)
      if(!running&&!arena().running)pipeline.light()
    }
    for(const [i,c] of crew.entries()){
      await step('Finishing '+mechs[i].name)
      // Drawn once, so that it is on the card before somebody comes near.
      c.fitted.refine(i?'fight':'crowd');if(running&&!software)paint()
      c.fine=true
    }
    for(const id of [...Object.values(known.guns).filter(g=>!g.home).map(g=>g.id),...book.state.won]){
      await step('Hanging up the '+known.guns[id].name.toLowerCase());place.guns.add(id)
    }
    cast(false)
    // The shaders of the arena are still being made. The test would measure them too.
    await launched(r)
    if(running){thin.warm(paint);steady.settle(paint)}
    built=true;screens.loading('');performance.mark('load ready');tell('built')
  }
  function dress(on){
    if(!place)return
    root.visible=on
    if(on){
      steady.resume();pipeline.light(place.light)
      Object.assign(pipeline.settings,{mode:'final',occlusion:1,light:false,shadow:true,bloom:.42})
    }
  }
  async function switchOn(on,next){
    running=on;classList.toggle('inGarage',on)
    if(!on){
      cancelAnimationFrame(request);request=0;keys.clear();drag=null
      dress(false);pipeline.pilot(false);screens.show(null);tell('leave');return
    }
    pipeline.pilot(true);tell('enter')
    if(!building){
      phase='title';blend=1;screens.show('title')
      building=build();return
    }
    dress(true);place.door(0);for(const c of crew)c.life.home()
    since=0;blend=1
    place.guns.home()
    for(const id of book.state.won)if(id!==prize)place.guns.add(id)
    if(prize){shown=null;enter('prize',0);screens.show('prize',known.guns[prize]);tell('prize',{gun:prize})}
    else if(next==='title'){enter('title',0);screens.show('title')}
    else{phase='walk';fit(index());blend=1}
    mechs.forEach((_,i)=>mood(i));for(let i=0;i<30;i++)place.update(.1,lens)
    // A gun that you won is new on the wall.
    if(casting!==null)cast(false)
    film(0);classList.add('ready');suspend(false)
  }
  const mode={scene:root,switchOn,suspend,over,resize(){if(running&&paused&&ready())paint()},
    get running(){return running},get paused(){return paused},book,lens,screens,act,me,thin,advance,paint,get crew(){return crew},SHOW,
    state:()=>({running,phase,since,screen:screens.screen,built,at:[...me.at],yaw:me.yaw,near:me.near,...book.state}),
    // For the tools: put the camera of a phase up at once.
    pose(name,set){Object.assign(me,set);if(name==='fit')fit(set?.mech??index());else{place.guns.home();enter(name,0);mechs.forEach((_,i)=>mood(i))}blend=1;advance(0);paint()}}
  if(new URLSearchParams(location.search).has('verify'))window.garage=mode
  return mode
}
