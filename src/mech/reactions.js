// How a mech takes punishment: it reels, stumbles, goes down on one knee, falls, gets up again, limps,
// and goes down for good. One layer of the shared animation, see ANIMATION.md. The rules in
// combat/balance.js decide what a hit does, this layer moves the body.
import {Quaternion, Vector3} from 'three'
import {Drive, turned, wrap} from './drive.js'
import {Figure, blank} from './figure.js'
import {Reel} from './reel.js'
import {Fall} from './fall.js'
import {getUp} from './rise.js'
import {stagger, drop} from './stumble.js'
import {mannerOf} from './manner.js'

const {min,max,hypot,exp}=Math,SIDES=['L','R'],UP=new Vector3(0,1,0),NONE=new Quaternion()
const vector=(...v)=>new Vector3(...v),smooth=u=>{u=min(1,max(0,u));return u*u*(3-2*u)}
const DRAG=.045 // metres a tick
const FADE=.28   // seconds in which the walk takes over again
// Where each mech's joints are when it stands still, looking along z.
const rest=new WeakMap()
function standing(mech,figure){
  if(!rest.has(mech)){const {joints}=new Drive(mech);rest.set(mech,figure.read(n=>({at:joints[n].p,turn:joints[n].q})))}
  return rest.get(mech)
}

export const reactions=drive=>new Reactions(drive)

