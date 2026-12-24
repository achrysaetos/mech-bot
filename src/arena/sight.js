// Where the player looks and what the guns aim at. No browser: the page and the simulations use the
// same sight. The view looks along `yaw` and `pitch` from `eye`, a boom behind the mech's shoulder,
// and the crosshair is the middle of that view.
//
// Near an enemy the sight locks on, which only takes the strain out of it: the crosshair stays with
// the enemy as both of them move, and it learns of a change of course late. Which part it rests on
// is up to the hand.
//
// Without a captured mouse the crosshair is the free cursor. `slack` is how far it is from the
// middle of the view, in radians to the left and up.
import {Vector3, MathUtils} from 'three'
import {wrap, loft} from '../mech/drive.js'
import {cast, nearest} from '../combat/shapes.js'

const {sin,cos,asin,atan2,hypot,min,max,abs,exp,PI}=Math,{clamp,lerp:mix,smoothstep}=MathUtils,deg=PI/180
const LATE=.18            // seconds until most of an enemy's change of course is followed
const SWIFT=3.5           // fastest that the lock turns the view, in rad/s
const CATCH=12*deg        // the crosshair locks on to an enemy this near to it
const LOOSE=30*deg        // and lets go when it is this far off
const CONE=9*deg          // beyond this it is drawn back a little
const FORGET=2.5          // seconds until an enemy out of sight is given up
const SWING=.35           // seconds that the view takes to turn to the next enemy
const SOLVE=.45,SPOIL=.25 // seconds until the lead is worked out, and until it is lost again
const HOLD=1.4            // seconds that a mech keeps its course, as the computer pilots reckon
const FAR=240,UP=1.05,DOWN=-.75

export const heading=(yaw,pitch,out=new Vector3())=>out.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
// A missile that hardly turns, in rad/s, flies where it is pointed.
export const homes=spec=>spec.kind==='missile'&&spec.homing>.5
// Seconds that a shot needs for d metres.
export function flight(spec,d,h=0){
  if(!spec.speed)return 0
  if(!spec.drop)return d/spec.speed
  const line=loft(new Vector3(0,h,max(.1,d)),spec)
  return d/(spec.speed*line.z/line.length())
}
// Metres that it flies on its way there, or Infinity where it can't reach.
export function flown({speed,drop,lob},d,h=0){
  if(!drop)return hypot(d,h)
  if(speed**4<drop*(drop*d*d+2*h*speed**2))return Infinity
  const line=loft(new Vector3(0,h,max(.1,d)),{speed,drop,lob}).setLength(speed),{y,z}=line,end=y-drop*d/z
  const part=v=>v*hypot(v,z)+z*z*Math.asinh(v/z)
  return (part(y)-part(end))/2/drop
}
const ray=new Vector3(),to=new Vector3(),spot=new Vector3(),side=new Vector3(),start=new Vector3()

