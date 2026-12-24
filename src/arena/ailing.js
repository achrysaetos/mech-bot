// What the broken machinery of a mech shows, at the very place where it sits: oil, sparks, heat, and light that fails.
// The rules say how far each piece is gone (combat/wear.js). Nothing here changes them.
//
// A piece that has begun to go is a `sore`. It lies on the metal in front of the machinery, on the side with the least
// armour. While that armour holds, only a little gets out through the gaps. Once it is gone, there is a black hole with a
// torn edge, and everything comes out of that. What shows follows the load: a joint bleeds when it has to carry or to
// turn, a loader spits when its gun fires, a radiator steams when the mech is hot.
import {Vector3, Quaternion, Color, MathUtils} from 'three'
import {OIL, COOLANT, STEEL} from './effects.js'
import {OPEN, TEAR, RUN} from '../damage/scars.js'
import {DEEP} from '../combat/wear.js'
import {knocks} from '../sound/moments.js'

const {random,min,max,exp,sin,cos,hypot}=Math,{clamp,smoothstep}=MathUtils
const V=()=>new Vector3(),between=(a,b)=>a+random()*(b-a)
const FAILING=2,DEAD=3
const SIDES=['front','rear','side','top'],HIDDEN=2.2 // metres that whole armour counts for when a sore looks for the way out
// The radius of the hole in front of each kind in metres, what is to be seen in it (scars.js), and how much oil runs through it.
const KIND={
  reactor:{hole:1.15,look:0},cooling:{hole:.95,look:.1},feed:{hole:.42,look:.2},
  hip:{hole:.65,look:.2,oil:1},knee:{hole:.65,look:.2,oil:1},ankle:{hole:.42,look:.2,oil:.7},shoulder:{hole:.55,look:.2,oil:.9},elbow:{hole:.42,look:.2,oil:.7},motor:{hole:.45,look:.2,oil:.5},
  optics:{hole:.38,look:.1},barrel:{},gyro:{},thruster:{}
}
const LEG=/^(hip|knee|ankle)$/
const COURSE=[0,1,3,6.5] // metres that oil runs down a leg from a joint at each stage
const GLARE=new Color(1,.8,.56)
const at=V(),way=V(),go=V(),turned=V(),turn=new Quaternion(),home=new Quaternion()

