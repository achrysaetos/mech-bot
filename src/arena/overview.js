// The sight of the high view. Here the hand moves the crosshair over the picture, and the picture stays
// where it is: only the player turns it round the mech. Near an enemy the crosshair is carried along, so
// that a part can be picked while both of them move.
//
// `cross` is the place of the crosshair, right and up of the middle, where the view is one deep.
import {Vector3, MathUtils} from 'three'
import {wrap} from '../mech/drive.js'
import {cast, first} from '../combat/shapes.js'
import {Sight, heading} from './sight.js'

const {sin,cos,atan,atan2,tan,hypot,min,max,abs,exp,PI}=Math,{clamp,lerp:mix,smoothstep}=MathUtils,deg=PI/180
const LATE=.18            // seconds until most of an enemy's change of course is followed
const NEAR=2.5*deg        // it locks on this close to the outline of an enemy
const HELD=[1.5*deg,6*deg]// it is carried along this close to the outline, and not at all beyond the second
const FORGET=2.5          // seconds until an enemy out of sight is given up
const SWING=.45           // seconds that the view takes to turn to the next enemy
const FAR=300,PICK=.3     // metres that it sees, and by how much a part is easier to hit with the crosshair than with a shell
const EDGE=.95            // share of the picture that the crosshair can move in
const TOP=.62             // an enemy stands below this share of the upper half, where the clock and the bars are
const FLAT=-.3,HIGH=.35    // the view never looks flatter than this, and the eye comes down by this share of the way
const SIDE=.52,TEND=1.4   // share of the half width that an enemy may stray to before tend() turns the view, and its fastest turn in rad/s
const to=new Vector3(),way=new Vector3(),start=new Vector3()