export class Sight{
  // rig, in metres: `rise` is the height of the shoulder, the eye is `reach` behind it and `aside` to
  // its right. `over` is how much higher it goes when there is no room behind.
  constructor(battle,f,rig){
    Object.assign(this,{battle,f,rig,yaw:f.drive.yaw,pitch:0,boom:1,lock:null,unseen:0,swing:null,hold:null,known:new Map(),solved:0,depth:60,range:60,slack:[0,0],
      eye:new Vector3(),dir:new Vector3(),point:new Vector3(),drift:new Vector3(),goal:new Vector3(),aim:new Vector3(),part:null,blocked:false})
    this.settle()
  }
  // A new round, or the first: look from behind the mech at the nearest enemy.
  begin(){
    Object.assign(this,{boom:1,hold:null,solved:0});this.known.clear()
    const {pos}=this.f.drive,near=this.foes.sort((a,b)=>a.drive.pos.distanceTo(pos)-b.drive.pos.distanceTo(pos))[0]
    this.take(near,true);this.reachBack(1);this.take(near,true)
  }
  get foe(){return this.lock===null?null:this.battle.fighters[this.lock]}
  get foes(){return this.battle.fighters.filter(e=>e.alive&&e.team!==this.f.team)}
  get pivot(){const {drive}=this.f;return spot.copy(drive.pos).setY(drive.altitude+this.rig.rise)}
  // The eye for a view, held above the floor.
  stand(yaw,pitch,out){
    const {boom,rig:{reach,aside,over}}=this,beside=aside*mix(.35,1,boom)
    out.copy(this.pivot).addScaledVector(heading(yaw,pitch,side),-reach*boom)
    out.x-=cos(yaw)*beside;out.z+=sin(yaw)*beside
    out.y=max(1.3,out.y+over*(1-boom)**.7)
    return out
  }
  settle(){
    this.pitch=clamp(this.pitch,DOWN,UP)
    this.stand(this.yaw,this.pitch,this.eye);heading(this.yaw+this.slack[0],this.pitch+this.slack[1],this.dir)
  }
  // The view that has a point under the crosshair. The eye moves with the view, so go there in steps.
  face(point){
    let {yaw,pitch}=this
    for(let i=0;i<5;i++){
      this.stand(yaw,pitch,to).sub(point).negate()
      yaw=atan2(to.x,to.z)-this.slack[0];pitch=clamp(atan2(to.y,hypot(to.x,to.z))-this.slack[1],DOWN,UP)
    }
    return {yaw,pitch}
  }
  // How far a point on the picture is to the left of the middle of the view and above it. `x` and `y`
  // are its distance from the middle, right and up, where the view is one deep.
  angles(x,y){
    const {yaw,pitch}=this
    heading(yaw,pitch,to);to.x-=cos(yaw)*x+sin(yaw)*sin(pitch)*y;to.z+=sin(yaw)*x-cos(yaw)*sin(pitch)*y;to.y+=cos(pitch)*y
    return [wrap(atan2(to.x,to.z)-yaw),atan2(to.y,hypot(to.x,to.z))-pitch]
  }
  // Seen from the eye, how far the crosshair is from a point.
  off(point){return ray.copy(point).sub(this.eye).angleTo(this.dir)}
  sees(e){
    // What stands between the eye and the own mech is dissolved, so it hides nobody.
    ray.copy(e.centre).sub(this.eye)
    const k=min(1,this.clear(to.copy(ray).normalize())/ray.length())
    start.copy(this.eye).addScaledVector(ray,k);ray.multiplyScalar(1-k)
    return this.shows(e)&&!this.battle.solids.some(s=>cast(start,ray,s,.1,1)<1)
  }
  // Whether the mech itself has an enemy in view, through smoke and scenery.
  shows(e){return this.battle.sees(this.f.drive.pos,e)}
  // Metres along a line from the eye until it is past the own mech.
  clear(dir){return max(0,spot.copy(this.pivot).sub(this.eye).dot(dir))+this.f.mech.chassis.radius}
  // Put the point on the crosshair, as far away as the enemy.
  pin(){
    const {foe}=this
    if(foe)this.depth=max(4,ray.copy(foe.centre).sub(this.eye).dot(this.dir))
    this.point.copy(this.eye).addScaledVector(this.dir,this.depth)
  }
  // The hand turns the view, in radians to the left and up.
  turn(left,up){
    if(!left&&!up)return
    this.yaw=wrap(this.yaw+left);this.pitch+=up
    if(hypot(left,up)>.004)this.swing=null
    this.hold=null
    this.settle();this.pin()
  }
  // Where the crosshair is in the view. With `carry` the view turns under it, so that it stays put.
  offset(left,up,carry=false){
    this.slack=[left,up]
    if(carry)Object.assign(this,this.face(this.point))
    this.settle();this.pin()
  }
  // The free cursor, at a place on the picture as angles() takes it.
  cursor(x,y){this.offset(...this.angles(x,y))}
  // A tap on the picture turns the view there. On a part of an enemy the sight stays with that part.
  tap(x,y){
    const [left,up]=this.angles(x,y),dir=heading(this.yaw+left,this.pitch+up),{far,part}=this.probe(dir),foe=part&&this.battle.fighters[part.who]
    this.hold=null
    this.swing=foe&&foe.team!==this.f.team?{id:part.who,zone:part.zone,left:SWING}:{at:dir.multiplyScalar(far).add(this.eye),left:SWING}
  }
  // The zone nearest to the crosshair, for a hand that has let go of the view.
  rest(){
    const {foe}=this
    this.look()
    this.hold=!foe?null:this.part?.who===foe.id?this.part.zone:nearest(this.point,foe.volumes).zone
  }
  take(e,snap=false){
    this.lock=e?.id??null;this.unseen=0;this.swing=this.hold=null;this.drift.set(0,0,0)
    if(!e)return
    if(snap)Object.assign(this,this.face(e.centre))
    this.settle();this.pin()
  }
  // Turn to the next enemy on the right, or back to the only one. Of one that is hidden we only know
  // where it was last seen.
  next(){
    const {pos}=this.f.drive,all=this.foes.flatMap(e=>this.shows(e)?[{id:e.id,at:e.centre}]:this.known.has(e.id)?[{id:null,of:e.id,at:this.known.get(e.id)}]:[])
    const turn=({at})=>(this.yaw-atan2(at.x-pos.x,at.z-pos.z)+PI*2-1e-3)%(PI*2),others=all.filter(e=>(e.id??e.of)!==this.lock)
    const e=(others.length?others:all).sort((a,b)=>turn(a)-turn(b))[0]
    if(e)this.swing={...e,at:e.at.clone(),left:SWING}
  }

