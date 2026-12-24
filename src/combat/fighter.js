import {Vector3, Quaternion, MathUtils} from 'three'
import {Drive, turned} from '../mech/drive.js'
import {SOUND, SIDES} from '../mech/works.js'
import {fit, rearm} from './support.js'
import {stageOf} from './wear.js'

const vector=(...v)=>new Vector3(...v),{clamp}=MathUtils,UP=vector(0,1,0)
// The body that every biped has. All other zones are things that it wears or holds.
const BODY=/^(core|head|(arm|leg)[LR])$/
export const IDLE=Object.freeze({forward:0,side:0,steer:0,boost:false,jump:false,aim:null,target:null,primary:false,secondary:false,special:false,
  back:false,hip:false,brace:false,vent:false,swap:false})

// One mech in a battle: its movement, zones, weapons and what ails it.
export class Fighter{
  // support: what the gear of an earlier fighter had left, see combat/support.js.
  constructor({mech,team,name,at=[0,0],yaw=0,support},id,toughness,parts=toughness){
    Object.assign(this,{id,team:team??id,mech,name:name||mech.name,alive:true,heat:0,overheated:false,input:IDLE,
      toughness,parts,stun:0,slows:[],away:new Set(),stowed:new Set(),aloft:new Map(),over:new Set(),wounds:{speed:1,turn:1,jump:true}})
    this.drive=new Drive(mech);this.drive.reset({at,yaw})
    this.zones=Object.fromEntries(Object.keys(mech.zones).map(name=>[name,this.whole(name)]))
    this.weapons=Object.fromEntries(Object.values(mech.weapons).map(w=>[w.id,{id:w.id,spec:w,phase:'ready',clock:0,left:0,turn:0,disabled:false,struck:null,last:null}]))
    // The body shows what its guns are doing.
    this.drive.arms=this.weapons
    // A scene can move the arm as a swap does, without the rules: `staged` is {phase,left,time,dock}.
    Object.defineProperty(this.drive,'swap',{get:()=>this.swap??this.staged})
    this.stamp=-1;this.staged=null
    // Its machinery. `bent` is the way in which a barrel is bent, once something has hit it. combat/wear.js keeps all of it.
    this.works=Object.fromEntries(Object.values(mech.works).map(spec=>[spec.id,{id:spec.id,zone:spec.zone,spec,wear:0,stage:0,bent:null}]))
    this.strain=SOUND;this.crowd={};this.guns={};this.feeds={};this.armOf={};this.turns={}
    for(const w of Object.values(mech.works)){
      this.crowd[w.zone]=(this.crowd[w.zone]??0)+1
      for(const m of w.mounts??[])(this.guns[m]??=[]).push(this.works[w.id])
      if(w.kind==='feed')for(const id of w.weapons)(this.feeds[id]??=[]).push(this.works[w.id])
    }
    for(const [id,{joint}] of Object.entries(mech.mounts)){
      this.turns[id]=[]
      for(let n=joint;n;n=mech.joints[n].parent){
        if(/^(shoulder|elbow|wrist)\./.test(n))this.armOf[id]=n.slice(-1)
        if(n!=='chest'&&mech.joints[n].aim)this.turns[id].push(n)
      }
    }
    // The zones that turn with the chest, when it looks another way than the hips.
    const above=j=>!!j&&(j==='chest'||above(mech.joints[j].parent))
    this.upper=new Set(mech.hit.filter(v=>above(v.joint)).map(v=>v.zone))
    fit(this,support)
  }
  // How much of its gimbal a gun has left. A worn joint does not bring it the last degrees to its target.
  grasp(mount){return Math.min(1,...(this.turns[mount]??[]).map(joint=>this.strain.servo[joint]?.slow??1))**2}
  // The way that a zone looks. Flat on its back the chest looks nowhere, and the hips decide.
  fore(zone){
    const chest=this.upper.has(zone)&&this.drive.heading('chest',[0,0,1]).setY(0)
    return chest&&chest.length()>.3?chest.normalize():turned(vector(0,0,1),this.drive.yaw)
  }
  // The side of a zone that a blow along `dir` meets.
  facing(zone,dir){
    if(dir.y<-.7)return 'top'
    const ahead=-dir.dot(this.fore(zone))
    return ahead>.5?'front':ahead<-.5?'rear':'side'
  }
  // A zone without a scratch.
  whole(name){
    const {hp,vital,plate}=this.mech.zones[name],many=vital?this.toughness:this.parts,max=hp*many
    const sides=()=>plate&&Object.fromEntries(SIDES.map(s=>[s,plate[s]*many]))
    return {name,hp:max,max,vital,lost:false,plate:sides(),whole:sides()}
  }
  system(id){return this.support.find(s=>s.id===id)}
  // Whether it still has a gun that works. What it wears on its back or hip does not count as one.
  get armed(){return Object.values(this.weapons).some(w=>w.spec.kind!=='gear'&&!w.disabled)}
  rearm(){rearm(this)}
  // Remaining health of the weakest vital zone, from 1 to 0.
  get health(){
    return this.alive?Math.min(...Object.values(this.zones).filter(z=>z.vital).map(z=>z.hp/z.max)):0
  }
  // The strongest slow that has not run out.
  get slow(){return this.slows.reduce((a,b)=>a&&a.factor<=b.factor?a:b,null)}
  // What its lost zones cost it: factors on speed and turn, and whether it can still jump.
  assess(){
    this.wounds={speed:1,turn:1,jump:true}
    for(const zone of this.gone){
      const {speed=1,turn=1,jump=true}=this.mech.zones[zone].lost
      this.wounds.speed*=speed;this.wounds.turn*=turn;this.wounds.jump&&=jump
    }
  }
  // Give a zone back `share` of its armour. A zone that was lost works again, with its weapons.
  mend(name,share){
    const z=this.zones[name]
    z.hp=Math.max(z.hp,z.max*share)
    this.restore(name,{plate:z.plate&&Object.fromEntries(SIDES.map(s=>[s,Math.max(z.plate[s],z.whole[s]*share)])),
      works:Object.fromEntries(this.inside(name).map(w=>[w.id,{wear:Math.min(w.wear,1-share),bent:share<1?w.bent:null}]))})
    if(!z.lost)return
    z.lost=false
    for(const id of this.mech.zones[name].weapons)this.weapons[id].disabled=false
    this.assess();this.drive.stand.regain(this.gone);this.touch()
  }
  // The machinery of a zone.
  inside(zone){return Object.values(this.works).filter(w=>w.zone===zone)}
  // What a zone has left of its armour and its machinery, to put it on another mech or to save it, and back again.
  condition(zone){
    const {plate}=this.zones[zone]
    return {plate:plate&&{...plate},works:Object.fromEntries(this.inside(zone).map(({id,wear,bent})=>[id,{wear,bent}]))}
  }
  restore(zone,{plate,works}={}){
    const z=this.zones[zone]
    if(z.plate)Object.assign(z.plate,plate??z.whole)
    for(const w of this.inside(zone)){Object.assign(w,{wear:0,bent:null},works?.[w.id]);w.stage=stageOf(w.wear)}
    this.dirty=true
  }
  // Wear pieces of machinery by hand, for a test, a film or a scene: wound({'knee.L':.7}).
  wound(works){for(const [id,wear] of Object.entries(works)){const w=this.works[id];w.wear=wear;w.stage=stageOf(wear);if(w.spec.kind==='barrel')w.bent??=[.8,-.6]}this.dirty=true}
  get gone(){return Object.values(this.zones).filter(z=>z.lost).map(z=>z.name)}
  // Drop every shot that is being wound up or fired, or that waits for the stance.
  cease(){
    for(const w of Object.values(this.weapons))if(w.phase!=='away')Object.assign(w,{phase:'ready',left:0})
    if(this.recoil)this.recoil.pending=null
    for(const s of this.support)s.cease?.()
  }
  // Put it down somewhere else, at rest. Damage and heat stay.
  station({at,yaw}){
    for(const w of Object.values(this.weapons))Object.assign(w,{phase:'ready',clock:0})
    this.away.clear();this.stun=0;this.slows=[]
    this.drive.reset({at,yaw});this.drive.stand.regain(this.gone);this.touch()
  }
  // Its stance, for pilots and the display, or null for a mech without one.
  get braceState(){
    const {stand}=this.drive,{spec}=stand
    return spec&&{name:spec.name,kind:spec.kind,phase:stand.phase,clock:stand.clock,level:stand.eased,bite:stand.bite}
  }
  // What the stance does to 'cooldown', 'spread', 'windup', 'heat' or 'swap' right now. 1 is no change.
  given(name){return this.drive.stand.given(name)}
  // The kick in kN·s that the mech can take on its feet and right now. A gun's is spec.impulse.
  get kick(){const {standing,limit}=this.drive.stand;return {standing,now:limit}}
  // Ask for the stance for some seconds, as the pilot's button does.
  askBrace(seconds){if(this.recoil)this.recoil.asked=Math.max(this.recoil.asked,seconds)}
  // Why it cannot act or defend itself, and for how long, or null.
  get open(){
    const {drive}=this,{stand}=drive,left=this.recoil?.left||0
    if(drive.fallen)return {why:'fallen',left:drive.fallen}
    if(left)return {why:'thrown',left}
    if(drive.staggered)return {why:'staggered',left:drive.staggered}
    if(stand.phase==='out'&&stand.spec.speed===0)return {why:'rising',left:stand.clock}
    if(this.venting)return {why:'vent',left:this.ventLeft||0}
    return this.overheated?{why:'heat',left:Math.max(0,this.heat-40)/(this.mech.cooling*this.strain.cooling)}:null
  }
  // The hit volumes changed, or the joints moved within a tick.
  touch(){this.stamp=-1}
  // Hit volumes in world space at this tick. Zones that broke off, were thrown or are not carried are left out,
  // and so are the guns that the hand does not hold.
  get volumes(){
    const {drive,mech}=this
    if(this.stamp===drive.tick)return this.cache
    this.stamp=drive.tick
    const heading=new Quaternion().setFromAxisAngle(UP,drive.yaw)
    this.cache=mech.hit.filter(({zone})=>this.zones[zone]&&!this.away.has(zone)&&!this.stowed.has(zone)&&!(this.zones[zone].lost&&mech.zones[zone].sheds)).map(v=>v.shape==='box'
      ?{shape:'box',zone:v.zone,joint:v.joint,body:BODY.test(v.zone),over:mech.zones[v.zone].over,at:drive.locate(v.joint,v.at),half:v.half,turn:heading.clone().multiply(drive.joints[v.joint].q).multiply(new Quaternion(...v.turn))}
      :{shape:'capsule',zone:v.zone,joint:v.joint,body:BODY.test(v.zone),a:drive.locate(v.joint,v.a),b:drive.locate(v.joint,v.b),r:v.r})
    const {middle}=this
    this.reach=Math.max(1,...this.cache.map(v=>v.shape==='box'?middle.distanceTo(v.at)+Math.hypot(...v.half):Math.max(middle.distanceTo(v.a),middle.distanceTo(v.b))+v.r))
    return this.cache
  }
  // What an explosion meets one by one: the mech, and each part that flies on its own. `aloft` holds those by zone,
  // {at,vel} for each. What happens to them does not push the mech.
  get bodies(){
    const {volumes,aloft}=this
    return aloft.size?[volumes.filter(v=>!aloft.has(v.zone)),...[...aloft.keys()].map(zone=>volumes.filter(v=>v.zone===zone))].filter(b=>b.length):[volumes]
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
    if(!this.alive||this.stun>0){this.input={...IDLE,brace:!!this.alive&&!this.drive.fallen&&this.input.brace};return}
    const i={...IDLE,...input},axis=n=>Number.isFinite(n)?clamp(n,-1,1):0
    if(i.aim&&!i.aim.every(Number.isFinite))i.aim=null
    if(Object.values(this.weapons).some(w=>w.spec.kind==='slam'&&w.phase==='windup'))i.jump=false
    this.input={...i,forward:axis(i.forward),side:axis(i.side),steer:axis(i.steer)}
  }
}
