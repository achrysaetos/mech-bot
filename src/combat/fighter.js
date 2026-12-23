import {Vector3, Quaternion, MathUtils} from 'three'
import {Drive} from '../mech/drive.js'

const vector=(...v)=>new Vector3(...v),{clamp}=MathUtils,UP=vector(0,1,0)
export const IDLE=Object.freeze({forward:0,side:0,steer:0,boost:false,jump:false,aim:null,target:null,primary:false,secondary:false,special:false,
  brace:false,vent:false,swap:false,smoke:false,guard:false})

// One mech in a battle: its movement, zones, weapons and what ails it.
export class Fighter{
  constructor({mech,team,name,at=[0,0],yaw=0},id,toughness){
    Object.assign(this,{id,team:team??id,mech,name:name||mech.name,alive:true,heat:0,overheated:false,input:IDLE,
      stun:0,slows:[],away:new Set(),stowed:new Set(),over:new Set(),wounds:{speed:1,turn:1,jump:true}})
    this.drive=new Drive(mech);this.drive.reset({at,yaw})
    this.zones=Object.fromEntries(Object.values(mech.zones).map(z=>[z.name,{name:z.name,hp:z.hp*toughness,max:z.hp*toughness,vital:z.vital,lost:false}]))
    this.weapons=Object.fromEntries(Object.values(mech.weapons).map(w=>[w.id,{id:w.id,spec:w,phase:'ready',clock:0,left:0,turn:0,disabled:false,struck:null,last:null}]))
    this.stamp=-1
  }
  // Remaining health of the weakest vital zone, from 1 to 0.
  get health(){
    return this.alive?Math.min(...Object.values(this.zones).filter(z=>z.vital).map(z=>z.hp/z.max)):0
  }
  // The strongest slow that has not run out.
  get slow(){return this.slows.reduce((a,b)=>a&&a.factor<=b.factor?a:b,null)}
  // The hit volumes changed, or the joints moved within a tick.
  touch(){this.stamp=-1}
  // Hit volumes in world space at this tick. Zones that broke off or were thrown are left out,
  // and so are the guns that the hand does not hold.
  get volumes(){
    const {drive,mech}=this
    if(this.stamp===drive.tick)return this.cache
    this.stamp=drive.tick
    const heading=new Quaternion().setFromAxisAngle(UP,drive.yaw)
    this.cache=mech.hit.filter(({zone})=>!this.away.has(zone)&&!this.stowed.has(zone)&&!(this.zones[zone].lost&&mech.zones[zone].sheds)).map(v=>v.shape==='box'
      ?{shape:'box',zone:v.zone,at:drive.locate(v.joint,v.at),half:v.half,turn:heading.clone().multiply(drive.joints[v.joint].q).multiply(new Quaternion(...v.turn))}
      :{shape:'capsule',zone:v.zone,a:drive.locate(v.joint,v.a),b:drive.locate(v.joint,v.b),r:v.r})
    const {middle}=this
    this.reach=Math.max(1,...this.cache.map(v=>v.shape==='box'?middle.distanceTo(v.at)+Math.hypot(...v.half):Math.max(middle.distanceTo(v.a),middle.distanceTo(v.b))+v.r))
    return this.cache
  }
  // Where it stands or flies.
  get middle(){return this.drive.pos.clone().setY(this.drive.altitude)}
  // The point that missiles and simple pilots aim for: the middle of the first vital volume.
  get centre(){
    const v=this.volumes.find(v=>this.zones[v.zone].vital)
    return v?v.shape==='box'?v.at.clone():v.a.clone().lerp(v.b,.5):this.middle.setY(this.drive.altitude+this.mech.height/2)
  }
  // What the pilot asks for, within what the mech can do.
  obey(input){
    if(!this.alive||this.stun>0){this.input=IDLE;return}
    const i={...IDLE,...input},axis=n=>Number.isFinite(n)?clamp(n,-1,1):0
    if(i.aim&&!i.aim.every(Number.isFinite))i.aim=null
    if(Object.values(this.weapons).some(w=>w.spec.kind==='slam'&&w.phase==='windup'))i.jump=false
    this.input={...i,forward:axis(i.forward),side:axis(i.side),steer:axis(i.steer)}
  }
}
