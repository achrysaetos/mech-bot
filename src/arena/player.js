// The hands of the person who plays: keyboard, mouse and touch become one input for the battle.
// In the high view the mouse moves the crosshair and two keys turn the picture, see overview.js. From the
// shoulder the mouse turns the view itself, see sight.js.
import {Sight} from './sight.js'
import {Overview} from './overview.js'
import {rig, VIEWS} from './shoulder.js'
import {pad} from './pad.js'
import {TIMESTEP} from '../mech/drive.js'

const {atan,tan,hypot,min,max,abs,sign,exp,PI}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n)),deg=PI/180
export const TRIGGERS={primary:['Mouse1','KeyJ'],secondary:['Mouse2','KeyK'],special:['Mouse4','KeyF','KeyL']}   // Mouse: a bit of event.buttons
export const KEYS={boost:'ShiftLeft',jump:'Space',vent:'KeyR',brace:'KeyC',swap:'KeyG',smoke:'Digit1'}
const ALIASES={ShiftRight:'ShiftLeft'},ARROWS={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}
const HELD=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',...Object.keys(ARROWS),...Object.values(KEYS),...Object.values(TRIGGERS).flat()])
const TAP=10                    // ticks that a short tap counts as held
const MOUSE=.0021,TOUCH=.0052   // radians per pixel
const ARROW=1.1,EDGE=2.2        // rad/s of the arrow keys, and of the view when the free cursor is at the edge
const SPIN=2,SPUN=.12           // rad/s at which Q and E turn the view, and seconds until they are at it
const MOST=3                    // strongest lens
const REACH=[.6,1.25]           // the high view comes closer instead, and goes further away
const GLIDE=1.15                // how far a captured mouse moves the crosshair of the high view, against a free one
const KEPT='mech-bot.view'
const PLAY=new Set(['ready','fight','overtime','bell'])