// `act` is what has the body now, or null: {kind,t,motion} for key poses and {kind:'fall'} for the
// falling body. After each comes what `next` says.
export class Reactions{
  constructor(drive){
    this.drive=drive;this.manner=mannerOf(drive.mech)
    this.reel=new Reel(drive,this.manner.reel);this.gone=new Set();this.told=[];this.spot=vector();this.back=new Quaternion()
    this.reset()
  }
  reset(){
    Object.assign(this,{act:null,asked:null,dead:false,lost:{L:0,R:0},worn:0,wear:0,sag:0})
    this.reel.reset();this.gone.clear();this.shape?.outline(this.gone);this.told.length=0
    Object.assign(this.drive,{staggered:0,fallen:0,loose:false,reactions:this})
    this.drive.stagger=ask=>{this.ask({kind:'stagger',...ask})};this.drive.topple=ask=>{this.ask({kind:'topple',...ask})}
  }
  get figure(){return this.shape??=new Figure(this.drive.mech)}
  get fall(){return this.doll??=new Fall(this.drive.mech)}
  get stand(){return standing(this.drive.mech,this.figure)}
  get tempo(){return this.drive.tempo*this.manner.tempo}
  // What the battle says, oldest first. The page or the rules read `told` and empty it.
  tell(type,detail={}){this.told.push({type,...detail})}
  // From the battle: {type:'push',joint,at,dir,power} for every blow, {type:'zone',zone,sheds} for a lost
  // part, and {type:'down'} when the mech is beaten.
  hear(e){
    if(e.type==='push')this.hit(e)
    if(e.type==='zone'){
      const leg=/^leg([LR])$/.exec(e.zone)
      if(leg)this.lost[leg[1]]=1
      if(e.sheds){this.gone.add(e.zone);this.shape?.outline(this.gone)}
    }
    if(e.type==='down'){this.dead=true;this.drive.fallen=this.drive.spared?0:Infinity}
  }
  hit(blow){
    const {act}=this
    if(act?.kind==='fall'){const by=blow.power*this.fall.rag.mass*.9;this.fall.push(blow.joint,blow.at,blow.dir,min(by,60));return}
    this.reel.hit(blow)
  }
  // Only the heaviest wish of a tick counts.
  ask(ask){
    const x=ask.x??0,z=ask.z??0,n=hypot(x,z)
    const ahead=n?null:turned(vector(0,0,1),this.drive.yaw)
    ask={...ask,x:n?x/n:ahead.x,z:n?z/n:ahead.z}
    if(this.dead&&ask.kind!=='topple')return
    if(!this.asked||(ask.power??1)>=(this.asked.power??1))this.asked=ask
  }
  // Beaten: down for good, in its own way, or in the way that the last blow leaves it.
  collapse({x,z,power=1,twist=0}){
    const {drive,manner,act}=this,{death}=manner,speed=hypot(drive.vel.x,drive.vel.z)
    this.dead=true;drive.fallen=Infinity
    if(act?.kind==='fall'){this.fall.final=true;this.fall.lie=0;act.quiet=false;return}
    const style=drive.altitude>.3||power>=2.6?'thrown':act&&act.kind!=='stagger'||this.lost.L||this.lost.R?'crumple':speed>9||power>=1.7?'slam':death.style
    // One that sinks by itself goes forward more often than not, wherever the last shot came from.
    const ahead=turned(vector(0,0,1),drive.yaw),own=style===death.style?death.ahead:0
    this.ask({kind:'topple',x:x+ahead.x*own,z:z+ahead.z*own,power:max(1.6,power),twist,style})
  }
  // Where the joints are now, for a motion that starts here.
  pose0(out=blank()){
    const {drive,figure}=this,{joints,pos,yaw}=drive,turn=new Quaternion().setFromAxisAngle(UP,yaw)
    return figure.read(n=>({at:joints[n].p.clone().applyQuaternion(turn).add(pos),turn:turn.clone().multiply(joints[n].q)}),out)
  }
  begin(ask){
    const {drive,manner,tempo}=this,{x,z}=ask,power=ask.power??1.5,size=drive.mech.height/13.5
    const lame=this.lost.L>=1?'L':this.lost.R>=1?'R':null,grounded=drive.altitude<=.05
    // A shove that is still running carries it on its feet instead of sliding it.
    const slide=vector(drive.push.x,0,drive.push.z).divideScalar(drive.skid??9),far=min(5,max(slide.length(),(.6+.9*max(0,power-1))*size)),slip=vector(drive.vel.x,0,drive.vel.z)
    const common={at:drive.pos.clone().setY(0),yaw:drive.yaw,x,z,far,power,tempo,twist:ask.twist??0}
    const down=!!ask.down||power>=1.9,side=typeof ask.down==='string'?ask.down:lame??manner.knee.down
    if(ask.kind==='topple'&&ask.style==='kneel')return this.play('sink',drop(this.figure,this.pose0(),this.stand,{...common,...manner.sink,stay:true}),{slip,next:()=>this.tumble({...ask,style:'kneel'})})
    if(ask.kind==='topple')return this.tumble(ask)
    if(this.act?.kind==='fall')return
    if(down&&(!grounded||ask.flat))return this.tumble({...ask,style:ask.style??(grounded?'slam':'thrown')})
    if(!grounded)return
    drive.push.set(0,0,0);drive.vel.set(0,0,0);drive.stand.fall()
    if(down)this.play('knee',drop(this.figure,this.pose0(),this.stand,{...common,...manner.knee,down:side}),{slip})
    else this.play('stagger',stagger(this.figure,this.pose0(),this.stand,{...common,...manner.stagger,lame}),{slip})
  }
  play(kind,motion,{next=null,slip=null}={}){
    const {drive}=this
    this.act={kind,motion,t:0,next,slip,marks:0};this.spot.copy(drive.pos);drive.loose=false
    this.tell(kind==='stagger'?'stagger':kind==='rise'?'rise':'fall',{way:motion.way,kind})
    motion.sample(0)
  }
  tumble(ask){
    const {drive}=this,{x,z}=ask
    drive.stand.fall()
    drive.vel.x+=drive.push.x*.5;drive.vel.z+=drive.push.z*.5
    this.fall.start(drive,{x,z,power:ask.power,style:ask.style??'slam',gone:this.gone,final:this.dead,weak:this.lost.L?'L':this.lost.R?'R':ask.weak,stiff:this.manner.fall.stiff})
    drive.vel.set(0,0,0);drive.push.set(0,0,0);drive.altitude=drive.vy=0
    this.act={kind:'fall',t:0};this.spot.copy(drive.pos);drive.loose=true
    this.tell('fall',{way:this.fall.way,kind:'fall',final:this.dead})
  }
  step(dt){
    const {drive,reel}=this
    reel.step(dt)
    if(this.asked){const a=this.asked;this.asked=null;this.begin(a)}
    const {act}=this
    if(!act)return
    act.t+=dt
    // Whatever moved the mech since the last tick, such as a wall or another mech, moves this too.
    // No faster than a body can be dragged. What is left over comes with the next ticks.
    let dx=drive.pos.x-this.spot.x,dz=drive.pos.z-this.spot.z;const {slip}=act,far=hypot(dx,dz),most=DRAG+(slip?slip.length()*dt:0),k=far>most?most/far:1;dx*=k;dz*=k
    if(slip){
      // Its speed carries it on over the floor, until friction or a wall takes it away.
      const into=far>1e-6?-(slip.x*dx+slip.z*dz)/(far*k):0
      if(into>0){slip.x+=dx/(far*k)*into;slip.z+=dz/(far*k)*into}
      if(act.kind!=='fall'&&act.t<act.motion.length-FADE){dx+=slip.x*dt;dz+=slip.z*dt}
      slip.multiplyScalar(exp(-dt*(act.kind==='stagger'?3.6:2.8)))
    }
    drive.vel.set(0,0,0);drive.angular=0;drive.landed.length=0
    if(act.kind==='fall')this.falling(act,dt)
    else this.playing(act,dt,dx,dz)
    this.spot.copy(drive.pos)
  }
  playing(act,dt,dx,dz){
    const {drive,figure}=this,{motion}=act
    motion.origin.x+=dx;motion.origin.z+=dz;if(motion.end){motion.end.at.x+=dx;motion.end.at.z+=dz}
    motion.sample(act.t)
    for(;act.marks<motion.marks.length&&motion.marks[act.marks].t<=act.t;act.marks++){
      const {name,side,on}=motion.marks[act.marks]
      if(name==='plant'){const {p}=figure.world['ankle.'+side];drive.landed.push({id:side,at:vector(p.x,drive.deck,p.z)})}
      else if(name==='knee'||on)this.tell('crash',{part:name==='knee'?'knee.'+side:'hand.'+side,at:figure.world[(name==='knee'?'knee.':'wrist.')+side].p.clone().setY(0).toArray(),speed:4,load:name==='knee'?.4:.2,normal:[0,1,0]})
    }
    // The mech is where its hips are, less what the lean of the body adds.
    const left=motion.length-act.t,u=smooth(act.t/motion.length),{at}=motion.pose.hips,end=motion.end
    drive.pos.x=at.x+(end.at.x-at.x)*u;drive.pos.z=at.z+(end.at.z-at.z)*u
    drive.yaw+=wrap(end.yaw-drive.yaw)*u
    // Beaten, and waiting on its knee for the last shot.
    if(act.next&&left<=0&&drive.spared)return
    if(act.next&&left<=0){const {next}=act;this.act=null;next();return}
    act.w=act.next?1:smooth(left/FADE)
    const open=max(0,left-FADE)
    if(act.kind==='stagger')drive.staggered=open;else drive.fallen=this.dead?Infinity:open
    if(left<=FADE&&!act.next&&!act.set){
      act.set=true
      for(const s of SIDES){const f=motion.pose.foot[s];drive.walker?.plant(s,{at:[f.at.x,f.at.z]})}
      if(act.kind!=='stagger')this.tell('stood')
    }
    if(left<=0){this.act=null;drive.staggered=0;if(!this.dead)drive.fallen=0}
  }
  falling(act,dt){
    const {drive,fall}=this,{rag}=fall
    if(act.quiet)return
    fall.step(dt,{solids:drive.world?.solids??[],limit:drive.world?.arena?.radius})
    for(const {body,at,speed,normal} of rag.strikes){
      const load=min(1,rag.by[body].mass/rag.mass*speed/2)
      if(load>.03)this.tell('crash',{part:body,at,speed,load,normal})
    }
    const {pelvis}=rag.by
    drive.pos.x=pelvis.x;drive.pos.z=pelvis.z
    act.w=1
    if(this.dead){
      drive.fallen=Infinity
      if(fall.rests){act.quiet=true;this.tell('settled')}
      return
    }
    drive.fallen=max(.2,this.manner.rise.seconds*this.tempo+max(0,1.8-act.t))
    if(!fall.rests||act.t<this.manner.rise.wait)return
    this.read(rag);const motion=getUp(this.figure,this.lies,this.stand,{down:this.lost.L>=1?'L':this.lost.R>=1?'R':'R',tempo:this.tempo,...this.manner.rise})
    drive.loose=false
    this.play('rise',motion)
  }
  read(rag){this.lies=this.figure.read(n=>rag.joint(n),this.lies)}
  // Write the body to the rig.
  pose(rig){
    const {act,figure,reel}=this,w=act?.w??(act?1:0)
    if(act&&w>0){
      rig.take('all',w)
      if(act.kind==='fall'){
        const {rag}=this.fall;this.read(rag)
        rig.root(this.lies.hips,1)
        for(const l of rag.links)rig.hold(l.joint,rag.local(l.name),1)
      }else{
        const arms=act.kind!=='stagger'
        rig.root(act.motion.pose.hips,w)
        for(const n of ['chest','neck',...SIDES.flatMap(s=>[...(arms?['shoulder.'+s,'elbow.'+s]:[]),'hip.'+s,'knee.'+s,'ankle.'+s])])rig.hold(n,figure.local(n),w)
      }
      rig.hold('waist',NONE,w);for(const s of SIDES)rig.hang(s,w)
      if(act.kind!=='stagger'){rig.unaim('all',w);rig.bare(w)}
    }
    if(!(act?.kind==='fall'))reel.pose(rig,1-w)
  }
}
