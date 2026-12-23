// How the body gives under a hit, by where it lands and how heavy it is. A shot at the left shoulder
// twists the chest and throws the arm back, one at the knee folds that leg, and a stream of small
// ones makes the whole machine shake and lean. Springs, not clips, so that hits add up.
import {Vector3} from 'three'
import {turned} from './drive.js'

const {PI,exp,tanh,min,max,sqrt,sin,cos}=Math,SIDES=['L','R']
const vector=(...v)=>new Vector3(...v)

// A spring with three axes that swings back to nothing.
class Sway{
  constructor(hz,damp,most){this.w=2*PI*hz;this.damp=damp;this.most=most;this.at=vector();this.speed=vector()}
  reset(){this.at.set(0,0,0);this.speed.set(0,0,0)}
  kick(v,k=1){this.speed.addScaledVector(v,k*this.w)}
  step(dt){
    const {at,speed,w,damp}=this
    speed.addScaledVector(at,-w*w*dt).multiplyScalar(exp(-2*damp*w*dt));at.addScaledVector(speed,dt)
  }
  // Never further than `most`, however much comes in.
  get(axis){const v=this.at[axis];return this.most*tanh(v/this.most)}
}

const spot=vector(),line=vector(),lever=vector(),twist=vector()
export class Reel{
  // `loose` above 1 makes a body give more and swing longer.
  constructor(drive,{hz=1.5,loose=1}={}){
    const {mech}=drive,at=n=>vector(...mech.joints[n].at),damp=.34/loose
    this.drive=drive;this.size=mech.height/13.5;this.loose=loose
    this.pivot=Object.fromEntries(['chest','neck','shoulder.L','shoulder.R','waist'].map(n=>[n,at(n)]))
    // The chest bends from the small of the back, so a shot into the middle of it still throws it back.
    this.pivot.chest.y-=1.15*this.size;this.pivot.waist.y-=1.6*this.size
    this.trunk=new Sway(hz,damp,.55);this.hips=new Sway(hz*.8,damp*1.15,.3);this.slide=new Sway(hz*.9,.5,1.1*this.size)
    this.neck=new Sway(hz*1.9,.3,.5)
    this.arm={L:new Sway(hz*1.15,damp,.9),R:new Sway(hz*1.15,damp,.9)}
    this.knee={L:new Sway(hz*1.05,.55,1),R:new Sway(hz*1.05,.55,1)}
    this.shock=new Sway(9,.16,.05)
    this.all=[this.trunk,this.hips,this.slide,this.neck,this.shock,...Object.values(this.arm),...Object.values(this.knee)]
  }
  reset(){for(const s of this.all)s.reset()}
  // A hit at a point of the world, flying along `dir`. `power` is its push as a share of what the mech
  // can take on its feet.
  hit({at,dir,power,joint=''}){
    const {drive,size,pivot}=this,p=this.loose*min(2.2,power)
    turned(spot.fromArray(at).sub(drive.pos),-drive.yaw);turned(line.fromArray(dir),-drive.yaw).normalize()
    // Sharp hits are felt more than their push alone would say.
    const felt=.06*sqrt(p)+p,arm=(from,reach)=>twist.crossVectors(lever.copy(spot).sub(from).divideScalar(reach*size).clampLength(0,1.4),line)
    this.trunk.kick(arm(pivot.chest,3),.72*felt)
    this.hips.kick(arm(pivot.waist,7),.3*felt)
    this.slide.kick(vector(line.x,-.55,line.z),.85*size*felt)
    this.shock.kick(arm(pivot.chest,3),.03+.05*min(1,p))
    const side=joint.split('.')[1]
    if(/^(neck|head)/.test(joint))this.neck.kick(arm(pivot.neck,1.2),.8*felt)
    else this.neck.kick(arm(pivot.chest,3),-.42*felt)
    if(/^(shoulder|elbow|wrist)/.test(joint)&&side)this.arm[side].kick(arm(pivot['shoulder.'+side],2.2),.9*felt)
    if(/^(hip|knee|ankle)/.test(joint)&&side)this.knee[side].kick(vector(line.x,1,line.z),1.3*felt)
  }
  step(dt){for(const s of this.all)s.step(dt)}
  get busy(){return this.all.some(s=>s.at.lengthSq()>1e-8||s.speed.lengthSq()>1e-6)}
  // Write to the rig. `legs` is how much of the body still stands on its feet.
  pose(rig,legs=1){
    if(!this.busy)return
    const {trunk,hips,slide,neck,arm,knee,shock,size}=this,all=(s,k=1)=>[s.get('x')*k,s.get('y')*k,s.get('z')*k]
    rig.turn('chest',...all(trunk));rig.turn('neck',...all(neck))
    rig.kick('chest',...all(shock))
    for(const s of SIDES){const [x,y,z]=all(arm[s]);rig.turn('shoulder.'+s,x,y*.5,z);rig.turn('elbow.'+s,-Math.abs(x)*.4,0,0)}
    if(!legs)return
    // A struck knee drops its side of the body.
    const l=max(0,knee.L.get('y')),r=max(0,knee.R.get('y'))
    rig.turn('base',hips.get('x')*legs,hips.get('y')*legs,(hips.get('z')+.3*(r-l))*legs)
    rig.move('base',slide.get('x')*legs,(min(0,slide.get('y'))-.95*size*(l+r))*legs,(slide.get('z')+.4*size*(l+r))*legs)
  }
}
