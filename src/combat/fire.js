// Burning fuel. A gob of it sticks to the part that it hits, runs along a wall that it meets at an angle, and lies
// on the floor as a patch of fire. Everything that burns takes damage, and its machine gets hot. An item brings
// these rules along with `rules:fire`, once for each battle. Interface: README.md, "Fire".
import {Vector3, MathUtils} from 'three'
import {cast, first, gap} from './shapes.js'

const {min,max,abs,sin,cos,hypot,PI}=Math,{clamp}=MathUtils,vector=(...v)=>new Vector3(...v)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)

export const BURN=12          // damage a second that one burning part takes
export const FIRE={
  most:4,                     // seconds of fuel that stay on one part. The rest is wasted
  heat:6,gun:12,hot:80,       // heat a second from one burning part, and from a gun that burns. Fire alone gets a mech this hot, and its own guns do the rest
  blown:3,gale:[7,17],        // how much faster fuel goes out in the wind of a dash, and the speeds where that begins and is full
  wade:1.2,                   // seconds that legs go on burning once they are out of the flames
  reach:1.1,near:.25,         // a gob splashes this many metres round where it hits, and the share of it that other parts there get
  past:.4                     // the share that goes past a shield, onto what is behind it
}
const STAND=15,PULSE=30       // ticks between two looks at who stands in the fire, and between two bites of it
const SLIDES=2,GRIP=.72,LIFT=.1 // how often a gob runs along a wall, the speed that it keeps, and how far it comes off again
const PATCH={gap:1.5,from:1,by:.14,to:2.1,count:40}  // metres between two patches, how wide one starts and grows with each gob, and how many there are at once
const LICK=.3                 // metres that the flames of a patch reach past its edge
const VALVE=[.28,.12],GLOW=[2.6,7]                    // seconds until the valve is open and shut, and until the nozzle glows and is dark
const flat=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// The way out of whatever stopped a gob at p: the piece of scenery next to it, or the wall round the arena.
export function outward(p,solids,out=vector()){
  let near=.8
  out.set(-p.x,0,-p.z).normalize()
  for(const s of solids){
    if(s.shape==='pillar'){
      const x=p.x-s.x,z=p.z-s.z,far=hypot(x,z)||1e-6,side=far-s.r,up=p.y-s.height,d=max(side,up)
      if(d<near){near=d;side>=up?out.set(x/far,0,z/far):out.set(0,1,0)}
      continue
    }
    const {x,z,yaw}=s.piece??s,c=cos(yaw),n=sin(yaw),px=p.x-x,pz=p.z-z,u=px*c-pz*n,w=px*n+pz*c
    for(const [x0,y0,z0,x1,y1,z1] of s.boxes??[[-s.half[0],0,-s.half[2],s.half[0],s.height,s.half[2]]]){
      const faces=[[x0-u,-1,0,0],[u-x1,1,0,0],[p.y-y1,0,1,0],[y0-p.y,0,-1,0],[z0-w,0,0,-1],[w-z1,0,0,1]]
      const [d,i,j,k]=faces.reduce((a,b)=>b[0]>a[0]?b:a)
      if(d<near){near=d;out.set(i*c+k*n,j,k*c-i*n)}
    }
  }
  return out
}

const loose=new WeakMap()
// What flies out of a canister that bursts: the gobs of its weapon.
const gobs=spec=>{
  if(!loose.has(spec))loose.set(spec,{...spec,round:'fuel',family:'stream',push:0,splash:0,lob:false,drop:22,radius:.25,range:40,...spec.spills,spills:null,damage:BURN*spec.spills.fuel})
  return loose.get(spec)
}

