// Everything that flies, flashes, burns or smokes in a fight. It reads the battle and never changes it.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Puffs, Streaks, Flares, Marks, Rows, between, some, SPARK, GLOW, STAR, SHELL, SCORCH, SHEEN, RING} from './particles.js'

const {random,round,floor,min,max,hypot,sin,cos,exp,sqrt,PI}=Math
const clamp=T.MathUtils.clamp,TAU=PI*2
const FAST=240
const colour=(r,g,b)=>new T.Color(r,g,b)
const FIRE=colour(1,.36,.065),TUNGSTEN=colour(1,.42,.1),ARC=colour(.24,.5,1),HAZE=colour(1,.2,.03),NONE=colour(0,0,0)
const SMOKE={life:[.6,1.15],size:[.34,1.25],drag:3.4,rise:1.6,color:[.2,.2,.21],opacity:.34,heat:.55,cool:.07,spin:.7}
const TRAIL={life:[.9,2.3],size:[.5,1.7],drag:2.2,rise:.4,color:[.21,.21,.22],opacity:.26,heat:.5,cool:.05,spin:.8}
const DUST={life:[.7,1.6],size:[.5,1.8],drag:2.7,rise:.4,color:[.26,.25,.24],opacity:.27,heat:0,cool:1,spin:.4}
const BALL={life:[.9,1.7],size:[.5,1.25],drag:4.6,rise:3.2,color:[.045,.041,.04],opacity:.82,heat:1.15,cool:.38,spin:.7}
const SOOT={life:[1.3,2.6],size:[.6,1.9],drag:2.2,rise:1.9,color:[.05,.047,.046],opacity:.62,heat:.55,cool:.16,spin:.35}
const FLAME={life:[.4,.9],size:[.7,1.05],drag:1.6,rise:3.2,color:[.03,.027,.025],opacity:.12,heat:1,cool:.9,spin:0,tall:true}
const PLUME={life:[3,5.2],size:[.5,2.6],drag:.75,rise:2.3,color:[.14,.135,.133],opacity:.4,heat:.5,cool:.12,spin:.3}
const BRAND={life:[.7,1.5],size:[.5,1.1],drag:2,rise:1.2,color:[.05,.047,.046],opacity:.5,heat:1.1,cool:.2,spin:.8}
const STEAM={life:[.5,1.3],size:[.2,1.9],drag:1.9,rise:7,color:[.42,.45,.48],opacity:.2,heat:0,cool:1,spin:.7}
// Pale smoke of a small charge, without any fire in it.
const POWDER={life:[.7,1.6],size:[.35,1.6],drag:3.2,rise:.7,color:[.33,.33,.34],opacity:.36,heat:0,cool:1,spin:.6}
const SHIMMER={life:[.3,.7],size:[.4,1.2],drag:1.4,rise:7,color:[.05,.02,.02],opacity:0,heat:.6,cool:.25,spin:.5}
// What a launch blows out behind. It clears fast, because the camera often looks over this shoulder.
const WASH={life:[.35,.85],size:[.35,1.3],drag:3,rise:1.2,color:[.24,.24,.25],opacity:.24,heat:1,cool:.09,spin:.9}
const STREAM={life:[.34,.62],size:[.3,1.5],drag:.7,rise:2.5,color:[.04,.036,.034],opacity:.3,heat:1.1,cool:.4,spin:1.6}

// The colour of a mech's own lights at full saturation, so that it reads as coloured light and blooms.
const tints=new WeakMap()
export function tint(mech){
  if(!tints.has(mech)){
    const {signal,hot}=mech.finishes,c=new T.Color(signal[3]??hot[3]??0xff9a30).lerp(new T.Color(hot[3]??signal[3]??0xff9a30),.3)
    const low=min(c.r,c.g,c.b),high=max(c.r,c.g,c.b)
    if(high-low<.12*high)c.setRGB(.3,.62,1)
    else for(const k of ['r','g','b'])c[k]=max(.02,((c[k]-low*.9)/(high-low*.9))**1.15)
    tints.set(mech,c)
  }
  return tints.get(mech)
}
// How big a weapon looks and sounds: 1 for a 38 point rifle.
const heft=damage=>clamp(sqrt(damage/38),.34,2.3)
// A fat round that flies flat is a ball of energy.
const plasma=spec=>spec.kind==='shell'&&spec.radius>=.3&&spec.speed<240&&!spec.drop&&!stream(spec)
const energy=spec=>spec.kind==='beam'||spec.kind==='missile'||spec.speed>=FAST||plasma(spec)
// A short-range spray of burning stuff has no tracers, it is the fire itself.
const stream=spec=>spec.kind==='shell'&&spec.radius>=.3&&spec.range<=40&&!spec.drop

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
  const u=Math.abs(x)-s.half[0],v=p.y-s.height,w=Math.abs(z)-s.half[2]
  if(v>=u&&v>=w)normal.set(0,1,0)
  else if(u>=w)normal.set(c,0,-n).multiplyScalar(Math.sign(x)||1)
  else normal.set(n,0,c).multiplyScalar(Math.sign(z)||1)
  return max(u,v,w)
}

