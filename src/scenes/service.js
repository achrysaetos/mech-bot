// The break between two rounds, seen: both mechs power down in their corners, lift trucks drive in, people run
// hoses to the legs, and the crew does the job that match.crew says, on the very part it is done on. All of it is
// picture. The match stands still in the meantime and never hears of it: the pose is on a stand-in, and the screen
// of the break (src/arena/breakroom.js) lies on top.
import {Box3, Color, Group, Matrix4, Quaternion, Vector3} from 'three'
import {Drive, TIMESTEP} from '../mech/drive.js'
import {boxOf} from '../mech/support.js'
import {clip} from '../mech/clip.js'
import {BREAK, gone} from '../arena/crew.js'
import {lens} from './lens.js'
import {material} from './crew/drawing.js'
import {machines, Truck, ease} from './crew/machines.js'
import {people, Person} from './crew/people.js'

const {min,max,sin,cos,abs,hypot,exp,random}=Math
const LEAVE=3.6,WAKE=1.9        // seconds before the round when the crew clears off, and when the mech wakes up
const UP=new Vector3(0,1,0),V=(...n)=>new Vector3(...n),between=(a,b)=>a+random()*(b-a)

// It lets itself down on its rams, in two steps, and hangs its head. A long gun is held higher by `up`.
const down=up=>({base:{move:[0,-.62,-.06],turn:[.06,0,0]},chest:[.13,0,0],neck:[.3,.05,0],hand:{L:{at:[3.9,4.7,1.1]},R:{at:[-3.9,4.6+up,1.2]}}}),DOWN=1.7
const rest=up=>clip({keys:[{t:0},
  {t:.55,ease:'in',base:{move:[0,-.4,-.03],turn:[.02,0,0]},chest:[.04,0,0],neck:[.12,.05,0],hand:{L:{at:[3.9,5.2,1.2]},R:{at:[-3.9,5.1+up,1.3]}}},
  {t:.75,ease:'out',base:{move:[0,-.34,-.03],turn:[.02,0,0]},chest:[.05,0,0],neck:[.14,.05,0],hand:{L:{at:[3.9,5.2,1.2]},R:{at:[-3.9,5.1+up,1.3]}}},
  {t:DOWN,ease:'soft',...down(up)},{t:60,ease:'hold',...down(up)}]})
// Power comes back: the head first, then the whole back, a shrug that seats the armour, and it stands.
const rise=up=>clip({keys:[{t:0,...down(up)},
  {t:.34,ease:'soft',...down(up),neck:[-.16,.12,0],chest:[.1,0,0]},
  {t:.62,ease:'hold',...down(up),neck:[-.16,-.14,0],chest:[.1,0,0]},
  {t:1.15,ease:'out',base:{move:[0,.12,0],turn:[-.03,0,0]},chest:[-.12,0,0],neck:[-.06,0,0],hand:{L:{at:[4.3,6.1,.9]},R:{at:[-4.3,6+up*.5,1]}}},
  {t:1.7,ease:'soft'}]})

