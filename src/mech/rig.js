// The pose of one mech as a stack of layers. The gain tables of the blueprint and the aim are the
// bottom. Each layer in layers.js writes on top of it, once per pose, and may take parts of the body
// away from what is below. drive.js then solves the joints from what is written here.
// The guide with every call is ANIMATION.md.
import {Vector3, Quaternion, Euler, MathUtils} from 'three'
import {hull, sole} from './hull.js'
import {place} from './blueprint.js'

const {clamp}=MathUtils,vector=(...v)=>new Vector3(...v),UP=vector(0,1,0),NONE=new Quaternion()
const angles=new Euler(),one=new Quaternion(),two=new Quaternion(),spot=vector(),pivot=vector()
const turn=(x,y,z,out)=>out.setFromEuler(angles.set(x,y,z,'YXZ'))
const HOME={neck:'head',chest:'torso',waist:'hips'},LIMB={pauldron:'arm',shoulder:'arm',elbow:'arm',wrist:'arm',hip:'leg',knee:'leg',kneecap:'leg',ankle:'leg'}
export const REGIONS=['hips','torso','head','armL','armR','legL','legR','gear','all']

// Three angles or a Quaternion.
export const facing=(q,out)=>q.isQuaternion?out.copy(q):turn(...q,out)

const slot=()=>({keep:1,aim:1,over:new Quaternion(),turned:false,kick:new Quaternion(),kicked:false,mix:vector(),x:0,y:0,z:0})
const goal=()=>({w:0,at:vector(),q:new Quaternion(),aims:0,bend:vector(),bends:0,fore:new Quaternion(),fores:0})