export function player({canvas,pause,resume}){
  const keys=new Set(),taps=new Map(),fingers=new Map(),buttons=pad({tap:code=>taps.set(code,ticks+TAP)})
  let match=null,me=null,sight=null,enabled=false,resting=false,again=false,taking=false,round=0,ticks=0,mouse=0,guard=true,zoom=1,back=1,apart=1,spin=0,arrow=0,slot='primary',view=kept()
  // How the person points: a captured mouse, a free cursor or a finger.
  let mode='cursor',refused=false,freed=-1e9,cursor=[0,0],aspect=1

  function kept(){try{const v=localStorage.getItem(KEPT);return VIEWS.includes(v)?v:VIEWS[0]}catch{return VIEWS[0]}}
  const high=()=>view==='high'
  function frame(ratio,wide){
    aspect=ratio
    if(!sight)return
    sight.aspect=ratio;sight.rig=rig(me.mech,ratio,wide,view)
    if(high())sight.rig.reach*=apart
  }
  // The other camera, on the same enemy and the same point.
  function look(next=VIEWS[(VIEWS.indexOf(view)+1)%VIEWS.length]){
    view=next;zoom=1
    try{localStorage.setItem(KEPT,view)}catch{}
    if(!sight)return
    const old=sight
    sight=sighted()
    sight.take(old.foe??null,true)
    if(old.foe){const at=old.part?old.goal:old.point;high()?sight.carry(at):Object.assign(sight,sight.face(at))}
    else sight.yaw=old.yaw
    sight.settle();sight.pin();sight.hold=old.hold;sight.swing=old.swing
    // At the edge of the picture a free cursor would turn the low view at once. In a pause nothing else tells the new sight what it sees.
    cursor=[0,0];sight.track(0,gun())
  }
  function sighted(){
    const s=new (high()?Overview:Sight)(match.battle,me,rig(me.mech,aspect,undefined,view))
    s.aspect=aspect
    return s
  }
  const playing=()=>enabled&&!!me?.alive&&PLAY.has(match.phase)&&!document.body.classList.contains('scene')
  // Whether the fight listens to the hands: not while the person has paused it.
  const active=()=>!resting&&playing()
  const captured=()=>document.pointerLockElement===canvas
  function release(){keys.clear();taps.clear();fingers.clear();mouse=0;buttons.release()}
  // Every trigger that is down, also in a scene, when the fight does not listen. The finishing blow waits for one.
  // `fresh` keeps a press that is over before the next tick.
  const pressed=new Set(),fresh=new Set()
  const press=e=>{for(const bit of [1,2,4])pressed[e.buttons&bit?'add':'delete']('Mouse'+bit)}
  function show(){
    const on=active()
    buttons.show(on&&mode==='touch')
    canvas.style.cursor=on&&mode!=='touch'?'none':''
    if(on){if(again){again=false;taking=true;capture().finally(()=>taking=false)}return}
    release()
    // A break needs the mouse for its buttons. The next round takes it back, which a page may do if it let go itself.
    if(captured()){again=match.phase==='break';document.exitPointerLock()}
  }
  const down=code=>keys.has(code)||(taps.get(code)??0)>ticks||code.startsWith('Mouse')&&(mouse&+code.slice(5))>0||buttons.has(code)
  // The gun that the aim is worked out for: the strongest one on the trigger that was pulled last.
  function gun(){
    const kit=Object.values(me.weapons).filter(w=>!w.disabled&&w.held!==false&&['shell','beam','missile'].includes(w.spec.kind))
    const of=s=>kit.filter(w=>w.spec.slot===s).sort((a,b)=>b.spec.damage*b.spec.burst-a.spec.damage*a.spec.burst)[0]
    return of(slot)??of('primary')??of('secondary')??of('special')??null
  }

  function input(){
    ticks++;show();apart+=(back-apart)*(1-exp(-TIMESTEP*12))
    if(me?.alive&&match.round!==round){round=match.round;sight.begin()}
    if(!playing())return {}
    const {stick}=buttons,pull={}
    for(const s in TRIGGERS){pull[s]=TRIGGERS[s].some(down);if(pull[s])slot=s}
    let left=0,up=0
    for(const code in ARROWS)if(down(code)){left+=ARROWS[code][0];up+=ARROWS[code][1]}
    arrow=left||up?min(1,arrow+TIMESTEP*3):0
    if(arrow)high()?sight.move(-left*arrow*TIMESTEP*.45,up*arrow*TIMESTEP*.45):sight.turn(left*ARROW*arrow*TIMESTEP/zoom,up*ARROW*arrow*TIMESTEP*.7/zoom)
    spin+=((down('KeyQ')-down('KeyE'))*SPIN-spin)*(1-exp(-TIMESTEP*3/SPUN))
    if(abs(spin)>.02)sight.turn(spin*TIMESTEP,0)
    if(high()){
      // Two thumbs that drive and fire cannot turn the view as well.
      if(mode==='touch'&&!fingers.size&&abs(spin)<.05)sight.tend(TIMESTEP)
    }else if(mode==='cursor'){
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
    if(ticks%4===0)buttons.draw(me,{offer:match.phase!=='bell'&&!!match.battle.offer?.(me)||!!me.swap,many:sight.foes.length>1})
    return state
  }
  let lastArrow=-99

  // ---- Mouse ----
  function lens(){return atan(tan(sight.rig.fov*deg/2)/zoom)}
  // The place of a pointer on the picture, as sight.angles() takes it.
  function reach(e){
    aspect=innerWidth/innerHeight
    const tall=tan(lens())
    return [(e.clientX/innerWidth*2-1)*tall*aspect,(1-e.clientY/innerHeight*2)*tall]
  }
  function point(e){
    cursor=[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2]
    if(sight)sight.cursor(...reach(e))
  }
  function glide(x,y){const k=tan(lens())*2/innerHeight*GLIDE;sight.move(x*k,-y*k)}
  async function capture(){
    if(refused||captured())return
    // Some systems only offer the accelerated mouse.
    for(const wish of [{unadjustedMovement:true},undefined])try{await canvas.requestPointerLock(wish);return}
    catch(e){
      if(e.name==='NotSupportedError'&&wish)continue
      // A page inside another one may never be allowed it. Right after Escape every page has to wait a little.
      refused=e.name==='NotSupportedError'||e.name==='SecurityError'&&performance.now()-freed>2000
      return
    }
  }
  document.addEventListener('pointerlockchange',()=>{
    if(captured()){mode='mouse';if(!active())document.exitPointerLock();return}
    freed=performance.now()
    if(mode!=='mouse')return
    mode='cursor';cursor=[0,0]
    // Escape gives the mouse back, and nobody can fight without it.
    if(active())pause()
  })
  canvas.addEventListener('pointerdown',e=>{
    press(e);for(const bit of [1,2,4])if(e.buttons&bit)fresh.add('Mouse'+bit)
    if(resting&&playing()&&e.pointerType==='mouse')resume()
    if(!active())return
    if(e.pointerType!=='mouse'){finger(e);return}
    if(mode==='touch')mode='cursor'
    if(!captured()){point(e);capture()}
    mouse=e.buttons
    for(const bit of [1,2,4])if(mouse&bit)taps.set('Mouse'+bit,ticks+TAP)
  })
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'){drag(e);return}
    // A second button that goes down while the first is held arrives as a move, so read the whole set.
    press(e)
    if(mouse)mouse=e.buttons
    if(!active())return
    if(captured())for(const m of e.getCoalescedEvents?.()??[e])high()?glide(m.movementX,m.movementY):sight.turn(-m.movementX*MOUSE/zoom,-m.movementY*MOUSE/zoom)
    // The browser also reports a move when something else goes away above the picture, as the screen of the break does.
    else if(e.target===canvas&&!taking&&(e.movementX||e.movementY)){if(mode==='touch')mode='cursor';point(e)}
  })
  for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{
    press(e)
    if(e.pointerType==='mouse'){if(mouse)mouse=type==='pointercancel'?0:e.buttons}
    else lift(e)
  })
  canvas.addEventListener('wheel',e=>{
    if(!active())return
    e.preventDefault()
    const k=exp(clamp(-e.deltaY,-240,240)*.0016)
    if(high()){back=clamp(back/k,...REACH);return}
    zoom=clamp(zoom*k,1,MOST)
    if(zoom<1.04)zoom=1
    if(mode==='cursor')point(e)
  },{passive:false})

  // ---- Touch ----
  // A finger on the picture drags the view. A tap on a part of the enemy aims there and stays with it.
  function finger(e){
    if(mode!=='touch'){mode='touch';if(sight)sight.offset(0,0,true);show()}
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,far:0})
  }
  function drag(e){
    const f=fingers.get(e.pointerId)
    if(!f||!active())return
    const dx=e.clientX-f.x,dy=e.clientY-f.y
    f.far+=hypot(dx,dy);f.x=e.clientX;f.y=e.clientY
    if(f.far>8)sight.turn(-dx*TOUCH/zoom,-dy*TOUCH/zoom)
  }
  function lift(e){
    const f=fingers.get(e.pointerId)
    fingers.delete(e.pointerId)
    if(e.type==='pointerup'&&f&&f.far<=8&&active())sight.tap(...reach(e))
  }

  // ---- Keyboard ----
  addEventListener('keydown',e=>{
    pressed.add(e.code);if(!e.repeat)fresh.add(e.code)
    if(!active()||e.ctrlKey||e.altKey||e.metaKey)return
    const code=ALIASES[e.code]||e.code
    if(code==='Tab'||code==='KeyT'){e.preventDefault();if(!e.repeat)sight.next();return}
    if(code==='KeyV'){if(!e.repeat)look();return}
    if(code==='Digit2'){if(!e.repeat)guard=!guard;return}
    if(!HELD.has(code))return
    e.preventDefault()
    if(mode==='touch'){mode='cursor';cursor=[0,0]}
    if(!e.repeat)taps.set(code,ticks+TAP)
    keys.add(code)
  })
  addEventListener('keyup',e=>{keys.delete(ALIASES[e.code]||e.code);pressed.delete(e.code)})
  document.addEventListener('selectstart',e=>{if(active())e.preventDefault()})
  // The right button may also be the trigger of the finishing blow.
  document.addEventListener('contextmenu',e=>{if(enabled&&me)e.preventDefault()})
  addEventListener('blur',()=>{pressed.clear();fresh.clear();release()})
  document.addEventListener('visibilitychange',release)
  buttons.on('guard',()=>guard=!guard);buttons.on('next',()=>sight?.next())

  return {input,
    trigger(){
      const pull=Object.fromEntries(Object.entries(TRIGGERS).map(([slot,codes])=>[slot,codes.some(code=>pressed.has(code)||fresh.has(code))]))
      fresh.clear();return pull
    },
    get sight(){return playing()||match?.phase==='break'?sight:null},get target(){return playing()?sight.lock:null},
    get zoom(){return zoom},get guard(){return guard},get mode(){return mode},get gun(){return me&&gun()},get view(){return view},look,
    // The camera says how wide the picture is and how broad the mech, which decides where the eye goes.
    frame,
    reset(m){
      match=m;me=m.battle.fighters[m.player]??null;ticks=round=0;lastArrow=-99;zoom=1;spin=0;guard=true;slot='primary';again=false;pressed.clear();fresh.clear();release()
      aspect=innerWidth/innerHeight;sight=me&&sighted()
      if(me){sight.begin();round=match.round;buttons.build(me)}
      if(matchMedia('(pointer:coarse)').matches)mode='touch'
      show()
    },
    enable(on){enabled=on;resting=false;show()},
    // The person has paused the fight, or goes on with it.
    rest(on){resting=on;fresh.clear();show()},
    // Something stands over the picture that needs the mouse.
    free(){if(captured())document.exitPointerLock()}
  }
}
