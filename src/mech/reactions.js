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
import {poiseOf} from './poise.js'
import {Spring} from './spring.js'

const {min,max,hypot,exp}=Math,SIDES=['L','R'],UP=new Vector3(0,1,0),NONE=new Quaternion(),coil=new Quaternion(),under=new Quaternion()
const vector=(...v)=>new Vector3(...v),smooth=u=>{u=min(1,max(0,u));return u*u*(3-2*u)}
const round=n=>Math.round(n*1e3)/1e3
const DRAG=.045 // metres a tick
const LET_GO=.25 // seconds in which the arms and the waist leave the pose that a stumble broke off
const FADE=.28   // seconds in which the walk takes over again
const RAISE=.8   // seconds in which the chest and the arms go back to the target, while the legs still stand up
const SCRAPE=.5  // metres that a dragged foot goes from one mark on the floor to the next
const LOWER=['hips','head','legL','legR'],UPPER=['torso','armL','armR']
// Where each mech's joints are when it stands still, looking along z.
const rest=new WeakMap()
function standing(mech,figure){
  if(!rest.has(mech)){const {joints}=new Drive(mech);rest.set(mech,figure.read(n=>({at:joints[n].p,turn:joints[n].q})))}
  return rest.get(mech)
}

// Only for the skeleton that biped() makes.
const ARMS=SIDES.flatMap(s=>['shoulder.'+s,'elbow.'+s,'wrist.'+s])
const BODY=['waist','chest','neck',...SIDES.flatMap(s=>['shoulder.','elbow.','wrist.','hip.','knee.','ankle.'].map(n=>n+s))]
export const reactions=drive=>BODY.every(n=>drive.rig.has(n))?new Reactions(drive):{}