class Corner{
  constructor(who,stage){
    this.who=who;this.stage=stage;this.matrix=new Matrix4();this.box=new Box3()
    this.trucks=[1,-1].map(s=>new Truck([[0,0,0],[1,0,0]]))
    // In the frame of the corner: +z is where the mech looks, +x its left.
    this.marshal=new Person(0,{at:[2.4,13.5],yaw:Math.PI,tool:'wands',hat:1})
    this.chief=new Person(1,{at:[12.5,-12],tool:'slate',hat:0})
    this.hands=[new Person(2,{at:[10.8,-15],tool:null,hat:2}),new Person(3,{at:[-11.4,-15.5],tool:'spanner',hat:3})]
    this.techs=[new Person(4,{at:[0,1],tool:'torch',mask:true,hat:4}),new Person(6,{at:[0,1],tool:'torch',mask:true,hat:2})]
    this.crew=[this.marshal,this.chief,...this.hands]
  }
  reset({fighter,view,body},{at,yaw}){
    const {drive,mech}=fighter
    Object.assign(this,{fighter,view,body,at:V(at[0],0,at[1]),yaw,s:mech.height/13.4887,t:0,job:null,work:null,rate:0,leaving:false,awake:false,plugged:0,hiss:0,sent:new Set(),lit:1})
    this.stand??=new Drive(mech)
    this.stand.hold=drive.hold;this.stand.limit=drive.limit
    this.up=this.clear()
    this.matrix.compose(this.at,new Quaternion().setFromAxisAngle(UP,yaw),V(1,1,1))
    const put=(x,z,a)=>{const p=V(x,0,z).applyMatrix4(this.matrix);return [p.x,p.z,yaw+a]},{s}=this
    this.trucks.forEach((t,i)=>{const side=i?-1:1;t.path=[put(side*(12.6+i),-19-i*2.5,side*.1),put(side*(3.7*s+3.5),-3.6,0)];t.head=undefined;t.reset()})
    for(const p of [...this.crew,...this.techs])p.reset()
    this.marshal.do('beckon');this.marshal.mix=1
    this.chief.send([5.6*s,9.2],'chief',-2.6).running()
    this.hands[0].send([3.3*s,1.5],'kneel',-1.9).running();this.hands[1].send([-3.4*s,.9],'kneel',1.7).running()
    for(const t of this.techs)t.do('stand')
    this.fresh();this.stand.scene.play(rest(this.up),{fade:.1})
    // The body follows the stand-in, with all that hangs on it.
    this.posed();body.stand=this.stand
  }
  fresh(){const {stand,at,yaw}=this;stand.reset({at:[at.x,at.z],yaw});stand.stand.regain?.(this.fighter.gone)}
  // How much higher the right hand has to hang for its gun to stay off the floor.
  clear(){
    const {hand}=this.fighter,gun=this.body.zones[hand?.gun?.id??hand?.home]?.parts.map(p=>p.name)??[]
    let up=0
    for(;gun.length&&up<1.5;up+=.1){
      this.fresh();this.stand.scene.play(rest(up),{fade:0,at:DOWN});this.stand.step({});this.posed()
      if(this.bounds(gun).min.y>.15)break
    }
    return up
  }
  // Solve the joints of the stand-in, and put every part in its place.
  posed(){this.stand.pose();this.view.apply(this.stand);this.body.hang()}
  // How high its hips are.
  get level(){const {root,joints}=this.fighter.mech;return this.stand.locate(root,joints[root].at).y}
  local(x,y,z,out=V()){return out.set(x,y,z).applyMatrix4(this.matrix)}
  // The box around some parts, in the frame of the mech, as they are posed now.
  bounds(names,out=this.box){
    const {view,body}=this,p=V();out.makeEmpty()
    for(const n of names){
      const {box}=body.parts[n]??{},node=view.node(n)
      if(box)for(let i=0;i<8;i++)out.expandByPoint(p.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).applyQuaternion(node.quaternion).add(node.position))
    }
    return out
  }
  world(p){return p.applyAxisAngle(UP,this.yaw).add(this.at)}
  // Where a basket has to be to reach these parts, and where the hands of the one in it are. It comes from the side
  // where the least of the mech is in its way.
  mount(names,side){
    const {view,body}=this,size=b=>{const {x,y,z}=b.getSize(V());return x*y*z},own=names.map(n=>this.bounds([n],new Box3())).filter(b=>!b.isEmpty())
    // The work is on the biggest of them that is not at the feet.
    const worth=b=>size(b)*(b.min.y+b.max.y>5?1:.15),b=own.reduce((a,b)=>worth(b)>worth(a)?b:a),c=b.getCenter(V()),h=b.getSize(V()).multiplyScalar(.5)
    const others=view.names.filter(n=>body.parts[n]&&!names.includes(n)&&!view.hidden.has(n)&&!view.loose.has(n)).map(n=>this.bounds([n],new Box3())).filter(o=>!o.isEmpty())
    const from=turn=>{
      const d=V(side*max(.45,abs(c.x)),0,c.z*.8).normalize().applyAxisAngle(UP,turn),reach=min(abs(d.x)<1e-3?9:h.x/abs(d.x),abs(d.z)<1e-3?9:h.z/abs(d.z)),spot=c.clone().addScaledVector(d,reach),at=spot.clone().addScaledVector(d,1.98)
      at.y=max(1.7,c.y-1)
      const room=new Box3(V(at.x-1,at.y-.5,at.z-1),V(at.x+1,at.y+2,at.z+1)),hit=others.reduce((sum,o)=>{const x=o.clone().intersect(room);return x.isEmpty()?sum:sum+size(x)},0)
      // The boom cannot be shorter than it is, and it does not go through the mech.
      const foot=V(side*(3.7*this.s+3.5),2.45,-4.7),short=max(0,7-hypot(at.x-foot.x,at.z-foot.z)),p=V()
      let through=0
      for(let i=1;i<16;i++){p.lerpVectors(foot,at,i/16);if(others.some(o=>o.containsPoint(p))||own.some(o=>o.containsPoint(p)))through++}
      return {d,spot,at,cost:hit+.25*abs(turn)+short+.4*through}
    }
    const {d,spot,at}=[0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4].map(from).reduce((a,b)=>b.cost<a.cost?b:a)
    return {spot:this.world(spot),at:this.world(at),face:this.yaw+Math.atan2(-d.x,-d.z),way:d.clone().applyAxisAngle(UP,this.yaw),half:h,side,others:[...others,...this.trucks.map((t,i)=>{const x=(i?-1:1)*(3.7*this.s+3.5);return new Box3(V(x-1.7,0,-9),V(x+1.7,3.6,1.4))})]}
  }
  // The place beside a shoulder where a basket waits: as close as the arm that hangs there lets it.
  beside(side){
    const {view,body,s}=this,parts=view.names.filter(n=>body.parts[n]&&!view.hidden.has(n)&&!view.loose.has(n)).map(n=>this.bounds([n],new Box3())).filter(o=>!o.isEmpty())
    let best=null
    for(let out=5.3*s;out<5.3*s+5;out+=.4)for(const ahead of [1.1,-.6,2.6]){
      const at=V(side*out,6.2*s,ahead),room=new Box3(V(at.x-1.2,at.y-.6,ahead-1.2),V(at.x+1.2,at.y+2.1,ahead+1.2)),hits=parts.filter(o=>o.intersectsBox(room)).length
      if(!best||hits<best.hits)best={at,hits}
      if(!hits)return this.world(at)
    }
    return this.world(best.at)
  }
  // How much of the mech and the trucks stands between a camera and a point, from 0 to 1.
  hidden(from,to){
    const turn=p=>p.clone().sub(this.at).applyAxisAngle(UP,-this.yaw),a=turn(from),b=turn(to),p=V()
    let n=0
    for(let i=0;i<24;i++){p.lerpVectors(a,b,i/24);if(this.work.home.others.some(o=>o.containsPoint(p)))n++}
    return n/24
  }
  // The names of the parts that a job moves, and how.
  begin(job){
    const {fighter:f,view,body,who}=this,{mech}=f,of=zones=>zones.flatMap(z=>body.zones[z]?.parts.map(p=>p.name)??[]),seen=n=>!view.hidden.has(n)
    const w=this.work={job,names:[],come:[],go:[],feed:[],t:0,docked:false}
    if(job.kind==='patch'){
      const back=[job.zone,...f.hand&&!f.hand.gun&&(job.zone===f.hand.home||job.zone===mech.hand.zone)?[f.hand.home]:[]],off=back.filter(z=>gone(f,z))
      // A part that was shot away comes down on a hook. The wreckage that lay about is cleared.
      if(off.length){for(const z of off)body.mend(z);w.come=of(off).filter(n=>seen(n)||n in (mech.hand?.guns??{})||off.includes(f.hand?.home))}
      w.names=of(back).filter(seen);if(!w.names.length)w.names=of(back)
      w.chars=back.map(z=>({parts:body.zones[z].parts.map(p=>p.name),char:body.zones[z].char}))
    }else if(job.kind==='refit'){
      w.go=boxOf(mech,job.drop).filter(n=>n in body.parts&&seen(n)&&!view.loose.has(n));w.come=boxOf(mech,job.take).filter(n=>n in body.parts);w.names=w.come
    }else{
      for(const s of f.support)if(!s.lost)for(const [i,n] of (mech.support.charges[s.id]??[]).entries())if(i>=s.left&&n in body.parts)w.feed.push(n)
      for(const z of Object.values(body.zones))if(z.gone&&z.parts.some(p=>w.feed.includes(p.name)))body.mend(z.name)
      const thin=f.support.find(s=>!s.lost&&s.left<s.full)
      w.names=w.feed.length?w.feed:thin?boxOf(mech,thin.id).filter(n=>n in body.parts):of([job.load])
    }
    if(!w.names.length)w.names=['chest' in body.parts?'chest':view.names[0]]
    // What came back lay on the floor until now.
    this.posed()
    const c=this.bounds(w.names).getCenter(V());w.side=abs(c.x)<.4?(who?1:-1):Math.sign(c.x)
    w.truck=this.trucks[w.side>0?0:1];w.tech=this.techs[w.side>0?0:1]
    w.home=this.mount(w.names,w.side);w.level=this.level
    w.tech.do(job.kind==='rearm'?'load':'weld')
  }
  end(){
    const {view,work}=this
    if(work){
      for(const n of [...work.come,...work.go,...work.feed])if(!view.loose.has(n))view.node(n).scale.setScalar(view.hidden.has(n)?0:1)
      work.tech.do('stand')
    }
    this.work=null
  }
  // Move parts off their places: `by` in the frame of the mech, turned about their middle.
  shift(names,by,turn=0){
    const {view}=this,mid=this.bounds(names).getCenter(V()),q=new Quaternion().setFromAxisAngle(UP,turn)
    for(const n of names){const node=view.node(n);node.scale.setScalar(1);node.position.sub(mid).applyQuaternion(q).add(mid).add(by);node.quaternion.premultiply(q)}
  }
  step(dt,left){
    const {stand,trucks,s}=this
    this.t+=dt
    const leave=left<LEAVE&&this.t>1
    if(leave&&!this.leaving){
      this.leaving=true;this.stage.send('clear',this)
      for(const t of trucks){t.reach(null);t.away=true}
      this.marshal.send([2.9*s,11.6],'clear',Math.PI)
      this.chief.send([13,6],'stand');this.hands[0].send([12.5,-6],'stand',null,5.2);this.hands[1].send([-12.5,-5],'stand',null,5.2)
      for(const t of this.techs)t.do('stand')
    }
    if(left<WAKE&&!this.awake){this.awake=true;stand.scene.play(rise(this.up),{fade:.12});this.stage.send('up',this)}
    if(!leave&&!this.settled&&trucks.every(t=>t.there)){
      this.settled=true;this.stage.send('in',this);this.marshal.send([8.4,8.6],'stand',-2.4,2)
      // Until there is a job, both baskets go up to the shoulders and look the armour over.
      trucks.forEach((t,i)=>{const side=i?-1:1;t.reach(this.beside(side),this.yaw-side*1.75);this.techs[i].do('reach')})
    }
    const w=this.work
    if(w){
      w.t+=dt
      // The basket sinks with the mech, and follows its seam a little.
      const {home,level}=w,k=w.t*.55
      w.level=this.level;for(const p of [home.at,home.spot])p.y+=w.level-level
      w.truck.reach(home.at.clone().addScaledVector(home.way,w.come.length&&!w.docked?1.5:0).add(V(0,min(.5,home.half.y*.4)*sin(k),0)),home.face)
    }
    for(const t of trucks)t.step(dt)
    for(const p of this.crew)p.step(dt)
    for(const p of this.techs)p.step(dt)
    // The hose sits in its port, or comes along in a hand.
    const holder=this.hands[0];this.plugged=min(1,max(0,this.plugged+(holder.there&&!leave?3:-6)*dt))
    this.lit+=((this.t<.5?1:left<WAKE-.25?1:.16)-this.lit)*(1-exp(-dt*(left<WAKE?9:3)))
    stand.vent=min(1,max(0,stand.vent+(left<WAKE+.8?-1.6:1.2)*dt));stand.step({})
    // Powered down it no longer shifts from one leg to the other, and both feet stay flat.
    if(stand.walker)stand.walker.shift=0
  }
  // The pose of the mech and of whatever hangs from a hook, after the body has put every part in its place.
  pose(match,fx,dt){
    const {view,work:w,stage}=this
    this.posed();this.body.dim(this.lit);this.body.trail(this.stand)
    if(!w)return
    const T=match.crew?.progress(match.crew.corners[this.who])*BREAK.work||0
    w.hooks=[]
    const hang=(names,off,turn=0)=>{this.shift(names,off,turn);const b=this.bounds(names,new Box3());w.hooks.push({b,turn})}
    // What comes off goes up first.
    if(w.go.length){
      if(T<1.9)hang(w.go,V(w.side*min(1.3,T*1.6),max(0,T-.55)**2*14,-.2*T),0)
      else for(const n of w.go)view.node(n).scale.setScalar(0)
      if(T>.45&&!w.loosed){w.loosed=true;this.clunk(fx,w.home.spot,.8)}
    }
    // The new part drops in fast, slows down, waits beside its place, and is pushed home.
    if(w.come.length){
      const t=T-(w.go.length?1.35:0),low=1.55,push=2.35
      if(t<0)for(const n of w.come)view.node(n).scale.setScalar(0)
      else if(t<push+.25){
        const k=min(1,t/low),h=22*(1-k)**2.6,in_=ease((t-low-.1)/(push-low-.1)),sway=.35*exp(-t*1.1)*sin(t*4.2)
        hang(w.come,V(w.side*(1.7*(1-in_)+sway),h+.18*(1-in_)*(1+.4*sin(t*3)),sway*.6),w.side*.5*(1-ease(k))+.08*sway)
        if(t>=push&&!w.docked){w.docked=true;this.clunk(fx,w.home.spot,1.4);stage.send('dock',this,w.home.spot)}
      }else for(const n of w.come)view.node(n).scale.setScalar(1)
    }
    // Rounds go in one after the other.
    const each=w.feed.length?4.3/w.feed.length:0;w.tech.share=0
    w.feed.forEach((n,i)=>{
      const t=(T-.45-i*each)/min(.7,each),node=view.node(n)
      if(t<=0){node.scale.setScalar(0);return}
      const k=ease(t),d=w.home.way.clone().applyAxisAngle(UP,-this.yaw)
      node.scale.setScalar(1);node.position.addScaledVector(d,1.25*(1-k)).add(V(0,.25*(1-k),0))
      if(t<1)w.tech.share=t
      if(t>=1&&(w.fed??-1)<i){w.fed=i;this.clunk(fx,this.world(node.position.clone().add(V(0,0,0))),.4)}
    })
    // Scorched plates turn into new ones while the torch goes over them.
    if(w.chars){const k=min(1,T/BREAK.work);for(const {parts,char} of w.chars)view.mark({char:char*(1-k)},parts)}
  }
  clunk(fx,at,size){fx.burst('sparks',at,{size});if(size>1)fx.burst('puff',at,{size:.6})}
  // The torch: a white point that wanders along the seam, light, sparks and thin smoke.
  weld(fx,dt,T){
    const w=this.work;this.arc=null
    if(!w||w.job.kind==='rearm'||w.truck.speed.length()>1.6)return
    const from=w.come.length?(w.go.length?1.35:0)+2.7:.7
    if(T<from||T>4.75)return
    // Some seconds on, a moment off to look.
    const beat=(T*1.15+this.who*.4)%1.5;if(beat>1.12)return
    const {spot,half,way}=w.home,across=V(way.z,0,-way.x),k=T*1.7,at=spot.clone().addScaledVector(across,.5*min(1.1,hypot(half.x,half.z))*sin(k)).add(V(0,min(1,half.y)*.5*sin(k*.61+1),0)).addScaledVector(way,.03)
    const flare=.55+.45*random();this.arc={at,size:.05+.06*flare}
    fx.light?.(at.x+way.x*1.1,at.y+.2,at.z+way.z*1.1,WELD,46*flare,.05)
    if(random()<dt*34)fx.spray?.(at.x,at.y,at.z,way.x*.7,-.15,way.z*.7,between(2,6)|0,between(3,7),.011,{wide:.75,heat:.62,life:.9})
    if(random()<dt*7)fx.burst('smoke',at,{size:.22})
  }
  draw(set,crowd){
    for(const t of this.trucks)set.draw(t)
    for(const p of this.crew)crowd.draw(p,this.matrix)
    this.techs.forEach((p,i)=>{
      const t=this.trucks[i];ride.compose(t.tip,turn.setFromAxisAngle(UP,t.face),V(1,1,1)).multiply(FLOOR);p.x=0;p.z=0
      crowd.draw(p,ride)
    })
    const w=this.work
    for(const {b} of w?.hooks??[]){
      if(b.isEmpty())continue
      const c=b.getCenter(V()),top=this.world(V(c.x,b.max.y+1.7,c.z)),dx=(b.max.x-b.min.x)*.32,dz=(b.max.z-b.min.z)*.32
      if(top.y>48)continue
      set.hook(top,this.yaw);const eye=top.clone().add(V(0,-.24,0))
      for(const x of [-1,1])for(const z of [-1,1])set.line(eye,this.world(V(c.x+x*dx,b.max.y-.12,c.z+z*dz)),.022)
      for(const x of [-.19,.19])set.line(top.clone().add(V(cos(this.yaw)*x,.8,-sin(this.yaw)*x)),top.clone().add(V(cos(this.yaw)*x,60,-sin(this.yaw)*x)),.026)
    }
    if(this.arc)set.arc(this.arc.at,this.arc.size)
    // Coolant from the reel of the left truck to the left calf.
    const reel=V(.62,1.95,-2.9).applyMatrix4(this.trucks[0].matrix),h=this.hands[0],carried=this.local(h.x-.25*cos(h.yaw)+.3*sin(h.yaw),1.05,h.z+.25*sin(h.yaw)+.3*cos(h.yaw)),knee=this.stand.walker?this.stand.locate('knee.L',this.fighter.mech.joints['knee.L'].at,V()):carried
    const port=knee.lerp(this.local(3.6*this.s,1.1,.6),.38);set.hose(reel,carried.lerp(port,ease(this.plugged)),1)
  }
}
const WELD=new Color(.62,.78,1),WORK=new Color(1,.86,.68),ride=new Matrix4(),turn=new Quaternion(),FLOOR=new Matrix4().makeTranslation(0,-.385,.98)

