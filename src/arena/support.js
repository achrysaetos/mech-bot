// What the support systems show in a fight: the boxes and what is left in them, canisters in flight
// and their smoke, bricks that go off, and the bursts of the anti-missile gun.
import * as T from 'three'
import {Streaks, Flares, between} from './particles.js'
import {BLAST, JET, PUFF} from './gas.js'
import {STEEL} from './effects.js'
import {air} from '../render/layers.js'
import {smokescreen} from './smokescreen.js'
import {zonesOf} from '../combat/support.js'

const {random,min,PI}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const colour=(r,g,b)=>new T.Color(r,g,b),EMBER=colour(1,.34,.07),WHITE=colour(1,.82,.58),GLOW=colour(1,.26,.05),GREY=colour(.8,.82,.86)
const SOOT=[.052,.047,.043],POWDER=[.21,.2,.19]
const ROUNDS=6,BEAT=.026                                // rounds in one burst of the anti-missile gun, seconds between two
const PACE=330,TAIL=2.8                                 // m/s and length of its tracers, in metres
const FUSE=.2,THROW=44                                  // seconds until a canister bursts, m/s
const MOST=96                                            // pieces in the air at once
const p=V(),q=V(),n=V(),turn=new T.Quaternion(),place=new T.Matrix4(),size=V(),UP=V(0,1,0),FORE=V(0,0,1)

const painted=(geometry,hex)=>{
  const g=geometry.index?geometry.toNonIndexed():geometry,c=new T.Color(hex)
  g.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from({length:g.attributes.position.count*3},(_,i)=>[c.r,c.g,c.b][i%3]),3))
  return g
}
// Pieces that fly, bounce and come to rest: canisters, and the front plate of a brick in four parts.
function pieces(root){
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.5}),bend=new T.BoxGeometry(.36,.22,.07,3,2,1),at=bend.attributes.position
  for(let i=0;i<at.count;i++)at.setXYZ(i,at.getX(i)*(1+.35*Math.sin(at.getY(i)*31)),at.getY(i)*(1+.3*Math.cos(at.getX(i)*17)),at.getZ(i)+.5*at.getX(i)**2)
  bend.computeVertexNormals()
  const kinds={canister:painted(new T.CylinderGeometry(.1,.11,.46,18).rotateX(PI/2),0x64735a),plate:painted(bend,0x4a4740),case:painted(new T.CylinderGeometry(.045,.045,.34,10).rotateX(PI/2),0x8a7a5a)}
  const live=[],mesh=Object.fromEntries(Object.entries(kinds).map(([name,geometry])=>{
    const m=new T.InstancedMesh(geometry,material,MOST);m.castShadow=true;m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m)
    return [name,m]
  }))
  return {
    live,
    add(kind,at,v,{life=4,spin=8,scale=1,...more}={}){
      if(live.length>=MOST)live.shift()
      live.push({kind,at:at.clone(),v:v.clone(),q:new T.Quaternion().setFromUnitVectors(FORE,n.copy(v).normalize()),axis:V().randomDirection(),spin,life,age:0,scale,...more})
    },
    step(dt,each){
      for(let i=live.length-1;i>=0;i--){
        const it=live[i]
        if((it.age+=dt)>=it.life){it.end?.(it);live.splice(i,1);continue}
        it.v.y-=18*dt;it.at.addScaledVector(it.v,dt)
        if(it.at.y<.06&&it.v.y<0){it.at.y=.06;it.v.set(it.v.x*.5,it.v.y*-.32,it.v.z*.5);it.spin*=.45}
        if(it.spin>.05)it.q.premultiply(turn.setFromAxisAngle(it.axis,it.spin*dt))
        each(it)
      }
    },
    draw(){
      for(const m of Object.values(mesh))m.count=0
      for(const it of live){
        const m=mesh[it.kind]
        m.setMatrixAt(m.count++,place.compose(it.at,it.q,size.setScalar(it.scale*min(1,(it.life-it.age)*4))))
      }
      for(const m of Object.values(mesh))m.instanceMatrix.needsUpdate=true
    }
  }
}

