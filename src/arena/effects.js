// What a blast, a hit, a step and a falling wall look like. It reads the battle and never changes it.
// Fire, smoke and dust are gas.js, sparks and marks are particles.js, shots in flight are not here.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {air, decal, mist} from '../render/layers.js'
import {Gas, BLAST, JET, PUFF, FLAME, PLUME} from './gas.js'
import {Streaks, Flares, Marks, Rows, between, some, SCORCH, SHEEN} from './particles.js'
import {Shimmer} from './shimmer.js'
import {scans, scansGLSL} from '../render/scans.js'
import {dice, noise} from './cover/shape.js'
import {ROUNDS} from '../flight/rounds.js'

const {random,round,min,max,hypot,sin,cos,sqrt,abs,PI}=Math
const {clamp}=T.MathUtils,TAU=PI*2
const colour=(r,g,b)=>new T.Color(r,g,b)
// Light of burning gas, of molten metal and of a beam.
const FIRE=colour(1,.55,.22),METAL=colour(1,.68,.38),ARC=colour(.62,.8,1)
// Hydraulic oil is a dark brown, and pale where high pressure tears it to mist. Coolant is green. The share of light that a drop sends back, a spray of it, and a puddle.
export const OIL={drop:colour(.13,.06,.018),mist:[.19,.135,.085],pool:colour(.02,.012,.006)},COOLANT={drop:colour(.04,.15,.11),mist:[.3,.4,.36],pool:colour(.012,.05,.038)}
// What a cloud is made of, as the share of light it sends back.
const SOOT=[.052,.047,.043],POWDER=[.21,.2,.19],CONCRETE=[.42,.395,.36],DIRT=[.2,.175,.145],FLOOR=[.31,.28,.24],STEAM=[.37,.385,.4],PAINT=[.16,.15,.14]

// How big a weapon looks: 1 for a 38 point rifle, 2.3 for the biggest gun in the arena.
const heft=damage=>clamp(sqrt(damage/38),.3,2.3)

// Distance from a point to the face of a solid, negative inside. `normal` gets the way out.
export function facing(p,s,normal){
  const dx=p.x-s.x,dz=p.z-s.z
  if(s.shape!=='box'){
    normal.set(dx,max(0,p.y-(s.height-s.r)),dz)
    const d=normal.length()
    d<1e-6?normal.set(0,1,0):normal.divideScalar(d)
    return d-s.r
  }
  const c=cos(s.yaw),n=sin(s.yaw),x=dx*c-dz*n,z=dx*n+dz*c
  const u=abs(x)-s.half[0],v=p.y-s.height,w=abs(z)-s.half[2]
  if(v>=u&&v>=w)normal.set(0,1,0)
  else if(u>=w)normal.set(c,0,-n).multiplyScalar(Math.sign(x)||1)
  else normal.set(n,0,c).multiplyScalar(Math.sign(z)||1)
  return max(u,v,w)
}

// Splinters of steel, lumps of concrete and empty cases are real little models.
export const STEEL=0,STONE=1
const BRASS=2,SLAB=3,AHEAD=new T.Vector3(0,0,1)
function models(root,most){
  const part=(geometry,hex)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry,c=new T.Color(hex),n=g.attributes.position.count
    g.deleteAttribute('uv');g.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from({length:n*3},(_,i)=>c.toArray()[i%3]),3))
    g.computeVertexNormals()
    return g
  }
  // Concrete breaks along flat planes, and every plane is rough with gravel.
  const chunk=(seed,flat)=>{
    const g=new T.IcosahedronGeometry(1,2),at=g.attributes.position,v=new T.Vector3(),rnd=dice(seed)
    const planes=Array.from({length:9},()=>new T.Vector4(...new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),.32+.18*rnd()))
    for(let i=0;i<at.count;i++){
      v.fromBufferAttribute(at,i)
      const r=min(.68,...planes.map(p=>{const d=p.x*v.x+p.y*v.y+p.z*v.z;return d>.01?p.w/d:9}))
      v.multiplyScalar(r*(1+.13*noise(v.x*5,v.y*5,v.z*5,seed)))
      at.setXYZ(i,v.x*1.2,v.y*flat,v.z)
    }
    return g
  }
  // A scrap of armour with a torn edge, bent by the blow that tore it off.
  const scrap=()=>{
    const edge=[1,.62,.95,.5,.9,.7,1.05,.58].map((r,i)=>new T.Vector2(.62*r*sin(i*PI/4),.46*r*cos(i*PI/4+.3)))
    const g=new T.ExtrudeGeometry(new T.Shape(edge),{depth:.05,bevelEnabled:false}).rotateX(PI/2),at=g.attributes.position
    for(let i=0;i<at.count;i++)at.setY(i,at.getY(i)+.55*at.getX(i)**2-.35*at.getX(i)*at.getZ(i))
    return g
  }
  const tube=(a,b,length,z,hex)=>part(new T.CylinderGeometry(a,b,length,12).rotateX(PI/2).translate(0,0,z),hex)
  // A scanned surface, in metres on the piece itself. Torn edges are bare and bright.
  const scanned=(material,layer,metres,relief,edge)=>{
    material.customProgramCacheKey=()=>'chip'+layer
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,scans)
      s.vertexShader='flat varying mat3 chipView;varying vec3 chipAt,chipSide;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        mat3 m=mat3(instanceMatrix);vec3 big=vec3(length(m[0]),length(m[1]),length(m[2]));
        chipAt=(position+7.3)*big/${metres.toFixed(2)};chipSide=normal;chipView=mat3(viewMatrix)*mat3(m[0]/big.x,m[1]/big.y,m[2]/big.z);`)
      s.fragmentShader='flat varying mat3 chipView;varying vec3 chipAt,chipSide;\n'+scansGLSL+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 chipTilt,chipN=normalize(chipSide);vec4 chip=scanBox(${layer},chipAt,chipN,chipTilt);
        diffuseColor.rgb*=chip.r*2.*mix(${edge.toFixed(1)},1.,smoothstep(.3,.7,abs(chipN.y)));`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(chip.g-.5)*.35,.15,1.);')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\nnormal=normalize(normal+chipView*chipTilt*${relief.toFixed(2)});`)
    }
    return material
  }
  const make=(look,scan,...parts)=>{
    const material=new T.MeshStandardMaterial({vertexColors:true,...look}),mesh=new T.InstancedMesh(mergeGeometries(parts),scan?scanned(material,...scan):material,most)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.castShadow=true;mesh.userData.quick=true;root.add(mesh)
    return mesh
  }
  return [
    make({metalness:.6,roughness:.55},['CAST',.7,.6,3],part(scrap(),0x2c2b2a)),
    make({metalness:0,roughness:.95},['RUBBLE',1.3,1.1,1],part(chunk(4,.8),0x7b7b78)),
    make({metalness:.85,roughness:.36},null,tube(.13,.13,.86,-.05,0x7d5a2c),tube(.09,.13,.16,.46,0x5d431f),tube(.15,.15,.07,-.5,0x4a3417)),
    make({metalness:0,roughness:.95},['RUBBLE',1.3,1.1,1],part(chunk(11,.45),0x7b7b78))
  ]
}

