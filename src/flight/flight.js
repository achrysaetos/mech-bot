// Everything between the muzzle and the target: shells, tracers, rockets, missiles, beams, their
// smoke and their light. A layer of the arena (src/PARTS.md). It reads the battle and changes nothing.
import * as T from 'three'
import {tint} from '../arena/tint.js'
import {between} from '../arena/particles.js'
import {air, mist, warp} from '../render/layers.js'
import {lit} from '../render/lit.js'
import {world} from '../render/world.js'
import {Tubes, SMOKE, LIGHT, FLAME, BEAM, HEAT} from './tubes.js'
import {MODELS, forge, material} from './models.js'
import {ROUNDS, roundOf} from './rounds.js'

const {random,floor,min,max,hypot,sin,cos,exp,sqrt,PI}=Math
const ease=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const TAU=PI*2,NODES=96,NODE=5
const WIND=[.9,-.6],GRAVITY=18,TICK=1/120,STEEL=.13,FIRE=[1,.55,.22]
const Z=new T.Vector3(0,0,1),UP=new T.Vector3(0,1,0),ORIGIN=new T.Vector3()
// From the middle of a round to its base.
const half=({body,size})=>body?MODELS[body].length*.5*size:0

export function flight({root,pipeline,software}){
  const group=new T.Group();group.name='flight';root.add(group)
  const clouds=new Tubes(software?1000:1800),lights=new Tubes(500),haze=new Tubes(96)
  group.add(mist(clouds.mesh),air(lights.mesh),warp(haze.mesh))
  const bodies={},metal=lit(material())
  for(const name in MODELS){
    const mesh=new T.InstancedMesh(forge(name),metal,{cap:64,petal:24,cannon:32}[name]??40)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0
    mesh.castShadow=true;mesh.userData.quick=true
    bodies[name]=mesh;group.add(mesh)
  }
  // Shots in the air by their id. Trails outlive them. `bits` are petals and covers that fall.
  const shots=new Map()
  let trails=[],spare=[],wakes=[],beams=[],bits=[],counts={}
  // `now` runs on between two steps of the battle, by up to one step. Everything is drawn `ahead` by that much,
  // or fast shots would jerk: one picture shows one step, the next one three.
  let now=0,ahead=0,picture=0
  const p=new T.Vector3(),q=new T.Vector3(),way=new T.Vector3(),out=new T.Vector3(),turn=new T.Quaternion(),roll=new T.Quaternion(),size=new T.Vector3(),place=new T.Matrix4()

  // --- the smoke behind one shot ---
  // Points are laid down along the path at even distances and then drift, curl and spread by formula,
  // so a trail costs nothing until it is drawn.
  function trail(look,k){
    const t=spare.pop()??{nodes:new Float32Array(NODES*NODE)}
    return trails[trails.length]=Object.assign(t,{look,k,first:0,count:0,open:true,next:0,seed:random(),phase:random()*TAU,side:t.side??new T.Vector3(),lift:t.lift??new T.Vector3(),shot:null,x:0,y:0,z:0,u:0,born:0})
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
  // One end of a piece of smoke: its place, its width and how dense it is.
  const from=new Float32Array(5),to=new Float32Array(5),mid=new Float32Array(5)
  // Where the smoke that was laid down at a point is by now, written into `to`.
  function drift(t,x,y,z,born,u){
    const {look,k,side,lift,phase}=t,age=max(0,now-born),wide=look.from*k,sigma=sqrt(wide*wide+look.spread*k*age*(.35+.65*min(1,age*2)))
    const calm=1-exp(-age*1.1),a=look.curl*k*calm,v=sin(u*.31+phase)*.6+sin(u*.87+phase*3.1)*.4,w=cos(u*.37+phase*1.7)*.6+sin(u*.71+phase*2.3)*.4
    const blown=(age-calm/1.1)*min(1,.2+y*.1)
    to[0]=x+side.x*v*a+lift.x*w*a+WIND[0]*blown;to[1]=max(sigma*.4,y+side.y*v*a+lift.y*w*a+age*.22);to[2]=z+side.z*v*a+lift.z*w*a+WIND[1]*blown
    to[3]=sigma;to[4]=age>=look.life?0:look.dense*(wide/sigma)**.85*(1-age/look.life)**1.2
  }
  function point(t,j){
    const n=t.nodes,i=(t.first+j)%NODES*NODE
    drift(t,n[i],n[i+1],n[i+2],n[i+3],n[i+4])
    return i
  }
  function smoke(t,eye){
    const {look:{gap,tone:[r,g,b],ragged},nodes,seed,ember,count}=t
    let begun=false,start=0,u=0,born=0
    for(let j=0;j<=count;j++){
      if(j===count){
        const s=t.shot,on=s?s.speed*ahead:0
        if(t.u+on<=u+.01)break
        u=t.u+on;born=s?t.born+ahead:t.born
        s?drift(t,t.x+s.dir.x*on,t.y+s.dir.y*on,t.z+s.dir.z*on,born,u):drift(t,t.x,t.y,t.z,born,u)
      }else{
        const i=point(t,j),n=floor(nodes[i+4]/gap+.5),step=n&-n
        u=nodes[i+4];born=nodes[i+3]
        // Wide smoke needs few points. The odd ones go first, then every second of the rest, and so on.
        // Before a point goes it slides onto the line between its neighbours, so that nothing jumps.
        const loose=step&&j>=step&&j+step<count?to[3]/(step*gap*.15):0
        if(loose>=1)continue
        if(loose>.6){
          const s=(loose-.6)/.4
          for(let c=0;c<5;c++)mid[c]=to[c]*(1-s)
          point(t,j-step);for(let c=0;c<5;c++)mid[c]+=to[c]*s*.5
          point(t,j+step);for(let c=0;c<5;c++)mid[c]+=to[c]*s*.5
          to.set(mid)
        }
      }
      // Smoke right in front of the eye would hide the fight.
      to[4]*=ease(2,9,hypot(to[0]-eye.x,to[1]-eye.y,to[2]-eye.z))
      if(begun&&(from[4]>.004||to[4]>.004))clouds.put(from[0],from[1],from[2],from[3],to[0],to[1],to[2],to[3],r,g,b,SMOKE,from[4],to[4],ember?.75*exp(-(now-born)/ember):0,now-born,start,u,seed,ragged)
      begun=true;start=u;from.set(to)
    }
  }

  // --- a shot ---
  function launch(e,match){
    const f=match.battle.fighters[e.who],spec=f.mech.weapons[e.weapon],round=roundOf(spec)
    for(const id of e.shots??(e.shot===null||e.shot===undefined?[]:[e.shot])){
      const live=match.battle.shots.find(s=>s.id===id),n=counts[e.who+e.weapon]=(counts[e.who+e.weapon]??-1)+1
      way.fromArray(e.dir);if(live)way.copy(live.vel).normalize()
      const s={id,spec,round,at:new T.Vector3().fromArray(e.at),dir:way.clone(),speed:spec.speed,born:e.time,time:e.time,gone:0,hue:round.tracer?.hue??tint(f.mech).toArray(),
        bright:!round.tracer||n%round.every===0,seed:random(),trail:null,wake:null,lit:false}
      if(round.smoke){
        s.trail=trail(round.smoke,round.size);s.trail.ember=round.ember;s.trail.shot=s
        if(!round.motor)begin(s.trail,s.at.x,s.at.y,s.at.z,s.dir,s.born)
      }
      if(round.wake)wakes.push(s.wake={shot:s,look:round.wake,k:round.size,from:s.at.clone(),to:s.at.clone(),born:s.born,hue:tint(f.mech).toArray()})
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
    s.wake?.to.copy(s.at).addScaledVector(s.dir,-half(round))
    if(!s.trail)return
    const {motor}=round
    sway(s,p.copy(s.at))
    if(motor)p.addScaledVector(s.dir,-half(round)-motor.length*.8*round.size)
    if(motor&&!s.lit){
      if(time-s.born<motor.lights)return
      s.lit=true;begin(s.trail,p.x,p.y,p.z,s.dir,time)
    }else draw(s.trail,p.x,p.y,p.z,time)
  }
  function finish(s,at,time){
    const {trail,wake}=s
    if(at){
      if(trail&&s.round.motor){
        // It may have lit and hit something between two pictures.
        if(!{
        // It lit and ended between two pictures.
        if(!s.lit)move(s,...at,time)
        if(s.lit)time-s.born>s.round.motor.lights){s.lit=true;begin(trail,s.at.x,s.at.y,s.at.z,s.dir,s.time)}
        if(s.lit)draw(trail,...at,time)
      }else if(s.at.distanceTo(q.fromArray(at))>.01)move(s,...at,time)
      wake?.to.fromArray(at)
    }
    if(trail){trail.open=false;trail.shot=null}
    if(wake)wake.shot=null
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
    if(!b)beams.push(b={who:e.who,weapon:e.weapon,look,k:round.k,from:new T.Vector3().fromArray(e.from),to:new T.Vector3().fromArray(e.to),way:null,aim:new T.Vector3(),far:0,hue:look.hue??tint(f.mech).toArray(),bite:0,
      lasts:look.held?spec.gap*1.2+.05:look.life})
    b.time=e.time;b.bite=e.heat??0;b.fighter=f;b.mount=spec.mounts[0]
    b.aim.fromArray(e.to).sub(q.fromArray(e.from));b.far=b.aim.length();b.aim.normalize();b.way??=b.aim.clone()
  }

  // --- drawing ---
  function put(name,at,rotation,scale){
    const mesh=bodies[name]
    if(mesh.count<mesh.instanceMatrix.count)mesh.setMatrixAt(mesh.count++,place.compose(at,rotation,size.setScalar(scale)))
  }
  function show(s){
    const {round,dir,speed,hue}=s,{tracer,motor,glow}=round,at=sway(s,p.copy(s.at)).addScaledVector(dir,speed*ahead),blur=speed*world.shutter.value,age=now-s.born
    const model=MODELS[round.body],nose=half(round)
    if(model){
      // A body that crosses more than its own length while the shutter is open is only a dark smear.
      if(blur<nose*2.5){
        turn.setFromRotationMatrix(place.lookAt(dir,ORIGIN,UP));if(round.spin)turn.multiply(roll.setFromAxisAngle(Z,(age*round.spin+s.seed)*TAU));put(round.body,at,turn,round.size)
      }else{
        const w=model.radius*round.size*.6,dense=7*nose/blur
        lights.put(at.x-dir.x*nose,at.y-dir.y*nose,at.z-dir.z*nose,w,at.x+dir.x*nose,at.y+dir.y*nose,at.z+dir.z*nose,w,STEEL,STEEL,STEEL,SMOKE,dense,dense,0,0,0,nose*2,s.seed,0)
      }
    }
    if(tracer){
      const power=s.bright?tracer.power:tracer.power*tracer.dull,w=tracer.width*(s.bright?1:.6)*round.size,l=min(s.gone,max(blur,w*4)),x=at.x-dir.x*nose,y=at.y-dir.y*nose,z=at.z-dir.z*nose
      const [r,g,b]=hue,[wide,faint]=tracer.tail??[.2,.12]
      lights.put(x-dir.x*l,y-dir.y*l,z-dir.z*l,w*wide,x,y,z,w,r,g,b,LIGHT,power*faint,power,.8,0,0,0,0,0)
      if(s.bright)lights.put(x-dir.x*l,y-dir.y*l,z-dir.z*l,w*3*wide,x,y,z,w*3,r,g*.8,b*.7,LIGHT,power*.03*faint,power*.03,0,0,0,0,0,0)
    }
    if(motor&&s.lit){
      // It overshoots as it lights, then burns steadily with a flutter.
      const fresh=exp(-(age-motor.lights)/.09),beat=1+.1*sin(now*91+s.seed*40)+.07*sin(now*57+s.seed*70),l=motor.length*round.size*(1+.9*fresh)*beat,w=motor.width*round.size*(1+.8*fresh)
      const x=at.x-dir.x*nose*.97,y=at.y-dir.y*nose*.97,z=at.z-dir.z*nose*.97
      lights.put(x-dir.x*l,y-dir.y*l,z-dir.z*l,w,x,y,z,w,1,.92,.8,FLAME,motor.power*.6,motor.power*(1+fresh),0,0,0,0,s.seed,motor.flow)
      shimmer(x-dir.x*l*3,y-dir.y*l*3,z-dir.z*l*3,w*5,x,y,z,w*2,0,.0035)
    }
    if(glow&&s.bright&&(!motor||s.lit)){
      const k=round.size**2
      if(motor)at.addScaledVector(dir,-nose-motor.length*.35*round.size)
      pipeline?.glow(at,tone.fromArray(motor?FIRE:hue),glow.power*k,glow.radius*sqrt(k))
    }
  }
  const shimmer=(ax,ay,az,ar,bx,by,bz,br,pa,pb)=>haze.put(ax,ay,az,ar,bx,by,bz,br,0,0,0,HEAT,pa,pb,0,0,0,0,0,0)
  const tone=new T.Color()
  function ray(b){
    const {look,from,to,hue}=b,age=now-b.time,k=.75+.5*b.k,w=look.width*k*(1+1.6*b.bite)
    const on=look.held?1-ease(b.lasts-.05,b.lasts,age):max(0,1-age/look.life)**1.4,[r,g,l]=hue
    if(on>0){
      const power=look.power*on*(look.held?.75+.25*sin(now*170)*sin(now*43):1)
      lights.put(from.x,from.y,from.z,w,to.x,to.y,to.z,w,r,g,l,BEAM,power,power,0,0,0,0,0,.15)
      lights.put(from.x,from.y,from.z,w*3,to.x,to.y,to.z,w*3,r,g,l,BEAM,power*.08,power*.08,0,0,0,0,0,0)
      for(let s=.12;s<1;s+=.38)pipeline?.glow(p.copy(from).lerp(to,s),tone.setRGB(r,g,l),45*k*on,14)
    }
    // The air on its path stays hot for a moment and breaks up.
    const rest=min(1,age/look.hot)
    if(rest<1&&age>0)lights.put(from.x,from.y,from.z,w*(1.2+2.6*rest),to.x,to.y,to.z,w*(1.2+2.6*rest),r,g*.9+.05,l*.9+.02,BEAM,1.6*(1-rest)**2,1.6*(1-rest)**2,.1+.8*rest,0,0,0,0,1)
  }
  function ghost(w){
    const {look,from,hue,shot}=w,to=shot?q.copy(w.to).addScaledVector(shot.dir,shot.speed*ahead):w.to,t=(now-w.born)/look.life,[r,g,b]=hue
    if(t>=1||from.distanceTo(to)<.1)return
    // White from the heat, then the colour of the coils, then orange where metal burns in the air.
    const wide=look.width*w.k*(1+4*t),power=look.power*w.k*exp(-t*7),cold=min(1,t*2.2)
    lights.put(from.x,from.y,from.z,wide,to.x,to.y,to.z,wide,r*(1-cold)+cold,g*(1-cold)+.42*cold,b*(1-cold)+.14*cold,BEAM,power,power,.04+.9*t,0,0,0,0,.8)
    shimmer(from.x,from.y,from.z,wide*5,to.x,to.y,to.z,wide*5,.004*(1-t),.004*(1-t))
  }

  return {
    clouds,
    get busy(){return {shots:shots.size,trails:trails.length,tubes:clouds.count+lights.count}},
    reset(match){
      shots.clear();spare.push(...trails);trails=[];wakes=[];beams=[];bits=[];counts={};now=match?.battle.time??0;ahead=0
      for(const t of [clouds,lights,haze])t.clear()
      for(const name in bodies)bodies[name].count=0
    },
    event(e,match){
      if(e.type==='fire')launch(e,match)
      else if(e.type==='beam')beam(e,match)
      else if((e.type==='impact'||e.type==='fade')&&shots.has(e.shot)&&!shots.get(e.shot).spec.returns)finish(shots.get(e.shot),e.at,e.time)
    },
    update(dt,match){
      const {time}=match.battle
      now=min(max(now+dt,time),time+TICK);ahead=now-time;picture++
      for(const live of match.battle.shots){
        const s=shots.get(live.id)
        if(!s)continue
        s.seen=picture;s.speed=live.vel.length();move(s,live.at.x,live.at.y,live.at.z,time)
      }
      for(const s of shots.values())if(s.seen!==picture)finish(s,null,time)
      for(let i=trails.length-1;i>=0;i--){
        const t=trails[i]
        while(t.count>1&&now-t.nodes[(t.first+1)%NODES*NODE+3]>t.look.life){t.first=(t.first+1)%NODES;t.count--}
        if(!t.open&&(!t.count||now-t.born>t.look.life)){trails.splice(i,1);spare.push(t)}
      }
      for(let i=wakes.length-1;i>=0;i--)if(now-wakes[i].born>=wakes[i].look.life)wakes.splice(i,1)
      for(let i=beams.length-1;i>=0;i--)if(now-beams[i].time>=beams[i].look.hot)beams.splice(i,1)
      for(const b of beams)if(b.look.held){
        // It swings to where the battle has it, but ends at once where the battle says.
        if(now-b.time<b.lasts)b.from.copy(b.fighter.drive.muzzle(b.mount).at)
        b.to.copy(b.from).addScaledVector(b.way.lerp(b.aim,1-exp(-22*dt)).normalize(),b.far)
      }
      fall(dt)
    },
    face(camera){
      for(const name in bodies)bodies[name].count=0
      for(const t of [clouds,lights,haze])t.count=0
      // Shots come first and old smoke last, in case there is no room for everything.
      for(const s of shots.values())show(s)
      for(const b of beams)ray(b)
      for(const w of wakes)ghost(w)
      for(let i=trails.length-1;i>=0;i--)smoke(trails[i],camera.position)
      for(const b of bits)put(b.body,b.at,b.turn,b.size*min(1,(b.life-b.age)*4))
      for(const t of [clouds,lights,haze])t.end(camera)
      // The picture pays for a whole pass as long as anything can be seen on its layer.
      haze.mesh.visible=haze.count>0
      for(const name in bodies)bodies[name].instanceMatrix.needsUpdate=true
    }
  }
}
