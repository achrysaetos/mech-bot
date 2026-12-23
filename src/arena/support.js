// What the support systems show in a fight: the boxes and what is left in them, canisters in flight
// and their smoke, bricks that go off, and the interceptor's shots.
import * as T from 'three'
import {Streaks, Flares, STAR, SHELL, between} from './particles.js'
import {smokescreen} from './smokescreen.js'

const {random,min,PI}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const colour=(r,g,b)=>new T.Color(r,g,b),EMBER=colour(1,.34,.07),WHITE=colour(1,.82,.58),GLOW=colour(1,.26,.05),GREY=colour(.8,.82,.86)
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
  const kinds={canister:painted(new T.CylinderGeometry(.075,.08,.5,18).rotateX(PI/2),0xcfc6ae),plate:painted(bend,0x4a4740),case:painted(new T.CylinderGeometry(.045,.045,.34,10).rotateX(PI/2),0x8a7a5a)}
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

export function support({root,fx,eye,software}){
  const group=new T.Group();root.add(group)
  const screen=smokescreen({root:group,software}),bits=pieces(group),streaks=new Streaks(120),flares=new Flares(60)
  group.add(streaks.sheet.mesh,flares.sheet.mesh)
  let cast=[],battle=null
  const spark=(at,dir,count,speed,wide,tone=EMBER)=>{
    for(let i=0;i<count;i++){
      n.randomDirection().multiplyScalar(wide).add(dir).normalize().multiplyScalar(speed*between(.35,1))
      streaks.spark(at.x,at.y,at.z,n.x,n.y,n.z,between(.25,.7),between(.03,.06),tone,between(4,8))
    }
  }
  // The canister bursts above the mech. Burning flakes arc down and drag the first white threads with them.
  function burst(at,cloud){
    screen.open(cloud,at);screen.flash(at,WHITE,85,.34)
    flares.add(at.x,at.y,at.z,5.2,.13,WHITE,5,STAR);flares.add(at.x,at.y,at.z,9,.2,EMBER,1.3)
    spark(at,UP,16,15,1.4,WHITE)
    for(let i=0;i<9;i++){
      const a=(i+random()*.7)/9*2*PI,v=between(9,17)
      bits.add('case',at,p.set(Math.sin(a)*v,between(1,8),Math.cos(a)*v),{life:between(.8,1.5),spin:12,scale:.8,burns:true})
    }
  }
  const show={
    smoke(e){
      const from=V().fromArray(e.from),dir=V().fromArray(e.dir),{fighter}=cast[e.who],cloud=battle.clouds.find(c=>c.id===e.cloud)
      flares.add(...e.from,1.1,.06,EMBER,4,STAR);spark(from,dir,7,16,.35)
      fx.burst('puff',p.copy(from).addScaledVector(dir,.7),{size:.8,v:q.copy(dir).multiplyScalar(9)})
      fx.burst('puff',p.copy(from).addScaledVector(dir,-.9),{size:.5,v:q.copy(dir).multiplyScalar(-5)})
      if(cloud)bits.add('canister',from,dir.multiplyScalar(THROW).add(fighter.drive.vel),{life:FUSE,spin:0,trail:true,end:it=>burst(it.at,cloud)})
    },
    brick(e){
      const {body,view,fighter}=cast[e.who],zone=body.zones[e.zone],at=V().fromArray(e.at)
      // The brick is gone. The wreckage of the mech must not find it any more.
      zone.gone=true;body.glow.delete(e.zone)
      const {turn:rest}=fighter.mech.hit.find(v=>v.zone===e.zone),out=V(0,0,1).applyQuaternion(turn.set(...rest)).applyQuaternion(view.node(e.zone).quaternion).applyQuaternion(view.root.quaternion)
      body.where(e.zone,at).addScaledVector(out,.3)
      flares.add(at.x,at.y,at.z,5.6,.1,WHITE,5.5,STAR);flares.add(at.x,at.y,at.z,8.5,.16,EMBER,1.7);flares.add(at.x,at.y,at.z,6.4,.2,WHITE,.5,SHELL,.85)
      fx.burst('pop',at,{size:2.2});spark(at,out,26,26,.8)
      // A flat brick blows straight out, and a little to every side along the armour.
      for(let i=0;i<7;i++)fx.burst('trail',p.copy(at).addScaledVector(n.randomDirection(),.5),{size:between(.8,1.4),v:q.copy(out).multiplyScalar(between(10,34)).addScaledVector(n,9)})
      for(let i=0;i<4;i++)bits.add('plate',p.copy(at).addScaledVector(n.randomDirection(),.25),q.copy(out).multiplyScalar(between(9,18)).addScaledVector(n,5).addScaledVector(UP,between(1,5)),{life:between(3,5),spin:between(9,20),scale:between(.7,1.1),hot:true})
      screen.flash(at,EMBER,220,.22);screen.tear(at,6)
    },
    intercept(e){
      const [x,y,z]=e.from,[a,b,c]=e.at,from=V(x,y,z),to=V(a,b,c),dir=to.clone().sub(from).normalize()
      flares.add(x,y,z,1.15,.05,WHITE,4,STAR);spark(from,dir,5,20,.3,WHITE)
      fx.burst('puff',p.copy(from).addScaledVector(dir,-.9),{size:.4,v:q.copy(dir).multiplyScalar(-7)});fx.burst('puff',p.copy(from).addScaledVector(dir,.6),{size:.4,v:q.copy(dir).multiplyScalar(11)})
      streaks.bolt(a,b,c,x,y,z,.05,.045,WHITE,3.2,1.2);streaks.bolt(a,b,c,x,y,z,.3,.05,GREY,.3,0,3)
      // A small dense burst in the air, and the torn body of the shot flies on.
      flares.add(a,b,c,2.3,.07,WHITE,5,STAR);flares.add(a,b,c,3.4,.17,WHITE,.5,SHELL,.8)
      fx.burst('pop',to,{size:1.7});spark(to,dir,12,19,1)
      for(let i=0;i<3;i++)bits.add('plate',to,q.copy(dir).multiplyScalar(-between(4,12)).addScaledVector(n.randomDirection(),7),{life:between(1.6,2.6),spin:16,scale:between(.5,.9),hot:true})
      screen.flash(to,WHITE,120,.16);screen.tear(to,4)
    },
    fire(e){if(screen.count&&e.shot!==null)screen.flash(p.fromArray(e.at),WHITE,90,.1)},
    beam(e){if(screen.count)screen.flash(p.fromArray(e.from),WHITE,90,.14)},
    impact(e){
      if(!screen.count)return
      p.fromArray(e.at)
      if(e.splash){screen.flash(p,EMBER,70+45*e.splash,.32);screen.tear(p,2.5+e.splash*1.3)}
    }
  }
  return {
    reset(match,all){
      cast=all;battle=match.battle;screen.reset();bits.live.length=0;streaks.rows.count=flares.rows.count=0
      // Until the pipeline gives the depth of the scene, the smoke draws it, and this must not be in it.
      screen.hidden.splice(0,screen.hidden.length,fx.root,...all.map(c=>c.wake.root))
    },
    event(e){show[e.type]?.(e)},
    update(dt){
      if(!battle)return
      for(const {fighter,view,body} of cast){
        if(!fighter.alive)continue
        // The crew hung up a new brick or box in the place of one that broke off.
        for(const {zone,name} of fighter.support)for(const z of Object.values(body.zones)){
          if(!z.gone||fighter.zones[z.name]?.lost!==false||!(zone===z.name||z.name.startsWith('brick')))continue
          body.pieces=body.pieces.filter(p=>!p.parts.some(q=>z.parts.includes(q)))
          for(const p of z.parts)view.retrieve(p.name)
          z.gone=false;z.char=0
        }
        view.equip(fighter.support)
      }
      if(!(dt>0))return
      streaks.step(dt);flares.step(dt)
      bits.step(dt,it=>{
        if(it.trail)fx.burst('puff',it.at,{size:.35})
        if(it.burns&&it.v.y!==0){
          if(random()<20*dt)spark(it.at,UP,1,3,1,WHITE)
        }
        if(it.hot&&it.age<.5&&random()<30*dt)fx.burst('trail',it.at,{size:.35})
      })
      screen.update(dt,battle.clouds)
      // The two hottest machines shine through the smoke.
      const hot=screen.count?cast.filter(c=>c.fighter.alive&&battle.glows(c.fighter)).sort((a,b)=>b.fighter.heat-a.fighter.heat):[]
      for(let i=0;i<2;i++){
        const f=hot[i]?.fighter
        screen.glow(i,f?f.centre:p,GLOW,f?30+f.heat*.7:0)
      }
      const own=eye.watch===null||eye.watch===undefined?null:cast[eye.watch]?.fighter
      screen.watch(own?.alive?p.copy(own.drive.pos).setY(own.drive.altitude+own.mech.height*.55):null,own?own.mech.height*.5:0)
    },
    face(camera){
      streaks.sheet.uniforms.pixel.value=2*Math.tan(camera.fov*PI/360)/(software?520:900)
      streaks.begin();flares.begin()
      for(const it of bits.live)if(it.burns&&it.at.y>.1)flares.now(it.at.x,it.at.y,it.at.z,.8,WHITE,2.6*(1-it.age/it.life))
      streaks.end();flares.end();bits.draw();screen.face(camera)
    }
  }
}