export class Rig{
  constructor(drive){
    const {mech}=drive,names=Object.keys(mech.joints)
    this.drive=drive;this.share=1;this.blending=false;this.mixed=[]
    this.slots=Object.fromEntries(names.map(n=>[n,slot()]))
    this.all=Object.values(this.slots)
    // Which joints belong to a region. Joints that a mech added hang with the region above them.
    this.groups=Object.fromEntries(REGIONS.map(r=>[r,[]]))
    const own=n=>{
      if(n===mech.root)return 'hips'
      const [name,side]=n.split('.')
      return HOME[n]||(side==='L'||side==='R')&&LIMB[name]&&LIMB[name]+side||null
    }
    for(const n of names){
      let up=n
      while(!own(up)&&mech.joints[up].parent)up=mech.joints[up].parent
      this.groups[own(up)||'hips'].push(n);this.groups.all.push(n)
      if(!own(n))this.groups.gear.push(n)
    }
    // A joint that only the signals of guns move, such as `recoil.pike`, runs on by itself while the body stumbles.
    for(const n of names){const by=[...mech.joints[n].turn,...mech.joints[n].move].map(([,signal])=>signal);this.slots[n].runs=by.length>0&&by.every(s=>s.includes('.'))}
    const goals=()=>({foot:{L:goal(),R:goal()},hand:{L:goal(),R:goal()}})
    this.goals=goals();this.halves=goals()
    this.loose={L:0,R:0}
    this.knee={part:null,w:0}
    this.body={w:0,at:vector(),q:new Quaternion()}
    const hips=['L','R'].map(s=>mech.joints['hip.'+s]?.at).filter(Boolean),base=mech.joints[mech.root].at
    // The middle of the hips, from the root joint.
    this.middle=vector();for(const at of hips)this.middle.add(spot.fromArray(at).sub(pivot.fromArray(base)).divideScalar(hips.length))
    this.begin()
  }
  begin(){
    for(const s of this.all){
      if(s.turned){s.over.identity();s.turned=false}
      if(s.kicked){s.kick.identity();s.kicked=false}
      s.keep=s.aim=1;s.x=s.y=s.z=0
    }
    const {foot,hand}=this.goals
    foot.L.w=foot.R.w=hand.L.w=hand.R.w=this.body.w=this.loose.L=this.loose.R=0
    this.grounded=false;this.cushion=0;this.knee.part=null;this.share=this.swing=1
  }
  // Let every layer write. `layers` run from the bottom of the stack to the top.
  write(layers,s){
    this.begin()
    for(const l of layers){
      this.share=l.share??1
      if(l.pose&&this.share>0)l.pose(this,s)
    }
    this.share=1
  }
  find(joint){const s=this.slots[joint];if(!s)throw Error(this.drive.mech.id+' has no joint '+joint);return s}
  has(joint){return joint in this.slots}
  // Radians in the frame of the parent joint, metres in the same frame.
  turn(joint,x,y=0,z=0){
    const s=this.find(joint),k=this.share
    if(this.blending){
      if(!this.mixed.includes(s)){this.mixed.push(s);s.mix.set(0,0,0)}
      s.mix.x+=x*k;s.mix.y+=y*k;s.mix.z+=z*k
      return
    }
    s.over.premultiply(turn(x*k,y*k,z*k,one));s.turned=true
  }
  // Shares of two poses of the same joints, written one after the other, make a pose between them. Without
  // this, half of a big turn and half of the same turn are not that turn. What both halves hold on to is laid over
  // the layers below in one piece, or a little of what lies below would come through in between.
  blend(write){
    const {goals,halves}=this
    for(const limb of Object.values(halves))limb.L.w=limb.R.w=0
    this.goals=halves;this.blending=true;this.mixed.length=0
    write()
    this.goals=goals;this.blending=false
    for(const s of this.mixed){s.over.premultiply(turn(s.mix.x,s.mix.y,s.mix.z,one));s.turned=true}
    for(const limb in halves)for(const side in halves[limb])this.lay(goals[limb][side],halves[limb][side])
  }
  move(joint,x,y=0,z=0){const s=this.find(joint),k=this.share;s.x+=x*k;s.y+=y*k;s.z+=z*k}
  // A turn that the aim does not see.
  kick(joint,x,y=0,z=0){
    const s=this.find(joint),k=this.share
    s.kick.premultiply(turn(x*k,y*k,z*k,one));s.kicked=true
  }
  // Fade out what is below by the share w.
  take(what,w=1){
    const left=1-clamp(w*this.share,0,1)
    if(left===1)return
    for(const name of [].concat(what))for(const n of this.groups[name]||[name]){
      const s=this.find(n)
      // Whoever has the whole body looks after the floor.
      if(n===this.drive.mech.root){this.cushion*=left;if(!left)this.grounded=false}
      if(!s.runs)s.keep*=left
      s.x*=left;s.y*=left;s.z*=left
      if(s.turned)s.over.slerp(NONE,1-left)
      if(s.kicked)s.kick.slerp(NONE,1-left)
    }
  }
  unaim(what,w=1){
    const left=1-clamp(w*this.share,0,1)
    for(const name of [].concat(what))for(const n of this.groups[name]||[name])this.find(n).aim*=left
  }
  // Replace the turn of a joint, aim included, by q.
  hold(joint,q,w=1){
    const s=this.find(joint),k=clamp(w*this.share,0,1)
    s.keep*=1-k;s.aim*=1-k
    s.over.slerp(facing(q,one),k);s.turned=true
  }
  // Points and turns of a space in model coordinates. 'body' is the model frame, which rises with a jump.
  // A joint takes points of the rest pose that ride on it, and {part} takes coordinates of a piece of gear.
  point(at,space,out){
    const {drive}=this,{mech}=drive
    if(space.part){
      const part=mech.parts[space.part],joint=drive.joints[part.joint]
      return out.fromArray(place(part.frame,at.isVector3?at.toArray():at)).sub(spot.fromArray(mech.joints[part.joint].at)).applyQuaternion(joint.q).add(joint.p)
    }
    if(at.isVector3)out.copy(at);else out.fromArray(at)
    if(space==='world')return out.sub(drive.pos).applyAxisAngle(UP,-drive.yaw)
    if(space==='body'){out.y+=drive.altitude;return out}
    const joint=drive.joints[space]
    if(!joint)throw Error(mech.id+' has no joint '+space)
    return out.sub(spot.fromArray(mech.joints[space].at)).applyQuaternion(joint.q).add(joint.p)
  }
  heading(q,space,out){
    const {drive}=this
    facing(q,out)
    if(space==='world')return out.premultiply(two.setFromAxisAngle(UP,-drive.yaw))
    if(space==='body')return out
    return out.premultiply(drive.joints[space.part?drive.mech.parts[space.part].joint:space].q)
  }
  aimAt(g,{at,turn:q,space='body',bend},w){
    const k=clamp(w*this.share,0,1)
    if(!k)return
    // Two halves of one place, from two clips that fade into each other, are the whole of it.
    const all=this.blending?Math.min(1,g.w+k):1-(1-g.w)*(1-k),mix=k/all
    this.point(at,space,pivot)
    if(g.w)g.at.lerp(pivot,mix);else g.at.copy(pivot)
    const steady=g.w?g.aims:0
    if(q){
      this.heading(q,space,one)
      if(steady)g.q.slerp(one,mix);else g.q.copy(one)
    }
    g.aims=steady*(1-mix)+(q?mix:0)
    if(bend){
      if(bend.isVector3)pivot.copy(bend);else pivot.fromArray(bend)
      if(g.w&&g.bends)g.bend.lerp(pivot,mix);else g.bend.copy(pivot)
      g.bends=1
    }else if(!g.w)g.bends=0
    g.w=all
  }
  // Lay one goal over another, by its own share.
  lay(g,{w,at,q,aims,bend,bends,fore,fores}){
    if(!w)return
    const had=g.w,all=1-(1-had)*(1-w),mix=w/all,turned=(own,share,to,by)=>{if(by){if(own&&share)to[0].slerp(to[1],mix);else to[0].copy(to[1])}return (own?share:0)*(1-mix)+by*mix}
    if(had)g.at.lerp(at,mix);else g.at.copy(at)
    g.aims=turned(had,g.aims,[g.q,q],aims);g.fores=turned(had,g.fores,[g.fore,fore],fores)
    if(bends){if(had&&g.bends)g.bend.lerp(bend,mix);else g.bend.copy(bend);g.bends=1}else if(!had)g.bends=0
    g.w=all
  }
  foot(side,where,w=1){this.aimAt(this.goals.foot[side],{...where,bend:where.knee},w)}
  // `fore` is the full turn of the forearm in the model frame, for an arm that has to lock onto something.
  hand(side,where,w=1){
    const g=this.goals.hand[side],k=clamp(w*this.share,0,1),had=g.w
    if(!k)return
    this.aimAt(g,{...where,bend:where.elbow},w)
    // The hand may leave its knee for the gun: `fores` is the share of a forearm that has to lie just so.
    const mix=k/g.w,steady=had?g.fores:0
    if(where.fore){if(steady)g.fore.slerp(where.fore,mix);else g.fore.copy(where.fore)}
    g.fores=steady*(1-mix)+(where.fore?mix:0)
  }
  // Hands let go of what the layers below made them hold, and a knee of the floor.
  free(w=1){this.drop('L',w);this.drop('R',w);this.knee.w*=1-clamp(w*this.share,0,1)}
  drop(side,w=1){this.goals.hand[side].w*=1-clamp(w*this.share,0,1)}
  hang(side,w=1){this.loose[side]=1-(1-this.loose[side])*(1-clamp(w*this.share,0,1))}
  // The middle of the hips and the turn of the whole body, in the world.
  root({at,turn:q=[0,0,0],space='world'},w=1){
    const {body}=this,k=clamp(w*this.share,0,1)
    if(!k)return
    const all=1-(1-body.w)*(1-k),mix=k/all
    this.point(at,space,pivot);this.heading(q,space,one)
    if(body.w){body.at.lerp(pivot,mix);body.q.slerp(one,mix)}else{body.at.copy(pivot);body.q.copy(one)}
    body.w=all
  }
  // A body that sinks towards the floor on its feet slows down over the last `soft` metres.
  floor(soft=0){this.grounded=true;this.cushion=Math.max(this.cushion,soft*this.share)}
  // A part that the body kneels on. It never sinks into the floor, and with a full share it never leaves it
  // either: the hips ride up and down over it, however hard the rest of the body is thrown about.
  kneel(part,w=1){this.knee.part=part;this.knee.w=clamp(w*this.share,0,1)}
  // The arms and the head already move by their own weight, so `follow` leaves them alone by the share w.
  bare(w=1){this.swing*=1-clamp(w*this.share,0,1)}
  // A smooth value from -1 to 1 for each channel, which wanders at about `hz` turns a second.
  noise(k,hz=.5){
    const t=this.drive.time*hz*2*Math.PI,a=k*12.9898
    return (Math.sin(t+a)+.6*Math.sin(t*1.618+a*2.3)+.4*Math.sin(t*2.414+a*4.1))/2
  }

