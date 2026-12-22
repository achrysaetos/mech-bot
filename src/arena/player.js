// The hands of the person who plays: keyboard, mouse, touch and the buttons on the screen become
// one input for the battle. The lock-on does the turning and the aiming, the person does the rest.
import {Vector3} from 'three'
import {wrap, TIMESTEP} from '../mech/drive.js'

const {cos,atan2,hypot,exp,min,max,round,PI}=Math,TAU=PI*2
const ALIASES={ArrowLeft:'KeyQ',ArrowRight:'KeyE',ArrowUp:'KeyW',ArrowDown:'KeyS',ShiftRight:'ShiftLeft'}
const TRIGGERS={primary:['KeyJ','Mouse1'],secondary:['KeyK','Mouse2'],special:['KeyL','KeyF','Mouse4']}   // Mouse: a bit of event.buttons
const KEYS=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Space','ShiftLeft','KeyJ','KeyK','KeyL','KeyF'])
const TAP=10                    // ticks that a short tap counts as held
const LATE=.22,SHORT=.85        // the aim follows a change of course this late, and leads by this much of the way
const HOT=100,COOLED=40         // heat limits of the battle

const GLYPHS={
  shell:'M12 8h3c3 0 5 2 6 4-1 2-3 4-6 4h-3zM3 12h6M5 8h4M5 16h4',
  beam:'M2 12h12M19 12h3M18 5v4M18 15v4M13 7l2.5 2.5M13 17l2.5-2.5',
  missile:'M7 13l7-7c2-2 5-3 7-3 0 2-1 5-3 7l-7 7zM7 13l-4 1 7 7 1-4M7 17l-4 4M15.5 8.5h.01',
  melee:'M20 4l-1 6-8 8-5-5 8-8zM4 13l7 7M7 17l-4 4',
  slam:'M12 3v9M8 8l4 4 4-4M3 20c3-5 15-5 18 0M7 15l-3-2M17 15l3-2',
  mine:'M4 18h16l-3-6H7zM12 8v4M8 5l4 3 4-3M9 15h6'
}
const cut=n=>`polygon(${n}px 0,100% 0,100% calc(100% - ${n}px),calc(100% - ${n}px) 100%,0 100%,0 ${n}px)`
const css=`
#arenaPad{--ink:#f5f6f1;--accent:#ff8964;--red:#ff684b;--ice:#9ee8e2;--ochre:#efb65c;--foot:max(clamp(21px,4.65vh,56px),env(safe-area-inset-bottom));--side:104px;--tall:78px;--field:132px;--corner:43px;--pad:10px;--gap:6px;
  position:fixed;left:max(var(--edge),env(safe-area-inset-left));right:max(var(--edge),env(safe-area-inset-right));bottom:var(--foot);z-index:4;display:flex;justify-content:space-between;align-items:flex-end;pointer-events:none;color:var(--ink);font:600 13px/1.15 var(--text);-webkit-touch-callout:none}
body:has(>#arenaHud.ar-clean)>#arenaPad{display:none}
.ap-plate{position:relative;isolation:isolate;padding:var(--pad);background:linear-gradient(134deg,#acb7bd8a,#51616e96 40%,#7788938c);clip-path:${cut(17)};pointer-events:auto;touch-action:none}
.ap-plate:before{content:"";position:absolute;inset:1px;z-index:-1;background:linear-gradient(135deg,#19242cf7,#0f151ceb 90%);clip-path:${cut(17)}}
#arenaPad button{position:relative;min-width:0;height:auto;padding:0;overflow:hidden;color:inherit;border:1px solid #9faeb634;background:linear-gradient(#33434df5,#202c36 92%);box-shadow:inset 0 1px #d0e3f020,inset 0 -3px #0b141eba;clip-path:${cut(7)};font:inherit}
#arenaPad svg{width:20px;height:20px;color:#bfd3dc}
#arenaPad kbd{font:700 11px/16px var(--digits);min-width:20px;padding:0 5px;text-align:center;color:#dbe5e9;background:#0d171f85;border:1px solid #becdd543;border-radius:3px}
#arenaPad button.held{background:#c7472c;color:#fff;transform:translateY(1px);box-shadow:inset 0 2px 10px #1b0e0c55}
#arenaPad .held svg{color:#fff}
.ap-stick{position:relative;width:var(--field);height:var(--field);cursor:grab;background:#7f909b73;clip-path:var(--well);--well:polygon(34% 0,66% 0,100% 34%,100% 66%,66% 100%,34% 100%,0 66%,0 34%)}
.ap-stick:before{content:"";position:absolute;inset:1px;clip-path:var(--well);background:radial-gradient(circle,transparent 57%,#0a1118 57.5%),repeating-conic-gradient(from -1deg,#c7d6dc52 0 2deg,transparent 2deg 15deg),#0a1118}
.ap-stick:after{content:"";position:absolute;inset:14%;border-radius:50%;background:radial-gradient(circle at 50% 35%,#1d2a34,#0c141b 72%);box-shadow:inset 0 2px 7px #000a}
.ap-stick span{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding-top:6%;color:#a9bbc5;font:700 11px/1 var(--digits);transform:rotate(var(--at));pointer-events:none}
.ap-stick span:before{content:"";width:13px;height:7px;background:currentColor;clip-path:polygon(50% 0,100% 100%,0 100%)}
.ap-stick b{transform:rotate(calc(var(--at)*-1))}
.ap-stick span.held{color:var(--accent)}
.ap-knob{position:absolute;z-index:2;left:50%;top:50%;width:36%;height:36%;margin:-18%;display:grid;place-items:center;background:linear-gradient(134deg,#d5dde0,#6c7d8a 45%,#93a3ad);clip-path:${cut(9)}}
.ap-knob:before{content:"";position:absolute;inset:1.5px;background:linear-gradient(#41535f,#26333d);clip-path:${cut(9)}}
.ap-knob:after{content:"";width:9px;height:9px;transform:rotate(45deg);background:var(--ice);box-shadow:0 0 7px #c2faf77a;z-index:1}
.held>.ap-knob:before{background:linear-gradient(#d9573a,#a83a22)}
.held>.ap-knob:after{background:#fff}
#arenaPad .ap-turn{position:absolute;top:var(--pad);width:var(--corner);height:var(--corner);display:block;font:700 12px/1 var(--digits);border:0}
#arenaPad .ap-turn.held{transform:none}
#arenaPad .ap-turn[data-code=KeyQ]{left:var(--pad);clip-path:polygon(8px 0,100% 0,0 100%,0 8px)}
#arenaPad .ap-turn[data-code=KeyE]{right:var(--pad);clip-path:polygon(0 0,100% 0,100% 100%)}
.ap-turn>*{position:absolute;top:9px;left:9px}
.ap-turn[data-code=KeyE]>*{left:auto;right:9px}
#arenaPad .ap-turn svg{display:none;width:15px;height:15px;top:7px}
.ap-turn[data-code=KeyE] svg{transform:scaleX(-1)}
.ap-act{display:grid;gap:var(--gap)}
.ap-act{width:calc(var(--n)*var(--side) + var(--n)*var(--gap) - var(--gap) + 2*var(--pad))}
.ap-guns,.ap-go{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--gap)}
#arenaPad .ap-guns button{height:var(--tall);display:grid;grid-template:auto 1fr/1fr auto;align-items:start;padding:9px 9px 8px 10px;text-align:left}
#arenaPad .ap-guns svg{width:23px;height:23px;transform:translate(-1px,-2px)}
.ap-guns span{grid-column:1/3;align-self:end;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;hyphens:auto}
.ap-guns button>*,.ap-go button>*{position:relative;z-index:1}
#arenaPad .ap-guns button[data-slot=primary]{border-top-color:#ffc295}
#arenaPad .ap-go button{height:38px;gap:8px}
#arenaPad .ap-go [data-code=ShiftLeft]{border-top-color:var(--accent)}
#arenaPad .ap-go [data-code=ShiftLeft]:not(.held) svg{color:var(--accent)}
#arenaPad .ap-veil{position:absolute;inset:0;z-index:0;background:#0a1118c9;border-bottom:2px solid var(--ice);transform-origin:top;transform:translateY(-101%)}
#arenaPad [data-state=wait]{color:#c3cfd5}
#arenaPad [data-state=busy]{border-bottom-color:var(--accent);box-shadow:inset 0 -4px var(--accent)}
#arenaPad [data-state=hot]{color:#ffd0a6;background:repeating-linear-gradient(135deg,#5a2f1d 0 7px,#3c2219 7px 14px)}
#arenaPad [data-state=hot] .ap-veil{border-color:var(--red)}
#arenaPad [data-state=lost]{color:#7f8c94;background:#161e25;box-shadow:none;border-style:dashed}
#arenaPad [data-state=lost] :is(svg,kbd){opacity:.35}
#arenaPad [data-state=lost] span{text-decoration:line-through}
#arenaPad [data-state=lost]:after{content:"";position:absolute;inset:0;background:linear-gradient(to top right,transparent calc(50% - 1px),#ff684b9c calc(50% - 1px) calc(50% + 1px),transparent calc(50% + 1px))}
#arenaPad .ap-back{animation:apBack .35s ease-out}
@keyframes apBack{0%{filter:brightness(2.2)}}
@media(hover:hover){#arenaPad button:not(.held):hover{border-color:var(--accent)}}
@media(max-width:1180px){#arenaPad{--side:92px;--tall:74px;--field:118px;--corner:38px;--pad:9px}#arenaPad .ap-go button{height:38px}}
@media(max-width:700px){#arenaPad{--foot:max(17px,env(safe-area-inset-bottom))}}
@media(max-width:640px){
 #arenaPad{--side:min(76px,33.3vw - 64px);--tall:76px;--field:122px;--pad:7px;--gap:4px;--corner:40px;font-size:12px}
 .ap-plate,.ap-plate:before{clip-path:${cut(13)}}
 #arenaPad .ap-guns button{padding:7px 5px 6px 7px}
 #arenaPad .ap-act kbd{display:none}
 #arenaPad .ap-go button{height:42px;gap:5px}
}
@media(max-width:380px){
 #arenaPad{--side:calc(33.3vw - 53px);--field:102px;--corner:35px;--pad:6px;font-size:11px}
 #arenaPad .ap-guns button{padding:7px 2px 5px 5px;letter-spacing:-.02em}
 #arenaPad .ap-go svg{width:16px;height:16px}
}
@media(max-width:340px){#arenaPad{--side:56px}}
@media(max-height:560px) and (orientation:landscape){#arenaPad{--foot:max(9px,env(safe-area-inset-bottom))}}
@media(pointer:coarse){#arenaPad kbd,.ap-stick b,.ap-turn b{display:none}#arenaPad .ap-turn svg{display:block}}
@media(prefers-reduced-motion:reduce){#arenaPad .ap-back{animation:none}}`