export class Ailing{
  constructor(body){
    const {mech}=body.fighter
    Object.assign(this,{body,sores:new Map(),seen:null,stale:true,power:1,sight:1,surge:0,out:0,back:0,glow:null,flame:{push:1,foul:0}})
    // The thruster that each nozzle belongs to, and how far each piece of machinery is from the outside.
    const jets=Object.values(mech.works).filter(w=>w.kind==='thruster'),far=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
    this.nozzles=mech.jets.map(j=>jets.reduce((a,b)=>a&&far(a.at,j.at)<=far(b.at,j.at)?a:b,null)?.id)
    this.depth={}
  }
  // ---- Where ----
  // The nearest way out for what is wrong in there. A side without armour comes first, as long as a shot gets that deep.
  side(w){
    const {hull,fighter}=this.body,{plate,whole}=fighter.zones[w.zone],{spec}=w,was=this.sores.get(w.id),through=DEEP*fighter.mech.height/13.5
    // A hole stays where it is while its side is open.
    if(was?.open&&plate?.[was.side]<=0)return was.side
    const deep=this.depth[w.id]??=SIDES.map(s=>{const m=hull.mouth(spec,s);return m?m.at.distanceTo(at.fromArray(spec.at)):9})
    let best=0,least=Infinity
    SIDES.forEach((s,i)=>{const far=deep[i]+(whole?.[s]?HIDDEN*plate[s]/whole[s]:0)-(plate?.[s]<=0&&deep[i]<=through?9:0);if(far<least){least=far;best=i}})
    return SIDES[best]
  }
  // Bring the sores in step with the rules. The hull has to be done with its cutting, or they would sit on a plate that is
  // about to go.
  sync(){
    const {fighter,hull,zones}=this.body,{strain,works}=fighter
    for(const s of this.sores.values())if(s.leak&&(s.leak.on!==s.on||!hull.leaks.includes(s.leak))||s.hose&&!hull.ropes.includes(s.hose))this.stale=true
    if(strain===this.seen&&!this.stale||hull.busy)return
    this.seen=strain;this.stale=false
    for(const w of Object.values(works)){
      const zone=zones[w.zone],k=strain.k[w.id]??0
      let s=this.sores.get(w.id)
      if(!k||!zone||zone.gone||zone.stowed||zone.mended===strain){if(s)this.heal(s);continue}
      if(!s)this.sores.set(w.id,s={w,kind:w.spec.kind,push:0,drip:0,hot:0,next:0,leak:null,mark:null,runs:[],oil:0,worked:0,open:false})
      const {plate}=fighter.zones[w.zone],side=this.side(w),open=w.spec.kind==='barrel'?w.stage>0:!plate||plate[side]<=0
      s.k=k;s.stage=fighter.zones[w.zone].lost?DEAD:w.stage;s.gap=open?1:.35
      const moved=s.side!==side||s.open!==open||s.leak&&(s.leak.on!==s.on||!hull.leaks.includes(s.leak))
      if(moved)this.seat(s,side,open)
      if(s.leak&&s.stage>=FAILING)this.ruin(s)
      // To look for the way out takes time, so the others follow in the next pictures.
      if(moved){this.stale=true;return}
    }
  }
  // What comes with it as soon as it fails.
  ruin(s){
    const {hull,fighter,scale}=this.body,{part,on,at:root,normal}=s.leak
    if(s.kind==='optics')hull.blind(s.w.zone)
    // A hose has burst. It thrashes about while there is pressure in it, and then it hangs.
    if(KIND[s.kind].oil&&(s.hose===undefined||s.hose&&!hull.ropes.includes(s.hose)))s.hose=hull.rope(part,on,root,normal,1.8*scale,{on,r:.065,most:24})??null
    // A dead reactor burns where it lies open.
    if(s.kind==='reactor'&&s.stage===DEAD&&s.open&&!hull.leaks.includes(s.fire)&&fighter.alive)s.fire=Object.assign(hull.leak(part,root,normal,'fire',.5,{on}),{left:Infinity,stays:true})
  }
  heal(s){
    const {hull}=this.body
    hull.leaks=hull.leaks.filter(l=>l!==s.leak&&l!==s.fire)
    if(s.hose)hull.cut(x=>x===s.hose)
    for(const m of [s.mark,...s.runs])if(m)hull.scars.drop(m)
    this.sores.delete(s.w.id)
  }
  // Put it on the metal that is in front of the machinery now.
  seat(s,side,open){
    const {body:{hull,scale}}=this,{spec}=s.w,m=hull.mouth(spec,side),{hole,look=0}=KIND[s.kind],r=hole??(s.kind==='barrel'?.3:0)
    hull.leaks=hull.leaks.filter(l=>l!==s.leak)
    for(const old of [s.mark,...s.runs])if(old)hull.scars.drop(old)
    Object.assign(s,{side,open,leak:null,mark:null,runs:[],on:m?.piece,hose:s.hose??undefined})
    if(!m)return
    const normal=m.normal.clone().multiplyScalar(.6).add(m.out).normalize()
    hull.leaks.push(s.leak={part:m.part,on:m.piece,at:m.at,normal,kind:'work',level:1,left:Infinity,stays:true})
    if(r&&open)s.mark=hull.scars.add({part:hull.index[m.part],at:m.at.toArray(),normal:m.normal.toArray(),dir:[look,0,0],r:r*scale,kind:hole?OPEN:TEAR,stretch:1,seed:random(),born:1e9,heat:0,wide:r*scale*2.1,soot:hole?.75:.5,strip:.3,sore:true})
    if(LEG.test(s.kind))s.runs=hull.course(m,s.w.zone,COURSE[DEAD]*scale).map(({part,from,long,way,at,normal})=>
      hull.scars.add({part:hull.index[part],at:at.toArray(),normal:normal.toArray(),dir:way.toArray(),r:.6*scale,kind:RUN,stretch:long/(.6*scale),seed:s.seed??=random(),born:from,heat:s.oil,sore:true}))
  }
  // ---- Moments ----
  hear(e){
    const {body}=this,{fx,hull,fighter}=body
    if(e.type==='breach'||e.type==='zone'||e.type==='crew')this.stale=true
    if(e.type==='breach'){
      // Bolts snap all along the edge of the plates.
      at.fromArray(e.at);way.fromArray(e.dir).negate()
      this.sparks(46,17,1.4);fx.shards(STEEL,...e.at,way.x,way.y+.3,way.z,9,9,.34*body.scale)
      fx.light(at.x+way.x*2,at.y,at.z+way.z*2,GLARE,260,.14)
    }else if(e.type==='step')this.load(LEG,1,e.leg)
    else if(e.type==='land')this.load(LEG,1.6)
    else if(e.type==='jump')this.load(LEG,1.2)
    else if(e.type==='fire')this.fired(e)
    else if(e.type==='stutter')this.out=fighter.cough
    else if(e.type==='misfire'){
      // The rocket burns out in its tube.
      at.fromArray(e.at);way.fromArray(e.dir)
      fx.burst('streamer',at,{size:.7*body.scale,v:way});fx.spray(...e.at,...e.dir,16,9,.03,{wide:.7,heat:.85})
    }else if(e.type==='jam'||e.type==='cleared'){
      const s=this.loader(e.weapon),shut=e.type==='jam'
      if(!s?.leak)return
      this.place(s);this.sparks(shut?30:12,shut?14:9,1.2)
      if(shut)s.hot=1
      // What was stuck in the breech falls out.
      for(let i=shut?1:3;i>0;i--)fx.spit(at,go.copy(way).multiplyScalar(between(2,4)).add(fighter.drive.vel).setY(between(2,4)),.6)
    }else if(e.type==='fail'&&fighter.alive){
      const s=this.sores.get(e.work)
      if(s?.leak)this.place(s);else{at.fromArray(e.at);way.set(sin(fighter.drive.yaw),.3,cos(fighter.drive.yaw))}
      this.sparks([0,9,30,46][e.stage],[0,8,14,17][e.stage],1.3)
      if(e.stage<FAILING)return
      fx.light(at.x+way.x,at.y+way.y,at.z+way.z,GLARE,80*e.stage,.12)
      fx.shards(STEEL,at.x,at.y,at.z,way.x,way.y+.3,way.z,3*e.stage,6,.3*body.scale)
      if(s){s.hot=1;s.push=1.6}
    }
  }
  load(kinds,push,leg){for(const s of this.sores.values())if(kinds.test(s.kind)&&(!leg||s.w.spec.side===leg)){s.push=max(s.push,push);s.jolt=push}}
  loader(weapon){for(const s of this.sores.values())if(s.kind==='feed'&&s.w.spec.weapons.includes(weapon))return s}
  fired({weapon,mount}){
    for(const s of this.sores.values()){
      if(!s.w.spec.mounts?.includes(mount)||!s.w.spec.weapons.includes(weapon))continue
      s.hot=1
      // Powder gas comes back out of a loader that no longer shuts.
      if(s.kind==='feed'&&s.leak&&random()<s.k){this.place(s);this.sparks(14*s.k*s.gap,9,1)}
    }
  }
  // ---- For as long as it lasts ----
  // Leaves the place of a sore in `at` and the way out in `way`.
  place(s){const {hull}=this.body;hull.spot(s.leak,at,0);hull.way(s.leak,way)}
  sparks(count,speed,wide){this.body.fx.spray(at.x+way.x*.15,at.y+way.y*.15,at.z+way.z*.15,way.x,way.y+.15,way.z,count,speed,.034,{wide,life:1.1})}
  chance(rate,dt){return random()<rate*dt}
  update(dt){
    const {fighter:f,hull}=this.body
    this.sync();this.glow=null;hull.shudder=0
    this.pulse(dt)
    if(!dt)return
    this.sight=1
    for(const s of this.sores.values()){
      s.push*=exp(-3.6*dt)
      if(!f.alive){
        if(s.mark)this.heat(s,s.mark.heat*exp(-dt))
        if(s.fire)s.fire.left=min(s.fire.left,60)
        continue
      }
      if(!s.leak)continue
      if(KIND[s.kind].oil)this.joint(s,dt)
      else this[s.kind]?.(s,dt)
      s.jolt=0
    }
  }
  // Glow in steps, because every change goes to the graphics card.
  heat(s,k){if(s.mark)this.body.hull.scars.heat(s.mark,Math.round(clamp(k,0,1)*40)/40)}
  // How the reactor holds up: lamps and eyes sag and surge with it, and go out when it stalls.
  pulse(dt){
    const f=this.body.fighter,s=[...this.sores.values()].find(s=>s.kind==='reactor'),k=s?.k??0
    this.surge+=dt*(2.2+2.6*k)
    const t=this.surge,wave=.5+.5*sin(t*2.1)*(.65+.35*sin(t*.83+1))
    if(f.cough>0){this.out=1;this.back=.3}
    else if(this.out){
      this.out=0
      if(s?.leak){this.place(s);this.sparks(34*s.gap,13,1.3);s.hot=1}
    }
    this.back=max(0,this.back-dt)
    this.beat=wave
    // It comes back in two blinks.
    this.power=!f.alive?1:this.out||this.back>.2||this.back>.08&&this.back<.13?.02:1-k*(.3+.45*wave)
  }
  reactor(s,dt){
    const {scale}=this.body
    this.place(s);s.hot*=exp(-dt*1.4)
    const lit=this.out?.06:min(1,(.3+.35*s.k+.45*s.k*(1-this.beat)+.5*s.hot))
    this.heat(s,lit)
    if(!s.open)return
    this.glow={x:at.x+way.x*1.3*scale,y:at.y,z:at.z+way.z*1.3*scale,size:2.6*scale,left:lit*lit,age:0}
    if(s.stage>=FAILING&&this.chance(1.5*s.k,dt))this.sparks(10,9,1)
  }
  cooling(s,dt){
    const {fx,scale,fighter:f}=this.body,hot=max(smoothstep(f.heat,45,95),f.venting||f.overheated?1:0),{vel}=f.drive
    this.heat(s,smoothstep(f.heat,25,100)*(.3+.3*s.k))
    this.place(s)
    // It whistles out of the torn pipes, thin and straight.
    if(hot&&this.chance(22*hot*s.k*s.gap,dt))fx.burst('hiss',at,{size:(.35+.35*s.k)*scale,v:go.copy(way).addScaledVector(turned.randomDirection(),.12).multiplyScalar(between(9,15)).add(vel)})
    this.bleed(s,COOLANT,dt*(1.2+5*hot)*s.k)
  }
  // It weeps while it is worn. Under pressure it spurts whenever the joint has to work. Dead, it has no pressure left and only
  // runs, and the steel grinds.
  joint(s,dt){
    const {fx,hull,scale,fighter:{drive}}=this.body,{k,stage,gap,kind}=s,{oil}=KIND[kind]
    if(!LEG.test(kind))this.swing(s,dt)
    const {push,hose}=s,dead=stage===DEAD
    this.place(s)
    if(stage>=FAILING&&s.jolt||this.chance(push>.35?5*push*(stage-1):0,dt)){this.sparks((dead?26:9)*min(1.3,push)*gap,dead?12:8,1);if(dead)s.hot=1}
    this.heat(s,s.hot*.3);s.hot*=exp(-dt*2)
    // What is left in there comes out of the end of the hose.
    if(hose?.bob){hose.whip=dead?0:push;at.copy(hose.bob);way.copy(hose.bob).sub(hose.top).normalize();way.y+=.2}
    // It finds its way down the leg, and stays there.
    const far=COURSE[stage]*scale*(s.open?1:.4)
    if(s.oil<far){s.oil=min(far,s.oil+dt*[0,.1,.6,1.2][stage]*(.5+push));for(const m of s.runs)hull.scars.heat(m,Math.round(s.oil*20)/20)}
    this.bleed(s,OIL,dt*oil*[0,1.2,3,7][stage]*(.4+push))
    // The winner lifts its gun close to the camera. Its joints only run then, or the drops fill the sky.
    if(push<.12||fx.match?.phase==='over')return
    const strong=[0,.25,1,.3][stage]*min(1.2,push)*oil
    fx.fluid(OIL,at,go.copy(way).addScaledVector(drive.vel,.1),460*strong*k*gap*dt,3+8*strong,{wide:.13,width:.05*scale,fog:strong>.4&&this.chance(18*gap,dt)?.75*scale:0})
  }
  // How fast the joint turns against the one that carries it.
  swing(s,dt){
    const {fighter:{drive,mech}}=this.body,{joint}=s.w.spec,{parent}=mech.joints[joint],{q}=drive.joints[joint]
    turn.copy(q);if(parent)turn.premultiply(home.copy(drive.joints[parent].q).invert())
    if(s.was)s.push=max(s.push,min(1.3,smoothstep(s.was.angleTo(turn)/dt,.35,2.2)*1.3))
    ;(s.was??=new Quaternion()).copy(turn)
  }
  // Single drops, which leave a trail.
  bleed(s,kind,much){
    const {fx,scale,fighter:{drive}}=this.body
    for(s.drip+=much*(.4+.6*s.gap);s.drip>1;s.drip--)fx.fluid(kind,at,go.copy(drive.vel).multiplyScalar(.7).addScaledVector(way,.7),1,1,{wide:.4,width:.05*scale})
  }
  barrel(s,dt){s.hot*=exp(-dt/(.3+3.4*s.k));this.heat(s,s.hot*(.45+.55*s.k))}
  feed(s,dt){
    const {fx,scale,fighter:f}=this.body,stuck=s.w.spec.weapons.filter(id=>f.weapons[id].jam)
    s.hot*=exp(-dt*(s.stage===DEAD?.16:.5));this.heat(s,s.hot*.75)
    if(!stuck.length)s.worked=0
    if(s.stage<FAILING||s.hot<.1&&!stuck.length)return
    this.place(s)
    // It sparks when the mech strikes it, see the motion and the sound of the same moment. Of two guns on one loader only
    // the one with such a motion moves.
    if(stuck.length){
      const id=stuck.find(id=>f.mech.handling?.guns?.[id]?.jam)??stuck[0],{left,time}=f.weapons[id].jam,t=1-left/time
      if(knocks(f.mech,id).some(k=>s.worked<k&&t>=k)){this.sparks(22,10,1);s.hot=1}
      s.worked=t
    }
    if(this.chance(12*s.hot,dt))fx.burst('ember',at,{size:.3*scale})
    if(this.chance(2.4*s.hot,dt))fx.burst('trail',at,{size:.55*scale,v:f.drive.vel})
  }
  gyro(s){const {drive}=this.body.fighter;this.body.hull.shudder=s.k*min(1,.25+drive.vel.length()/6)}
  // A cracked eye blinks when its wires touch. A dead one is dark, and comes on for a blink now and then.
  optics(s,dt){
    if((s.next-=dt)<-s.long){s.next=s.stage===DEAD?between(1.5,4):between(.3,2.4)/s.k;s.long=between(.05,.16)}
    const touch=s.next<0
    if(touch&&!s.touch&&s.stage>=FAILING){this.place(s);this.sparks(6,6,1)}
    s.touch=touch;s.long??=.1
    this.sight=s.stage===DEAD?(touch?.7:0):touch?.1:1-.3*s.k
  }
  // A thruster that fails gets no even flow: the flame is short, red and sooty, and it coughs.
  thruster(s,dt){
    const {fx,scale,fighter:{drive}}=this.body,on=drive.jet
    if(on<.2){s.cut=0;return}
    if((s.next-=dt)<0){s.cut=s.cut?0:1;s.next=s.cut?between(.07,.2)*(1+s.k):between(.25,1.6)/(.3+s.k);if(!s.cut)s.pop=1}
    this.place(s)
    if(s.pop&&s.k>.3){s.pop=0;this.sparks(12*s.k,12,.7);fx.burst('trail',at,{size:1.1*scale*s.k,v:drive.vel})}
    if(this.chance(9*s.k*on,dt))fx.burst('trail',at.addScaledVector(way,1.6*scale),{size:.7*scale,v:go.copy(way).multiplyScalar(20).add(drive.vel)})
  }
  // How nozzle i burns, for the wake.
  burn(i){
    const {flame}=this,s=this.sores.get(this.nozzles[i])
    flame.push=s?(s.cut?.1:1-.7*s.k):1;flame.foul=s?min(1,s.k*1.25):0
    return flame
  }
}