export class Overview extends Sight{
  get size(){return atan2(this.foe.mech.height*.5,this.foe.centre.distanceTo(this.eye))}
  // Looking up at an enemy far ahead hardly lowers the eye, which has to stay above the walls.
  stand(yaw,pitch,out){return super.stand(yaw,mix(this.rig.tilt,pitch,HIGH),out)}
  settle(){
    const [x,y]=this.cross??=[0,0],{yaw,pitch}=this
    this.stand(yaw,pitch,this.eye)
    heading(yaw,pitch,this.dir)
    this.dir.x-=cos(yaw)*x+sin(yaw)*sin(pitch)*y;this.dir.z+=sin(yaw)*x-cos(yaw)*sin(pitch)*y;this.dir.y+=cos(pitch)*y
    this.dir.normalize()
  }
  // Where a point is on the picture, or null behind the eye.
  onto(point){
    const {yaw,pitch}=this,{x,y,z}=to.copy(point).sub(this.eye),flat=sin(yaw)*x+cos(yaw)*z,deep=flat*cos(pitch)+y*sin(pitch)
    return deep<1?null:[(sin(yaw)*z-cos(yaw)*x)/deep,(y*cos(pitch)-flat*sin(pitch))/deep]
  }
  put(x,y){
    const tall=tan(this.rig.fov*deg/2)*EDGE,wide=tall*(this.aspect??16/9)
    this.past=abs(x)>wide||abs(y)>tall
    this.cross=[clamp(x,-wide,wide),clamp(y,-tall,tall)]
    this.settle()
  }
  // Bring the crosshair to a point, or some of the way.
  carry(point,k=1){
    const at=k>0&&this.onto(point)
    if(at)this.put(mix(this.cross[0],at[0],k),mix(this.cross[1],at[1],k))
  }
  // Only the edge of the picture holds the crosshair back from a point beyond it, so that point stays.
  pin(){
    const at=this.past&&way.copy(this.point)
    super.pin()
    if(at)this.point.copy(at)
  }
  // The hand moves the crosshair, but the short swing to the next enemy ends first.
  move(x,y){
    if(this.swing||!x&&!y)return
    const [a,b]=this.went??=[0,0]
    this.hold=null;this.went=[a+x,b+y]
    this.put(this.cross[0]+x,this.cross[1]+y);this.past=false;this.pin()
  }
  // The free cursor is somewhere else than the crosshair once an enemy has carried that along. They come
  // together again while the hand moves, but never against the hand.
  cursor(x,y){
    const [a,b]=this.cross,[u,v]=this.mouse??[x,y],dx=x-u,dy=y-v,k=min(1,hypot(dx,dy)/(tan(this.rig.fov*deg/2)*.5))
    const near=(d,gap)=>d+clamp(gap*k,-abs(d)/2,abs(d)/2)
    this.move(near(dx,u-a),near(dy,v-b));this.mouse=[x,y]
  }
  offset(){}
  // The player turns the view. What the crosshair holds stays under it.
  turn(left){
    if(this.swing||!left)return
    this.yaw=wrap(this.yaw+left);this.settle()
    if(this.foe)this.carry(this.point,this.grip)
    this.pin()
  }
  // Turn by itself to keep the enemy in the picture, or to find him again.
  tend(dt){
    if(this.swing)return
    const {foe}=this,wide=tan(this.rig.fov*deg/2)*(this.aspect??16/9)
    if(!foe){
      if(this.battle.tick%60)return
      const aside=e=>abs(wrap(this.toward(e.centre)-this.yaw)),near=this.foes.filter(e=>this.shows(e)).sort((a,b)=>aside(a)-aside(b))[0]
      if(near)this.swing={id:near.id,at:near.centre.clone(),left:SWING};else this.next()
      return
    }
    const at=this.onto(foe.centre),out=at?abs(at[0])/wide-SIDE:1
    if(out>0)this.turn(-Math.sign(at?at[0]:1)*min(1,out*2.5)*TEND*dt)
  }
  // How firmly the crosshair is held by the enemy that it is locked on, from 0 to 1.
  get grip(){const {size}=this;return 1-smoothstep(this.off(this.foe.centre),size+HELD[0],size+HELD[1])}
  tap(x,y){
    this.swing=null;this.put(x,y);this.past=false;this.look()
    const {part}=this
    if(part)this.take(this.battle.fighters[part.who])
    this.hold=part?.zone??null;this.pin()
  }
  // Which way the mech would have to turn its view to look at a point.
  toward(p){const {pos}=this.f.drive;return atan2(p.x-pos.x,p.z-pos.z)}
  take(e,snap=false){
    this.lock=e?.id??null;this.unseen=0;this.swing=this.hold=null;this.past=false;this.drift.set(0,0,0)
    if(!e)return
    if(snap){
      this.yaw=this.toward(e.centre)
      for(let i=0;i<8;i++){this.settle();this.lean(1)}
      this.settle();this.carry(e.centre)
    }
    this.settle();this.pin()
  }
  track(dt,gun=null){this.lean(dt);super.track(dt,gun)}
  // It looks down on the ground around the mech. For an enemy far ahead it looks up, just enough to have
  // him in the picture.
  lean(dt){
    const {eye,rig}=this,wide=atan(tan(rig.fov*deg/2)*(this.aspect??16/9))
    let want=rig.tilt
    const ahead=this.foes.filter(e=>this.shows(e)&&abs(wrap(atan2(e.drive.pos.x-eye.x,e.drive.pos.z-eye.z)-this.yaw))<wide),{pos}=this.f.drive
    const foe=ahead.find(e=>e.id===this.lock)??ahead.sort((a,b)=>a.drive.pos.distanceTo(pos)-b.drive.pos.distanceTo(pos))[0]
    if(foe){
      const {x,z}=foe.drive.pos,top=foe.drive.altitude+foe.mech.height
      want=clamp(atan2(top-eye.y,hypot(x-eye.x,z-eye.z))-atan(tan(rig.fov*deg/2)*TOP),want,FLAT)
    }
    this.pitch+=(want-this.pitch)*(1-exp(-dt*1.8))
  }
  swingBy(dt){
    const {swing}=this,{id,at}=swing,e=this.battle.fighters[id]
    if(e&&!e.alive){this.swing=null;return}
    // `next` asks for a short swing, but here the whole picture goes round.
    const left=swing.time??=SWING,k=min(1,dt/left),goal=e?.centre??at
    this.yaw=wrap(this.yaw+wrap(this.toward(goal)-this.yaw)*k);this.settle();this.carry(goal,k)
    swing.time-=dt
    if(swing.time<=0)e?this.take(e):this.swing=null
  }
  follow(dt){
    const {foe}=this
    if(!foe?.alive){this.lock=null;this.acquire();return}
    const seen=this.shows(foe),{drive}=foe
    this.unseen=seen?0:this.unseen+dt
    if(this.unseen>FORGET||this.off(foe.centre)>this.size+HELD[1]){this.lock=null;return}
    way.copy(drive.vel).add(drive.push).setY(drive.altitude>0?drive.vy:0)
    if(!seen)way.set(0,0,0)
    this.drift.lerp(way,1-exp(-dt/LATE))
    this.point.addScaledVector(this.drift,dt)
    if(this.hold&&seen){const at=this.where(foe,this.hold);if(at)this.point.lerp(at,1-exp(-dt/.22));else this.hold=null}
    this.carry(this.point,this.grip)
  }
  acquire(){
    let best=NEAR,pick=null
    for(const e of this.foes){
      const off=this.off(e.centre)-atan2(e.mech.height*.5,e.centre.distanceTo(this.eye))
      if(off<best&&this.sees(e)){best=off;pick=e}
    }
    if(pick)this.take(pick)
  }
  // Of a leg that the hull hides half of, the piece nearest to the crosshair.
  where(e,zone){
    let best=Infinity,at=null
    for(const v of e.volumes)if(v.zone===zone){const mid=v.shape==='box'?v.at.clone():v.a.clone().lerp(v.b,.5),d=mid.distanceTo(this.point);if(d<best){best=d;at=mid}}
    return at
  }
  // From up here scenery hides nobody whom the crosshair has found: it is dissolved.
  probe(dir){
    const {eye,f,battle}=this,near=this.clear(dir)
    way.copy(dir).multiplyScalar(FAR)
    const wall=battle.solids.reduce((t,s)=>{const hit=cast(eye,way,s,.1,t);return hit<t&&hit*FAR>near?hit:t},1),floor=way.y<0?-eye.y/way.y:1
    let t=min(1,floor),part=null
    for(const e of battle.fighters){
      if(!e.alive||e.team===f.team||!this.shows(e))continue
      const hit=first(eye,way,e.volumes,PICK,e.id===this.lock?t:min(t,wall))
      if(hit){t=hit.t;part={who:e.id,zone:hit.zone}}
    }
    if(!part&&wall<t)return {far:wall*FAR,part,solid:true}
    return {far:t*FAR,part,solid:false}
  }
  look(){
    const {eye,dir,f,foe}=this,{far,part,solid}=this.probe(dir)
    this.part=part
    // Another enemy is only taken when the hand has just gone there, not when he walks through the picture.
    const [x,y]=this.went??=[0,0];this.went=[x*.98,y*.98]
    if(part&&part.who!==this.lock&&!this.swing&&(!foe||hypot(x,y)>.02)){this.take(this.battle.fighters[part.who]);this.part=part}
    // Beside the enemy the guns meet at its distance, or on the floor in front of it. With nobody there they shoot level, at the height of a
    // mech's body over the point on the ground.
    const level=dir.y<0?(eye.y-f.drive.pos.y-f.mech.height*.45)/-dir.y:FAR
    this.range=part||solid&&!foe?far:foe?solid?this.depth:min(this.depth,far):min(level,FAR)
    this.goal.copy(eye).addScaledVector(dir,this.range)
    this.ground=part||solid||foe?null:min(far,FAR)
  }
  solve(dt,gun){
    // What counts is whether the gun has a clear line, from the body to the muzzle and on, as the battle
    // traces it. A shell in a high arc goes over the wall.
    this.blocked=false
    if(gun&&!gun.spec.lob){
      const {mounts}=gun.spec,{at}=this.f.drive.muzzle(mounts[gun.turn%mounts.length]),meet=()=>this.battle.solids.reduce((t,s)=>min(t,cast(start,way,s,.15,t)),1)
      start.copy(this.f.drive.pos).setY(at.y);way.copy(at).sub(start)
      if(meet()<1)this.blocked=true
      else{start.copy(at);way.copy(this.goal).sub(start);this.blocked=(1-meet())*way.length()>2.5}
    }
    super.solve(dt,gun)
    // Bombs go for the floor itself.
    if(this.ground&&gun?.spec.drop)this.aim.copy(this.eye).addScaledVector(this.dir,this.ground)
  }
}
