// What burning fuel looks like: the stream and its gobs, a mech that burns, and fire on the floor. The rules are in
// src/combat/fire.js. The fuel is a bright rope that bends when the gun turns. Flames come off it, stay behind and
// rise. Only what burns gives light and nearly nothing gives smoke, so that you still see who stands in it.
import * as T from 'three'
import {Tubes, LIGHT, FLAME as TORCH} from '../../flight/tubes.js'
import {BLAST, FLAME, JET} from '../gas.js'
import {between} from '../particles.js'
import {air} from '../../render/layers.js'

const {min,max,sin,cos,hypot,random,PI}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{smoothstep}=T.MathUtils
const FIRE=new T.Color(1,.5,.18),SOOT=[.03,.026,.022]
const HUE=[1,.26,.03],HOT=[1,.42,.1]
const FAR=26                      // metres after which the stream looks spent
const TORN=5                      // metres between two gobs that no longer hang together
const TONGUE=5                    // gobs under one tongue of flame
const LAMPS=3                     // lights at once, for the largest fires. Each costs time in every pixel
const ON=[6,3],FLOOR=[26,12]      // flames on one mech and on the floor at once, with a graphics card and without
const p=V(),q=V(),n=V(),turn=new T.Quaternion(),UP=V(0,1,0)