export function effects({software,pipeline,weather}){
  const wisp={size:1,life:.8,color:[.12,.11,.1],opacity:.4,drag:1.8,rise:.6,swell:.5,turn:0}
  const root=new T.Group();root.name='effects'
  const full=software?.7:1
  const gas=new Gas(1200),streaks=new Streaks(1600),flares=new Flares(200),marks=new Marks(160,120,160),shimmer=new Shimmer(96)
  const solid=models(root,640),chips=new Rows(640,17)
  root.add(decal(marks.sheet.mesh),mist(gas.mesh),shimmer.mesh,...[streaks.sheet,flares.sheet].map(p=>air(p.mesh)))
  let match=null,crew=[],blast=null,blasts=[]
  const p=new T.Vector3(),q=new T.Vector3(),n=new T.Vector3(),u=new T.Vector3(),turn=new T.Quaternion(),size=new T.Vector3(),place=new T.Matrix4()

  // --- small building blocks. x,y,z is where, a,b,c is the way it goes ---
  // `power` is the light on white paint one metre away.
  const light=(x,y,z,tone,power,life)=>pipeline.flash([x,y,z],tone,power,life)
  // The light of something that burns on. Write to what this returns as often as you like: `power` 0 is
  // out, and `over` takes it away.
  const lamps=new Set(),lamp=tone=>{const l={x:0,y:0,z:0,tone,power:0,reach:1,over:false};lamps.add(l);return l}
  function spray(x,y,z,a,b,c,count,speed,width,{wide=.8,heat=1,life=1}={}){
    for(let i=some(count*full);i>0;i--){
      n.randomDirection()
      // Most are slow and few are fast, and the fast ones are the small ones.
      const quick=random()**2.2,s=speed*(.18+.95*quick)/(hypot(a+n.x*wide,b+n.y*wide,c+n.z*wide)||1)
      streaks.spark(x,y,z,(a+n.x*wide)*s,(b+n.y*wide)*s,(c+n.z*wide)*s,life*between(.25,1.1)*(1.2-.5*quick),width*between(.5,1.2)*(1.25-.6*quick),heat*between(.8,1.08))
    }
  }
  function shards(kind,x,y,z,a,b,c,count,speed,scale,smoking=0,life=5){
    for(let i=some(count*full);i>0;i--){
      const row=chips.next(),d=chips.data,s=speed*between(.3,1.1),big=between(.45,1)**2
      n.randomDirection()
      d[row]=x;d[row+1]=y;d[row+2]=z;d[row+3]=(a+n.x*.7)*s;d[row+4]=(b+abs(n.y)*.6)*s;d[row+5]=(c+n.z*.7)*s
      n.randomDirection();d[row+6]=n.x;d[row+7]=n.y;d[row+8]=n.z;d[row+9]=random()*TAU;d[row+10]=between(4,16)/(.4+big)
      d[row+11]=0;d[row+12]=life*between(.7,1.4);d[row+13]=scale*(.3+1.1*big);d[row+14]=big>.5?smoking*big*between(.6,1.2):0;d[row+15]=kind;d[row+16]=0
    }
  }
  // Fluid that leaves a machine under pressure, and falls in drops. The floor below gets wet. It leaves room for the
  // sparks, which are in the same pool.
  function fluid({drop,mist},{x,y,z},v,count,speed,{wide=.2,width=.05,fog=0}={}){
    for(let i=some(count*full*(1-streaks.rows.count/streaks.rows.most));i>0;i--){
      n.randomDirection();const s=speed*between(.55,1.1)
      streaks.drop(x,y,z,(v.x+n.x*wide)*s,(v.y+n.y*wide)*s,(v.z+n.z*wide)*s,3,width*between(.6,1.4),drop)
    }
    if(fog)smoke(x+v.x*fog*.5,y+v.y*fog*.5,z+v.z*fog*.5,v.x*speed*.6,v.y*speed*.6,v.z*speed*.6,mist,fog,.5,.4,{rise:-3,drag:3.4,swell:1.2})
  }
  streaks.wet=(x,z,width,r)=>{const {pool}=r===Math.fround(OIL.drop.r)?OIL:COOLANT;marks.spill(x,z,width*between(7,13),pool.r,pool.g,pool.b)}
  // Fine gravel that jumps off the floor.
  const grit=(x,z,count,speed,wide)=>{for(let i=some(count*full);i>0;i--){const a=random()*TAU,far=wide*sqrt(random());shards(STONE,x+sin(a)*far,.04,z+cos(a)*far,sin(a)*.5,1.1,cos(a)*.5,1/full,speed,.12,0,1.3)}}
  // A case turns end over end about a level axis, so that it comes to lie on its side: `i`, 0, `k` is the
  // axis and `angle` how far the mouth points up. `v` is the speed.
  function brass(at,v,i,k,angle,rate,scale,life){
    const row=chips.next(),g=chips.data
    g[row]=at.x;g[row+1]=at.y;g[row+2]=at.z;g[row+3]=v.x;g[row+4]=v.y;g[row+5]=v.z
    g[row+6]=i;g[row+7]=0;g[row+8]=k;g[row+9]=angle;g[row+10]=rate
    g[row+11]=0;g[row+12]=life;g[row+13]=scale;g[row+14]=0;g[row+15]=BRASS;g[row+16]=0
  }
  // A case that was crushed in the breech falls out.
  function spit({x,y,z},v,s,way=random()*TAU){brass(p.set(x,y,z),v,sin(way),cos(way),random()*TAU,between(5,12),.42+.5*s,between(4,6))}
  // The empty case leaves the breech on the outer side of the gun.
  function eject(c,mount,x,y,z,a,b,d,s){
    const {drive,mech}=c.f,{joint}=mech.mounts[mount]
    drive.locate(joint,mech.joints[joint].at,p).lerp(q.set(x,y,z),.3)
    n.set(-d,0,a).normalize()
    if((p.x-drive.pos.x)*n.x+(p.z-drive.pos.z)*n.z<0)n.negate()
    const v=between(4,7),way=random()*TAU
    p.x+=n.x*.4;p.z+=n.z*.4
    brass(p,u.set(n.x*v-a*2+drive.vel.x,between(3,6),n.z*v-d*2+drive.vel.z),sin(way),cos(way),random()*TAU,between(9,22),.42+.5*s,between(3,5))
  }
  // A gun with a mount `case.<weapon>` keeps the case until its breech opens, and throws it out there.
  function unload(c,mount,s){
    const {drive,mech}=c.f,{joint,at,dir}=mech.mounts[mount]
    drive.locate(joint,at,p);drive.heading(joint,dir,n)
    const v=between(6.5,8),level=hypot(n.x,n.z)||1
    brass(p,u.copy(n).multiplyScalar(v).add(drive.vel),-n.z/level,n.x/level,-Math.asin(clamp(n.y,-1,1)),between(3.5,5.5),.42+.5*s,between(6,8))
    // Powder smoke that was still in the tube follows it.
    for(let i=0;i<3;i++)smoke(p.x,p.y,p.z,n.x*between(1,5)+drive.vel.x,n.y*3+.4,n.z*between(1,5)+drive.vel.z,POWDER,between(.4,.8)*s,1.9,.42,{rise:.9,drag:2.2,swell:1.1,delay:i*.07})
  }
  function smoke(x,y,z,a,b,c,color,scale,life,opacity,more){
    gas.add(PUFF,x,y,z,a,b,c,{size:scale*between(.85,1.2),life:life*between(.8,1.25),color,opacity,drag:1.8,rise:.3,swell:.5,turn:random()*TAU,spin:between(-.12,.12),...more})
  }
  // Dust that runs outwards over the floor. A wet floor gives up hardly any.
  const dry=()=>clamp(1.3-1.2*weather.wet,.08,1)
  function skirt(x,z,count,from,speed,scale,{color=FLOOR,opacity=.4,life=1.2,delay=0}={}){
    if(color===FLOOR)opacity*=dry()
    if(opacity<.05)return
    const start=random()*TAU,k=max(1,some(count*full))
    for(let i=0;i<k;i++){
      const a=start+(i+random()*.8)*TAU/k,s=speed*between(.6,1.2),big=scale*between(.7,1.25)
      gas.add(PUFF,x+sin(a)*from,big*.25,z+cos(a)*from,sin(a)*s,between(.1,.5)*sqrt(big),cos(a)*s,
        {size:big,life:life*between(.7,1.3),color,opacity:opacity*between(.7,1),drag:2.3,rise:.12,swell:.7,turn:random()*TAU,spin:between(-.1,.1),delay:delay*random()})
    }
  }
  function explode(x,y,z,r,{smoky=1,ground=DIRT,lasts=1}={}){
    const low=y<r*.6,big=clamp(r/6,.25,2.2),slow=(.5+.4*big)*lasts,mid=low?max(y,r*.55):y
    // A salvo makes one cloud, not one for each rocket.
    const time=match?.battle.time??0,first=!blasts.some(b=>hypot(b.x-x,b.z-z)<b.r+r)
    blasts=blasts.filter(b=>time-b.time<1.2&&time>=b.time);blasts.push({x,z,r,time})
    if(low){
      if(first){
        gas.add(PLUME,x,0,z,0,0,0,{size:r*between(1,1.2),life:1.9*slow,color:ground,opacity:.6,burn:0,turn:0})
        skirt(x,z,3+r*.6,r*.35,r*2.9,r*.3,{color:ground,opacity:.35,life:1.7*slow})
      }
      marks.add(SCORCH,x,z,r*between(.75,.95),between(18,26),.86,FIRE,1)
      shards(STONE,x,.3,z,0,1.1,0,5+r*3.2,5+r*1.5,.16+r*.05,r>4?.6:0)
    }
    gas.add(BLAST,x,mid,z,0,r*.35,0,{size:r*1.12,life:(first?1.9:1.1)*slow,color:SOOT,burn:1.6,glare:11,drag:1.4,rise:.5,wind:.3})
    for(let i=some((1+big*1.4)*(first?1:.4)*full);i>0;i--){
      n.randomDirection();if(low)n.y=abs(n.y)*.8
      const s=r*between(.9,2.2)
      gas.add(BLAST,x+n.x*r*.35,max(r*.2,mid+n.y*r*.35),z+n.z*r*.35,n.x*s,n.y*s,n.z*s,
        {size:r*between(.38,.7),life:between(1,1.5)*(first?1:.7)*slow,color:SOOT,burn:1.4,glare:5,drag:3.2,rise:.9,delay:random()*.09,turn:random()*TAU})
    }
    // Only a big one leaves smoke, which climbs out of the line of sight.
    if(first&&r>3)for(let i=some(1.3*big*smoky*full);i>0;i--)
      smoke(x+between(-r,r)*.3,mid+r*between(.5,1),z+between(-r,r)*.3,between(-1,1),between(3,5),between(-1,1),[.075,.068,.062],r*.55,2*slow,.42,{delay:.4*slow,rise:2.4,drag:.8,swell:.8})
    spray(x,mid,z,0,low?.5:.1,0,16+r*6,15+r*3.8,.03+r*.003,{wide:1,life:1.35})
    // Burning scraps that rain down after it, and torn steel in front of the fire.
    for(let i=some((2+r*1.6)*full);i>0;i--){n.randomDirection();streaks.spark(x+n.x*r*.4,mid+n.y*r*.3,z+n.z*r*.4,n.x*r*1.7,(abs(n.y)*1.6+.4)*r*1.3,n.z*r*1.7,between(1.4,2.8),between(.05,.1),.78,6.5,.7)}
    shards(STEEL,x,mid,z,0,.35,0,(low?3:6)+r*(low?2:4.5),6+r*1.7,.3+r*.085,r>4?.5:0)
    if(low)grit(x,z,8+r*5,4+r,r*.8)
    if(r>4)shimmer.shock(x,mid,z,r*3,.22,min(1,.35+r*.09))
    light(x,mid,z,FIRE,55*r*r,.13+.1*big);light(x,mid+r*.2,z,FIRE,14*r*r,.8*slow)
  }
  // The blow that an impact already drew.
  const blow=(e,who)=>e.shot??who+'/'+e.time
  // Finds the scenery that stopped a shot. `n` gets the way out of it, `made` what it is made of, and `spot` the
  // place on it: shots stop at an upright cylinder, but what you see there has a round top.
  let made='concrete'
  const spot=new T.Vector3()
  function surface(e,x,y,z){
    n.set(0,1,0);spot.set(x,y,z);made=e.material??'concrete'
    if(y<.25)return
    let near=1.5
    for(const w of match.battle.solids){
      const gap=facing(p.set(x,y,z),w,q),g=w.shape==='box'?abs(gap):abs(max(hypot(x-w.x,z-w.z)-w.r,y-w.height))
      if(g<near){near=g;n.copy(q);spot.copy(p).addScaledVector(q,-gap);made=e.material??w.material}
    }
    if(e.normal)n.fromArray(e.normal)
  }

  // --- what a battle event looks like ---
  const show={
    fire(e,c,spec){
      // Some rounds draw their own fire: a stream of fuel and a canister in fx/fire.js.
      if(spec.kind==='mine'||ROUNDS[spec.round]?.own||spec.spills)return
      // The bazooka blows nearly all of its fire out behind, see armoury.js.
      // The fire leaves the barrel behind a round that sticks out of it by `nose` metres.
      const [a,b,d]=e.dir,[x,y,z]=e.at.map((v,i)=>v-e.dir[i]*(spec.nose??0)),s=ROUNDS[spec.round]?.flash??heft(spec.damage*(e.pellets||1))
      // Barrels that fire within one blink share a flash, or a burst would be a white blob.
      const since=e.time-(c.fired[e.weapon]??-9),again=since<.045
      c.fired[e.weapon]=e.time
      if(spec.kind==='beam'){
        flares.add(x,y,z,.25+s*.35,.14+.06*s,ARC,18);light(x+a,y+b,z+d,ARC,130*s*s,.14+.06*s)
        return
      }
      if(spec.kind==='missile'){
        // Thrown out cold: a cough of powder at the mouth, and the motor lights in the air.
        if(spec.back===0){
          gas.add(JET,x,y,z,a*9,b*9,d*9,{size:1.5+s,life:.34,color:POWDER,burn:.35,glare:1.5,way:[a,b,d],opacity:.55,drag:4})
          light(x+a,y+b,z+d,FIRE,22+40*s,.07)
          return
        }
        // The motor lights in the tube and blows out behind the launcher, `back` metres from the mouth.
        const w=spec.back??2.4+s
        gas.add(JET,x-a*w,y-b*w,z-d*w,-a*3,-b*3,-d*3,{size:2.6+1.6*s,life:.4,color:POWDER,burn:1.2,glare:4,way:[-a,-b,-d],opacity:.7,drag:2})
        // One puff for a salvo.
        if(since>.6)smoke(x-a*w*1.7,y-b*w*1.7,z-d*w*1.7,-a*13,-b*13,-d*13,POWDER,1+.5*s,.9,.4,{drag:3.4})
        light(x-a*w,y-b*w,z-d*w,FIRE,60+120*s,.12)
        return
      }
      // A burning cone at the muzzle. Only a big gun leaves powder smoke in front of it.
      const reach=1.7+3.5*s,vel=c.f.drive.vel,life=.1+.42*s
      gas.add(JET,x,y,z,vel.x+a*2*s,vel.y+b*2*s,vel.z+d*2*s,{size:reach*between(.85,1.15),life,color:POWDER,burn:again?.7:1.7,glare:again?1:9,way:[a,b,d],opacity:clamp(.35+.35*s,0,.95),drag:3,rise:.6})
      if(again)return
      // A muzzle brake vents a big gun to both sides.
      if(s>.8)for(const k of [-1,1]){
        const g=hypot(a,d)||1,i=d/g*k-a*.45,j=-a/g*k-d*.45,h=hypot(i,j)
        gas.add(JET,x-a*.5,y-b*.5,z-d*.5,vel.x,vel.y,vel.z,{size:reach*between(.42,.55),life:life*.8,color:POWDER,burn:1.5,glare:7,way:[i/h,.08,j/h],opacity:.7,drag:3})
      }
      if(s>.8)smoke(x+a*reach*.45,y+b*reach*.45,z+d*reach*.45,a*7*s,b*7*s+.4,d*7*s,POWDER,.5+.8*s,.55+.55*s,.2+.12*s,{drag:2.6,rise:1.2})
      spray(x+a*.4,y+b*.4,z+d*.4,a*1.7,b*1.7,d*1.7,2+7*s,22+16*s,.018+.01*s,{wide:.42,life:.55})
      light(x+a*reach*.35,y+b*reach*.35,z+d*reach*.35,FIRE,110+620*s*s,.05+.035*s)
      // The blast of a big gun sweeps the floor under it.
      if(s>.95&&y<9)skirt(x+a*2,z+d*2,2+2*s,1.4*s,5*s,.6+.4*s,{opacity:.34,life:1,delay:.05})
      // The bomb of a mortar takes its charge along and leaves no case, and gear throws out its own, see fx/.
      if(s<1.5&&!spec.lob&&!spec.nose&&spec.kind!=='gear'&&!(c.f.mech.hand?.guns[e.weapon]??c.f.mech.left?.guns[e.weapon])?.casing&&!c.f.mech.mounts['case.'+e.weapon])eject(c,e.mount,x,y,z,a,b,d,s)
    },
    beam(e,c,spec){
      if(ROUNDS[spec.round]?.own)return
      const [a,b,d]=e.to,[i,j,k]=e.from,s=heft(spec.damage)
      if(hypot(a-i,b-j,d-k)>spec.range-.5)return
      flares.add(a,b,d,.5+s*.8,.2+.08*s,METAL,14)
      light(a,max(.4,b),d,METAL,60*s*s,.2)
    },
    impact(e,c,spec){
      if(ROUNDS[spec.round]?.own||spec.spills)return
      const s=heft(spec.damage)
      let [x,y,z]=e.at
      if(e.struck===null){surface(e,x,y,z);x=spot.x;y=spot.y;z=spot.z}
      if(e.splash){
        blast=blow(e,e.who)
        if(e.struck!==null||y<=1)n.set(0,1,0)
        if(e.struck!==null)made='concrete'
        // The bombs of a mortar land together. Each is drawn smaller than it reaches and clears sooner, or nobody would see the mech between them.
        const salvo=!!spec?.lob&&spec.burst>1
        explode(x+n.x*.4,max(.2,y),z+n.z*.4,e.splash*between(.92,1.08)*(salvo?.7:1),{ground:y<=1?DIRT:made==='steel'?PAINT:CONCRETE,...salvo&&{smoky:.3,lasts:.6}})
        return
      }
      // A plain shot that meets a mech is drawn by its hit.
      if(e.struck!==null)return
      u.copy(n)
      const wall=y>.25,steel=made==='steel'||made==='glass',k=.45+1.5*s
      if(wall){
        // Pulverised concrete leaves the hole as a jet, then hangs in front of it.
        gas.add(JET,x-u.x*.2,y-u.y*.2,z-u.z*.2,0,0,0,{size:k*between(1.2,1.7),life:.5+.35*s,color:steel?PAINT:CONCRETE,opacity:steel?.3:.8,burn:0,way:[u.x,u.y+.12,u.z],drag:3})
        gas.add(BLAST,x+u.x*.3,y+u.y*.3,z+u.z*.3,u.x*2,u.y*2,u.z*2,{size:.3+.6*s,life:.35+.2*s,color:PAINT,burn:1.3,glare:9,opacity:.6,drag:4,turn:random()*TAU})
        if(!steel&&s>.6)smoke(x+u.x*k*.6,y+u.y*k*.6,z+u.z*k*.6,u.x*2.4,u.y*2.4+.2,u.z*2.4,CONCRETE,k*.6,.7+.5*s,.35,{rise:-.6,delay:.05})
      }else{
        gas.add(PLUME,x,0,z,0,0,0,{size:k*between(1.5,2.1),life:.6+.4*s,color:FLOOR,opacity:.8,burn:0,turn:0})
        if(s>.8)skirt(x,z,2*s,.2,2.5*s,.35+.35*s,{life:.8+.3*s})
        marks.add(SCORCH,x,z,.45+.75*s,between(14,20),.62,FIRE,.7)
      }
      spray(x+u.x*.1,y+.05,z+u.z*.1,u.x*1.1,u.y*1.1+.2,u.z*1.1,(steel?8:3)+(steel?22:9)*s,11+10*s,.02+.01*s,{wide:.9})
      shards(steel?STEEL:STONE,x+u.x*.1,y+.1,z+u.z*.1,u.x*.9,u.y+.25,u.z*.9,1+s*4,5+4*s,.1+.12*s)
      light(x+u.x*.6,y+u.y*.6+.1,z+u.z*.6,FIRE,14+60*s*s,.06+.04*s)
    },
    hit(e,c,spec){
      const [x,y,z]=e.at,foe=match.battle.fighters[e.who]
      // Whatever burns throws no sparks.
      if(!spec||e.field!==undefined&&spec.kind!=='mine')return
      const s=heft(e.damage),body=spec.kind==='ram'||spec.shove>3?1.6:1
      // Away from the surface: back towards the gun and out from the middle of the mech.
      if(e.surface)u.fromArray(e.surface.normal)
      else{
        u.copy(c.f.drive.pos).sub(foe.drive.pos).setY(0).normalize()
        q.set(x-foe.drive.pos.x,0,z-foe.drive.pos.z).normalize()
        u.addScaledVector(q,.8).setY(u.y+.3).normalize()
      }
      if(blast!==null&&blast===blow(e,e.by)){spray(x,y,z,u.x,u.y,u.z,8*s,17,.03);shards(STEEL,x,y,z,u.x,u.y,u.z,1.5*s,8,.16);return}
      const i=x+u.x*.25,j=y+u.y*.25,k=z+u.z*.25,bare=e.surface?.bare?1.4:1
      spray(i,j,k,u.x*1.1,u.y*1.1,u.z*1.1,(7+26*s)*body*bare,(15+13*s)*sqrt(body),(.022+.012*s)*sqrt(body),{wide:.78,life:.9+.35*s})
      spray(i,j,k,u.x,u.y,u.z,(3+7*s)*bare,6+4*s,.024+.012*s,{wide:.9,heat:.8,life:1.4})
      shards(STEEL,i,j,k,u.x*.9,u.y+.3,u.z*.9,s*s*3*body,6+4*s,.12+.13*s)
      // Sparks and a short flash say that it hit. Smoke here would hide the mech that you aim at.
      if(s>.4||random()<.3){
        gas.add(BLAST,i+u.x*.2,j+u.y*.2,k+u.z*.2,u.x*3,u.y*3,u.z*3,{size:(.35+.7*s)*sqrt(body),life:.3+.22*s,color:PAINT,burn:1.4,glare:10,opacity:.75,drag:3.5,turn:random()*TAU,start:.02})
      }
      light(i+u.x,j+u.y,k+u.z,METAL,24+190*s*s*body,.06+.05*s)
    },
    zone(e){
      const [x,y,z]=e.at
      if(e.along)return
      // Armor that lay over the hull falls off. Nothing in it burns.
      if(match.battle.fighters[e.who].mech.zones[e.zone].over){spray(x,y,z,0,.3,0,18,16,.03,{wide:1,life:1});return}
      explode(x,y,z,2.1);spray(x,y,z,0,.4,0,40,22,.045,{wide:1,life:1.5})
    },
    overheat(e,c){for(let i=0;i<c.vents.length;i++)steam(c,i,3,1.4)},
    vent(e,c){if(e.open)for(let i=0;i<c.vents.length;i++)steam(c,i,4,1.8)},
    step(e,c){
      const w=c.weight,[x,,z]=e.at
      skirt(x,z,2+w,.8*w,1.6+1.8*w,.7+.55*w,{opacity:.17+.08*w,life:.8+.35*w})
      grit(x,z,14*w*w,2.4+1.8*w,.9*w)
    },
    bite(e,c){
      const [x,y,z]=e.at,w=c.weight
      gas.add(PLUME,x,0,z,0,0,0,{size:1.3+.6*w,life:.9,color:FLOOR,opacity:.6*dry(),burn:0,turn:0})
      spray(x,max(.1,y),z,0,.6,0,12*w,8,.026);shards(STONE,x,.1,z,0,1,0,4*w,5,.18);grit(x,z,14*w,5,.6)
    },
    brace(e,c){
      if(e.phase!=='set'||!e.at)return
      const w=c.weight,[x,,z]=e.at
      skirt(x,z,3+2*w,.8*w,4+3*w,.7+.35*w,{life:1.2});shards(STONE,x,.1,z,0,.8,0,4*w,5,.18)
    },
    jump(e,c){
      const {radius}=c.f.mech.chassis,w=c.weight
      skirt(e.at[0],e.at[2],4+3*w,radius*.5,8+4*w,.8+.4*w,{opacity:.45,life:1.1})
    },
    land(e,c){
      const {radius}=c.f.mech.chassis,w=c.weight,[x,,z]=e.at
      skirt(x,z,6+4*w,radius*.6,10+6*w,1.1+.65*w,{opacity:.75,life:1.6})
      gas.add(PLUME,x,0,z,0,0,0,{size:1.8+1.1*w,life:1.2,color:FLOOR,opacity:.7*dry(),burn:0,turn:0})
      spray(x,.2,z,0,.35,0,14*w,13,.03,{wide:1.1});shards(STONE,x,.2,z,0,.9,0,5*w,7,.2);grit(x,z,26*w,5.5,2*w)
    },
    // A part of a falling mech strikes the floor or a wall. The air under a big one drives a low ring of dust
    // outwards. It is thin and soon gone, for what lies there is what the player wants to see.
    thud(e,c){
      const [x,y,z]=e.at,[a,b,d]=e.normal,w=c.weight*sqrt(e.load)
      if(w<.25)return
      if(b>.5){
        skirt(x,z,4+16*w*w,.6+1.4*w,5+10*w,.7+1.1*w,{opacity:.2+.16*e.load,life:.9+.7*w})
        grit(x,z,24*w,3+4*w,.8+1.6*w)
      }else gas.add(JET,x,y,z,0,0,0,{size:1+2*w,life:.8+.4*w,color:CONCRETE,opacity:.6,burn:0,way:[a,b+.1,d],drag:3})
      shards(STONE,x,y+.2,z,a,b*.8,d,1+7*w*w,3+5*w,.12+.14*w)
      // Steel that scrapes over concrete.
      spray(x,y+.1,z,a*.7,b*.35,d*.7,5+16*w,7+8*w,.024,{wide:1.1})
    },
    // The toes of a dead leg, pulled over the floor.
    scrape(e,c){
      const [x,y,z]=e.at,a=e.from[0]-x,d=e.from[2]-z,l=hypot(a,d)||1
      spray(x,y+.08,z,a/l,.3,d/l,5*c.weight,7,.02,{wide:.55,life:.7})
    },
    // Cover that breaks. The blocks themselves are drawn by the cover.
    crack(e){debris(e,1,.6)},
    crumble(e){debris(e,min(4,e.count||1),e.cause==='crash'?.7:1)},
    drop(e){debris(e,min(3,e.count||1),.5)},
    topple(e){
      const [x,y,z]=e.at
      for(let i=0;i<4*full;i++)smoke(x+between(-3,3),y+between(0,2),z+between(-3,3),between(-2,2),between(-1,1),between(-2,2),CONCRETE,between(1.2,2),1.5,.45,{delay:random()*.8,rise:-.8})
      spray(x,y,z,0,.2,0,26,9,.03,{wide:1})
    },
    crash(e){
      const [x,,z]=e.at,wide=e.size||2
      if(!e.tower){skirt(x,z,3+min(4,e.count||1),wide*.4,5+wide,.8+wide*.25,{color:CONCRETE,opacity:.45,life:1.5});shards(STONE,x,.3,z,0,.8,0,4+wide*2,6,.3);return}
      // A tower comes down: dust rolls out from the whole length of it, up to the hips of a mech.
      // `at` is its middle and `to` its top end.
      const [i,j]=e.to,dx=i-x,dz=j-z,long=hypot(dx,dz),fx=long?dx/long:1,fz=long?dz/long:0
      for(let k=round(22*full);k>0;k--){
        const t=between(-1,1),side=random()<.5?-1:1,s=between(7,17),at=between(.6,2.4)
        gas.add(PUFF,x+dx*t-fz*side*at,between(.5,2.4),z+dz*t+fx*side*at,-fz*side*s+fx*between(-2,6),between(.5,3.5),fx*side*s+fz*between(-2,6),
          {size:between(2.6,4.6),life:between(1.8,3),color:CONCRETE,opacity:between(.45,.7),drag:1.15,rise:-.1,swell:.9,turn:random()*TAU,spin:between(-.08,.08),delay:(1+t)*.06})
      }
      for(let k=0;k<4;k++){const t=(k-1.5)/2;gas.add(PLUME,x+dx*t,0,z+dz*t,0,0,0,{size:between(7,10),life:2,color:CONCRETE,opacity:.8,burn:0,turn:0,delay:(1+t)*.06});shards(STONE,x+dx*t,.6,z+dz*t,0,1,0,10,11,.55)}
    }
  }
  function debris(e,count,force){
    const [x,y,z]=e.at,[a,b,c]=e.dir||[0,.4,0],wide=e.size||1.4,color=e.material==='steel'?PAINT:CONCRETE
    for(let i=some((.6+count*.5)*full);i>0;i--)
      smoke(x+between(-1,1)*wide*.5,max(.3,y+between(-1,1)*wide*.5),z+between(-1,1)*wide*.5,a*between(2,7)*force,b*3+between(-.4,1.2),c*between(2,7)*force,color,wide*between(.5,.85),1.1+.2*count,.45,{rise:-.9,drag:2,swell:.6})
    gas.add(JET,x,y,z,0,0,0,{size:wide*between(1.5,2.1)*force,life:.8,color,opacity:.75,burn:0,way:[a,b+.05,c],drag:3})
    shards(e.material==='steel'?STEEL:STONE,x,y,z,a,b+.3,c,3+count*3,6*force,.16+.1*wide)
    spray(x,y,z,a,b,c,e.material==='steel'?18:4,10,.026)
  }
  function adopt(next){
    match=next;blast=null
    crew=match.battle.fighters.map(f=>{
      const {jets,chassis,height,root}=f.mech
      // Steam leaves where the mech says so, or else through the jets on the back, not through the ones at the knees.
      let vents=f.mech.vents.length?f.mech.vents:jets.filter(j=>f.drive.locate(j.joint,j.at,p).y-f.drive.pos.y>height*.45).slice(0,4)
      if(!vents.length)vents=[{joint:root,at:[0,height*.7,-chassis.radius*.6],dir:[0,.6,-.8]}]
      return {f,weight:clamp(Math.cbrt(chassis.mass)*sqrt(height/13.5),.5,2),fired:{},trail:0,brew:0,vents,breeches:Object.keys(f.mech.weapons).filter(id=>f.mech.mounts['case.'+id]).map(id=>({id,open:false}))}
    })
  }
  function event(e,next){
    if(match!==next)adopt(next)
    const act=show[e.type]
    if(!act)return
    // The attacker acts in a hit, the owner in everything else.
    const c=crew[e.type==='hit'?e.by:e.who]
    act(e,c,e.weapon===undefined?null:c?.f.mech.weapons[e.weapon])
  }

  // --- what goes on for as long as it lasts ---
  // `own` from 0 to 1 is for a mech that steams by itself: that steam has no pressure behind it, so the mech stays inside its cloud.
  function steam(c,i,count,force=1,own=0){
    const {drive,zones}=c.f,{joint,at,dir,zone}=c.vents[i]
    if(zones[zone]?.lost)return
    drive.locate(joint,at,p);drive.heading(joint,dir,u)
    for(let k=some(count);k>0;k--){
      const s=between(7,12)*force
      gas.add(JET,p.x,p.y,p.z,u.x*2,u.y*2,u.z*2,{size:between(2.2,3.4)*force,life:between(.7,1.1),color:STEAM,opacity:.3,burn:0,way:[u.x+between(-.1,.1),u.y+between(-.1,.1),u.z+between(-.1,.1)],drag:2,delay:random()*.2})
      smoke(p.x+u.x,p.y+u.y,p.z+u.z,u.x*s,u.y*s+1,u.z*s,STEAM,between(.7,1.1)*force,.9,.2,{rise:3,drag:2.4,delay:random()*.25})
      if(random()<.5*own)smoke(p.x+u.x,p.y+u.y,p.z+u.z,u.x*1.6,.8,u.z*1.6,STEAM,between(1.9,2.8),3.4,.34,{rise:.35,drag:.9,swell:.9})
    }
  }
  // Model coordinates of a mech to world coordinates.
  function drift(v,{yaw,pos}){
    const c=cos(yaw),s=sin(yaw),x=v.x*c+v.z*s
    v.z=v.z*c-v.x*s+pos.z;v.x=x+pos.x;v.y+=pos.y
    return v
  }
  function live(c,dt){
    const {f}=c,{drive}=f
    if(!f.alive)return
    // A mech can also say by itself how much it steams, with a signal called `steam`.
    for(const gun of c.breeches){
      const open=drive.levels?.['open.'+gun.id]>.6
      if(open&&!gun.open)unload(c,'case.'+gun.id,heft(f.mech.weapons[gun.id].damage))
      gun.open=open
    }
    const own=drive.levels?.steam||0,brew=max(f.venting?9:f.overheated?5:0,9*own)
    if(brew){
      c.brew+=dt*brew
      for(;c.brew>1;c.brew--)steam(c,Math.floor(random()*c.vents.length),1,f.venting||own>.3?1.3:.8,own)
    }
    const speed=hypot(drive.vel.x,drive.vel.z)
    if(drive.boost<.25||speed<6||drive.altitude>1.2)return
    // Dust and scraping sparks under whatever carries the mech, one puff for every 3 metres.
    c.trail+=speed*dt/3
    for(;c.trail>1;c.trail--){
      const {track,radius}=f.mech.chassis,legs=drive.legs,s=random()<.5?-1:1,w=c.weight
      if(legs.length)p.copy(legs[Math.floor(random()*legs.length)].contact)
      else p.set(s*(track?track/2:radius*.6),0,-radius*.55)
      drift(p,drive)
      smoke(p.x,.4,p.z,drive.vel.x*.25+between(-2.4,2.4),between(.2,1),drive.vel.z*.25+between(-2.4,2.4),FLOOR,(.8+.4*w)*between(.8,1.2)*(.7+speed*.012),.9,.36*dry(),{rise:.1,swell:.9})
      if(random()<.5)spray(p.x,.06,p.z,-drive.vel.x/speed,.3,-drive.vel.z/speed,5,speed*.6,.022,{wide:.5})
    }
  }
  function update(dt,next){
    if(match!==next)adopt(next)
    if(!(dt>0))return
    gas.step(dt,weather.wind);shimmer.step(dt);streaks.step(dt);flares.step(dt);marks.step(dt)
    const d=chips.data
    for(let k=chips.count-1;k>=0;k--){
      const i=k*17,age=d[i+11]+=dt
      if(age>=d[i+12]){chips.drop(k);continue}
      // Their thin smoke never takes the place of a real cloud.
      if(age<d[i+14]&&(d[i+16]+=dt)>.07&&gas.rows.count<700){
        d[i+16]=0;wisp.size=.35+d[i+13];wisp.opacity=.4*(1-age/d[i+14]);wisp.turn=random()*TAU
        gas.add(PUFF,d[i],d[i+1],d[i+2],d[i+3]*.12,d[i+4]*.12,d[i+5]*.12,wisp)
      }
      const rest=d[i+13]*.18
      if(d[i+1]<=rest&&abs(d[i+4])<.8){d[i+1]=rest;d[i+4]=0;const slow=Math.exp(-dt*7);d[i+3]*=slow;d[i+5]*=slow;d[i+10]*=slow;if(d[i+15]===BRASS)d[i+9]+=(round(d[i+9]/PI)*PI-d[i+9])*(1-slow)}
      else d[i+4]-=14*dt
      d[i]+=d[i+3]*dt;d[i+1]+=d[i+4]*dt;d[i+2]+=d[i+5]*dt;d[i+9]+=d[i+10]*dt
      if(d[i+1]<rest&&d[i+4]<0){d[i+1]=rest;d[i+4]*=-.32;d[i+3]*=.6;d[i+5]*=.6;d[i+10]*=.55}
    }
    for(const c of crew)live(c,dt)
  }

  // --- drawing ---
  function face(camera){
    streaks.sheet.uniforms.thin.value=2*Math.tan(camera.fov*PI/360)/(software?520:900)
    streaks.begin();flares.begin()
    for(const l of lamps)if(l.over)lamps.delete(l);else if(l.power>0)pipeline.glow([l.x,l.y,l.z],l.tone,l.power,l.reach)
    for(const mesh of solid)mesh.count=0
    const d=chips.data
    for(let k=0;k<chips.count;k++){
      const i=k*17,kind=d[i+15],mesh=solid[kind===STONE&&d[i+6]>0?SLAB:kind]
      if(d[i+15]===BRASS)turn.setFromUnitVectors(AHEAD,n.set(-d[i+8]*cos(d[i+9]),sin(d[i+9]),d[i+6]*cos(d[i+9])))
      else turn.setFromAxisAngle(n.set(d[i+6],d[i+7],d[i+8]),d[i+9])
      // A piece that flies past the lens stays small, or it would hide the fight.
      p.set(d[i],d[i+1],d[i+2]);const far=p.distanceTo(camera.position)/(d[i+13]+.01)
      mesh.setMatrixAt(mesh.count++,place.compose(p,turn,shape(d,i,size).multiplyScalar(min(1,.02+far*far/60))))
    }
    for(const {count,instanceMatrix:m} of solid)if(count){m.clearUpdateRanges();m.addUpdateRange(0,count*16);m.needsUpdate=true}
    streaks.end();flares.end();marks.draw();shimmer.draw();gas.draw(camera)
  }
  // Every piece is stretched its own way, so that few look alike. The cases are all the same.
  function shape(d,i,out){
    const s=d[i+13]*min(1,(d[i+12]-d[i+11])*2)
    return d[i+15]===BRASS?out.setScalar(s):out.set(s*(.55+abs(d[i+6])),s*(.8+.4*abs(d[i+7])),s*(.55+abs(d[i+8])))
  }
  function reset(){
    for(const pool of [streaks,flares,marks])pool.rows.count=0
    gas.clear();shimmer.clear();marks.old.count=marks.wet.count=chips.count=0;match=null;crew=[];blasts=[]
  }

  // For whatever burns and breaks. `size` is in metres, `v` the speed of the thing.
  const still=new T.Vector3(),kinds={
    boom:(x,y,z,s)=>explode(x,y,z,s,{smoky:2.4}),
    pop:(x,y,z,s)=>explode(x,y,z,s*.95,{smoky:.6}),
    sparks:(x,y,z,s,v)=>spray(x,y,z,v.x,v.y,v.z,9*s,9+5*s,.024+.007*s),
    smoke:(x,y,z,s,v)=>smoke(x,y,z,v.x+between(-.4,.4),v.y+1.4,v.z+between(-.4,.4),[.075,.07,.065],s*.8,1.9,.42,{rise:3.2,drag:.8,swell:1.4}),
    puff:(x,y,z,s,v)=>smoke(x,y,z,v.x,v.y,v.z,POWDER,s*.85,.8,.4,{rise:.8,drag:3.2,swell:.9}),
    steam:(x,y,z,s,v)=>smoke(x,y,z,v.x,v.y+.4,v.z,STEAM,s*1.3,1.9,.26,{rise:1.4,drag:.9,swell:1.1}),
    hiss:(x,y,z,s,v)=>smoke(x,y,z,v.x,v.y,v.z,STEAM,s,.75,.2,{rise:2,drag:3,swell:1.3}),
    trail:(x,y,z,s,v)=>smoke(x,y,z,v.x*.25,v.y*.25,v.z*.25,[.085,.08,.075],s*.7,1.2,.38,{rise:2.4,swell:1}),
    flame(x,y,z,s,v){if(v.lengthSq()<1&&random()<.1)shimmer.heat(x,y+s*1.4,z,s,1.1,.8,1.6);if(random()<.4)gas.add(FLAME,x,max(0,y-s*.35),z,v.x*.6,v.y*.6,v.z*.6,{size:s*between(1.7,2.7),life:between(.9,1.5),color:SOOT,opacity:.9,burn:1,drag:2,turn:0})},
    streamer(x,y,z,s,v){gas.add(BLAST,x,y,z,v.x*.4,v.y*.4,v.z*.4,{size:s*between(.7,1.1),life:between(.9,1.5),color:SOOT,burn:1.2,opacity:.8,drag:2,rise:1,start:.06,turn:random()*TAU})},
    ember(x,y,z,s){streaks.spark(x+between(-s,s),y,z+between(-s,s),between(-.8,.8),between(1.5,4),between(-.8,.8),between(1,2.4),between(.02,.045),.72,-1.2,.7)},
    dust:(x,y,z,s)=>skirt(x,z,2+s,s*.5,2.5+s*1.6,.5+s*.35,{life:1}),
    sheen:(x,y,z,s)=>marks.add(SHEEN,x,z,s,between(.35,.8),1,FIRE,between(.12,.34)),
    scorch:(x,y,z,s)=>marks.add(SCORCH,x,z,s,600,.8,FIRE,.8)
  }
  const burst=(kind,at,{size=1,v=still}={})=>kinds[kind](at.x,at.y,at.z,size,v)

  return {root,gas,shimmer,event,update,face,reset,burst,light,lamp,spray,shards,fluid,spit,explode,skirt,scorch:(x,z,size,life)=>marks.add(SCORCH,x,z,size,life,.8,FIRE,1),load:renderer=>gas.load(renderer),get match(){return match}}
}