  // One tick. `gun` is the weapon in use, or null.
  track(dt,gun=null){
    if(this.battle.tick%12===0)for(const e of this.foes)if(this.shows(e))this.known.set(e.id,e.centre.clone())
    this.reachBack(dt);this.settle()
    if(this.swing)this.swingBy(dt)
    else this.follow(dt)
    this.settle();this.pin()
    this.look();this.solve(dt,gun)
  }
  // At the wall of the arena, or with another mech behind the shoulder, the eye comes closer at once, and
  // it goes back slowly.
  reachBack(dt){
    const {boom,battle}=this,{x,z}=this.f.drive.pos,wall=battle.arena.radius+this.rig.wall
    this.boom=1
    const {x:dx,y:dy,z:dz}=this.stand(this.yaw,this.pitch,to).sub(this.pivot),up=spot.y,a=dx*dx+dz*dz,b=x*dx+z*dz,c=x*x+z*z-wall*wall
    let clear=a>1e-6&&c<0?min(1,(-b+Math.sqrt(b*b-a*c))/a):1
    // The high view looks over them.
    if(a>1e-6&&this.rig.view!=='high')for(const e of battle.fighters){
      if(!e.alive||e===this.f)continue
      const {drive:{pos,altitude},mech}=e,px=x-pos.x,pz=z-pos.z,r=mech.chassis.radius+1.6,p=px*dx+pz*dz,q=px*px+pz*pz-r*r,root=p*p-a*q
      if(p>=0||q<=0||root<=0)continue
      const at=(-p-Math.sqrt(root))/a
      if(at<clear&&up+dy*at<altitude+mech.height+1)clear=at
    }
    this.boom=max(.22,clear<boom?mix(boom,clear,1-exp(-dt*30)):min(clear,boom+dt*.8))
  }
  swingBy(dt){
    const {swing}=this,{id,zone,at}=swing,e=this.battle.fighters[id]
    if(e&&!e.alive){this.swing=null;return}
    const want=this.face(e?zone&&this.where(e,zone)||e.centre:at),k=min(1,dt/swing.left)
    this.yaw=wrap(this.yaw+wrap(want.yaw-this.yaw)*k);this.pitch+=(want.pitch-this.pitch)*k
    swing.left-=dt
    if(swing.left>0)return
    if(!e){this.swing=null;this.settle();this.pin();return}
    this.take(e)
    if(zone)this.hold=zone
  }
  follow(dt){
    const {foe}=this
    if(!foe?.alive){this.lock=null;this.acquire();return}
    const seen=this.sees(foe),{drive}=foe
    this.unseen=seen?0:this.unseen+dt
    if(this.unseen>FORGET||this.off(foe.centre)>LOOSE){this.lock=null;return}
    // Out of sight the crosshair stays about where the enemy was.
    const fly=drive.altitude>0?drive.vy:0
    ray.copy(drive.vel).add(drive.push).setY(fly)
    if(!seen)ray.set(0,0,0)
    this.drift.lerp(ray,1-exp(-dt/LATE))
    this.point.addScaledVector(this.drift,dt)
    // A part that has broken off is let go.
    if(this.hold&&seen){const at=this.where(foe,this.hold);if(at)this.point.lerp(at,1-exp(-dt/.22));else this.hold=null}
    const want=this.face(this.point),yaw=wrap(want.yaw-this.yaw),pitch=want.pitch-this.pitch,most=min(1,SWIFT*dt/max(1e-9,hypot(yaw,pitch)))
    this.yaw=wrap(this.yaw+yaw*most);this.pitch+=pitch*most
    this.settle()
    const wide=this.off(foe.centre)-max(CONE,atan2(foe.mech.height*.55,this.depth))
    if(wide>0&&seen){
      const home=this.face(foe.centre),k=1-exp(-dt*3*wide/CONE)
      this.yaw=wrap(this.yaw+wrap(home.yaw-this.yaw)*k);this.pitch+=(home.pitch-this.pitch)*k
    }
  }
  acquire(){
    let best=CATCH,pick=null
    for(const e of this.foes){
      const off=this.off(e.centre)
      if(off<best&&this.sees(e)){best=off;pick=e}
    }
    if(pick)this.take(pick)
  }
  // The middle of a zone, for a sight that holds on to one.
  where(e,zone){
    const v=e.volumes.find(v=>v.zone===zone)
    return v?v.shape==='box'?v.at.clone():v.a.clone().lerp(v.b,.5):null
  }
  // What a line from the eye meets beyond the mech itself, and how far away. A mech in smoke has no parts to see.
  probe(dir){
    const {eye,f,battle}=this,near=this.clear(dir)
    ray.copy(dir).multiplyScalar(FAR-near)
    const {t,who,zone}=battle.trace(eye.clone().addScaledVector(dir,near),ray,.12,f)
    return {far:near+min(1,t)*(FAR-near),part:who!==null&&this.shows(battle.fighters[who])?{who,zone}:null,solid:t<1&&who===null}
  }
  // What the crosshair rests on.
  look(){
    const {eye,dir}=this,{far,part,solid}=this.probe(dir)
    this.part=part
    // Scenery counts when it is nearer than the enemy. Past the enemy the guns meet at its distance.
    this.blocked=solid&&!!this.foe&&far<this.depth-this.foe.mech.chassis.radius
    this.range=this.part||this.blocked||!this.foe?far:this.depth
    this.goal.copy(eye).addScaledVector(dir,this.range)
  }
  // The fire computer leads for the weapon in use, once the crosshair has been on the enemy for a moment.
  solve(dt,gun){
    const {foe}=this,close=foe&&!this.blocked&&(this.part?.who===foe.id||this.off(foe.centre)<atan2(foe.mech.height*.45,this.depth))
    // Dim sensors take longer.
    this.solved=clamp(this.solved+(close?dt*min(1,this.f.strain.sight)/SOLVE:-dt/SPOIL),0,1)
    this.aim.copy(this.goal)
    if(!foe||!gun)return
    const {spec}=gun,{pos}=this.f.drive,t=flight(spec,hypot(this.goal.x-pos.x,this.goal.z-pos.z),this.goal.y-pos.y-this.f.mech.height*.63)
    this.aim.addScaledVector(this.drift,HOLD*(1-exp(-t/HOLD))*smoothstep(this.solved,0,1)*(homes(spec)?.4:1))
    this.aim.y=max(.3,this.aim.y)
  }
  // Movement as seen from the eye becomes movement as the legs understand it, and the body turns to the aim.
  steer({forward=0,side:across=0}){
    const {drive,mech:{chassis:c}}=this.f,{pos}=drive,rel=wrap(this.yaw-drive.yaw)
    const near=hypot(this.aim.x-pos.x,this.aim.z-pos.z)<c.radius*2,at=near&&this.foe?this.foe.drive.pos:this.aim,to=near&&!this.foe?this.yaw:atan2(at.x-pos.x,at.z-pos.z)
    return {forward:forward*cos(rel)-across*sin(rel),side:forward*sin(rel)+across*cos(rel),steer:clamp(wrap(to-drive.yaw)*3.4/c.turn,-1,1)}
  }
}
