// The hands of the person who plays: keyboard, mouse and touch become one input for the battle.
// The mouse turns the view, sight.js turns that into an aim.
import {Sight} from './sight.js'
import {rig} from './shoulder.js'
import {pad} from './pad.js'
import {TIMESTEP} from '../mech/drive.js'

const {atan,tan,hypot,min,max,abs,sign,exp,PI}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n)),deg=PI/180
export const TRIGGERS={primary:['Mouse1','KeyJ'],secondary:['Mouse2','KeyK'],special:['Mouse4','KeyQ','KeyF','KeyL']}   // Mouse: a bit of event.buttons
export const KEYS={boost:'ShiftLeft',jump:'Space',vent:'KeyR',brace:'KeyC',swap:'KeyE',smoke:'Digit1'}
const ALIASES={ShiftRight:'ShiftLeft'},ARROWS={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}
const HELD=new Set(['KeyW','KeyA','KeyS','KeyD',...Object.keys(ARROWS),...Object.values(KEYS),...Object.values(TRIGGERS).flat()])
const TAP=10                    // ticks that a short tap counts as held
const MOUSE=.0021,TOUCH=.0052   // radians per pixel
const ARROW=1.1,EDGE=2.2        // rad/s of the arrow keys, and of the view when the free cursor is at the edge
const MOST=3                    // strongest lens
const PLAY=new Set(['ready','fight','overtime','bell'])