export const fire=battle=>{
  const lit=battle.fighters.map(()=>({})),v=vector(),n=vector()
  for(const f of battle.fighters)douse(f)
  function douse(f){f.fire={};f.burning=0;lit[f.id]={}}

  function soak(by,spec,e,zone,seconds,dir,least=0){
    const had=e.fire[zone]??0
    e.fire[zone]=min(FIRE.most,max(had+seconds,least))
    lit[e.id][zone]={by,spec,dir:dir.clone(),id:lit[e.id][zone]?.id??++battle.count}
    if(!e.burning){e.burning=e.fire[zone];battle.emit('alight',{who:e.id,by:by.id,weapon:spec.id})}
  }
  function stick(by,s,e,zone,at,dir){
    const behind=e.mech.zones[zone].bolted&&first(at,v.copy(dir).multiplyScalar(6),e.volumes.filter(o=>o.zone!==zone),s.spec.radius,1)
    soak(by,s.spec,e,zone,s.fuel,dir)
    for(const o of new Set(e.volumes.filter(o=>o.zone!==zone&&gap(at,o)<FIRE.reach).map(o=>o.zone)))soak(by,s.spec,e,o,s.fuel*FIRE.near,dir)
    if(behind)soak(by,s.spec,e,behind.zone,s.fuel*FIRE.past,dir)
  }
  // Fuel that comes down on the floor feeds the patch beside it, or starts a new one.
  function feed(by,spec,at,share=1){
    const [add,most]=spec.floor,patches=battle.fields.filter(p=>p.kind==='fire'&&!p.spent),old=patches.find(p=>p.who===by.id&&flat(p.at,at)<PATCH.gap)
    if(old){old.left=max(old.left,min(most,old.left+add*share));old.radius=min(PATCH.to,old.radius+PATCH.by*(add>2?4:1));return}
    if(patches.length>=PATCH.count)patches.reduce((a,b)=>b.left<a.left?b:a).left=.01
    battle.lay(by,spec,'fire',at,{radius:add>2?PATCH.to-.5*battle.random():PATCH.from,left:add*share})
  }
  const splash=(s,at,struck,more)=>battle.emit('splash',{who:s.who,weapon:s.weapon,shot:s.id,at:round(at),struck,...more})

  function meet(s,hit,step){
    const by=battle.fighters[s.who],dir=v.copy(s.vel).normalize().clone()
    s.at.addScaledVector(step,hit.t)
    if(hit.who!==null){
      s.spent=true;stick(by,s,battle.fighters[hit.who],hit.zone,s.at,dir);splash(s,s.at,hit.who,{zone:hit.zone,dir:round(dir)})
      return
    }
    // A charge that has bitten goes off in the flames.
    if(hit.charge){s.spent=true;splash(s,s.at,null,{normal:round(dir.clone().negate())});battle.tell('landed',by,s.spec,hit,s.at.clone(),dir,{shot:s.id});return}
    if(s.at.y<.3){s.spent=true;feed(by,s.spec,s.at);splash(s,s.at,null,{normal:[0,1,0]});return}
    outward(s.at,battle.solids,n)
    const into=-s.vel.dot(n)
    splash(s,s.at,null,{normal:round(n)})
    if(n.y>.6||s.slides>=SLIDES||into<=0){s.spent=true;return}
    s.slides++;s.vel.addScaledVector(n,into*(1+LIFT)).multiplyScalar(GRIP);s.at.addScaledVector(n,.03)
  }

  function spill(by,spec,at,dir,struck,{shot}){
    const own=gobs(spec),{count,speed}=spec.spills,ahead=vector(dir.x,0,dir.z)
    if(ahead.lengthSq()>1e-6)ahead.normalize()
    struck!==null?n.set(-dir.x,.4,-dir.z).normalize():at.y<1?n.set(0,1,0):outward(at,battle.solids,n)
    for(let i=0;i<count;i++){
      // Evenly round, near and far by turns, and a little further the way that the canister came.
      const a=(i+.8*battle.random())/count*2*PI,far=speed*(i%3?.65+.4*battle.random():.2+.2*battle.random())
      const vel=vector(sin(a)*far,4+5*battle.random(),cos(a)*far).addScaledVector(ahead,speed*.22).addScaledVector(n,2)
      battle.shots.push({id:++battle.count,who:by.id,weapon:spec.id,spec:own,kind:'fuel',mount:null,at:at.clone().addScaledVector(n,.3).setY(max(.4,at.y)),vel,left:own.range,seek:0,target:null,back:false,spent:false,fuel:own.fuel,slides:0,from:shot})
    }
  }

  // The pump builds the pressure up again between two sprays. With less of it the stream falls short.
  function pump(f,w,dt){
    const {tank}=w.spec,on=battle.time-(w.sprayed??-9)<.12&&!w.disabled,{cues}=f.drive
    w.pressure=clamp((w.pressure??1)+(on?-dt/tank.lasts:dt/tank.fills),0,1)
    w.valve=clamp((w.valve??0)+(on?dt/VALVE[0]:-dt/VALVE[1]),0,1)
    w.nozzle=clamp((w.nozzle??0)+(on?dt/GLOW[0]:-dt/GLOW[1]),0,1)
    cues['open.'+w.id]=w.valve;cues['tray.'+w.id]=1-w.pressure;cues['lift.'+w.id]=w.nozzle
  }

  function stand(){
    for(const p of battle.fields){
      if(p.kind!=='fire'||p.spent)continue
      const by=battle.fighters[p.who],low=v.copy(p.at).setY(.5).clone()
      for(const e of battle.fighters)if(e.alive&&e.drive.altitude<1&&flat(e.drive.pos,p.at)<p.radius+e.mech.chassis.radius+2.4)
        for(const zone of new Set(e.volumes.filter(o=>gap(low,o)<p.radius+LICK).map(o=>o.zone)))soak(by,p.spec,e,zone,0,vector(e.drive.pos.x-p.at.x,.3,e.drive.pos.z-p.at.z).normalize(),FIRE.wade)
    }
  }
  function burn(dt){
    for(const e of battle.fighters){
      const {drive}=e,wind=clamp((hypot(drive.vel.x,drive.vy,drive.vel.z)-FIRE.gale[0])/(FIRE.gale[1]-FIRE.gale[0]),0,1),{volumes}=e
      for(const zone of Object.keys(e.fire)){
        const spot=volumes.find(o=>o.zone===zone),{by,spec,dir,id}=lit[e.id][zone],time=min(dt,e.fire[zone])
        if(!spot||(e.fire[zone]-=dt*(1+wind*FIRE.blown))<1e-3)delete e.fire[zone]
        if(!spot||!e.alive)continue
        const at=spot.shape==='box'?spot.at:v.copy(spot.a).lerp(spot.b,.5)
        battle.damage(by,e,zone,BURN*time,spec.id,at.clone(),dir,{field:id},spec)
        if(!e.overheated&&!e.venting&&e.heat<FIRE.hot)battle.warm(e,(e.mech.zones[zone].weapons.length?FIRE.gun:FIRE.heat)*time)
      }
      e.burning=Object.values(e.fire).reduce((a,b)=>a+b,0)
    }
  }

  return {
    fired(f,w){if(w.spec.tank)w.sprayed=battle.time},
    flight(hit,s,step,dt){
      if(!hit||!s.spec.fuel)return hit
      if(s.fuel===undefined){
        const w=battle.fighters[s.who].weapons[s.weapon],push=s.spec.tank?(.4+.6*(w.valve??1))*(s.spec.tank.least+(1-s.spec.tank.least)*(w.pressure??1)):1
        Object.assign(s,{kind:'fuel',fuel:s.spec.fuel,slides:0});s.vel.multiplyScalar(push);step.multiplyScalar(push);hit={...hit,t:hit.t/push}
      }
      if(hit.t<=1)meet(s,hit,step)
      else{
        s.at.add(step);s.left-=step.length()
        if(s.left<=0)s.spent=true
      }
      if(s.spent)battle.emit('fade',{shot:s.id,at:round(s.at)})
      return null
    },
    landed(f,spec,hit,at,dir,source){if(spec.spills)spill(f,spec,at,dir,hit.who,source)},
    clear(){battle.fighters.forEach(douse)},
    after(dt){
      for(const f of battle.fighters)for(const w of Object.values(f.weapons)){
        if(w.spec.tank)pump(f,w,dt)
        // What is left of the reload, for the crane.
        if(w.spec.spills)f.drive.cues['load.'+w.id]=w.phase==='ready'?w.clock/w.spec.cooldown:0
      }
      if(battle.tick%STAND===0)stand()
      if(battle.tick%PULSE===0)burn(PULSE*dt)
    }
  }
}