  // What drive.solve() asks for. The place of a joint before its parent is applied.
  shift(name,out){const s=this.slots[name];out.x+=s.x;out.y+=s.y;out.z+=s.z}
  // Its own turn: the gains and the aim under what the layers wrote.
  finish(name,gains,aim){
    const s=this.slots[name]
    if(s.keep<1)gains.slerp(NONE,1-s.keep)
    if(aim){if(s.aim<1)aim.slerp(NONE,1-s.aim);gains.premultiply(aim)}
    if(s.turned)gains.premultiply(s.over)
    return gains
  }
  // Turn the root about the middle of the hips, then put it where a layer wants it.
  seatRoot({p,q}){
    const {middle,body}=this
    p.add(middle).sub(spot.copy(middle).applyQuaternion(q))
    if(!body.w)return
    spot.copy(middle).applyQuaternion(q).add(p).lerp(body.at,body.w)
    q.slerp(body.q,body.w)
    p.copy(spot).sub(spot.copy(middle).applyQuaternion(q))
  }
  // The parts that are on the mech now: not what was shot off, nor the guns that its hand does not hold. Each with the
  // foot that it stands on, if any.
  get steel(){
    const {drive}=this,{mech,arms,stand}=drive,off=[...stand.gone].filter(z=>mech.zones[z]?.sheds)
    for(const id in mech.hand?.guns)if(arms?!arms[id]?.held:id!==mech.hand.home)off.push(id)
    const key=off.join()
    if(this.off!==key){
      const none=new Set(off.flatMap(z=>mech.zones[z]?.parts??[])),foot=n=>/^ankle\.[LR]$/.test(n)?n.at(-1):null
      this.off=key;this.rest=Object.entries(hull(mech)).filter(([n])=>!none.has(n)).map(([,part])=>({part,side:foot(part.joint)??foot(mech.joints[part.joint].parent??'')}))
    }
    return this.rest
  }
  // How far the lowest point of the body is below the floor, in metres. Standing feet do not count.
  get sunk(){
    const {loose,goals}=this
    let low=Infinity
    for(const {part,side} of this.steel)if(!side||loose[side]||goals.foot[side].w)low=Math.min(low,this.lowest(part))
    return -low
  }
  // The height of the lowest point of one part.
  above(part){return this.lowest(sole(this.drive.mech,part))}
  lowest({joint,points}){
    const {p,q:{x,y,z,w}}=this.drive.joints[joint],a=2*(x*y+w*z),b=1-2*(x*x+z*z),c=2*(y*z-w*x)
    let low=Infinity
    for(let i=0;i<points.length;i+=3)low=Math.min(low,p.y+a*points[i]+b*points[i+1]+c*points[i+2])
    return low
  }
}