export function fire({root,fx,software}){
  const tubes=new Tubes(192),{gas}=fx,few=+!!software,lamps=Array.from({length:LAMPS},()=>fx.lamp(FIRE))
  root.add(air(tubes.mesh))
  let battle=null,cast=[],time=0
  // Gobs in the air by the id of the shot, burning places by mech, and patches by the id of the field.
  const gobs=new Map(),seats=new Map(),patches=new Map()
  const lamp=[]

  const torch=size=>Object.assign(gas.hold(FLAME,{color:SOOT,opacity:.5,turn:0}),{big:size,age:random()*9})
  const put=(cloud,at,size,left)=>Object.assign(cloud,{x:at.x,y:max(0,at.y),z:at.z,size,left})
  function flame(x,y,z,v,size,life,{burn=1.3,rise=5,...more}={}){
    gas.add(BLAST,x,y,z,v.x,v.y,v.z,{size,life,color:SOOT,opacity:.35,burn,drag:2.2,rise,start:.05,turn:random()*2*PI,wind:.3,...more})
  }

  // ---- The stream ----
  function stream(dt){
    const rows=new Map(),live=new Set()
    for(const s of battle.shots){
      if(!s.fuel||s.spent)continue
      live.add(s.id)
      let g=gobs.get(s.id)
      if(!g)gobs.set(s.id,g={last:s.at.clone(),gap:between(.5,2),far:0,lively:random()})
      g.shot=s;g.far=s.spec.range-s.left
      const jet=!!s.spec.tank,flown=g.last.distanceTo(s.at)
      // The flame that a gob leaves behind grows on the way: a hot blue-white jet first, a rolling cloud at the end.
      if(dt&&flown>g.gap&&(g.far>1.2||!jet)){
        const k=smoothstep(g.far,0,10)
        g.last.copy(s.at);g.gap=jet?between(1,1.8):between(.8,1.3)
        n.randomDirection().multiplyScalar(.44+2.2*k)
        p.copy(s.vel).multiplyScalar(jet?.5:.3).add(n)
        const roll=random(),{x,y,z}=s.at,wide=between(.75,1.25)
        if(!jet)flame(x,y,z,p,between(.7,1.1),.42)
        else if(roll<.35)gas.add(JET,x-p.x*.03,y-p.y*.03,z-p.z*.03,p.x*1.2,p.y*1.2,p.z*1.2,{size:(1.8+3.2*k)*wide,life:.4,color:SOOT,opacity:.4,burn:1.5,glare:4,start:.1,way:n.copy(s.vel).normalize().toArray(),drag:2})
        else if(roll<.43)flame(x,y,z,p,(.55+1.6*k)*wide,.34+.3*k,{rise:1.5+5*k,burn:1.7,glare:2.5,opacity:.25})
        else{const size=(.75+1.85*k)*wide;gas.add(FLAME,x,max(0,y-.1*size),z,s.vel.x*.72+n.x,s.vel.y*.72+n.y,s.vel.z*.72+n.z,{size,life:.5,color:SOOT,opacity:.3,burn:1.7,drag:1.6,rise:4,turn:0})}
        if(random()<.3*k)fx.burst('ember',s.at,{size:.3})
      }
      if(jet)(rows.get(s.who+s.weapon)??rows.set(s.who+s.weapon,[]).get(s.who+s.weapon)).push(g)
      else drop(s)
    }
    for(const id of gobs.keys())if(!live.has(id))gobs.delete(id)
    for(const row of rows.values())rope(row)
  }
  const glow=(a,ra,b,rb,pa,pb,heat,flow)=>tubes.put(a.x,a.y,a.z,ra,b.x,b.y,b.z,rb,...HUE,LIGHT,pa,pb,heat,0,0,0,0,flow)
  // A gob on its own: a short burning streak.
  function drop(s){p.copy(s.vel).multiplyScalar(-.028).add(s.at);glow(p,.05,s.at,.11,1.5,9,.7,0)}
  const thick=g=>(.028+.0035*g.far)*(.55+.9*g.lively),bright=g=>1.1*(1-.88*smoothstep(g.far,1,FAR))*(.5+g.lively)
  function rope(row){
    // The newest gob comes last.
    row.sort((a,b)=>a.shot.id-b.shot.id)
    const {who,weapon}=row[0].shot,f=battle.fighters[who],w=f.weapons[weapon]
    for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i]
      if(a.shot.slides!==b.shot.slides||a.shot.at.distanceToSquared(b.shot.at)>TORN**2)continue
      glow(a.shot.at,thick(a),b.shot.at,thick(b),bright(a),bright(b),.55*(1-.03*b.far),0)
    }
    // Tongues of flame along it, each over several gobs, which fade in at the bell.
    for(let i=0;i<row.length-1;i++){
      const a=row[i],b=row[min(row.length-1,i+TONGUE)]
      if(a.far<3||a.shot.slides!==b.shot.slides||a.shot.at.distanceTo(b.shot.at)<2)continue
      const wide=(.5+.045*a.far)*(.8+.4*a.lively),power=4.4-1.8*min(1,a.far/FAR)
      tubes.put(a.shot.at.x,a.shot.at.y+.2*wide,a.shot.at.z,wide,b.shot.at.x,b.shot.at.y,b.shot.at.z,wide*.6,...HOT,TORCH,power,power*smoothstep(b.far,-2,6),0,0,0,0,a.lively,16)
    }
    const tip=row[0]
    p.copy(tip.shot.vel).multiplyScalar(.03).add(tip.shot.at);glow(p,.05,tip.shot.at,thick(tip),0,bright(tip),.5,0)
    if(!f.alive||!w||w.valve<.05||f.stowed?.has(weapon))return
    const last=row[row.length-1],{at,dir}=f.drive.muzzle(w.spec.mounts[0])
    if(last.far>TORN)return
    glow(last.shot.at,thick(last),at,.04,bright(last),1.4,.55,0)
    // The root of the flame, which roars out of the bell and thins into the rope.
    const reach=(5.5+3*w.valve)*(w.pressure*.35+.65)
    let end=row.find(g=>g.far<reach+1.2)?.shot.at
    if(!end||at.distanceTo(end)<3)end=q.copy(at).addScaledVector(dir,reach)
    n.copy(end)
    tubes.put(n.x,n.y,n.z,.42,at.x,at.y,at.z,.26,...HOT,TORCH,2.6*w.valve,3.4*w.valve,0,0,0,0,(who*.37)%1,38)
    lamp.push({x:at.x+dir.x*4,y:at.y+dir.y*4,z:at.z+dir.z*4,power:55*w.valve*flicker(time*1.3),reach:20,rank:3})
  }
  const flicker=t=>.78+.16*sin(t*13)*sin(t*7.7)+.06*sin(t*31)

  // ---- Whoever burns ----
  // Remembers where on the part the fuel hit, so that the fire rides along with it.
  function seat(e,zone,at){
    const {drive,mech}=e
    let best=Infinity,joint=null
    for(const h of mech.hit)if(h.zone===zone){
      const rest=h.at??h.a.map((c,i)=>(c+h.b[i])/2)
      const d=drive.locate(h.joint,rest,p).distanceToSquared(at)
      if(d<best){best=d;joint=h.joint}
    }
    if(!joint)return null
    const j=drive.joints[joint],rest=p.copy(at).sub(drive.pos).applyAxisAngle(UP,-drive.yaw).sub(j.p).applyQuaternion(turn.copy(j.q).invert()).toArray().map((c,i)=>c+mech.joints[joint].at[i])
    return {zone,joint,rest}
  }
  function stick(e,zone,at){
    const list=seats.get(e.id)??seats.set(e.id,[]).get(e.id),near=list.find(s=>s.zone===zone&&e.drive.locate(s.joint,s.rest,q).distanceTo(at)<1.3)
    if(near){near.fed=time;return}
    const s=seat(e,zone,at)
    if(!s)return
    // A new place takes the flame of the one that was fed longest ago.
    const same=list.filter(o=>o.zone===zone)
    let old=same.length>1?same.reduce((a,b)=>b.fed<a.fed?b:a):list.length>=ON[few]?list.reduce((a,b)=>b.fed<a.fed?b:a):null
    if(old)Object.assign(old,s,{fed:time,lit:.25});else list.push({...s,fed:time,lit:0,cloud:torch(1)})
  }
  function bodies(dt){
    for(const {fighter:e} of cast){
      const list=seats.get(e.id)??[],on=new Set(list.map(s=>s.zone)),{vel}=e.drive,wind=hypot(vel.x,vel.z)
      // Legs that caught fire on the floor have no place yet.
      for(const zone in e.fire)if(!on.has(zone)&&list.length<ON[few]){
        const v=e.volumes.find(v=>v.zone===zone);if(v)stick(e,zone,v.shape==='box'?v.at:p.copy(v.a.y<v.b.y?v.a:v.b).setY(max(1,min(v.a.y,v.b.y))).clone())
      }
      let sum=0,top=null
      for(let i=list.length-1;i>=0;i--){
        const s=list[i],fuel=e.alive?e.fire[s.zone]??0:0
        s.lit=min(1,s.lit+dt*3.5);s.out=fuel>0?0:(s.out??0)+dt*2.2
        if(s.out>=1){s.cloud.over=true;list.splice(i,1);continue}
        const strong=min(1,.45+fuel*.3),size=(1.4+1.9*strong)*(.55+.45*s.lit)*(1-.3*min(1,wind/14))
        e.drive.locate(s.joint,s.rest,p);p.y-=.3*size
        // In the wind of a dash the flames lie down behind the mech.
        p.x-=vel.x*.035;p.z-=vel.z*.035
        put(s.cloud,p,size,s.lit*(1-s.out)*min(1,.5+fuel))
        sum+=size*s.cloud.left;if(!top||p.y>top.y)top=top?top.copy(p):p.clone()
        if(dt&&wind>9&&random()<dt*9)flame(p.x,p.y+.6,p.z,q.copy(vel).multiplyScalar(.35),.8*size,.35)
        if(dt&&random()<dt*.9*strong)fx.burst('ember',p,{size:.6})
      }
      if(sum>.4&&top){
        lamp.push({x:top.x,y:top.y+.6,z:top.z,power:min(26,7*sum)*flicker(time+e.id*3.1),reach:13,rank:sum})
        // Warm air, and the little smoke that shows from far away who burns.
        if(dt&&wind<3&&random()<dt*.8)fx.shimmer.heat(top.x,top.y+1.6,top.z,1.6,1.2,.7,1.6)
        if(dt&&random()<dt*.35)fx.burst('smoke',q.copy(top).setY(top.y+1.8),{size:.7,v:vel})
      }
    }
  }

  // ---- The floor ----
  function floor(dt){
    let count=0,sum=0;q.set(0,0,0)
    const here=new Set()
    for(const f of battle.fields){
      if(f.kind!=='fire'||f.spent)continue
      here.add(f.id)
      let g=patches.get(f.id)
      if(!g)patches.set(f.id,g={flames:[],lit:0,x:f.at.x,z:f.at.z})
      g.lit=min(1,g.lit+dt*2.5);g.left=min(1,f.left/1.1);g.r=f.radius
      const want=f.radius<1.35?1:f.radius<1.9?2:3
      while(g.flames.length<want){
        const i=g.flames.length,a=i*2.4+f.id
        g.flames.push(Object.assign(torch(1),{i,dx:i&&sin(a)*.62,dz:i&&cos(a)*.62,tall:between(.85,1.2)}))
        if(!i)fx.burst('scorch',f.at,{size:f.radius*1.15})
      }
    }
    for(const [id,g] of patches){
      if(!here.has(id))g.left=max(0,(g.left??1)-dt*2)
      if(!g.left&&!here.has(id)){for(const c of g.flames)c.over=true;patches.delete(id);continue}
      for(const c of g.flames){
        count++
        const size=(1.05+.62*g.r)*c.tall*(.4+.6*g.lit)*(.45+.55*g.left)
        put(c,p.set(g.x+c.dx*g.r,0,g.z+c.dz*g.r),size,count>FLOOR[few]?0:g.lit*min(1,g.left*1.6))
      }
      const k=g.r*g.lit*g.left;sum+=k;q.x+=g.x*k;q.z+=g.z*k
      if(dt&&random()<dt*.5*g.r)fx.burst('ember',p.set(g.x,.5,g.z),{size:g.r})
      if(dt&&random()<dt*.25)fx.shimmer.heat(g.x,2,g.z,g.r*1.3,1.3,.6,1.4)
    }
    // One light for all of them, where most of it burns.
    if(sum>.3)lamp.push({x:q.x/sum,y:1.5,z:q.z/sum,power:min(60,9*sum)*flicker(time*.9),reach:min(26,9+2*sum),rank:.6*sum})
  }

  const show={
    splash(e){
      const [x,y,z]=e.at,{fuel}=gobs.get(e.shot)?.shot??{fuel:.2}
      if(e.struck!==null){
        const foe=battle.fighters[e.struck];stick(foe,e.zone,V(x,y,z))
        // It spreads over the plate that it hits, and little of it bounces off.
        n.fromArray(e.dir).negate()
        for(let i=random()<.5?2:1;i>0;i--){q.randomDirection();q.addScaledVector(n,.25-q.dot(n));flame(x+n.x*.3,y+n.y*.3,z+n.z*.3,q.multiplyScalar(between(3,6)).add(foe.drive.vel),between(.8,1.25),.42,{rise:7})}
        if(random()<.35)fx.spray(x,y,z,n.x,n.y+.3,n.z,3,7,.035,{wide:1,life:.8})
        return
      }
      n.fromArray(e.normal)
      if(n.y>.6){if(random()<.6)flame(x,.4,z,q.set(between(-2,2),1.5,between(-2,2)),between(.8,1.2),.45,{rise:6})}
      else{
        // Burning fuel on a wall: a smear that runs down for a second.
        gas.add(FLAME,x+n.x*.15,max(0,y-.5),z+n.z*.15,0,-.9,0,{size:between(1,1.7),life:between(.6,1),color:SOOT,opacity:.5,drag:.2,turn:0})
        flame(x+n.x*.4,y,z+n.z*.4,q.copy(n).multiplyScalar(3),between(.8,1.2),.4)
      }
    },
    alight(e){
      const at=battle.fighters[e.who].centre
      fx.light(at.x,at.y,at.z,FIRE,120,.3)
    }
  }
  return {
    reset(match,all){battle=match.battle;cast=all;for(const m of [gobs,seats,patches])m.clear();tubes.clear();for(const l of lamps)l.power=0},
    event(e){battle&&show[e.type]?.(e)},
    update(dt){
      if(!battle)return
      time+=dt;lamp.length=0;tubes.clear()
      stream(dt);bodies(dt);floor(dt)
      lamp.sort((a,b)=>b.rank-a.rank)
      lamps.forEach((l,i)=>lamp[i]?Object.assign(l,{x:lamp[i].x,y:lamp[i].y,z:lamp[i].z,power:lamp[i].power,reach:lamp[i].reach}):l.power=0)
    },
    face(camera){tubes.end(camera)}
  }
}