// Missiles, mortar rounds, mines, torn metal and empty cases are real little models. +Z is the way they fly.
function models(root,most){
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.46})
  const part=(geometry,hex)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry,c=new T.Color(hex),n=g.attributes.position.count
    g.deleteAttribute('uv');g.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from({length:n*3},(_,i)=>c.toArray()[i%3]),3))
    return g
  }
  const tube=(a,b,length,z,hex,sides=12)=>part(new T.CylinderGeometry(a,b,length,sides).rotateX(PI/2).translate(0,0,z),hex)
  const make=(count,...parts)=>{
    const mesh=new T.InstancedMesh(mergeGeometries(parts),material,count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;root.add(mesh)
    return mesh
  }
  // A torn plate: every corner of a flat ball is pulled out or pushed in.
  const scrap=new T.IcosahedronGeometry(.5,0),at=scrap.attributes.position
  for(let i=0;i<at.count;i++){
    const v=new T.Vector3().fromBufferAttribute(at,i),k=.55+.65*Math.abs(sin(v.x*47+v.y*31+v.z*73))
    at.setXYZ(i,v.x*k*1.3,v.y*k*.34+.09*sin(v.x*9),v.z*k)
  }
  scrap.computeVertexNormals()
  const fin=a=>part(new T.BoxGeometry(.5,.03,.34).translate(.2,0,-.62).rotateZ(a),0x2b2b31)
  return {
    missile:make(most,tube(.03,.17,.42,.85,0xc9c2ae),tube(.17,.17,1.2,.04,0x8c8880),tube(.18,.18,.1,.42,0xd9772c),tube(.14,.19,.2,-.66,0x1c1c20),fin(0),fin(PI/2),fin(PI),fin(-PI/2)),
    round:make(most,tube(.1,.42,.5,.55,0x2f3036,16),tube(.42,.42,.62,0,0x25262b,16),tube(.45,.45,.12,.06,0x9a6b3a,16),tube(.42,.26,.3,-.46,0x17171a,16)),
    mine:make(64,part(new T.CylinderGeometry(.62,.98,.24,20).translate(0,.12,0),0x202126),part(new T.CylinderGeometry(.66,.72,.05,20).translate(0,.24,0),0xc8842f),part(new T.CylinderGeometry(.3,.44,.16,16).translate(0,.32,0),0x33343a)),
    chip:make(most*2,part(scrap,0x3d3d42)),
    brass:make(most*2,tube(.13,.13,.86,-.05,0x7d5a2c),tube(.09,.13,.16,.46,0x5d431f),tube(.15,.15,.07,-.5,0x4a3417))
  }
}

