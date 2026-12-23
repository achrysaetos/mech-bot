// Shots on their way and the smoke behind them, until src/flight/ brings the real ones. Then this file goes.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {between} from './particles.js'
import {PUFF} from './gas.js'

const {min,max,floor}=Math,clamp=T.MathUtils.clamp
const TUNGSTEN=new T.Color(1,.42,.1),MOTOR=new T.Color(1,.5,.18),Z=new T.Vector3(0,0,1)

function shells(root){
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.46})
  const tube=(a,b,length,z,hex,sides=12)=>{
    const g=new T.CylinderGeometry(a,b,length,sides).rotateX(Math.PI/2).translate(0,0,z).toNonIndexed(),c=new T.Color(hex),n=g.attributes.position.count
    g.deleteAttribute('uv');g.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from({length:n*3},(_,i)=>c.toArray()[i%3]),3))
    return g
  }
  const make=(...parts)=>{
    const mesh=new T.InstancedMesh(mergeGeometries(parts),material,128)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.userData.quick=true;root.add(mesh)
    return mesh
  }
  return {
    missile:make(tube(.03,.17,.42,.85,0xc9c2ae),tube(.17,.17,1.2,.04,0x8c8880),tube(.18,.18,.1,.42,0xd9772c),tube(.14,.19,.2,-.66,0x1c1c20)),
    round:make(tube(.1,.42,.5,.55,0x2f3036,16),tube(.42,.42,.62,0,0x25262b,16),tube(.45,.45,.12,.06,0x9a6b3a,16),tube(.42,.26,.3,-.46,0x17171a,16))
  }
}
export function tracers({root,gas,streaks,flares}){
  const solid=shells(root),turn=new T.Quaternion(),size=new T.Vector3(),place=new T.Matrix4(),p=new T.Vector3(),n=new T.Vector3()
  let seen=0
  function put(mesh,s,scale){
    if(mesh.count<128)mesh.setMatrixAt(mesh.count++,place.compose(p.copy(s.at),turn.setFromUnitVectors(Z,n.copy(s.vel).normalize()),size.setScalar(scale)))
  }
  return {
    event(e){
      if(e.type!=='beam')return
      const [x,y,z]=e.from,[a,b,d]=e.to
      streaks.bolt(a,b,d,x,y,z,.12,.12,MOTOR,26,1,.6)
    },
    update(dt,match){
      const span=match.battle.time-seen;seen=match.battle.time
      for(const s of match.battle.shots){
        const {spec,at,vel}=s
        if(s.kind!=='missile'&&!spec.drop)continue
        const speed=vel.length(),gone=spec.range-s.left,gap=max(1.4,speed*.03),first=max(0,gone-speed*span)
        for(let i=floor(first/gap)+1;i*gap<=gone;i++){
          const back=(gone-i*gap)/speed+.03
          gas.add(PUFF,at.x-vel.x*back,at.y-vel.y*back,at.z-vel.z*back,vel.x*.05,vel.y*.05,vel.z*.05,{size:between(.8,1.2),life:between(1.2,2.2),color:[.3,.29,.28],opacity:.6,drag:2,rise:.3,swell:.8})
        }
      }
    },
    face(match){
      for(const mesh of Object.values(solid))mesh.count=0
      for(const s of match.battle.shots){
        const {spec,at,vel}=s,speed=vel.length(),gone=spec.range-s.left,k=clamp(Math.sqrt(spec.damage/38),.34,2.3),long=min(gone,speed*.03)
        const a=vel.x/speed,b=vel.y/speed,c=vel.z/speed
        if(s.kind==='missile'){
          const m=clamp(.55+k*.75,.7,1.8);put(solid.missile,s,m)
          streaks.now(at.x-a*.8*m,at.y-b*.8*m,at.z-c*.8*m,at.x-a*3.4*m,at.y-b*3.4*m,at.z-c*3.4*m,.24*m,MOTOR,16,1.4)
          flares.now(at.x-a*m,at.y-b*m,at.z-c*m,1.6*m,MOTOR,4)
        }else{
          if(spec.drop)put(solid.round,s,clamp(.5+k*.5,.65,1.7))
          streaks.now(at.x,at.y,at.z,at.x-a*long,at.y-b*long,at.z-c*long,.06+.07*k,TUNGSTEN,20,1.2)
        }
      }
      for(const mesh of Object.values(solid))mesh.instanceMatrix.needsUpdate=true
    },
    reset(match){seen=match?.battle.time||0}
  }
}
