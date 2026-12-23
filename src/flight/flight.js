// Everything between the muzzle and the target: shells, tracers, rockets, missiles, beams, their
// smoke and their light. A layer of the arena (src/PARTS.md). It reads the battle and changes nothing.
import * as T from 'three'
import {tint} from '../arena/effects.js'
import {air, warp} from '../render/layers.js'
import {lit} from '../render/lit.js'
import {world} from '../render/world.js'
import {Tubes, SMOKE, LIGHT, FLAME, BEAM, HEAT} from './tubes.js'
import {MODELS, forge, material} from './models.js'
import {ROUNDS, STEEL, roundOf} from './rounds.js'

const {random,floor,min,max,hypot,sin,cos,exp,sqrt,PI}=Math
const TAU=PI*2,NODES=96,NODE=5,BITS=12
const between=(a,b)=>a+random()*(b-a)
const WIND=[.9,-.6],GRAVITY=18
const Z=new T.Vector3(0,0,1)

export function flight({root,pipeline,software}){
  const group=new T.Group();group.name='flight';root.add(group)
  const tubes=new Tubes(software?1400:2600);group.add(air(tubes.mesh))
  const haze=new Tubes(96);group.add(warp(haze.mesh))
  const bodies={},metal=lit(material())
  for(const name in MODELS){
    const mesh=new T.InstancedMesh(forge(name),metal,{cap:64,petal:24,cannon:32}[name]??40)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0
    mesh.castShadow=true;mesh.userData.quick=true
    bodies[name]=mesh;group.add(mesh)
  }
  // Shots in the air by their id. Trails outlive them. `bits` are petals and covers that fall.
  let shots=new Map(),trails=[],spare=[],wakes=[],beams=[],bits=[],counts={},now=0
  const p=new T.Vector3(),q=new T.Vector3(),way=new T.Vector3(),out=new T.Vector3(),turn=new T.Quaternion(),roll=new T.Quaternion(),size=new T.Vector3(),place=new T.Matrix4()

  // --- the smoke behind one shot ---
  // Points are laid down along the path at even distances and then drift, curl and spread by formula,
  // so a trail costs nothing until it is drawn.
  function trail(look,k){
    const t=spare.pop()??{nodes:new Float32Array(NODES*NODE)}
    return trails[trails.length]=Object.assign(t,{look,k,first:0,count:0,open:true,next:0,seed:random(),phase:random()*TAU,side:t.side??new T.Vector3(),lift:t.lift??new T.Vector3(),x:0,y:0,z:0,u:0,born:0})
  }
  function lay(t,x,y,z,born,u){
    if(t.count===NODES){t.first=(t.first+1)%NODES;t.count--}
    const i=(t.first+t.count++)%NODES*NODE,n=t.nodes
    n[i]=x;n[i+1]=y;n[i+2]=z;n[i+3]=born;n[i+4]=u
  }
  // Take the open end of a trail to a new place, and lay the points that fall on the way there.
  function draw(t,x,y,z,time){
    const {gap}=t.look,dx=x-t.x,dy=y-t.y,dz=z-t.z,far=hypot(dx,dy,dz),end=t.u+far
    for(;t.next<=end;t.next+=gap){
      const s=far?(t.next-t.u)/far:0
      lay(t,t.x+dx*s,t.y+dy*s,t.z+dz*s,t.born+(time-t.born)*s,t.next)
    }
    t.x=x;t.y=y;t.z=z;t.u=end;t.born=time
  }
  function begin(t,x,y,z,dir,time){
    t.x=x;t.y=y;t.z=z;t.born=time
    t.side.crossVectors(dir,Math.abs(dir.y)>.9?out.set(1,0,0):out.set(0,1,0)).normalize();t.lift.crossVectors(t.side,dir)
    lay(t,x,y,z,time,0);t.next=t.look.gap
  }
  const spot=new Float32Array(8)
  // Where the smoke of one point is by now, how wide, how dense and how hot. Written into `spot` at `o`.
  function drift(t,x,y,z,born,u,o){
    const {look,k,side,lift,phase}=t,age=max(0,now-born),wide=look.from*k,sigma=sqrt(wide*wide+look.spread*k*age*(.35+.65*min(1,age*2)))
    const calm=1-exp(-age*1.1),a=look.curl*k*calm,v=sin(u*.31+phase)*.6+sin(u*.87+phase*3.1)*.4,w=cos(u*.37+phase*1.7)*.6+sin(u*.71+phase*2.3)*.4
    const blown=(age-calm/1.1)*min(1,.2+y*.1)
    spot[o]=x+side.x*v*a+lift.x*w*a+WIND[0]*blown;spot[o+1]=max(sigma*.4,y+side.y*v*a+lift.y*w*a+age*.22);spot[o+2]=z+side.z*v*a+lift.z*w*a+WIND[1]*blown
    spot[o+3]=sigma
  }
  const density=(t,born)=>{
    const {look,k}=t,age=max(0,now-born),wide=look.from*k,sigma=sqrt(wide*wide+look.spread*k*age*(.35+.65*min(1,age*2)))
    return age>=look.life?0:look.dense*(wide/sigma)**.85*(1-age/look.life)**1.2
  }
  function smoke(t){
    const {look,nodes,seed}=t,[r,g,b]=look.tone,hot=t.ember
    let i=t.first*NODE,had=false
    for(let j=0;j<=t.count;j++){
      const live=j===t.count
      if(live&&t.u<=nodes[i+4]+.01)break
      const n=live?-1:(t.first+j)%NODES*NODE,born=live?t.born:nodes[n+3],u=live?t.u:nodes[n+4]
      live?drift(t,t.x,t.y,t.z,born,u,4):drift(t,nodes[n],nodes[n+1],nodes[n+2],born,u,4)
      // Wide old smoke needs only every other point.
      if(had!==false&&j<t.count-1&&spot[7]>look.gap*.5&&floor(u/look.gap+.5)%2)continue
      const d=density(t,born)
      if(had!==false){
        const from=spot[8]
        if(had>.004||d>.004)tubes.put(spot[0],spot[1],spot[2],spot[3],spot[4],spot[5],spot[6],spot[7],r,g,b,SMOKE,had,d,hot?exp(-(now-born)/hot):0,now-born,last,u,seed,look.ragged)
      }
      had=d;last=u;i=live?i:n
      spot.copyWithin(0,4,8)
    }
  }
  let last=0

  // --- a shot ---
  function launch(e,match){
    const f=match.battle.fighters[e.who],spec=f.mech.weapons[e.weapon],round=roundOf(spec)
    for(const id of e.shots??(e.shot===null||e.shot===undefined?[]:[e.shot])){
      const live=match.battle.shots.find(s=>s.id===id),n=counts[e.who+e.weapon]=(counts[e.who+e.weapon]??-1)+1
      way.fromArray(e.dir);if(live)way.copy(live.vel).normalize()
      const s={id,spec,round,who:e.who,at:new T.Vector3().fromArray(e.at),dir:way.clone(),speed:spec.speed,born:e.time,time:e.time,gone:0,hue:round.tracer?.hue??tint(f.mech).toArray(),
        bright:!round.tracer||n%round.every===0,seed:random(),trail:null,wake:null,lit:false}
      if(round.smoke){
        s.trail=trail(round.smoke,round.size);s.trail.ember=round.ember
        if(!round.motor)begin(s.trail,s.at.x,s.at.y,s.at.z,s.dir,s.born)
      }
      if(round.wake)wakes.push(s.wake={look:round.wake,k:round.size,from:s.at.clone(),to:s.at.clone(),born:s.born,hue:tint(f.mech).toArray(),seed:s.seed})
      if(round.sheds)shed(s,round.sheds,f)
      shots.set(id,s)
    }
  }
  // A rocket swings round its true path. The swing opens after launch.
  function sway(s,target){
    const {sway,size}=s.round
    if(!sway)return target
    const a=(s.time-s.born)*sway[1]*TAU+s.seed*TAU,k=sway[0]*size*(1-exp(-s.gone/9))
    out.set(s.dir.z,0,-s.dir.x).normalize()
    target.addScaledVector(out,cos(a)*k)
    return target.addScaledVector(out.crossVectors(s.dir,out),sin(a)*k)
  }
  function move(s,x,y,z,time){
    const {round}=s,far=hypot(x-s.at.x,y-s.at.y,z-s.at.z)
    if(far>1e-4)s.dir.set(x-s.at.x,y-s.at.y,z-s.at.z).divideScalar(far)
    s.gone+=far;s.at.set(x,y,z);s.time=time
    s.wake?.to.copy(s.at)
    if(!s.trail)return
    const {motor}=round
    sway(s,p.copy(s.at))
    if(motor)p.addScaledVector(s.dir,-(MODELS[round.body].length*.5+motor.length*.3)*round.size)
    if(motor&&!s.lit){
      if(time-s.born<motor.lights)return
      s.lit=true;begin(s.trail,p.x,p.y,p.z,s.dir,time)
    }else draw(s.trail,p.x,p.y,p.z,time)
  }
  function finish(s,at,time){
    if(at){
      const motor=s.round.motor
      s.at.distanceTo(q.fromArray(at))>.01&&!motor&&move(s,...at,time)
      s.wake?.to.fromArray(at)
    }
    if(s.trail)s.trail.open=false
    shots.delete(s.id)
  }

  // --- what falls away at the muzzle ---
  function shed(s,{body,count},f){
    const from=random()*TAU,k=s.round.size
    for(let i=0;i<count;i++){
      if(bits.length>=80)bits.shift()
      const a=from+i/count*TAU,side=out.set(s.dir.z,0,-s.dir.x).normalize().clone(),up=q.crossVectors(s.dir,side).clone(),away=side.multiplyScalar(cos(a)).addScaledVector(up,sin(a))
      const petal=body==='petal',speed=petal?s.speed*between(.24,.32):between(16,26)
      bits.push({body,size:petal?k:k*between(.8,1.1),at:s.at.clone().addScaledVector(s.dir,petal?2.5:.4),v:s.dir.clone().multiplyScalar(speed).addScaledVector(away,petal?between(10,15):between(2,5)).add(f.drive.vel),
        axis:petal?new T.Vector3().crossVectors(s.dir,away).normalize():new T.Vector3().randomDirection(),turn:new T.Quaternion().setFromUnitVectors(Z,s.dir).multiply(roll.setFromAxisAngle(Z,a)),
        spin:between(8,22),drag:petal?1.7:1.1,age:0,life:between(2.2,3.4)})
    }
  }
  function fall(dt){
    for(let i=bits.length-1;i>=0;i--){
      const b=bits[i]
      if((b.age+=dt)>b.life){bits.splice(i,1);continue}
      const slow=exp(-b.drag*dt)
      b.v.multiplyScalar(slow);b.v.y-=GRAVITY*dt;b.at.addScaledVector(b.v,dt)
      if(b.at.y<.12&&b.v.y<0){b.at.y=.12;b.v.set(b.v.x*.55,-b.v.y*.32,b.v.z*.55);b.spin*=.55;b.drag=2.5}
      b.turn.premultiply(roll.setFromAxisAngle(b.axis,b.spin*dt))
    }
  }

  // --- beams ---
  function beam(e,match){
    const f=match.battle.fighters[e.who],spec=f.mech.weapons[e.weapon],round=roundOf(spec),look=round.beam??ROUNDS.beam.beam
    let b=look.held&&beams.find(b=>b.who===e.who&&b.weapon===e.weapon&&now-b.time<.25)
    if(!b)beams.push(b={who:e.who,weapon:e.weapon,look,k:round.k,from:new T.Vector3().fromArray(e.from),to:new T.Vector3().fromArray(e.to),aim:new T.Vector3(),hue:tint(f.mech).toArray(),seed:random(),born:e.time,bite:0})
    b.aim.fromArray(e.to);b.time=e.time;b.bite=e.heat??0;b.fighter=f;b.mount=spec.mounts[0]
    if(!look.held)b.from.fromArray(e.from)
  }

  // --- drawing ---
  function put(name,at,rotation,scale){
    const mesh=bodies[name]
    if(mesh.count<mesh.instanceMatrix.count)mesh.setMatrixAt(mesh.count++,place.compose(at,rotation,size.setScalar(scale)))
  }
  function show(s){
    const {round,dir,speed,hue}=s,{tracer,motor,glow}=round,at=sway(s,p.copy(s.at)),blur=speed*world.shutter.value,age=now-s.born
    const model=MODELS[round.body],half=model?model.length*.5*round.size:0
    if(model){
      // A body that crosses more than its own length while the shutter is open is only a dark smear.
      if(blur<model.length*round.size*1.25){
        turn.setFromUnitVectors(Z,dir).multiply(roll.setFromAxisAngle(Z,(age*round.spin+s.seed)*TAU));put(round.body,at,turn,round.size)
      }else if(!s.bright||round.tracer.dull===1){
        const w=model.radius*round.size*.6,l=min(s.gone,blur+half)
        tubes.put(at.x-dir.x*l,at.y-dir.y*l,at.z-dir.z*l,w,at.x+dir.x*half,at.y+dir.y*half,at.z+dir.z*half,w,...STEEL,SMOKE,1.4*half*2/blur,1.4*half*2/blur,0,0,0,l,s.seed,0)
      }
    }
    if(tracer){
      const power=s.bright?tracer.power:tracer.power*tracer.dull,w=tracer.width*(s.bright?1:.6)*round.size,l=min(s.gone,max(blur,w*4)),x=at.x-dir.x*half,y=at.y-dir.y*half,z=at.z-dir.z*half
      const [r,g,b]=hue
      tubes.put(x-dir.x*l,y-dir.y*l,z-dir.z*l,w*.7,x,y,z,w,r,g,b,LIGHT,power*.55,power,.8,0,0,l,s.seed,0)
      if(s.bright)tubes.put(x-dir.x*l,y-dir.y*l,z-dir.z*l,w*2.6,x,y,z,w*3,r,g*.8,b*.7,LIGHT,power*.012,power*.03,0,0,0,l,s.seed,0)
    }
    if(motor&&s.lit){
      // It overshoots as it lights, then burns steadily with a flutter.
      const fresh=exp(-(age-motor.lights)/.09),beat=1+.1*sin(now*91+s.seed*40)+.07*sin(now*57+s.seed*70),l=motor.length*round.size*(1+.9*fresh)*beat,w=motor.width*round.size*(1+.8*fresh)
      const x=at.x-dir.x*half*.97,y=at.y-dir.y*half*.97,z=at.z-dir.z*half*.97
      tubes.put(x-dir.x*l,y-dir.y*l,z-dir.z*l,w,x,y,z,w,1,.92,.8,FLAME,motor.power*.6,motor.power*(1+fresh),0,age,0,l,s.seed,motor.flow)
      shimmer(x-dir.x*l*3,y-dir.y*l*3,z-dir.z*l*3,w*5,x,y,z,w*2,0,.0035,l*3)
    }
    if(glow&&(s.bright||round.tracer?.dull===1)&&(!motor||s.lit)){
      const k=round.size**2
      if(motor)at.addScaledVector(dir,-half-motor.length*.35*round.size)
      pipeline?.glow(at,tone.setRGB(...(motor?FIRE:hue)),glow.power*k,glow.radius*sqrt(k))
    }
  }
  const shimmer=(ax,ay,az,ar,bx,by,bz,br,pa,pb,far)=>haze.put(ax,ay,az,ar,bx,by,bz,br,0,0,0,HEAT,pa,pb,0,0,0,far,0,0)
  const tone=new T.Color(),FIRE=[1,.55,.22]
  function ray(b){
    const {look,from,to,hue}=b,age=now-b.time,k=.75+.5*b.k,w=look.width*k*(1+1.6*b.bite)
    const on=max(0,1-age/look.life)**1.4,[r,g,l]=hue,far=from.distanceTo(to)
    if(on>0){
      const power=look.power*on*(look.held?.75+.25*sin(now*170)*sin(now*43):1)
      tubes.put(from.x,from.y,from.z,w,to.x,to.y,to.z,w,r,g,l,BEAM,power,power,0,0,0,far,b.seed,.62)
      tubes.put(from.x,from.y,from.z,w*3,to.x,to.y,to.z,w*3,r,g,l,BEAM,power*.03,power*.03,0,0,0,far,b.seed,0)
      for(const [i,s] of [.12,.5,.88].entries())pipeline?.glow(p.copy(from).lerp(to,s),tone.setRGB(r,g,l),45*k*on,14)
    }
    // The air on its path stays hot for a moment and breaks up.
    const rest=min(1,age/look.glow)
    if(rest<1&&age>0)tubes.put(from.x,from.y,from.z,w*(1.2+2.6*rest),to.x,to.y,to.z,w*(1.2+2.6*rest),r,g*.9+.05,l*.9+.02,BEAM,1.6*(1-rest)**2,1.6*(1-rest)**2,.1+.8*rest,0,0,far,b.seed,1)
  }
  function ghost(w){
    const {look,from,to,hue}=w,t=(now-w.born)/look.life,[r,g,b]=hue,far=from.distanceTo(to)
    if(t>=1||far<.1)return
    // White from the heat, then the colour of the coils, then orange where metal burns in the air.
    const wide=look.width*w.k*(1+4*t),power=look.power*w.k*exp(-t*7),cold=min(1,t*2.2)
    tubes.put(from.x,from.y,from.z,wide,to.x,to.y,to.z,wide,r*(1-cold)+cold,g*(1-cold)+.42*cold,b*(1-cold)+.14*cold,BEAM,power,power,.04+.9*t,0,0,far,w.seed,.8)
    shimmer(from.x,from.y,from.z,wide*5,to.x,to.y,to.z,wide*5,.004*(1-t),.004*(1-t),far)
  }

  return {
    group,tubes,
    get busy(){return {shots:shots.size,trails:trails.length,tubes:tubes.count}},
    reset(match){
      shots.clear();spare.push(...trails);trails=[];wakes=[];beams=[];bits=[];counts={};now=match?.battle.time??0
      tubes.begin();haze.begin();tubes.mesh.geometry.instanceCount=haze.mesh.geometry.instanceCount=0
      for(const name in bodies)bodies[name].count=0
    },
    event(e,match){
      if(e.type==='fire')launch(e,match)
      else if(e.type==='beam')beam(e,match)
      else if((e.type==='impact'||e.type==='fade')&&shots.has(e.shot)&&!shots.get(e.shot).spec.returns)finish(shots.get(e.shot),e.at,e.time)
    },
    update(dt,match){
      now=match.battle.time
      const flying=new Set()
      for(const live of match.battle.shots){
        const s=shots.get(live.id)
        if(!s)continue
        flying.add(live.id);s.speed=live.vel.length();move(s,live.at.x,live.at.y,live.at.z,now)
      }
      for(const s of [...shots.values()])if(!flying.has(s.id))finish(s,null,now)
      for(let i=trails.length-1;i>=0;i--){
        const t=trails[i]
        while(t.count>1&&now-t.nodes[(t.first+1)%NODES*NODE+3]>t.look.life){t.first=(t.first+1)%NODES;t.count--}
        if(!t.open&&(!t.count||now-t.born>t.look.life)){trails.splice(i,1);spare.push(t)}
      }
      wakes=wakes.filter(w=>now-w.born<w.look.life);beams=beams.filter(b=>now-b.time<b.look.glow)
      for(const b of beams)if(b.look.held){
        if(now-b.time<b.look.life)b.fighter.drive.muzzle(b.mount).at.toArray().forEach((n,i)=>b.from.setComponent(i,n))
        b.to.lerp(b.aim,1-exp(-22*dt))
      }
      fall(dt)
    },
    face(camera){
      for(const name in bodies)bodies[name].count=0
      tubes.begin();haze.begin()
      for(const t of trails)smoke(t)
      for(const w of wakes)ghost(w)
      for(const b of beams)ray(b)
      for(const s of shots.values())show(s)
      for(const b of bits)put(b.body,b.at,b.turn,b.size*min(1,(b.life-b.age)*4))
      tubes.end(camera);haze.end(camera)
      for(const name in bodies)bodies[name].instanceMatrix.needsUpdate=true
    }
  }
}
