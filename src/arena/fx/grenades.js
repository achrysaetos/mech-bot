// The shells of the grenade launcher in the air and on the floor. The rules in src/armory/items/grenades/bounce.js say where each
// one is. Here it tumbles, and once it has touched something its fuse burns: brighter and brighter until it bursts.
import * as T from 'three'
import {Flares, between} from '../particles.js'
import {air} from '../../render/layers.js'
import {lit} from '../../render/lit.js'
import {MODELS, forge, material} from '../../flight/models.js'
import {FUSE} from '../../armory/items/grenades/bounce.js'

const {random,min,max,exp}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const MOST=24,TICK=1/120,{length,radius:WIDE}=MODELS.grenade
const EMBER=new T.Color(1,.42,.1),HOT=new T.Color(1,.74,.4),AHEAD=V(0,0,1)
const p=V(),way=V(),axis=V(),turn=new T.Quaternion(),one=V(1,1,1),place=new T.Matrix4()

export function grenades({root,fx,pipeline}){
  const mesh=new T.InstancedMesh(forge('grenade'),lit(material()),MOST),flares=new Flares(8),live=new Map()
  mesh.name='grenades';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=true;mesh.userData.quick=true;mesh.count=0
  const group=new T.Group();group.name='grenades';group.add(mesh,air(flares.sheet.mesh));root.add(group)
  let now=0
  // The base, where the fuse burns.
  const base=(g,out)=>out.copy(AHEAD).applyQuaternion(g.q).multiplyScalar(-length/2).add(g.at)
  return {
    reset(match){live.clear();mesh.count=0;now=match?.battle.time??0},
    event(e){
      if(e.type!=='gear'||e.what!=='bounce')return
      const [x,y,z]=e.at,{force:s}=e,g=live.get(e.shot)
      if(g)g.hit=true
      fx.burst('sparks',p.set(x,max(.1,y),z),{size:.25+.5*s})
      if(y<.1&&s>.2)fx.skirt(x,z,2+3*s,.2,1+2.5*s,.25+.25*s,{opacity:.28,life:.7})
    },
    update(dt,match){
      const {time,shots}=match.battle
      now=min(max(now+dt,time),time+TICK)
      for(const g of live.values())g.seen=false
      for(const s of shots){
        if(s.spec.item!=='grenades'||s.spent)continue
        let g=live.get(s.id)
        const speed=s.vel.length()
        way.copy(s.vel).divideScalar(speed||1)
        if(!g)live.set(s.id,g={at:V(),q:new T.Quaternion().setFromUnitVectors(AHEAD,way),w:V(),free:false,hit:false})
        Object.assign(g,{seen:true,fuse:s.fuse})
        g.at.copy(s.at).addScaledVector(s.vel,now-time);g.at.y=max(WIDE,g.at.y)
        if(!(dt>0))continue
        // The rifling holds it straight until it hits something. Every blow then throws it end over end.
        if(g.hit){g.hit=false;g.free=true;g.w.set(way.z,0,-way.x).multiplyScalar(min(26,speed*.9)*between(.7,1.1)).add(axis.randomDirection().multiplyScalar(3))}
        if(!g.free)g.q.premultiply(turn.setFromUnitVectors(axis.copy(AHEAD).applyQuaternion(g.q),way)).multiply(turn.setFromAxisAngle(AHEAD,dt*9))
        else{
          const spin=g.w.length()
          if(spin>.01)g.q.premultiply(turn.setFromAxisAngle(axis.copy(g.w).divideScalar(spin),spin*dt))
          if(s.at.y<.1){
            // On the floor it falls on its side and rolls.
            g.w.multiplyScalar(exp(-dt*5));axis.copy(AHEAD).applyQuaternion(g.q);const {y}=axis
            axis.set(axis.z,0,-axis.x).normalize();g.q.premultiply(turn.setFromAxisAngle(axis,y*min(1,dt*10)))
          }
        }
        if(s.fuse!==undefined&&random()<dt*70){const {x,y,z}=base(g,p);way.copy(AHEAD).applyQuaternion(g.q);fx.spray(x,y,z,-way.x,-way.y+.3,-way.z,1,5,.02,{wide:.5,life:.45})}
      }
      for(const [id,g] of live)if(!g.seen)live.delete(id)
    },
    face(){
      mesh.count=0;flares.begin()
      for(const g of live.values()){
        if(mesh.count<MOST)mesh.setMatrixAt(mesh.count++,place.compose(g.at,g.q,one))
        if(g.fuse===undefined)continue
        const {x,y,z}=base(g,p),near=1-g.fuse/FUSE,burn=(.35+.9*near**3)*between(.75,1.15)
        flares.now(x,y,z,.22+.36*burn,HOT,4*burn);pipeline?.glow(p,EMBER,45*burn,9)
      }
      flares.end();mesh.instanceMatrix.needsUpdate=true
    },
    enable(on){if(!on){live.clear();mesh.count=0}}
  }
}
