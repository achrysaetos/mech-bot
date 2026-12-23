// How the kick of a gun travels through a mech: gun, arm, chest, hips. Each is a weight on a spring, and
// what one spring passes on is what pushes the next, so the wave runs down the body by itself, arrives
// later and softer in every heavier part, and swings back the same way.
// Forces keep their line: a rifle at the hip twists the body, a howitzer above the shoulders tips it.
import {Vector3, Quaternion} from 'three'
import {CARRIED} from './carried.js'

const {exp,sqrt,acos,PI,min,max,hypot}=Math,TAU=2*PI
// A spring that is hit with speed v swings out to v/(w*peak).
const peak=z=>exp(z/sqrt(1-z*z)*acos(z))
// One weight on a spring, in three axes. `out` is the push that it hands on.
class Link{
  constructor(hz,damp){this.own=TAU*hz;this.z=damp;this.pace(1);this.reset()}
  reset(){this.x=[0,0,0];this.v=[0,0,0];this.out=[0,0,0]}
  // A heavier gun swings slower, and just as far.
  pace(by){this.w=this.own*by;this.rise=this.w*peak(this.z)}
  hit(way,reach){for(let i=0;i<3;i++)this.v[i]+=way[i]*reach*this.rise}
  step(push,dt,ease=1){
    const {w,z,x,v,out}=this
    for(let i=0;i<3;i++){
      out[i]=w*w*x[i]+2*z*w*v[i]
      v[i]+=(push[i]*ease-out[i])*dt;x[i]+=v[i]*dt
    }
  }
  get still(){return this.x.every(n=>Math.abs(n)<1e-5)&&this.v.every(n=>Math.abs(n)<1e-4)}
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const O=[0,0,0]
// Joints stiffen towards the end of their travel. Without it a gun that is too big for a light mech swings it
// round like a door. In metres for the run of a gun, else in radians.
const RUN=1.3,CLIMB=.42,TWIST=.3,soft=(x,most)=>most*Math.tanh(x/most)
const LIGHT=4   // tonnes of a gun that swings at the pace of the arm
const WEAK=[.7,.38] // how much further a shot throws an arm or a mount whose drive is dead, and how much slower it comes back
// How big a shot looks for its share of what the body can take: a bullet is seen, a cannon is not absurd.
const size=share=>min(2.3,1.55*share**.62)

// Frequencies in Hz, reach in metres and radians for a kick of a third of what the body can take.
//   arm    [hz, damp, metres the gun runs back, radians the muzzle climbs]
//   gear   the same for a gun on the back or the chest
//   chest  [hz, damp, twist]    hips [hz, damp, shift, sink]
//   head, hold    how much of the turn of the chest the head and the arms take back
export const KICK={arm:[2.9,.5,.62,.16],gear:[4.2,.45,.3,.03],chest:[1.65,.42,1],hips:[1.1,.45,1,.35],head:.55,hold:.45}

const point=new Vector3(),axis=new Vector3(),turn=new Quaternion()
export class Kickback{
  constructor(drive){
    const {mech,tempo=1}=drive,given=mech.handling?.kick||{},row=name=>given[name]||KICK[name]
    this.drive=drive;this.head=given.head??KICK.head;this.hold=given.hold??KICK.hold
    const slow=n=>n/tempo
    this.guns={}
    this.links={}
    for(const {mounts,id,mass} of Object.values(mech.weapons))for(const mount of mounts){
      // The first of these joints that the gun hangs from carries it.
      let joint=mech.mounts[mount].joint,side=null,carrier=joint
      for(let n=joint;n;n=mech.joints[n].parent)if(/^shoulder\.[LR]$/.test(n))side=n.at(-1)
      if(!side)while(mech.joints[carrier].parent&&!['chest','base','waist'].includes(mech.joints[carrier].parent))carrier=mech.joints[carrier].parent
      const [hz,damp,reach,climb]=row(side?'arm':'gear')
      if(side)carrier='arm'+side
      ;(this.guns[id]??={})[mount]={side,carrier,climb:CARRIED[mech.weapons[id].item]?.climb??climb,pace:min(1,sqrt(LIGHT/(mass||LIGHT)))}
      this.links[carrier]??={side,joint:side?null:carrier,drives:side?['shoulder.'+side,'elbow.'+side]:['motor.'+carrier],reach,weak:0,run:new Link(slow(hz),damp),lift:new Link(slow(hz)*.72,.55),rattle:new Link(9,.22),arm:[0,0,0],from:[0,0,0]}
    }
    const [ch,cd,twist]=row('chest'),[hh,hd,shift,sink]=row('hips')
    Object.assign(this,{twist,shift,sink,chest:new Link(slow(ch),cd),bend:new Link(slow(ch),cd),hips:new Link(slow(hh),hd)})
    this.all=[this.chest,this.bend,this.hips,...Object.values(this.links).flatMap(l=>[l.run,l.lift,l.rattle])]
    this.reset()
  }
  reset(){for(const l of this.all)l.reset();this.asleep=true;this.shots=0}
  // A shot of `share` of what the body can take on its feet, along dir from the muzzle `at`, both in the
  // mech's own frame. `climb` is how much of its throw the muzzle makes. Without a mount, the first one kicks.
  shot(weapon,share,at,dir,{climb=1,mount}={}){
    const mounts=this.guns[weapon]||{},gun=mounts[mount]||Object.values(mounts)[0]
    if(!gun||!(share>0))return
    const link=this.links[gun.carrier],{k}=this.drive.strain,weak=max(...link.drives.map(id=>k[id]??0)),s=size(share)/size(1/3)*(1+WEAK[0]*weak),back=dir.map(n=>-n),waist=this.drive.joints.chest.p
    link.from=[at[0]-waist.x,at[1]-waist.y,at[2]-waist.z]
    const pace=gun.pace*(1-WEAK[1]*weak)
    link.weak=weak;link.run.pace(pace);link.lift.pace(pace)
    link.run.hit(back,link.reach*s)
    // The muzzle climbs and swings a little outwards, never twice the same.
    const drift=((this.shots++*2654435761>>>0)/4294967296-.5)*.9+(gun.side==='R'?-.25:gun.side==='L'?.25:0)
    link.lift.hit([-1,drift,0],gun.climb*s*climb)
    if(share<.12)link.rattle.hit([-1,drift*2.2,0],.022*sqrt(share/.02)*climb)
    this.asleep=false
  }
  // `hold` is how firmly the stance ties the body down: 1 on its feet, more in the brace.
  step(dt,hold=1){
    if(this.asleep)return
    const force=[0,0,0],moment=[0,0,0],ease=1/hold
    for(const l of Object.values(this.links)){
      l.run.step(O,dt);l.lift.step(O,dt);l.rattle.step(O,dt)
      const m=cross(l.from,l.run.out)
      for(let i=0;i<3;i++){force[i]+=l.run.out[i];moment[i]+=m[i]}
    }
    this.bend.step(moment,dt,.02*ease*this.twist);this.chest.step(force,dt,.3*ease);this.hips.step(this.chest.out,dt,.34*ease*this.shift)
    this.asleep=this.all.every(l=>l.still)
  }
  // Where the body leans under the kick, in its own frame: for what stands by it, such as the feet.
  get lean(){return this.hips.x}
  pose(rig){
    if(this.asleep)return
    const {joints,mech}=this.drive,{x:h}=this.hips,{x:c}=this.chest,{hold}=this,b=this.bend.x.map(n=>soft(n,TWIST))
    // Into the frame of a joint's parent.
    const kick=(joint,x,y,z)=>{
      const {parent}=mech.joints[joint]
      axis.set(x,y,z)
      if(parent)axis.applyQuaternion(turn.copy(joints[parent].q).invert())
      rig.kick(joint,axis.x,axis.y,axis.z)
    }
    for(const l of Object.values(this.links)){
      const d=l.run.x.map(n=>soft(n,RUN)),most=CLIMB*(1+WEAK[0]*l.weak),climb=soft(l.lift.x[0],most)+l.rattle.x[0],swing=soft(l.lift.x[1],most)+l.rattle.x[1]
      if(l.side){
        // The elbow is driven back and the forearm keeps its line: the gun runs back level.
        const s=joints['shoulder.'+l.side].p,e=joints['elbow.'+l.side].p,a=[e.x-s.x,e.y-s.y,e.z-s.z],long=max(1e-6,hypot(...a)**2)
        const [x,y,z]=cross(a,d).map(n=>n/long)
        kick('shoulder.'+l.side,x+climb*.35-b[0]*hold,y+swing*.35-b[1]*hold,z-b[2]*hold)
        kick('elbow.'+l.side,-x+climb*.65,-y+swing*.65,-z)
      }else kick(l.joint,climb,swing,0)
    }
    kick('chest',b[0],b[1],b[2])
    rig.turn('neck',-b[0]*this.head,-b[1]*this.head,-b[2]*this.head)
    rig.move('base',h[0]+c[0]*.2,h[1]-hypot(h[0],h[2])*this.sink,h[2]+c[2]*.2)
    rig.turn('base',h[2]*.16,-b[1]*.12,-h[0]*.16)
    rig.turn('waist',0,b[1]*.35,0)
  }
}