export function support({root,fx,eye,software,pipeline}){
  const group=new T.Group();root.add(group)
  const screen=smokescreen({root:group}),bits=pieces(group),streaks=new Streaks(60),flares=new Flares(60),{gas}=fx
  group.add(air(streaks.sheet.mesh),air(flares.sheet.mesh))
  let cast=[],battle=null,bursts=[],tracers=[]
  // The canister bursts above the mech. Burning flakes arc down and drag the first white threads with them.
  function burst(at,cloud){
    const {x,y,z}=at
    screen.open(cloud,at)
    flares.add(x,y,z,2.8,.1,WHITE,7)
    fx.spray(x,y,z,0,.35,0,30,19,.03,{wide:1.2,life:.8});fx.light(x,y,z,WHITE,90,.16)
    for(let i=0;i<9;i++){
      const a=(i+random()*.7)/9*2*PI,v=between(9,17)
      bits.add('case',at,p.set(Math.sin(a)*v,between(1,8),Math.cos(a)*v),{life:between(.8,1.5),spin:12,scale:.8,burns:true})
    }
  }
  // One round of a burst: a tongue of flame, a tracer and an empty case.
  function crack(b){
    const {fighter}=cast[b.who],at=fighter.drive.muzzle(b.mount).at,dir=n.copy(b.to).sub(at),far=dir.length();dir.divideScalar(far)
    const {x:i,y:j,z:k}=dir,{x,y,z}=at,vel=fighter.drive.vel
    // The first one has already struck when the rules report it, so it starts well on its way.
    tracers.push({at:at.clone().addScaledVector(dir,b.first?far*.45:0),way:dir.clone().addScaledVector(q.randomDirection(),b.first?0:.02).normalize(),left:b.first?far*.55:far+14})
    flares.add(x+i*.2,y+j*.2,z+k*.2,.42,.03,WHITE,6)
    gas.add(JET,x,y,z,vel.x+i*3,vel.y+j*3,vel.z+k*3,{size:between(.75,1.15),life:.08,color:POWDER,burn:1.2,glare:7,way:[i,j,k],drag:3,opacity:.5})
    if(b.left%2)fx.spit(q.copy(at).addScaledVector(dir,-1.3),p.set(k,0,-i).multiplyScalar((b.mount.endsWith('2')?1:-1)*between(5,9)).add(vel).setY(between(2,5)),-.32)
    b.first=false
  }
  const show={
    smoke(e){
      const from=V().fromArray(e.from),dir=V().fromArray(e.dir),{fighter}=cast[e.who],cloud=battle.clouds.find(c=>c.id===e.cloud),[x,y,z]=e.from,[a,b,c]=e.dir
      gas.add(JET,x,y,z,a*3,b*3,c*3,{size:1.7,life:.4,color:POWDER,burn:1.3,glare:6,way:e.dir,drag:3})
      fx.burst('puff',p.copy(from).addScaledVector(dir,.8),{size:.8,v:q.copy(dir).multiplyScalar(8)})
      fx.burst('puff',p.copy(from).addScaledVector(dir,-.9),{size:.5,v:q.copy(dir).multiplyScalar(-5)})
      fx.spray(x,y,z,a,b,c,8,17,.022,{wide:.35,life:.5});fx.light(x+a,y+b,z+c,EMBER,70,.07)
      if(cloud)bits.add('canister',from,dir.multiplyScalar(THROW).add(fighter.drive.vel),{life:FUSE,spin:0,trail:true,end:it=>burst(it.at,cloud)})
    },
    brick(e){
      const {body,view,fighter}=cast[e.who],zone=body.zones[e.zone],at=V().fromArray(e.at)
      // The brick is gone. The wreckage of the mech must not find it any more.
      zone.gone=true
      for(const {name} of zone.parts)body.glow.delete(name)
      const {turn:rest}=fighter.mech.hit.find(v=>v.zone===e.zone),out=V(0,0,1).applyQuaternion(turn.set(...rest)).applyQuaternion(view.node(e.zone).quaternion).applyQuaternion(view.root.quaternion)
      const {x,y,z}=body.where(e.zone,at).addScaledVector(out,.3),way=out.toArray(),[a,b,c]=way
      // A flat brick blows straight out, and a little to every side along the armour.
      gas.add(BLAST,x+a*.9,y+b*.9,z+c*.9,a*3,b*3,c*3,{size:2.7,life:1.1,color:SOOT,burn:1.35,glare:7,drag:3,rise:.8,turn:random()*2*PI})
      gas.add(JET,x-a*.2,y-b*.2,z-c*.2,a*2,b*2,c*2,{size:3.4,life:.5,color:SOOT,burn:1.4,glare:6,way,drag:3})
      for(let i=0;i<3;i++){
        n.randomDirection();n.addScaledVector(out,.35-n.dot(out)).normalize()
        const v=between(5,9)
        gas.add(BLAST,x+n.x,y+n.y,z+n.z,n.x*v,n.y*v,n.z*v,{size:between(1,1.5),life:between(.7,1),color:SOOT,burn:1.2,glare:5,drag:4.5,rise:.9,turn:random()*2*PI})
      }
      gas.add(PUFF,x+a,y+b,z+c,a*5,b*4+1,c*5,{size:between(1.5,2),life:1.2,color:[.11,.1,.092],opacity:.4,drag:2.2,rise:2,swell:.9,delay:.1,turn:random()*2*PI})
      fx.spray(x,y,z,a,b,c,46,30,.036,{wide:.75,life:1.1});fx.shards(STEEL,x,y,z,a,b+.2,c,7,13,.2,.6)
      fx.light(x+a*1.2,y+b*1.2,z+c*1.2,EMBER,520,.09)
      for(let i=0;i<4;i++)bits.add('plate',p.copy(at).addScaledVector(n.randomDirection(),.25),q.copy(out).multiplyScalar(between(9,18)).addScaledVector(n,5).addScaledVector(UP,between(1,5)),{life:between(3,5),spin:between(9,20),scale:between(.7,1.1),hot:true})
      screen.tear(at,6)
    },
    intercept(e){
      const [x,y,z]=e.from,[a,b,c]=e.at,from=V(x,y,z),to=V(a,b,c),dir=to.clone().sub(from).normalize(),{x:i,y:j,z:k}=dir,{fighter}=cast[e.who]
      // A short burst from one of the two guns. Its first round hits, so the rest pass through the wreckage.
      const names=Object.keys(fighter.mech.mounts).filter(n=>/^interceptor\b/.test(n)),mount=names[(e.gun??1)-1]
      bursts.push({who:e.who,mount,to,left:ROUNDS,wait:0,first:true})
      fx.light(x+i,y+j,z+k,WHITE,70,.05)
      // A small dense burst in the air, and the torn body of the shot flies on.
      gas.add(BLAST,a,b,c,-i*4,-j*4,-k*4,{size:1.7,life:.8,color:[.08,.074,.07],burn:1.4,glare:9,drag:2.5,rise:.4})
      gas.add(BLAST,a-i*.6,b-j*.6,c-k*.6,-i*11,-j*11,-k*11,{size:.9,life:.9,color:SOOT,burn:1.5,glare:6,drag:3,turn:random()*2*PI})
      gas.add(PUFF,a,b,c,-i*3,-j*3,-k*3,{size:1.4,life:1,color:[.1,.095,.09],opacity:.4,drag:1.6,rise:.4,swell:.8,delay:.1})
      fx.spray(a,b,c,-i*.7,-j*.7,-k*.7,30,24,.028,{wide:1,life:.9});fx.shards(STEEL,a,b,c,-i,-j,-k,4,12,.16,1);fx.light(a,b,c,WHITE,420,.08)
      for(let m=0;m<2;m++)bits.add('plate',to,q.copy(dir).multiplyScalar(-between(6,14)).addScaledVector(n.randomDirection(),6),{life:between(1.6,2.6),spin:16,scale:between(.5,.9),hot:true})
      // The rest of the volley goes up in the same burst.
      for(const {at:[u,v,w]} of e.also??[]){
        gas.add(BLAST,u,v,w,-i*6,-j*6,-k*6,{size:1.1,life:.9,color:SOOT,burn:1.4,glare:7,drag:2.5,rise:.4,turn:random()*2*PI})
        fx.spray(u,v,w,-i*.7,-j*.7,-k*.7,10,20,.022,{wide:1,life:.7})
      }
      screen.tear(to,4)
    },
    impact(e){if(screen.count&&e.splash)screen.tear(p.fromArray(e.at),2.5+e.splash*1.3)}
  }
  return {
    reset(match,all){
      cast=all;battle=match.battle;bursts=[];tracers=[];screen.reset();bits.live.length=0;streaks.rows.count=flares.rows.count=0
    },
    event(e){show[e.type]?.(e)},
    update(dt){
      if(!battle)return
      for(const {fighter,view,body} of cast){
        if(!fighter.alive)continue
        // The crew hung up a new brick or box in the place of a worn one.
        for(const {id} of fighter.support)for(const name of zonesOf(fighter.mech,id)){
          const z=body.zones[name],{lost,hp,max}=fighter.zones[name]
          if(!lost&&(z.gone||z.char&&hp===max))body.mend(name,0)
        }
        view.equip(fighter.support)
      }
      if(!(dt>0))return
      for(const b of bursts)for(b.wait-=dt;b.left>0&&b.wait<=0;b.wait+=BEAT){crack(b);b.left--}
      for(const t of tracers){t.at.addScaledVector(t.way,PACE*dt);t.left-=PACE*dt}
      tracers=tracers.filter(t=>t.left>0)
      bursts=bursts.filter(b=>b.left>0&&cast[b.who].fighter.alive)
      streaks.step(dt);flares.step(dt)
      bits.step(dt,it=>{
        if(it.trail)fx.burst('puff',it.at,{size:.4})
        if(it.burns&&it.v.y!==0){
          if(random()<20*dt)fx.spray(it.at.x,it.at.y,it.at.z,0,1,0,1,4,.02,{wide:1,life:.5})
        }
        if(it.hot&&it.age<.6&&random()<16*dt)fx.burst('trail',it.at,{size:.4})
      })
      screen.update(dt,battle.clouds)
      // The two hottest machines shine through the smoke.
      for(const c of cast){
        const f=c.fighter,power=f.alive&&battle.glows(f)?45+f.heat:0
        c.shine=T.MathUtils.damp(c.shine??0,power,power?12:4,dt)
      }
      const hot=screen.count?cast.filter(c=>c.shine>1).sort((a,b)=>b.shine-a.shine):[]
      for(let i=0;i<2;i++)screen.glow(i,hot[i]?.fighter.centre??p,GLOW,hot[i]?.shine??0)
    },
    face(camera){
      streaks.sheet.uniforms.thin.value=2*Math.tan(camera.fov*PI/360)/(software?520:900)
      streaks.begin();flares.begin()
      for(const it of bits.live)if(it.burns&&it.at.y>.1)flares.now(it.at.x,it.at.y,it.at.z,.3+.16*it.scale*Math.sin(it.age*61+it.life*9)**2,WHITE,4*(1-it.age/it.life))
      for(const {at,way} of tracers)streaks.now(at.x,at.y,at.z,at.x-way.x*TAIL,at.y-way.y*TAIL,at.z-way.z*TAIL,.055,WHITE,9,1.2)
      streaks.end();flares.end();bits.draw();screen.face(camera,pipeline?.quality.smoke)
      const own=cast[eye.watch]?.fighter
      screen.watch(own?.alive?p.copy(own.drive.pos).setY(own.drive.altitude+own.mech.height*.55):null,own?own.mech.height*.5:0)
    },
    enable(on){
      if(!on)screen.clear()
    }
  }
}
