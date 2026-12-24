// A mech that plays a part in a scene. It is moved by the same inputs as in a fight, and by key poses
// on top. Everything it does is seen, heard and felt through the usual events.
import {Vector3, MathUtils} from 'three'
import {TIMESTEP, wrap} from '../mech/drive.js'
import {levels} from '../combat/hands.js'

const UP=new Vector3(0,1,0)
const {clamp}=MathUtils,{hypot,atan2,sin,cos,min,max}=Math
const KESTREL=13.4887

export class Actor{
  constructor({fighter,view,wake,body},match,fx,emit){
    Object.assign(this,{fighter,view,wake,body,match,fx,emit,id:fighter.id,mech:fighter.mech,drive:fighter.drive,
      size:fighter.mech.height/KESTREL,input:{},goal:null,trigger:null,pulled:[],events:[],shown:true,bare:true})
    // Whatever flies for it is back in its place before the camera starts.
    for(const s of fighter.support)s.home?.()
    this.home={at:[this.drive.pos.x,this.drive.pos.z],yaw:this.drive.yaw}
  }
  get at(){return this.drive.pos}
  // Metres for a mech of Kestrel's size, from its place on the floor.
  frame(){return {at:this.drive.pos.clone().setY(this.drive.altitude),yaw:this.drive.yaw,size:this.size}}
  // The same frame, but on the floor and looking in a direction of its own.
  ground(yaw=this.drive.yaw){return ()=>({at:this.drive.pos.clone().setY(0),yaw,size:this.size})}
  // The frame that looks from this mech to another.
  facing(other){return this.ground(this.bearing(other))}
  bearing(other){return atan2(other.at.x-this.at.x,other.at.z-this.at.z)}
  joint(name,out=new Vector3()){return this.drive.locate(name,this.mech.joints[name].at,out)}
  heart(out=new Vector3()){return this.joint('chest',out).lerp(this.joint('neck',new Vector3()),.5)}
  // Put it somewhere at a cut.
  place({at=[this.at.x,this.at.z],yaw=this.drive.yaw,altitude=0,vy=0,deck=0}={}){
    const {drive}=this
    drive.place({at,yaw,altitude,vy,deck})
    this.fighter.touch();this.view.cut?.()
  }
  show(on=true){this.shown=on;this.view.root.visible=on;this.wake.root.visible=on}
  // Walk or run to a point. `then` faces that way when it is there.
  walk(to,{boost=false,pace=1,near=1,yaw=null}={}){this.goal={to:new Vector3(to[0],0,to[1]),boost,pace,near,yaw,done:false};return ()=>!this.goal||this.goal.done}
  stop(){this.goal=null;this.input={}}
  // Aim at a point, at the heart of another mech, or at what a function returns. null lowers the guns.
  aim(target){this.sight=target}
  // A point ahead of it: so many metres away, so high.
  ahead(far,high,yaw=this.drive.yaw){return new Vector3(this.at.x+sin(yaw)*far,high,this.at.z+cos(yaw)*far)}
  // For the last shot: cool, steady and loaded.
  ready(){
    const {fighter}=this
    Object.assign(fighter,{heat:0,overheated:false,stun:0,slows:[]})
    for(const w of Object.values(fighter.weapons))Object.assign(w,{phase:'ready',clock:0,left:0,...w.rig&&{rig:0}})
  }
  // Whether a weapon still works, or any of those on one trigger.
  armed(what){return Object.values(this.fighter.weapons).some(w=>(w.id===what||w.spec.slot===what)&&!w.disabled)}
  // The parts of its wreck where they lie now: a box each, and the way from the world into its frame.
  debris(){
    const {view,body,fighter}=this
    if(fighter.alive)return []
    view.root.updateWorldMatrix(true,true)
    return view.names.filter(n=>!view.hidden.has(n)).map(n=>[body.parts[n].box,view.node(n)]).filter(([box])=>box.max.distanceTo(box.min)>1.2)
      .map(([box,node])=>(node.updateWorldMatrix(true,false),{box,into:node.matrixWorld.clone().invert()}))
  }
  // Pull triggers, each until one of its guns has started.
  pull(...slots){this.pulled=slots;this.events.length=0}
  // Let go of the gun in the hand that changes guns. With `push`, a speed in the frame of the mech, it flies off and falls, else it is just gone.
  disarm(push){
    const {fighter,match:{battle}}=this,at=fighter.hand?.gun&&this.drive.locate(this.mech.hand.joint,this.mech.hand.at).toArray(),gun=battle.disarm(fighter)
    if(gun&&push)this.emit('discard',{who:this.id,weapon:gun.id,at,push:new Vector3(...push).applyAxisAngle(UP,this.drive.yaw).toArray()})
  }
  // The wreck loses the gun that belongs on its right arm.
  strip(){
    this.body.gun()?.hide()
    this.fighter.stowed.add(this.mech.hands.R.home)
  }
  // One part of a change of guns, 'reach', 'lock' or 'wake', as in a fight but on the clock of the scene.
  // `dock` is where the gun is held out: {at,dir,up} in the world. Returns what to wait for.
  grasp(phase,time,dock){
    const {fighter,drive}=this,hand=this.mech.hand?.side,hold=fighter.staged={phase,hand,time,left:time,dock},e={who:this.id,weapon:null,hand,stage:phase,left:time,at:dock.at,rack:null}
    this.emit('swap',e);drive.hear({type:'swap',...e})
    return ()=>!hold.left
  }
  // The levels of the arm for this tick, which the rules would set in a fight.
  reach(){
    const {fighter,drive,mech:{hand}}=this,s=fighter.staged
    if(!hand)return
    if(s){
      const mount=hand.main,{dock}=s
      s.left=max(0,s.left-TIMESTEP)
      levels(drive.cues,s)
      if(s.phase!=='wake')drive.point[mount]=dock.at.map((n,i)=>n+dock.dir[i]*80)
      else delete drive.point[mount]
      if(s.phase==='wake'&&!s.left)fighter.staged=null
    }
    if(!this.bare)drive.cues.bare=0
  }
  // The input of this tick.
  act(){
    const {drive,goal,sight}=this,input={...this.input}
    this.reach()
    if(goal){
      const dx=goal.to.x-drive.pos.x,dz=goal.to.z-drive.pos.z,d=hypot(dx,dz)
      if(d<goal.near)goal.done=true
      const turn=wrap((goal.done?goal.yaw??drive.yaw:atan2(dx,dz))-drive.yaw)
      input.steer=clamp(turn*3,-1,1)
      if(!goal.done){
        // It stops thrusting in time, and walks the rest.
        const {boost,walk,brake=19}=drive.mech.chassis,speed=drive.vel.length()
        input.forward=goal.pace*clamp(1.2-Math.abs(turn)*1.6,0,1)
        input.boost=goal.boost&&Math.abs(turn)<.5&&d>goal.near+min(speed,boost)**2/(2*brake)+walk*.8
      }
    }
    this.pulled=this.pulled.filter(slot=>!this.events.some(e=>(e.type==='fire'||e.type==='charge')&&this.mech.weapons[e.weapon].slot===slot))
    for(const slot of this.pulled)input[slot]=true
    if(sight)input.aim=(sight.heart?sight.heart():typeof sight==='function'?sight():sight).toArray()
    return input
  }
  hear(e){if(e.who===this.id)this.events.push(e)}
  // The first event of this kind since the last call, or nothing.
  heard(type,test=()=>true){
    const i=this.events.findIndex(e=>e.type===type&&test(e))
    return i<0?null:this.events.splice(0,i+1).at(-1)
  }
  // Which corner of the ground it starts from.
  corner(ground){return ground.corners?.findIndex(c=>hypot(c.at[0]-this.home.at[0],c.at[1]-this.home.at[1])<1)}
  // It comes to rest with its whole weight: dust, sound and a shake, as from a jump.
  thud(){this.emit('land',{who:this.id,at:[this.at.x,0,this.at.z]})}
  // A flash, smoke or dust at a point. Kinds: see `burst` in src/arena/effects.js.
  burst(kind,at,options){this.fx.burst(kind,at,options)}
  // Beaten, but still on its feet: shots go on hitting it, and it falls when the scene says so.
  // The glow of the last hit goes out at once: in slow motion a plate that glows looks painted.
  spare(){
    const {glow}=this.body
    this.ready();this.fighter.alive=true;this.drive.spared=true;this.body.hold()
    for(const s of this.fighter.support)if(s.on)s.on=false   // the anti-missile gun must not shoot down the last volley
    for(const [name,level] of glow)glow.set(name,min(level,.012))
  }
  // Down on a knee, where it waits for the end. One that lies there already stays as it is.
  get floored(){return this.drive.loose}
  get grounded(){return this.drive.altitude<=.05}
  kneel(){if(!this.floored)this.drive.topple({x:-sin(this.drive.yaw),z:-cos(this.drive.yaw),power:1,style:'kneel'})}
  // The lights go out.
  fade(){this.body.dim(.12)}
  fall(by){
    const {fighter,drive,body}=this,x=this.at.x-by.at.x,z=this.at.z-by.at.z,d=hypot(x,z)||1
    fighter.alive=false;drive.spared=false
    drive.reactions.collapse({x:x/d,z:z/d,power:3})
    body.fall({at:this.heart(),dir:new Vector3(x/d,0,z/d),power:1.6})
  }
  // Nothing knocks it over, its own guns least of all.
  steady(){this.loose?.();const {drive}=this,was=drive.stagger;drive.stagger=()=>{};this.loose=()=>{drive.stagger=was;this.loose=null}}
  play(clip,options){this.drive.scene.play(clip,options)}
  update(){if(!this.shown)this.wake.root.visible=false}
  leave(){this.loose?.();if(this.fighter.staged){this.fighter.staged=null;delete this.drive.point[this.mech.hand.main]}this.show(true);this.stop();this.sight=this.pulled=null;this.drive.scene.clear()}
}