export function player({canvas,pause}){
  const keys=new Set(),taps=new Map(),fingers=new Map(),buttons=pad({tap:code=>taps.set(code,ticks+TAP)})
  let match=null,me=null,sight=null,enabled=false,ticks=0,mouse=0,guard=true,zoom=1,arrow=0,slot='primary'
  // How the person points: a captured mouse, a free cursor or a finger.
  let mode='cursor',refused=false,cursor=[0,0],aspect=1
  let round=0,again=false

  const playing=()=>enabled&&!!me?.alive&&PLAY.has(match.phase)&&!document.body.classList.contains('scene')
  const captured=()=>document.pointerLockElement===canvas
  function release(){keys.clear();taps.clear();fingers.clear();mouse=0;buttons.release()}
  function show(){
    const on=playing()
    buttons.show(on&&mode==='touch')
    canvas.style.cursor=on&&mode!=='touch'?'none':''
    if(on){if(again){again=false;capture()}return}
    release()
    // A break needs the mouse for its buttons. The next round takes it back, which a page may do if it let go itself.
    if(captured()){again=match.phase==='break';document.exitPointerLock()}
  }
  // At the start of each round it looks from its corner at the nearest enemy.
  function face(){
    round=match.round
    sight=new Sight(match.battle,me,rig(me.mech,innerWidth/innerHeight))
    sight.take(sight.foes.sort((a,b)=>a.drive.pos.distanceTo(me.drive.pos)-b.drive.pos.distanceTo(me.drive.pos))[0],true)
  }
  const down=code=>keys.has(code)||(taps.get(code)??0)>ticks||code.startsWith('Mouse')&&(mouse&+code.slice(5))>0||buttons.has(code)
  // The gun that the aim is worked out for: the strongest one on the trigger that was pulled last.
  function gun(){
    const kit=Object.values(me.weapons).filter(w=>!w.disabled&&w.held!==false&&['shell','beam','missile'].includes(w.spec.kind))
    const of=s=>kit.filter(w=>w.spec.slot===s).sort((a,b)=>b.spec.damage*b.spec.burst-a.spec.damage*a.spec.burst)[0]
    return of(slot)??of('primary')??of('secondary')??of('special')??null
  }

  function input(){
    ticks++;show()
    if(me&&match.round!==round)face()
    if(!playing())return {}
    const {stick}=buttons,pull={}
    for(const s in TRIGGERS){pull[s]=TRIGGERS[s].some(down);if(pull[s])slot=s}
    let left=0,up=0
    for(const code in ARROWS)if(down(code)){left+=ARROWS[code][0];up+=ARROWS[code][1]}
    arrow=left||up?min(1,arrow+TIMESTEP*3):0
    if(arrow)sight.turn(left*ARROW*arrow*TIMESTEP/zoom,up*ARROW*arrow*TIMESTEP*.7/zoom)
    if(mode==='cursor'){
      const rate=n=>sign(n)*max(0,(abs(n)-.45)/.55)**1.6*EDGE*TIMESTEP
      sight.turn(rate(-cursor[0]),rate(cursor[1])*.6)
    }else if(sight.slack[0]||sight.slack[1]){
      const k=exp(-TIMESTEP*14),[x,y]=sight.slack
      abs(x)+abs(y)<.002?sight.offset(0,0,true):sight.offset(x*k,y*k,true)
    }
    // Nothing moves the view: a finger or an arrow key can't follow a part, so the sight does.
    if(sight.lock===null)sight.hold=null
    else if(!sight.hold&&!sight.swing&&(mode==='touch'&&!fingers.size||ticks-lastArrow===20)&&!arrow)sight.rest()
    if(arrow)lastArrow=ticks
    sight.track(TIMESTEP,gun())
    const forward=down('KeyW')-down('KeyS')-stick.y,side=down('KeyA')-down('KeyD')-stick.x
    if(match.phase==='bell')pull.primary=pull.secondary=pull.special=false
    const state={...sight.steer({forward,side}),aim:sight.aim.toArray(),target:sight.lock,guard,...pull}
    for(const name in KEYS)state[name]=down(KEYS[name])
    if(ticks%4===0)buttons.draw(me,{offer:!!match.battle.offer?.(me)||!!me.swap,many:sight.foes.length>1})
    return state
  }
  let lastArrow=-99

  // ---- Mouse ----
  function lens(){return atan(tan(rig(me.mech,aspect).fov*deg/2)/zoom)}
  function point(e){
    aspect=innerWidth/innerHeight
    cursor=[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2]
    if(!sight)return
    const tall=tan(lens())
    sight.offset(-atan(cursor[0]*tall*aspect),atan(cursor[1]*tall))
  }
  async function capture(){
    if(refused||captured())return
    try{await canvas.requestPointerLock({unadjustedMovement:true})}
    catch(e){
      // Some systems only offer the accelerated mouse. A page inside another one may not be allowed any.
      if(e.name==='NotSupportedError')try{await canvas.requestPointerLock();return}catch{}
      refused=e.name!=='NotAllowedError'&&e.name!=='AbortError'
    }
  }
  document.addEventListener('pointerlockchange',()=>{
    if(captured()){mode='mouse';if(!playing())document.exitPointerLock();return}
    if(mode!=='mouse')return
    mode='cursor';cursor=[0,0]
    // Escape gives the mouse back, and nobody can fight without it.
    if(playing())pause()
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!playing())return
    if(e.pointerType!=='mouse'){finger(e);return}
    if(mode==='touch')mode='cursor'
    if(!captured()){point(e);capture()}
    mouse=e.buttons
    for(const bit of [1,2,4])if(mouse&bit)taps.set('Mouse'+bit,ticks+TAP)
  })
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'){drag(e);return}
    // A second button that goes down while the first is held arrives as a move, so read the whole set.
    if(mouse)mouse=e.buttons
    if(!playing()||!enabled)return
    if(captured())for(const m of e.getCoalescedEvents?.()??[e])sight.turn(-m.movementX*MOUSE/zoom,-m.movementY*MOUSE/zoom)
    else if(e.target===canvas){if(mode==='touch')mode='cursor';point(e)}
  })
  for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{
    if(e.pointerType==='mouse'){if(mouse)mouse=type==='pointercancel'?0:e.buttons}
    else lift(e)
  })
  canvas.addEventListener('wheel',e=>{
    if(!playing())return
    e.preventDefault();zoom=clamp(zoom*exp(clamp(-e.deltaY,-240,240)*.0016),1,MOST)
    if(zoom<1.04)zoom=1
  },{passive:false})

  // ---- Touch ----
  // A finger on the picture drags the view. A tap on a part of the enemy aims there and stays with it.
  function finger(e){
    if(mode!=='touch'){mode='touch';if(sight)sight.offset(0,0,true);show()}
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,far:0})
  }
  function drag(e){
    const f=fingers.get(e.pointerId)
    if(!f||!playing())return
    const dx=e.clientX-f.x,dy=e.clientY-f.y
    f.far+=hypot(dx,dy);f.x=e.clientX;f.y=e.clientY
    if(f.far>8)sight.turn(-dx*TOUCH/zoom,-dy*TOUCH/zoom)
  }
  function lift(e){
    const f=fingers.get(e.pointerId)
    fingers.delete(e.pointerId)
    if(!f||f.far>8||!playing())return
    const tall=tan(lens()),x=e.clientX/innerWidth*2-1,y=1-e.clientY/innerHeight*2
    sight.turn(-atan(x*tall*innerWidth/innerHeight),atan(y*tall))
  }

  // ---- Keyboard ----
  addEventListener('keydown',e=>{
    if(!playing()||e.ctrlKey||e.altKey||e.metaKey)return
    const code=ALIASES[e.code]||e.code
    if(code==='Tab'||code==='KeyT'){e.preventDefault();if(!e.repeat)sight.next();return}
    if(code==='Digit2'){if(!e.repeat)guard=!guard;return}
    if(!HELD.has(code))return
    e.preventDefault()
    if(mode==='touch'){mode='cursor';cursor=[0,0]}
    if(!e.repeat)taps.set(code,ticks+TAP)
    keys.add(code)
  })
  addEventListener('keyup',e=>keys.delete(ALIASES[e.code]||e.code))
  for(const type of ['contextmenu','selectstart'])document.addEventListener(type,e=>{if(playing())e.preventDefault()})
  addEventListener('blur',release)
  document.addEventListener('visibilitychange',release)
  buttons.on('guard',()=>guard=!guard);buttons.on('next',()=>sight?.next())

  return {input,
    get sight(){return playing()||match?.phase==='break'?sight:null},get target(){return playing()?sight.lock:null},
    get zoom(){return zoom},get guard(){return guard},get mode(){return mode},get gun(){return me&&gun()},
    // The camera says how wide the picture is and how broad the mech, which decides where the eye goes.
    frame(ratio,wide){aspect=ratio;if(sight)sight.rig=rig(me.mech,ratio,wide)},
    reset(m){
      match=m;me=m.battle.fighters[m.player]??null;ticks=0;lastArrow=-99;zoom=1;guard=true;slot='primary';again=false;release()
      if(me){face();buttons.build(me)}else sight=null
      if(matchMedia('(pointer:coarse)').matches)mode='touch'
      show()
    },
    enable(on){enabled=on;show()}
  }
}