export function effects({software}){
  const root=new T.Group();root.name='effects'
  // Three lamps that never leave the scene: a changing number of lights would rebuild every shader.
  const lamps=[0,1,2].map(()=>new T.PointLight(0xffffff,0,70,2)),flash=lamps.map(()=>({power:0,left:0,life:1}))
  const full=software?.6:1
  const puffs=new Puffs(round(3000*full),lamps),streaks=new Streaks(round(1400*full)),flares=new Flares(300),marks=new Marks(160,160)
  const solid=models(root,128),chips=new Rows(256,16)
  root.add(...lamps,...[marks,puffs,streaks,flares].map(p=>p.sheet.mesh))
  let match=null,crew=[],clock=0,seen=0,blast=null
  const p=new T.Vector3(),q=new T.Vector3(),n=new T.Vector3(),u=new T.Vector3(),turn=new T.Quaternion(),size=new T.Vector3(),place=new T.Matrix4()
  const Z=new T.Vector3(0,0,1)

  // --- small building blocks. x,y,z is where, a,b,c is the way it goes ---
  function shine(x,y,z,tone,power,life){
    let i=0
    for(let k=1;k<3;k++)if(lamps[k].intensity<lamps[i].intensity)i=k
    if(lamps[i].intensity>power)return
    lamps[i].position.set(x,y,z);lamps[i].color.copy(tone);lamps[i].intensity=power
    Object.assign(flash[i],{power,left:life,life})
  }
  function spray(x,y,z,a,b,c,count,speed,width,tone=TUNGSTEN,wide=.9){
    for(let i=some(count*full);i>0;i--){
      const t=random()*TAU,h=between(-1,1),k=sqrt(1-h*h)*wide,u=a+cos(t)*k,v=b+h*wide,w=c+sin(t)*k
      const s=speed*between(.25,1)**1.3/(hypot(u,v,w)||1)
      streaks.spark(x,y,z,u*s,v*s,w*s,between(.22,.8)*sqrt(.6+speed*.03),width*between(.6,1.2),tone,between(3.5,7))
    }
  }
  function ember(x,y,z,spread,tone=FIRE){
    streaks.write(SPARK,x+between(-spread,spread),y,z+between(-spread,spread),between(-.8,.8),between(1,3.4),between(-.8,.8),between(.9,2.1),between(.035,.07),tone,between(2.5,5),.4,.03,-1.4,.7)
  }
  function shards(x,y,z,a,b,c,count,speed,scale,burning=0){
    for(let i=some(count*full);i>0;i--){
      const row=chips.next(),d=chips.data,t=random()*TAU,s=speed*between(.4,1)
      d[row]=x;d[row+1]=y;d[row+2]=z;d[row+3]=(a+cos(t)*.8)*s;d[row+4]=(b+random()*.8)*s;d[row+5]=(c+sin(t)*.8)*s
      n.randomDirection();d[row+6]=n.x;d[row+7]=n.y;d[row+8]=n.z;d[row+9]=random()*TAU;d[row+10]=between(6,20)
      d[row+11]=0;d[row+12]=between(1.4,3.2);d[row+13]=scale*between(.5,1.3);d[row+14]=burning*between(.5,1.2);d[row+15]=0
    }
  }
  // The empty case leaves the breech on the outer side of the gun.
  function eject(c,mount,x,y,z,a,b,d,s){
    const {drive,mech}=c.f,{joint}=mech.mounts[mount]
    drive.locate(joint,mech.joints[joint].at,p).lerp(q.set(x,y,z),.3)
    n.set(-d,0,a).normalize()
    if((p.x-drive.pos.x)*n.x+(p.z-drive.pos.z)*n.z<0)n.negate()
    const row=chips.next(),g=chips.data,v=between(4,7)
    g[row]=p.x+n.x*.4;g[row+1]=p.y;g[row+2]=p.z+n.z*.4
    g[row+3]=n.x*v-a*2+drive.vel.x;g[row+4]=between(3,6);g[row+5]=n.z*v-d*2+drive.vel.z
    n.randomDirection();g[row+6]=n.x;g[row+7]=n.y;g[row+8]=n.z;g[row+9]=random()*TAU;g[row+10]=between(9,22)
    g[row+11]=0;g[row+12]=between(2.4,3.6);g[row+13]=.42+.5*s;g[row+14]=0;g[row+15]=1
  }
  function cloud(look,x,y,z,a,b,c,count,scale,speed,tone=NONE,delay=0){
    for(let i=some(count*full);i>0;i--){
      n.randomDirection()
      const s=speed*between(.3,1)
      puffs.add(x+n.x*scale*.25,max(.1,y+n.y*scale*.25),z+n.z*scale*.25,a+n.x*s,b+n.y*s,c+n.z*s,look,scale,tone,delay*random())
    }
  }
  // Dust that runs outwards over the floor.
  function skirt(x,z,count,radius,speed,scale){
    const from=random()*TAU,k=max(1,some(count*full))
    for(let i=0;i<k;i++){
      const a=from+(i+random()*.7)*TAU/k,s=speed*between(.7,1.15)
      puffs.add(x+sin(a)*radius,scale*.3,z+cos(a)*radius,sin(a)*s,between(.2,.9)*scale*.6,cos(a)*s,DUST,scale,NONE)
    }
  }
  function explode(x,y,z,r,tone=FIRE,fire=FIRE){
    const low=y<r*.75,up=low?.55:.1,big=clamp(r/6,.3,2.2)
    flares.add(x,y,z,r*2.6,.12+.05*big,fire,2)
    flares.add(x,y,z,r*1.5,.1+.06*big,tone,4.4,STAR,.5)
    if(r>3.4)flares.add(x,y,z,r*2.1,.16+.04*big,tone,.5,SHELL,.8)
    for(let i=round((5+r*1.3)*full);i>0;i--){
      n.randomDirection();n.y=n.y*(1-up)+up*random()
      const s=r*3.9*random()**1.4
      puffs.add(x+n.x*r*.22,max(.2,y+n.y*r*.22),z+n.z*r*.22,n.x*s,n.y*s,n.z*s,BALL,r*between(.24,.48),fire,random()*.06)
    }
    cloud(SOOT,x,y+r*.25,z,0,r*.35,0,1+r*.9,r*.42,r*.8,fire,.16)
    if(low){
      marks.add(RING,x,z,r*1.7,.42+.1*big,.8,tone,1.6)
      marks.add(SCORCH,x,z,r*between(.75,.95),between(18,26),.86,FIRE,1)
      skirt(x,z,5+r*1.1,r*.3,r*3.4,r*.36)
    }
    spray(x,y+.2,z,0,up*1.3,0,8+r*3.4,9+r*2.4,.045+r*.006,TUNGSTEN,1.1)
    shards(x,y+.2,z,0,.5,0,2+r*.9,5+r*1.1,.22+r*.045)
    if(r>5)shards(x,y+.2,z,0,.7,0,r*.8,8+r*.9,.3+r*.03,1.3)
    shine(x,y+r*.4+.5,z,fire,26*r*r,.26+.12*big)
  }

  // A mech comes down on purpose: no fire, but the floor jumps.
  function quake(x,z,r,tone){
    marks.add(RING,x,z,r*1.6,.55,.95,tone,1.1);marks.add(RING,x,z,r*.9,.34,.8,TUNGSTEN,1.6)
    marks.add(SCORCH,x,z,r*.55,between(18,24),.6,TUNGSTEN,.5)
    skirt(x,z,16+r*1.4,r*.2,r*3.1,1+r*.16);skirt(x,z,8,r*.1,r*1.5,1.3+r*.16)
    spray(x,.2,z,0,.5,0,16+r*3,10+r*1.6,.06,TUNGSTEN,1.2);shards(x,.2,z,0,.8,0,8+r,6+r*.8,.4)
    flares.add(x,.8,z,r,.14,tone,1.4);shine(x,2.4,z,TUNGSTEN,6*r*r,.22)
  }
  // The blow that an impact already drew: a shot, a mine or a slam.
  const blow=(e,who)=>e.shot??e.field??who+'/'+e.time

  // --- what a battle event looks like ---
  const show={
    fire(e,c,spec){
      const [x,y,z]=e.at,[a,b,d]=e.dir,s=heft(spec.damage)
      if(spec.kind==='mine'){cloud(DUST,x,.2,z,0,.6,0,3,.7,1.4);return}
      if(spec.throws){flares.add(x,y,z,2.4,.16,c.hue,2.4);cloud(DUST,x,y,z,a*5,b*5,d*5,3,.8,1.5);return}
      if(stream(spec)){
        // The puffs leave over the whole time until the next shot, so that the jet does not break up.
        const gap=min(.2,spec.burst>1?spec.gap:spec.cooldown)
        for(let i=0;i<4;i++){
          const v=spec.speed*between(.9,1.02),w=spec.speed*.05
          puffs.add(x,y,z,a*v+between(-w,w),b*v+between(-w,w),d*v+between(-w,w),STREAM,.75+s*.7,FIRE,(i+random())/4*gap)
        }
        streaks.bolt(x+a*2.6,y+b*2.6,z+d*2.6,x,y,z,.12,.2,FIRE,3,.6)
        flares.add(x,y,z,.9,.09,FIRE,2.4);shine(x+a*3,y+b*3,z+d*3,FIRE,60,.16)
        return
      }
      // Barrels that fire within one blink share a flash, or a burst would be a white blob.
      const again=e.time-(c.fired[e.weapon]??-1)<.045,own=energy(spec)?c.hue:TUNGSTEN
      c.fired[e.weapon]=e.time;c.muzzle.fromArray(e.at)
      if(spec.kind==='beam'){
        flares.add(x,y,z,.7+s*1.2,.16+.06*s,own,3.4)
        shine(x,y,z,own,70*s*s,.14+.06*s)
        return
      }
      const wide=.55+.95*s,long=(1.6+2.6*wide)*between(.8,1.15)
      if(!again){
        flares.add(x+a*.35*wide,y+b*.35*wide,z+d*.35*wide,1.6*wide*between(.85,1.2),.055+.03*s,own,4.6,STAR,.45)
        flares.add(x+a*.5*wide,y+b*.5*wide,z+d*.5*wide,2.8*wide,.07+.03*s,own,1.7)
        streaks.bolt(x+a*long,y+b*long,z+d*long,x,y,z,.055+.03*s,.34*wide,own,5,.8)
        // A muzzle brake vents a big gun to both sides.
        if(s>.6&&spec.kind==='shell')for(const k of [-1,1]){
          const g=hypot(a,d)||1,w=1.5*wide*k
          streaks.bolt(x+d/g*w-a*wide*.7,y+.12*s,z-a/g*w-d*wide*.7,x,y,z,.05+.03*s,.2*wide,own,3.6,.5)
        }
        shine(x+a,y+b,z+d,own,75*wide*wide,.09+.05*s)
        if(own===TUNGSTEN&&!c.f.mech.hand?.guns[e.weapon]?.casing)eject(c,e.mount,x,y,z,a,b,d,s)
      }
      if(spec.kind==='missile'){
        // The motor lights in the tube and blows out behind the rack.
        const w=2.6+s
        flares.add(x-a*w,y-b*w,z-d*w,1.5+s,.14,own,2.6)
        streaks.bolt(x-a*w*1.7,y-b*w*1.7,z-d*w*1.7,x-a*w*.6,y-b*w*.6,z-d*w*.6,.11,.4+.3*s,own,2,.5)
        cloud(WASH,x-a*w,y-b*w,z-d*w,-a*16,-b*16-1,-d*16,3,1+.7*s,2.4,c.hue)
        cloud(WASH,x,y,z,a*6,b*6,d*6,1,.8+s*.5,1.6,c.hue)
      }else{
        cloud(SMOKE,x+a*.6*s,y+b*.6*s,z+d*.6*s,a*6*s,b*6*s+.5,d*6*s,again?.4:1+s*2,.65+.75*s,1.6*s,own)
        if(spec.drop)cloud(SMOKE,x,y,z,a*9,b*9,d*9,4*s,.9*s,3*s,TUNGSTEN)
      }
      spray(x,y,z,a*1.6,b*1.6,d*1.6,again?1:2+5*s,14+9*s,.03+.012*s,own,.55)
    },
    beam(e,c,spec){
      const [x,y,z]=e.from,[a,b,d]=e.to,s=heft(spec.damage),far=hypot(a-x,b-y,d-z)
      streaks.bolt(a,b,d,x,y,z,.13+.05*s,.1+.13*s,c.hue,7,1.4)
      streaks.bolt(a,b,d,x,y,z,.24+.1*s,.3+.42*s,c.hue,2.1,0,.35)
      streaks.bolt(a,b,d,x,y,z,.5+.3*s,.07+.08*s,c.hue,1.3,.3,1.6)
      // Specks of hot air hang along the path for a moment.
      for(let i=some(far*.22*s*full);i>0;i--){
        const t=random(),w=.35*s
        streaks.write(SPARK,x+(a-x)*t+between(-w,w),y+(b-y)*t+between(-w,w),z+(d-z)*t+between(-w,w),between(-1.4,1.4),between(-.6,1.6),between(-1.4,1.4),between(.25,.75),.04,c.hue,4,.5,.05,0,1.4)
      }
      flares.add(a,b,d,1+s*1.5,.2+.08*s,c.hue,3)
      if(s>.6)shine(a,max(.6,b),d,c.hue,90*s*s,.2)
    },
    impact(e,c,spec){
      const [x,y,z]=e.at,s=heft(spec.damage),own=energy(spec)?c.hue:TUNGSTEN
      if(e.splash){
        blast=blow(e,e.who)
        if(spec.kind==='slam')quake(x,z,e.splash,c.hue);else explode(x,max(.25,y),z,e.splash,own,plasma(spec)?own:FIRE)
        return
      }
      // A plain shot that meets a mech is drawn by its hit.
      if(e.struck!==null)return
      line(c,spec,x,y,z)
      if(stream(spec)){cloud(FLAME,x,max(.2,y),z,0,1,0,1,.9+s,1.5,FIRE);return}
      p.set(x,y,z);n.set(0,1,0)
      if(y>.25){
        let near=1.5
        for(const w of match.battle.solids){const g=Math.abs(facing(p,w,q));if(g<near){near=g;n.copy(q)}}
      }
      u.copy(n)
      const wall=y>.25
      spray(x,y+.05,z,u.x*1.2,u.y*1.2+.25,u.z*1.2,3+7*s,8+7*s,.03+.014*s,own)
      cloud(DUST,x+u.x*.3,y+u.y*.3+.1,z+u.z*.3,u.x*3.4*s,u.y*3.6*s+.4,u.z*3.4*s,1+2.6*s,.45+.6*s,1.7*s)
      shards(x,y+.1,z,u.x*.7,u.y*.8+.2,u.z*.7,s*1.6,4+3*s,.12+.08*s)
      flares.add(x,y,z,.5+.9*s,.08+.03*s,own,3,s>.6?STAR:GLOW)
      if(!wall)marks.add(SCORCH,x,z,.45+.75*s,between(14,20),.62,own,spec.kind==='beam'?1.8:.7)
    },
    fade(e){if(e.shot!==undefined)flares.add(...e.at,.5,.12,TUNGSTEN,1.4)},
    catch(e,c){flares.add(...e.at,1.8,.16,c.hue,2.4);spray(...e.at,0,.4,0,6,8,.04)},
    hit(e,c,spec){
      const [x,y,z]=e.at,foe=match.battle.fighters[e.who]
      if(!spec){if(random()<.6)cloud(FLAME,foe.drive.pos.x,foe.mech.height*between(.2,.7),foe.drive.pos.z,0,2,0,2,1.4,2,FIRE);return}
      if(e.field!==undefined&&match.battle.fields.some(f=>f.id===e.field&&f.kind==='pool')){
        q.copy(foe.drive.pos);const w=foe.mech.chassis.radius*.7
        cloud(FLAME,q.x+between(-w,w),between(.3,1.6),q.z+between(-w,w),0,2.4,0,2,1,1,FIRE)
        return
      }
      const s=heft(e.damage),own=energy(spec)?c.hue:TUNGSTEN,body=spec.kind==='ram'||spec.shove>3?1.6:1
      // Away from the surface: back towards the gun and out from the middle of the mech.
      u.copy(c.f.drive.pos).sub(foe.drive.pos).setY(0).normalize()
      q.set(x-foe.drive.pos.x,0,z-foe.drive.pos.z).normalize()
      u.addScaledVector(q,.8).setY(u.y+.3).normalize()
      if(blast!==null&&blast===blow(e,e.by)){spray(x,y,z,u.x,u.y,u.z,3*s,12,.045);return}
      line(c,spec,x,y,z)
      spray(x,y,z,u.x*1.15,u.y*1.15,u.z*1.15,(3+10*s)*body,(9+8*s)*sqrt(body),(.032+.014*s)*body,TUNGSTEN,.85)
      if(own!==TUNGSTEN)spray(x,y,z,u.x,u.y,u.z,4*s,8+4*s,.04,own)
      shards(x,y,z,u.x*.8,u.y+.25,u.z*.8,s*s*2.4*body,5+4*s,.13+.1*s)
      cloud(SMOKE,x+u.x*.4,y+u.y*.4,z+u.z*.4,u.x*2.4,u.y*2.4+.4,u.z*2.4,.5+1.8*s,.5+.7*s,1.4*s,TUNGSTEN)
      flares.add(x+u.x*.2,y+u.y*.2,z+u.z*.2,(.55+1.05*s)*sqrt(body),.07+.04*s,own,4,s>.55?STAR:GLOW,.4)
      if(s*body>.95){
        flares.add(x,y,z,1.7*s*body,.13+.03*s,own,.8,SHELL,.85)
        flares.add(x,y,z,3*s,.11,own,1.6)
        shine(x+u.x,y+u.y,z+u.z,own,80*s*s*body,.16)
      }
    },
    field(e,c){
      const [x,,z]=e.at
      if(e.kind==='mine'){flares.add(x,.5,z,1.2,.2,c.hue,2);return}
      for(let i=round((4+e.radius*1.6)*full);i>0;i--){
        const a=random()*TAU,r=sqrt(random())*e.radius*.8
        puffs.add(x+sin(a)*r,.3,z+cos(a)*r,sin(a)*1.5,between(1,4),cos(a)*1.5,FLAME,between(.9,1.8),FIRE,random()*.2)
      }
      marks.add(SCORCH,x,z,e.radius*1.02,e.life+between(16,22),.8,NONE,0)
    },
    zone(e){
      const [x,y,z]=e.at
      flares.add(x,y,z,2.6,.2,TUNGSTEN,4,STAR);spray(x,y,z,0,.5,0,22,17,.055);cloud(SOOT,x,y,z,0,1,0,3,1.2,2.4,FIRE)
      shine(x,y,z,TUNGSTEN,170,.22)
    },
    overheat(e,c){for(let i=0;i<c.vents.length;i++)vent(c,i,3)},
    step(e,c){
      const w=c.weight
      skirt(e.at[0],e.at[2],1.5+w*2,.5*w,1.2+w*.8,.36+.3*w)
    },
    jump(e,c){
      const {radius}=c.f.mech.chassis
      skirt(e.at[0],e.at[2],7+4*c.weight,radius*.5,6+3*c.weight,.7+.5*c.weight)
      spray(e.at[0],.2,e.at[2],0,.5,0,8,9,.04)
    },
    land(e,c){
      const {radius}=c.f.mech.chassis,w=c.weight
      skirt(e.at[0],e.at[2],10+6*w,radius*.6,8+4*w,.8+.6*w)
      marks.add(RING,e.at[0],e.at[2],radius*(1.8+.7*w),.42,.55*min(1,w),NONE,0)
      spray(e.at[0],.2,e.at[2],0,.35,0,10*w,11,.045)
      shards(e.at[0],.2,e.at[2],0,.5,0,3*w,6,.2)
    }
  }
  // A shot too fast to follow leaves its whole path glowing.
  function line(c,spec,x,y,z){
    if(spec.speed<FAST)return
    const {x:a,y:b,z:d}=c.muzzle,s=heft(spec.damage)
    streaks.bolt(x,y,z,a,b,d,.5,.09+.1*s,c.hue,4,1.3,1.2);streaks.bolt(x,y,z,a,b,d,.85,.2+.2*s,c.hue,1.1,0,1.8)
  }
  // Model coordinates of a mech to world coordinates.
  function drift(v,{yaw,pos}){
    const c=cos(yaw),s=sin(yaw),x=v.x*c+v.z*s
    v.z=v.z*c-v.x*s+pos.z;v.x=x+pos.x;v.y+=pos.y
    return v
  }
  function adopt(next){
    match=next;seen=match.battle.time;blast=null
    crew=match.battle.fighters.map(f=>{
      const {jets,chassis,weapons,height}=f.mech
      return {f,hue:tint(f.mech),weight:clamp(Math.cbrt(chassis.mass)*sqrt(height/13.5),.5,2),fired:{},muzzle:new T.Vector3(),trail:0,
        vents:jets.length?jets.slice(0,4):[{joint:f.mech.root,at:[0,height*.7,-chassis.radius*.6],dir:[0,.6,-.8]}],
        blades:Object.values(weapons).filter(w=>w.kind==='melee').map(spec=>({spec,state:f.weapons[spec.id],live:false,from:[0,1,2].map(()=>new T.Vector3())}))}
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
  function vent(c,i,count){
    const {drive}=c.f,{joint,at,dir}=c.vents[i]
    drive.locate(joint,at,p);drive.heading(joint,dir,n);u.copy(n)
    cloud(STEAM,p.x,p.y,p.z,u.x*9,u.y*9+2.4,u.z*9,count,.95*c.weight,1.2)
    cloud(SHIMMER,p.x,p.y,p.z,u.x*3,u.y*3+1.5,u.z*3,count*.5,.8*c.weight,.8,HAZE)
  }
  // Lightning from one hit volume to another, bent outwards so that it crawls over the surface.
  function arc(f){
    const {volumes}=f
    const pick=out=>{
      const v=volumes[floor(random()*volumes.length)]
      n.randomDirection()
      return v.shape==='box'?out.set(n.x*v.half[0],n.y*v.half[1],n.z*v.half[2]).multiplyScalar(1.25).applyQuaternion(v.turn).add(v.at):out.copy(v.a).lerp(v.b,random()).addScaledVector(n,v.r*1.15)
    }
    pick(p);pick(q)
    const far=min(p.distanceTo(q),7)
    if(far<.4)return
    q.sub(p).setLength(far).add(p)
    const mid=f.drive.pos,out=u.copy(p).add(q).multiplyScalar(.5).sub(mid).setY(0).normalize(),steps=9
    let x=p.x,y=p.y,z=p.z
    const width=between(.05,.1),life=between(.07,.15)
    for(let i=1;i<=steps;i++){
      const t=i/steps,bend=sin(t*PI)*far*.16,j=i<steps?.1+far*.05:0
      const a=p.x+(q.x-p.x)*t+out.x*bend+between(-j,j),b=max(.1,p.y+(q.y-p.y)*t+between(-j,j)),c=p.z+(q.z-p.z)*t+out.z*bend+between(-j,j)
      streaks.bolt(a,b,c,x,y,z,life,width,ARC,6,1);streaks.bolt(a,b,c,x,y,z,life,width*4.5,ARC,1.1,0);x=a;y=b;z=c
    }
    flares.add(p.x,p.y,p.z,.8,.12,ARC,2.4);flares.add(q.x,q.y,q.z,1,.12,ARC,2.4)
    if(random()<.35){spray(q.x,q.y,q.z,0,.3,0,3,6,.035,ARC);shine(q.x+out.x,q.y,q.z+out.z,ARC,45,.14)}
  }
  function smear(c,blade){
    const {spec,state,from}=blade
    if(state.phase!=='active'){blade.live=false;return}
    const {at,dir}=c.f.drive.muzzle(spec.mounts[0])
    from.forEach((v,i)=>{
      p.copy(at).addScaledVector(dir,spec.reach*i*.24)
      if(blade.live)streaks.bolt(p.x,p.y,p.z,v.x,v.y,v.z,.16,(.3-.07*i)*sqrt(spec.reach*.3),c.hue,.95-.2*i,.35)
      v.copy(p)
    })
    blade.live=true
  }
  function live(c,dt){
    const {f}=c,{drive}=f
    if(!f.alive)return
    for(let i=some((f.stun>0?46:f.slow?9:0)*dt);i>0;i--)arc(f)
    if(f.overheated)for(let i=0;i<c.vents.length;i++)vent(c,i,30*dt/c.vents.length)
    for(const blade of c.blades)smear(c,blade)
    const speed=hypot(drive.vel.x,drive.vel.z)
    if(drive.boost<.25||speed<6||drive.altitude>1.2)return
    // Dust and scraping sparks under whatever carries the mech, one puff for every 1.3 metres.
    c.trail+=speed*dt/1.3
    for(;c.trail>1;c.trail--){
      const {track,radius}=f.mech.chassis,legs=drive.legs,s=random()<.5?-1:1
      if(legs.length)p.copy(legs[floor(random()*legs.length)].contact)
      else p.set(s*(track?track/2:radius*.6),0,-radius*.55)
      drift(p,drive)
      puffs.add(p.x,.25,p.z,drive.vel.x*.22+between(-1.5,1.5),between(.4,1.3),drive.vel.z*.22+between(-1.5,1.5),DUST,(.45+.3*c.weight)*between(.8,1.2)*(.7+speed*.018),NONE)
      if(random()<.4)spray(p.x,.08,p.z,-drive.vel.x/speed,.35,-drive.vel.z/speed,3,speed*.5,.035,TUNGSTEN,.5)
    }
  }
  // Smoke behind missiles and lobbed rounds: one puff for each stretch of the path flown since the last frame.
  function wakes(span){
    for(const s of match.battle.shots){
      const {spec,at,vel}=s,rocket=s.kind==='missile'
      if(!rocket&&!spec.drop)continue
      const speed=vel.length(),gone=spec.range-s.left,gap=max(.95,speed*.021)/full,first=max(0,gone-speed*span),k=heft(spec.damage)
      for(let i=floor(first/gap)+1;i*gap<=gone;i++){
        const back=(gone-i*gap)/speed+(rocket?.028:.01)
        puffs.add(at.x-vel.x*back,at.y-vel.y*back,at.z-vel.z*back,vel.x*.05+between(-.8,.8),vel.y*.05+between(-.5,.8),vel.z*.05+between(-.8,.8),TRAIL,rocket?.65+.5*k:.5+.5*k,rocket?crew[s.who].hue:TUNGSTEN)
      }
    }
  }
  function fields(dt){
    for(const f of match.battle.fields){
      if(f.kind!=='pool')continue
      const {x,z}=f.at,r=f.radius,level=min(1,f.left)
      for(let i=some(r*2.6*level*dt*full);i>0;i--)ember(x,.3,z,r*.6)
      for(let i=some(r*2.2*level*dt*full);i>0;i--){
        const a=random()*TAU,d=sqrt(random())*r*.7
        puffs.add(x+sin(a)*d,.35,z+cos(a)*d,0,between(.6,2),0,FLAME,between(.6,1.25),FIRE)
      }
      if(random()<r*.35*dt*full)puffs.add(x+between(-r,r)*.4,.8,z+between(-r,r)*.4,0,1.4,0,PLUME,r*.36,FIRE)
    }
  }
  function update(dt,next){
    if(match!==next)adopt(next)
    if(!(dt>0))return
    clock+=dt
    const span=match.battle.time-seen;seen=match.battle.time
    puffs.step(dt);streaks.step(dt);flares.step(dt);marks.step(dt)
    const d=chips.data
    for(let k=chips.count-1;k>=0;k--){
      const i=k*16
      if((d[i+11]+=dt)>=d[i+12]){chips.drop(k);continue}
      d[i+4]-=18*dt;d[i]+=d[i+3]*dt;d[i+1]+=d[i+4]*dt;d[i+2]+=d[i+5]*dt;d[i+9]+=d[i+10]*dt
      if(d[i+11]<d[i+14]&&random()<16*dt)puffs.add(d[i],d[i+1],d[i+2],d[i+3]*.2,d[i+4]*.2,d[i+5]*.2,SOOT,.32,NONE)
      if(d[i+1]<.06&&d[i+4]<0){d[i+1]=.06;d[i+4]*=-.35;d[i+3]*=.55;d[i+5]*=.55;d[i+10]*=.5}
    }
    for(const c of crew)live(c,dt)
    wakes(span);fields(dt)
    lamps.forEach((l,i)=>{
      const f=flash[i];f.left=max(0,f.left-dt)
      l.intensity=f.power*(f.left/f.life)**1.8
      puffs.sheet.uniforms.lampHue.value[i].copy(l.color).multiplyScalar(l.intensity*.32)
    })
  }

  // --- drawing ---
  function put(mesh,x,y,z,scale){
    if(mesh.count<mesh.instanceMatrix.count)mesh.setMatrixAt(mesh.count++,place.compose(p.set(x,y,z),turn,size.setScalar(scale)))
  }
  function shots(){
    for(const s of match.battle.shots){
      const {spec,at,vel}=s,speed=vel.length(),gone=spec.range-s.left,k=heft(spec.damage),a=vel.x/speed,b=vel.y/speed,c=vel.z/speed
      if(stream(spec)){
        // The hot heart of the jet. Further out the puffs carry it alone, or it breaks up into stripes.
        const long=min(gone,3.6)
        streaks.now(at.x,at.y,at.z,at.x-a*long,at.y-b*long,at.z-c*long,.24+gone*.03,FIRE,2.4*max(0,1-gone/spec.range*2.2),.6,1)
        continue
      }
      if(spec.throws){
        // The body of the thrower draws the thing itself. This is the light on its rim.
        const long=min(gone,speed*.07),w=1.5
        for(const k of [-w,w])streaks.now(at.x+c*k,at.y,at.z-a*k,at.x+c*k*.6-a*long,at.y-b*long,at.z-a*k*.6-c*long,.2,crew[s.who].hue,3,.5)
        flares.now(at.x,at.y,at.z,2.2,crew[s.who].hue,.7)
        continue
      }
      if(s.kind==='missile'){
        const m=clamp(.55+k*.75,.7,1.8),{hue}=crew[s.who],long=min(gone,between(5.4,7)*m)
        put(solid.missile,at.x,at.y,at.z,m,turn.setFromUnitVectors(Z,n.set(a,b,c)))
        const x=at.x-a*.8*m,y=at.y-b*.8*m,z=at.z-c*.8*m
        streaks.now(x,y,z,x-a*long,y-b*long,z-c*long,.34*m,hue,4.5,.8)
        streaks.now(x,y,z,x-a*long*.3,y-b*long*.3,z-c*long*.3,.2*m,hue,6,2)
        flares.now(x,y,z,1.1*m,hue,1.1)
      }else if(spec.drop){
        const m=clamp(.5+k*.5,.65,1.7),long=min(gone,speed*.075)
        put(solid.round,at.x,at.y,at.z,m,turn.setFromUnitVectors(Z,n.set(a,b,c)))
        streaks.now(at.x-a*.35*m,at.y-b*.35*m,at.z-c*.35*m,at.x-a*long,at.y-b*long,at.z-c*long,.36*m,TUNGSTEN,3,.5)
        flares.now(at.x-a*.5*m,at.y-b*.5*m,at.z-c*.5*m,1.5*m,TUNGSTEN,1.1)
      }else if(plasma(spec)){
        const {hue}=crew[s.who],long=min(gone,3+speed*.035),beat=between(.9,1.1)
        streaks.now(at.x,at.y,at.z,at.x-a*long,at.y-b*long,at.z-c*long,(.5+.35*k)*beat,hue,3.4,.9)
        flares.now(at.x,at.y,at.z,(1.1+.9*k)*beat,hue,4.5);flares.now(at.x,at.y,at.z,2.6+1.6*k,hue,.7)
      }else{
        const long=min(gone,speed>=FAST?30:2.4+speed*.034),own=energy(spec)?crew[s.who].hue:TUNGSTEN
        streaks.now(at.x,at.y,at.z,at.x-a*long,at.y-b*long,at.z-c*long,.13+.13*k,own,6,1.5)
        flares.now(at.x,at.y,at.z,.7+.6*k,own,1.4)
      }
    }
    for(const f of match.battle.fields){
      const {x,z}=f.at,{hue}=crew[f.who]
      if(f.kind==='mine'){
        turn.setFromAxisAngle(n.set(0,1,0),f.id);put(solid.mine,x,0,z,1)
        const beat=f.arm>0?0:(clock*1.6+f.id*.37)%1
        if(f.arm<=0)flares.now(x,.5,z,.5+1.1*(1-beat)**2,hue,.8+3.6*(1-beat)**3)
      }else marks.pool(x,z,f.radius*1.12*(1-exp(-7*(f.spec.leaves.time-f.left))),min(1,f.left),FIRE,f.id*.618%1)
    }
  }
  function face(camera){
    for(const mesh of Object.values(solid))mesh.count=0
    streaks.sheet.uniforms.pixel.value=2*Math.tan(camera.fov*PI/360)/(software?520:900)
    marks.begin();streaks.begin();flares.begin()
    if(match)shots()
    const d=chips.data
    for(let k=0;k<chips.count;k++){
      const i=k*16
      turn.setFromAxisAngle(n.set(d[i+6],d[i+7],d[i+8]),d[i+9])
      if(d[i+11]<d[i+14])streaks.now(d[i],d[i+1],d[i+2],d[i]-d[i+3]*.13,d[i+1]-d[i+4]*.13,d[i+2]-d[i+5]*.13,.2*d[i+13],FIRE,5*(1-d[i+11]/d[i+14]),.7)
      put(d[i+15]?solid.brass:solid.chip,d[i],d[i+1],d[i+2],d[i+13]*min(1,(d[i+12]-d[i+11])*3))
    }
    marks.end();streaks.end();flares.end();puffs.draw(camera)
    for(const mesh of Object.values(solid))mesh.instanceMatrix.needsUpdate=true
  }
  function reset(){
    for(const pool of [puffs,streaks,flares,marks])pool.rows.count=0
    marks.old.count=chips.count=0;match=null;crew=[]
    lamps.forEach((l,i)=>{l.intensity=flash[i].power=0})
  }

  // For wreck.js. `size` is in metres, `v` the speed of the thing that burns or breaks.
  const still=new T.Vector3(),kinds={
    boom:(x,y,z,s)=>explode(x,y,z,s),
    pop(x,y,z,s){
      flares.add(x,y,z,s*1.5,.12,TUNGSTEN,5,STAR);flares.add(x,y,z,s*2.6,.14,FIRE,2)
      cloud(BALL,x,y,z,0,1,0,3,s*.42,s*2,FIRE);spray(x,y,z,0,.3,0,9,13,.05);shards(x,y,z,0,.3,0,2,7,.22)
      shine(x,y,z,FIRE,60*s*s,.18)
    },
    sparks:(x,y,z,s,v)=>spray(x,y,z,v.x,v.y,v.z,5*s,7+4*s,.035+.01*s,TUNGSTEN,.8),
    smoke:(x,y,z,s,v)=>cloud(PLUME,x,y,z,v.x,v.y+.8,v.z,1,s,.5,FIRE),
    steam:(x,y,z,s,v)=>cloud(STEAM,x,y,z,v.x,v.y,v.z,3,s,1.4),
    puff:(x,y,z,s,v)=>cloud(POWDER,x,y,z,v.x,v.y,v.z,4,s,1.6),
    trail:(x,y,z,s,v)=>cloud(SOOT,x,y,z,v.x*.25,v.y*.25,v.z*.25,1,s,.5,FIRE),
    flame:(x,y,z,s,v)=>cloud(FLAME,x,y,z,v.x,v.y+.8,v.z,1,s,.7,FIRE),
    streamer:(x,y,z,s,v)=>cloud(BRAND,x,y,z,v.x*.5,v.y*.5,v.z*.5,1,s,.8,FIRE),
    ember:(x,y,z,s)=>ember(x,y,z,s),
    dust(x,y,z,s){skirt(x,z,4+s*2,s*.5,2.5+s*1.6,.5+s*.4)},
    sheen:(x,y,z,s)=>marks.add(SHEEN,x,z,s,between(.35,.8),1,FIRE,between(.12,.34)),
    scorch:(x,y,z,s)=>marks.add(SCORCH,x,z,s,600,.8,FIRE,.8)
  }
  const burst=(kind,at,{size=1,v=still}={})=>kinds[kind](at.x,at.y,at.z,size,v)

  return {root,event,update,face,reset,burst,get match(){return match}}
}