export function service({root,fx,eye,ground,pipeline,place}){
  const group=new Group();group.name='crews';root.add(group)
  const look=material(),set=machines({root:group,look,trucks:4}),crowd=people({root:group,look}),camera=lens({ground}),calm=matchMedia('(prefers-reduced-motion:reduce)')
  let match=null,cast=[],on=false,said=[],corners=[],seen=null,plan='',spare=0,drawn=0,open=0
  // The trucks have come in through the gates, which close when the next round begins.
  const gates=to=>{if(to!==open){open=to;for(const i of [0,1])place.gate?.(i,open*open*(3-2*open))}}
  const stage={send(name,corner,at){said.push({type:'scene',scene:'break',stage:name,who:corner.who,at:(at??corner.at).toArray(),time:match.battle.time})}}
  function start(){
    if(match.mode!=='duel')return
    on=true;seen=null;plan='';spare=0;group.visible=true;camera.reset(match);gates(1)
    corners=cast.map((c,i)=>{const k=corners[i]??new Corner(i,stage);if(k.fighter?.mech!==c.fighter.mech)k.stand=null;k.settled=false;k.reset(c,match.corners[c.fighter.id]);stage.send('down',k);return k})
    for(const c of corners){c.view.cut?.();for(let i=0;i<7;i++)fx.burst('steam',c.local(between(-2.4,2.4),between(1,8)*c.s,between(-2.2,.6)),{size:between(1,1.8),v:V(between(-1,1),between(.4,2),between(-1,1))})}
    eye.guest(picture)
  }
  function stop(){
    if(!on)return
    on=false;group.visible=false;eye.guest(null)
    for(const c of corners){c.end();c.body.stand=null;c.body.dim(1);c.view.cut?.()}
  }
  // The corner that the player looks at, or the one where most happens.
  function watched(){
    if(eye.watch!==null&&eye.watch!==undefined&&corners[eye.watch])return corners[eye.watch]
    if(match.player>=0)return corners[match.player]
    return corners.find(c=>c.work)??seen??corners[0]
  }
  // What to look at now. A new name means a cut.
  function choose(c,left){
    if(left<LEAVE-.5)return 'up'
    if(c.work)return c.work.t<2.9||c.work.come.length&&c.work.t<3.1?'near':'far'
    return c.t<3.1?'in':c.job?'done':'wait'
  }
  function cut(name,c){
    const {s,yaw,at}=c,of=()=>({at,yaw,size:s}),still=calm.matches,side=c.who?-1:1
    const show=o=>{const p=v=>Array.isArray(v[0])||typeof v[0]==='function'?v:[v,v];if(still){o.from=[p(o.from)[1],p(o.from)[1]];o.hand=0}camera.cut({of,...o})}
    if(name==='in')show({from:[[side*11,1.5,20.5],[side*9.2,1.7,18]],look:[[0,5.6,0],[0,6.3,0]],fov:[39,37],time:3.2,ease:'out',hand:.35})
    else if(name==='wait')show({from:[[-side*8.4,2,19.4],[-side*3.4,3,19]],look:[0,6.5,0],fov:37,time:13,ease:'line',hand:.12})
    else if(name==='done')show({from:[[side*8.6,2,17.6],[side*4,2.4,18.6]],look:[0,6.7,0],fov:[37,37],time:14,ease:'line',hand:.12})
    else if(name==='up')show({from:[[side*5.4,1.25,17.6],[side*4.3,1.1,16.4]],look:[[0,6.4,0],[0,7.4,0]],fov:[38,38],time:2.6,ease:'soft',hand:.3})
    else{
      // Beside the one who works, then from below, with the whole arm over them. From the side that shows the most.
      const {spot,way,side:k}=c.work.home,over=V(way.z,0,-way.x),front=V(sin(yaw)+cos(yaw)*k*.7,0,cos(yaw)-sin(yaw)*k*.7)
      const near=name==='near',ask=near?[[4.6,6.6,1.5],[4.6,5.4,3.4],[7,4,1.2]]:[[6.4,9.5,-6],[8.5,7,-6],[10,5,-7]]
      const place=([out,wide,high])=>spot.clone().addScaledVector(way,out).addScaledVector(over,wide).setY(max(1.1,spot.y+high)),seen=spot.clone().addScaledVector(way,.35)
      const [out,wide,high]=[1,-1].flatMap(g=>ask.map(([a,b,h],i)=>({a:[a,b*g,h],cost:c.hidden(place([a,b*g,h]),seen)+.05*i+(over.dot(front)*g>0?0:.12)}))).reduce((a,b)=>b.cost<a.cost?b:a).a
      if(near)show({from:[()=>place([out,wide,high]),()=>place([out+.4,wide*.82,high-.5])],look:[()=>spot.clone().addScaledVector(way,.5).setY(spot.y+.2),()=>spot.clone().addScaledVector(way,.7).setY(spot.y+.1)],fov:[37,32],time:3,ease:'soft',hand:.3})
      else show({from:[()=>place([out,wide,high]),()=>place([out-1,wide*.95,high+.6])],look:[()=>spot.clone().setY(spot.y-.6),()=>spot.clone().setY(spot.y-.3)],fov:[36,34],time:4,ease:'line',hand:.25})
    }
  }
  // The screen of the break covers the left of a wide picture and the foot of a tall one. The mech stands in the rest.
  const side=V(),ahead=V()
  function picture(){
    if(!on||!seen)return null
    const p=camera.picture(),c=seen
    if(!p)return null
    const W=innerWidth,H=innerHeight,tall=W<761&&H>W,busy=match.player>=0&&!c.job&&!c.leaving,wide=tall?0:min(.45,(match.player>=0?420:330)/W),low=tall?.36:0
    ahead.fromArray(p.to).sub(V().fromArray(p.at));const far=ahead.length();side.crossVectors(ahead,UP).normalize()
    if(tall&&busy){
      // While the player chooses, the whole mech fits above the list: its feet a little over the edge, its head under the top.
      const flat=hypot(ahead.x,ahead.z),foot=Math.atan2(-p.at[1],flat),head=Math.atan2(c.fighter.mech.height*1.05-p.at[1],flat)
      let low=0,high=1
      for(let i=0;i<14;i++){const d=(low+high)/2;Math.tan(head-foot+d)>4*Math.tan(d)?low=d:high=d}
      p.fov=Math.atan(Math.tan(head-foot+low)/.92)*360/Math.PI
      ahead.y=flat*Math.tan(foot-low);ahead.add(V().fromArray(p.at))
    }else{
      const t=Math.tan(p.fov*Math.PI/360),grown=tall?t*(1+low*.9):t
      p.fov=Math.atan(grown)*360/Math.PI
      ahead.fromArray(p.to).addScaledVector(side,-wide*grown*W/H*far);ahead.y-=low*grown*far
    }
    p.to=ahead.toArray();p.focus=[c.at.x,0,c.at.z];p.span=34;p.pace=1
    return p
  }
  return {
    get on(){return on},get corners(){return corners},get plan(){return plan},
    said(){return said.length?said.splice(0):said},
    reset(next,crew){stop();match=next;cast=crew;said.length=0},
    event(e){
      if(e.type==='phase')e.phase==='break'?start():stop()
    },
    update(world,m,dt){
      // The shaders are made behind the loading screen.
      if(!on){if(open)gates(max(0,open-world/2));group.visible=drawn++<3;if(group.visible){set.start();crowd.start()}return}
      spare=min(.1,spare+world)
      const left=match.clock
      // What the crews do is read from the match. A choice made on the screen falls between two ticks, where no event reaches.
      for(const k of corners){
        const c=match.crew?.corners[k.who]
        if(!k.job&&c?.job)k.job=c.job
        if(c?.phase==='works'){if(!k.work)k.begin(c.job)}else if(k.work)k.end()
      }
      while(spare>=TIMESTEP){spare-=TIMESTEP;for(const c of corners)c.step(TIMESTEP,left)}
      const c=watched()
      if(c!==seen){seen?.view.cut?.();seen=c;plan=''}
      set.start();crowd.start()
      for(const k of corners){
        const T=k.work&&match.crew?match.crew.progress(match.crew.corners[k.who])*BREAK.work:0
        k.pose(match,fx,world);if(world)k.weld(fx,world,T)
        // The other corner is 170 m away.
        if(k===c)k.draw(set,crowd)
      }
      const next=choose(c,left)
      if(next!==plan){plan=next;cut(next,c)}
      camera.update(world,dt)
    },
    // The lamps of the baskets, once for every picture that is drawn.
    face(){
      if(!on||!seen||!pipeline?.glow)return
      for(const t of seen.trucks){
        const at=V(0,2.1,1.1).applyAxisAngle(UP,t.face).add(t.tip)
        pipeline.glow(at,WORK,seen.work?.truck===t?12:7,18)
      }
    },
    dispose(){set.dispose();crowd.dispose();look.dispose()}
  }
}