// `act` is what has the body now, or null: {kind,t,motion} for key poses and {kind:'fall'} for the
// falling body. After each comes what `next` says.
export class Reactions{
  constructor(drive){
    this.drive=drive;this.poise=poiseOf(drive.mech)
    this.reel=new Reel(drive,this.poise.reel);this.gone=new Set();this.told=[];this.spot=vector();
    // What a limp does to the body: how far it is on the bad leg, to the left and to the right.
    this.bad=SIDES.map(()=>new Spring({hz:1.9/drive.tempo,damp:.5}))
    this.toes=SIDES.map(()=>({on:false,at:vector()}))
    this.reset()
  }
  reset(){
    Object.assign(this,{act:null,asked:null,dead:false,lost:{L:0,R:0},worn:0,wear:0})
    for(const b of this.bad)b.reset()
    for(const t of this.toes)t.on=false
    this.reel.reset();this.gone.clear();this.shape?.outline(this.gone);this.told.length=0
    Object.assign(this.drive,{staggered:0,fallen:0,loose:false,reactions:this})
    this.drive.stagger=ask=>{this.ask({kind:'stagger',...ask})};this.drive.topple=ask=>{this.ask({kind:'topple',...ask})}
  }
  // A cut in the picture: whatever it was in the middle of is over.
  settle(){
    this.act=this.asked=null;this.reel.reset()
    for(const t of this.toes)t.on=false
    Object.assign(this.drive,{staggered:0,fallen:this.dead&&!this.drive.spared?Infinity:0,loose:false})
  }
  get figure(){return this.shape??=new Figure(this.drive.mech)}
  get fall(){return this.doll??=new Fall(this.drive.mech)}
  get stand(){return standing(this.drive.mech,this.figure)}
  get tempo(){return this.drive.tempo*this.poise.tempo}
  // Whether a fall has the guns all to itself.
  get holds(){const {act}=this;return !!act&&act.kind!=='stagger'&&!(act.upper<1)}
  // Whether a dead leg scrapes over the floor just now.
  get dragging(){return this.toes.some(t=>t.on)}
  // What the battle says, oldest first. The page or the rules read `told` and empty it.
  tell(type,detail={}){this.told.push({type,...detail})}
  thud({at,speed,load,normal,...rest}){this.tell('thud',{...rest,at:at.map(round),speed:round(speed),load:round(load),normal:normal.map(round)})}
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
    const {drive,poise,act}=this,{death}=poise,speed=hypot(drive.vel.x,drive.vel.z)
    this.dead=true;drive.fallen=Infinity
    if(act?.kind==='fall'){this.fall.final=true;this.fall.lie=0;act.quiet=false;return}
    const style=drive.altitude>.3||power>=2.6?'thrown':act&&act.kind!=='stagger'||this.lost.L||this.lost.R?'crumple':speed>9||power>=1.7?'slam':death.style
    // One that sinks by itself goes forward more often than not, wherever the last shot came from.
    const ahead=turned(vector(0,0,1),drive.yaw),own=style===death.style?1:0,left=turned(vector(1,0,0),drive.yaw),aside=own*death.aside
    this.ask({kind:'topple',x:x+ahead.x*own*death.ahead+left.x*aside,z:z+ahead.z*own*death.ahead+left.z*aside,power:max(1.6,power),twist,style})
  }
  // Where the joints are now, for a motion that starts here.
  pose0(out=blank()){
    const {drive,figure}=this,{joints,pos,yaw}=drive,turn=new Quaternion().setFromAxisAngle(UP,yaw)
    return figure.read(n=>({at:joints[n].p.clone().applyQuaternion(turn).add(pos),turn:turn.clone().multiply(joints[n].q)}),out)
  }
  begin(ask){
    const {drive,poise,tempo}=this,{x,z}=ask,power=ask.power??1.5,size=drive.mech.height/13.5
    const lame=this.lost.L>=1?'L':this.lost.R>=1?'R':null,grounded=drive.altitude<=.05
    // A shove that is still running carries it on its feet instead of sliding it.
    const slide=vector(drive.push.x,0,drive.push.z).divideScalar(drive.skid??9),far=min(5,max(slide.length(),(.6+.9*max(0,power-1))*size)),slip=vector(drive.vel.x,0,drive.vel.z)
    const common={at:drive.pos.clone().setY(0),yaw:drive.yaw,x,z,far,power,tempo,twist:ask.twist??0}
    const down=!!ask.down||power>=1.75
    if(ask.kind==='topple'&&ask.style==='kneel')return this.play('sink',drop(this.figure,this.pose0(),this.stand,{...common,...poise.sink,stay:true}),{slip,rest:poise.sink.rest,next:()=>this.tumble({...ask,style:'kneel'})})
    if(ask.kind==='topple')return this.tumble(ask)
    if(this.act?.kind==='fall')return
    if(down&&(!grounded||ask.flat))return this.tumble({...ask,style:ask.style??(grounded?'slam':'thrown')})
    if(!grounded)return
    drive.push.set(0,0,0);drive.vel.set(0,0,0);drive.stand.fall()
    if(down)this.play('knee',drop(this.figure,this.pose0(),this.stand,{...common,...poise.knee,...lame&&{down:lame},...typeof ask.down==='string'&&{down:ask.down}}),{slip})
    else this.play('stagger',stagger(this.figure,this.pose0(),this.stand,{...common,...poise.stagger,lame}),{slip,push:[x,0,z],power})
  }
  play(kind,motion,{next=null,slip=null,rest=false,push=null,power=1}={}){
    const {drive}=this
    this.act={kind,motion,t:0,next,slip,rest,marks:0};this.spot.copy(drive.pos);drive.loose=false
    const own=n=>drive.joints[drive.mech.joints[n].parent].q.clone().invert().multiply(drive.joints[n].q)
    this.act.waist=own('waist');if(kind==='stagger')this.act.arms=ARMS.map(own)
    if(kind==='stagger')this.tell('stagger',{dir:push.map(round),power:round(power)})
    else if(kind==='rise')this.tell('rise',{seconds:round(motion.length)})
    else this.tell('fall',{way:motion.way,kind:'knee',final:this.dead})
    motion.sample(0)
  }
  tumble(ask){
    const {drive}=this,{x,z}=ask
    drive.stand.fall()
    drive.vel.x+=drive.push.x*.5;drive.vel.z+=drive.push.z*.5
    this.fall.start(drive,{x,z,power:ask.power,style:ask.style??'slam',gone:this.gone,final:this.dead,weak:this.lost.L?'L':this.lost.R?'R':ask.weak,stiff:this.poise.fall.stiff})
    drive.vel.set(0,0,0);drive.push.set(0,0,0);drive.altitude=drive.vy=0
    this.act={kind:'fall',t:0};this.spot.copy(drive.pos);drive.loose=true
    this.tell('fall',{way:this.fall.way,kind:'flat',final:this.dead})
  }
  step(dt){
    const {drive,reel}=this
    reel.step(dt)
    this.wear+=(this.worn-this.wear)*(1-exp(-dt*1.2))
    SIDES.forEach((s,i)=>this.bad[i].step((drive.lame[s]||0)*smooth(((drive.walker?.leg(s).load??.5)-.3)/.6)*min(1,drive.move*1.6),dt))
    this.drag()
    if(this.asked){const a=this.asked;this.asked=null;this.begin(a)}
    const {act}=this
    if(!act)return
    if(act.quiet){drive.vel.set(0,0,0);return}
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
  // A dead leg is pulled along, and its toes scrape over the floor.
  drag(){
    const {drive,toes}=this,{walker}=drive,step=!this.act&&drive.altitude<=0&&walker?.active,moving=step&&walker.legs[step.id].id
    SIDES.forEach((s,i)=>{
      const toe=toes[i],on=moving===s&&drive.lame[s]>.5
      if(on||toe.on){
        const {x,z}=walker.leg(s).sole,far=hypot(x-toe.at.x,z-toe.at.z)
        if(toe.on&&far>(on?SCRAPE:.1))this.tell('scrape',{leg:s,at:[x,drive.deck,z].map(round),from:[toe.at.x,drive.deck,toe.at.z].map(round)})
        if(!toe.on||far>SCRAPE)toe.at.set(x,0,z)
      }
      toe.on=on
    })
  }
  playing(act,dt,dx,dz){
    const {drive,figure}=this,{motion}=act
    motion.origin.x+=dx;motion.origin.z+=dz;if(motion.end){motion.end.at.x+=dx;motion.end.at.z+=dz}
    motion.sample(act.t)
    if(motion.burst&&act.t>motion.burst[0]&&act.t<motion.burst[1])drive.jet=1
    for(;act.marks<motion.marks.length&&motion.marks[act.marks].t<=act.t;act.marks++){
      const {name,side}=motion.marks[act.marks]
      if(name==='plant'){const {p}=figure.world['ankle.'+side];drive.landed.push({id:side,at:vector(p.x,drive.deck,p.z)})}
      else{
        const [joint,speed,load]=name==='knee'?['knee.'+side,4,.4]:name==='hand'?['wrist.'+side,5,.2]:['chest',3,.5]
        this.thud({part:name==='knee'?'shin.'+side:name==='hand'?'fore.'+side:'chest',at:figure.world[joint].p.clone().setY(drive.deck).toArray(),speed,load,normal:[0,1,0]})
      }
    }
    // The mech is where its hips are, less what the lean of the body adds.
    const left=motion.length-act.t,u=smooth(act.t/motion.length),{at}=motion.pose.hips,end=motion.end
    drive.pos.x=at.x+(end.at.x-at.x)*u;drive.pos.z=at.z+(end.at.z-at.z)*u
    drive.yaw+=wrap(end.yaw-drive.yaw)*u
    // Spared for a finishing blow, it stays on its knees until that comes.
    if(act.next&&left<=0&&drive.spared){act.w=1;return}
    if(act.next&&left<=0){
      // Some stay on their knees for good.
      if(act.rest){act.w=1;act.quiet=true;this.tell('settled');return}
      const {next}=act;this.act=null;next();return
    }
    act.w=act.next?1:smooth(left/FADE)
    act.upper=act.next?1:smooth(left/min(RAISE,motion.length/4))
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
    fall.step(dt,{solids:drive.world?.solids??[],limit:drive.world?.arena?.radius})
    for(const {body,at,speed,normal} of rag.strikes){
      const load=min(1,rag.by[body].mass/rag.mass*speed/2)
      if(load>.03)this.thud({part:body,at,speed,load,normal})
    }
    const {pelvis}=rag.by
    drive.pos.x=pelvis.x;drive.pos.z=pelvis.z
    act.w=1
    if(this.dead){
      drive.fallen=Infinity
      if(fall.rests){act.quiet=true;this.tell('settled')}
      return
    }
    drive.fallen=max(.2,this.poise.rise.seconds*this.tempo+max(0,1.8-act.t))
    if(!fall.rests||act.t<this.poise.rise.wait)return
    this.read(rag);const motion=getUp(this.figure,this.lies,this.stand,{tempo:this.tempo,...this.poise.rise,...this.lost.L?{down:'L'}:this.lost.R?{down:'R'}:{},...this.lost.L||this.lost.R?{style:'knee'}:{}})
    drive.loose=false
    this.play('rise',motion)
  }
  read(rag){this.lies=this.figure.read(n=>rag.joint(n),this.lies)}
  // The arms go out against a stumble. Where the guns point suffers for it.
  balance(rig,{t,motion},w){
    const {arms}=this.poise.stagger,u=t/motion.length,k=min(1,arms*smooth(t/.24)*(1-u)**1.3*1.5)*w,flap=Math.sin(t*9/this.tempo)
    rig.unaim(['shoulder.L','elbow.L','shoulder.R','elbow.R'],.75*k)
    for(const s of SIDES){
      const out=s==='L'?1:-1
      rig.turn('shoulder.'+s,(-.3+.22*flap*out)*k,0,out*(.55+.18*flap)*k);rig.turn('elbow.'+s,-.35*k,0,0)
    }
  }
  // Near its end it hangs over, breathes hard and leans to where an arm is gone.
  hurt(rig,w){
    const worn=smooth((this.wear-.45)/.5)*this.poise.hurt*w*(this.dead?0:1),{drive}=this,size=drive.mech.height/13.5
    if(worn>.001){
      const heave=rig.noise(41,.35/this.tempo)
      rig.move('base',0,-.22*size*worn+.03*size*heave*worn,0)
      rig.turn('chest',(.13+.02*heave)*worn,0,0);rig.turn('neck',(.1+.03*rig.noise(42,.5))*worn,0,.05*rig.noise(43,.23)*worn)
    }
    // It falls onto a bad leg, and heaves itself over the good one.
    const [l,r]=this.bad.map(b=>b.at),sum=l+r,lean=l-r
    if(Math.abs(sum)>.001){
      rig.move('base',0,-.62*size*sum*w,0);rig.turn('base',.1*sum*w,0,-.17*lean*w)
      rig.turn('chest',.09*sum*w,.08*lean*w,.05*lean*w);rig.turn('neck',-.12*sum*w,-.05*lean*w,.1*lean*w)
      // A shield over the bad leg comes up, or it would strike the floor at every step.
      const s=this.poise.shield
      if(s){const up=-.18*(s==='L'?l:r)*(1+worn)*w;rig.turn('shoulder.'+s,up,0,0);rig.turn('elbow.'+s,up,0,0)}
      rig.floor()
    }
    const tilt=(this.gone.has('armL')?-1:0)+(this.gone.has('armR')?1:0)
    if(tilt){rig.turn('chest',0,0,-.07*tilt*w);rig.turn('neck',0,0,.05*tilt*w)}
  }
  // Write the body to the rig.
  pose(rig){
    const {act,figure,reel}=this,w=act?.w??(act?1:0),upper=act&&act.kind!=='stagger'?act.upper??1:w
    if(act&&w>0){
      // The figure has its hips and waist in one piece, so a waist that was turned comes back first.
      coil.identity();if(act.waist&&act.t<LET_GO)coil.copy(act.waist).slerp(NONE,smooth(act.t/LET_GO))
      rig.take(LOWER,w);rig.take(UPPER,upper);rig.free(w)
      if(act.kind==='fall'){
        const {rag}=this.fall;this.read(rag)
        rig.root(this.lies.hips,1)
        for(const l of rag.links)rig.hold(l.joint,rag.local(l.name),1)
      }else{
        const {at,turn}=act.motion.pose.hips
        rig.root({at,turn:under.copy(coil).invert().premultiply(turn)},w)
        rig.hold('chest',figure.local('chest').premultiply(coil),upper)
        for(const n of ['neck',...SIDES.flatMap(s=>['hip.'+s,'knee.'+s,'ankle.'+s])])rig.hold(n,figure.local(n),w)
        if(act.kind!=='stagger')for(const n of SIDES.flatMap(s=>['shoulder.'+s,'elbow.'+s]))rig.hold(n,figure.local(n),upper)
      }
      rig.hold('waist',coil,w);for(const s of SIDES)rig.hang(s,w)
      if(act.kind!=='stagger'){rig.unaim(LOWER,w);rig.unaim(UPPER,upper);rig.bare(w)}
      // A stumble tears the hands away from a gun or a knee, but not in one tick.
      else if(act.t<LET_GO)ARMS.forEach((n,i)=>rig.hold(n,act.arms[i],w*(1-smooth(act.t/LET_GO))))
    }
    if(act?.kind==='stagger')this.balance(rig,act,w)
    if(w<1)this.hurt(rig,1-w)
    if(!(act?.kind==='fall'))reel.pose(rig,1-w)
  }
}