function el(tag,{className='',...props}={},...kids){
  const node=Object.assign(document.createElement(tag),props)
  if(className)node.className=className
  node.append(...kids)
  return node
}
function svg(inside){
  const box=el('div');box.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+inside+'</svg>'
  return box.firstChild
}
const symbol=id=>svg('<use href="#i-'+id+'"/>'),glyph=kind=>svg('<path d="'+GLYPHS[kind]+'"/>')
const title=id=>id[0].toUpperCase()+id.slice(1)

export function player({canvas}){
  const root=el('div',{id:'arenaPad',hidden:true})
  document.head.append(el('style',{},css));document.body.append(root)
  const keys=new Set(),fingers=new Map(),taps=new Map(),stick={id:null,x:0,y:0}
  const drift=new Vector3(),aim=new Vector3(),from=new Vector3()
  let match=null,me=null,enabled=false,target=null,mouse=0,ticks=0,parts=null

  const playing=()=>enabled&&!!me?.alive&&match.phase!=='over'
  function release(){
    keys.clear();fingers.clear();taps.clear();mouse=0
    Object.assign(stick,{id:null,x:0,y:0})
  }
  function show(){
    const on=playing()
    if(root.hidden!==on)return
    root.hidden=!on
    if(!on)release()
  }
  const tap=code=>taps.set(code,ticks+TAP)
  const down=code=>keys.has(code)||(taps.get(code)??0)>ticks||code.startsWith('Mouse')&&(mouse&+code.slice(5))>0||[...fingers.values()].includes(code)

  // ---- The lock ----
  const bearing=e=>atan2(e.drive.pos.x-me.drive.pos.x,e.drive.pos.z-me.drive.pos.z)
  const foes=()=>match.battle.fighters.filter(e=>e.alive&&e.team!==me.team)
  function lock(e){target=e?.id??null;if(e)drift.copy(e.drive.vel)}
  // The nearest enemy, and rather one ahead than one behind.
  function nearest(){
    const cost=e=>e.drive.pos.distanceTo(me.drive.pos)*(1.8-cos(wrap(bearing(e)-me.drive.yaw)))
    lock(foes().sort((a,b)=>cost(a)-cost(b))[0])
  }
  // The next one round to the right.
  function next(){
    const now=match.battle.fighters[target],turn=e=>(bearing(now)-bearing(e)+TAU)%TAU
    if(now)lock(foes().filter(e=>e!==now).sort((a,b)=>turn(a)-turn(b))[0]??now)
  }
  const armed=slot=>Object.values(me.weapons).find(w=>w.spec.slot===slot&&!w.disabled&&w.spec.kind!=='ram'&&w.spec.kind!=='mine')
  // Where the weapon in use has to point. It sees a change of course late and leads a little short,
  // so a shot from far away at a target that weaves still takes judgement.
  function sight(foe,slot){
    drift.lerp(foe.drive.vel,1-exp(-TIMESTEP/LATE))
    aim.copy(foe.centre)
    const spec=(armed(slot)||armed('primary')||armed('secondary')||armed('special'))?.spec
    if(spec?.speed)aim.addScaledVector(drift,aim.distanceTo(from.copy(me.drive.pos))/spec.speed*(spec.homing?.4:SHORT))
    return aim.toArray()
  }

  function input(m){
    ticks++
    if(!playing()){show();return {}}
    const {drive,mech}=me,{chassis:c}=mech,all=m.battle.fighters
    if(!all[target]?.alive)nearest()
    const foe=all[target],pull={}
    for(const slot in TRIGGERS)pull[slot]=TRIGGERS[slot].some(down)
    let forward=down('KeyW')-down('KeyS')-stick.y,side=down('KeyA')-down('KeyD')-stick.x,steer=down('KeyQ')-down('KeyE')
    if(c.strafe<.25){steer+=side;side=0}
    else if(!steer&&foe)steer=wrap(bearing(foe)-drive.yaw)*3.4/c.turn
    const slot=Object.keys(pull).find(s=>pull[s]),state={forward,side,steer:max(-1,min(1,steer)),boost:down('ShiftLeft'),jump:down('Space'),...pull,
      aim:foe?sight(foe,slot):null,target}
    if(ticks%4===0)draw(state)
    return state
  }

  // ---- The buttons ----
  function button(code,label,...kids){
    const node=el('button',{type:'button',ariaLabel:label},...kids)
    node.dataset.code=code
    node.addEventListener('pointerdown',e=>{
      e.preventDefault();tap(code);node.setPointerCapture(e.pointerId);fingers.set(e.pointerId,code)
    })
    for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,e=>fingers.delete(e.pointerId))
    return node
  }
  function build(){
    const {mech}=me,{chassis:c}=mech,free=c.strafe>=.25
    const knob=el('div',{className:'ap-knob'}),marks=['W','D','S','A'].map((k,i)=>{
      const mark=el('span',{},el('b',{},k));mark.style.setProperty('--at',i*90+'deg');return mark
    })
    const field=el('div',{className:'ap-stick'},...marks,knob)
    const reach=e=>{
      const box=field.getBoundingClientRect(),r=box.width*.34
      const x=(e.clientX-box.left-box.width/2)/r,y=(e.clientY-box.top-box.height/2)/r,n=hypot(x,y),k=n<.2?0:1/max(1,n)
      stick.x=x*k;stick.y=y*k
    }
    field.addEventListener('pointerdown',e=>{
      if(stick.id!==null)return
      e.preventDefault();field.setPointerCapture(e.pointerId);stick.id=e.pointerId;reach(e)
    })
    field.addEventListener('pointermove',e=>{if(e.pointerId===stick.id)reach(e)})
    for(const type of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(type,e=>{if(e.pointerId===stick.id)Object.assign(stick,{id:null,x:0,y:0})})
    const turns=free?[button('KeyQ','Turn left',symbol('turn'),el('b',{},'Q')),button('KeyE','Turn right',symbol('turn'),el('b',{},'E'))]:[]
    turns.forEach(b=>b.classList.add('ap-turn'))

    const guns=Object.keys(TRIGGERS).flatMap(slot=>{
      const kit=Object.values(me.weapons).filter(w=>w.spec.slot===slot&&w.spec.kind!=='ram')
      if(!kit.length)return []
      const name=kit.map(w=>w.spec.name||title(w.id)).join(', '),code=TRIGGERS[slot][0],veil=el('i',{className:'ap-veil'})
      const node=button(code,name,glyph(kit[0].spec.kind),el('kbd',{},code.slice(3)),el('span',{},name),veil)
      node.dataset.slot=slot
      return [{slot,node,veil,kit}]
    })
    const go=[]
    if(c.jump)go.push(button('Space','Jump',symbol('jump'),el('span',{},'Jump'),el('kbd',{},'Space')))
    if(c.boost>c.walk)go.push(button('ShiftLeft','Boost',symbol('boost'),el('span',{},'Boost'),el('kbd',{},'Shift')))
    const act=el('section',{className:'ap-plate ap-act',ariaLabel:'Weapons and thrusters'})
    act.style.setProperty('--n',max(2,guns.length))
    if(guns.length)act.append(el('div',{className:'ap-guns'},...guns.map(g=>g.node)))
    if(go.length)act.append(el('div',{className:'ap-go'},...go))
    root.replaceChildren(el('section',{className:'ap-plate',ariaLabel:'Movement'},field,...turns),act)
    parts={field,knob,marks,turns,guns,go}
  }
  const flag=(node,name,on)=>{if(node.classList.contains(name)!==on)node.classList.toggle(name,on)}
  function set(node,state){
    if(node.dataset.state===state)return
    // A weapon that took its time to come back says so.
    flag(node,'ap-back',node.dataset.state==='wait'&&state==='ready')
    node.dataset.state=state;node.ariaDisabled=String(state==='lost'||state==='hot')
  }
  function draw(s){
    const {field,knob,marks,turns,guns,go}=parts,turning=me.mech.chassis.strafe<.25?s.steer:s.side,n=max(1,hypot(s.forward,turning))
    knob.style.transform='translate('+round(-turning/n*56)+'%,'+round(-s.forward/n*56)+'%)'
    flag(field,'held',s.forward!==0||turning!==0)
    ;[s.forward>.3,turning<-.3,s.forward<-.3,turning>.3].forEach((on,i)=>flag(marks[i],'held',on))
    for(const b of [...turns,...go])flag(b,'held',down(b.dataset.code))
    const leap=go.find(b=>b.dataset.code==='Space')
    if(leap)set(leap,me.wounds.jump?'ready':'lost')
    for(const {slot,node,veil,kit} of guns){
      const live=kit.filter(w=>!w.disabled),busy=live.some(w=>w.phase!=='ready'),first=live.reduce((a,b)=>a&&a.clock<=b.clock?a:b,null)
      const left=!first?0:me.overheated?(me.heat-COOLED)/(HOT-COOLED):busy?0:first.clock/first.spec.cooldown
      set(node,!first?'lost':me.overheated?'hot':busy?'busy':left>0?'wait':'ready')
      veil.style.transform='translateY('+(-101*(1-max(0,min(1,left)))).toFixed(1)+'%)'
      flag(node,'held',s[slot]&&!!first&&!me.overheated)
    }
  }

  // ---- Keyboard and mouse ----
  addEventListener('keydown',e=>{
    if(!playing()||e.ctrlKey||e.altKey||e.metaKey)return
    const code=ALIASES[e.code]||e.code
    if(code==='Tab'||code==='KeyT'){e.preventDefault();if(!e.repeat)next();return}
    if(!KEYS.has(code))return
    e.preventDefault()
    if(!e.repeat)tap(code)
    keys.add(code)
  })
  addEventListener('keyup',e=>keys.delete(ALIASES[e.code]||e.code))
  // A second button that goes down while the first is held arrives as a move, so read the whole set.
  canvas.addEventListener('pointerdown',e=>{
    if(!playing()||e.pointerType!=='mouse')return
    mouse=e.buttons
    for(const bit of [1,2,4])if(mouse&bit)tap('Mouse'+bit)
  })
  for(const type of ['pointermove','pointerup','pointercancel'])addEventListener(type,e=>{
    if(mouse&&e.pointerType==='mouse')mouse=type==='pointercancel'?0:e.buttons
  })
  for(const type of ['contextmenu','selectstart'])document.addEventListener(type,e=>{if(playing())e.preventDefault()})
  addEventListener('blur',release)
  document.addEventListener('visibilitychange',release)

  return {input,get target(){return target},
    reset(m){
      match=m;me=m.battle.fighters[m.player]??null;target=null;ticks=0;release()
      if(me){build();nearest();draw({forward:0,side:0,steer:0})}
      show()
    },
    enable(on){enabled=on;show()}
  }
}
