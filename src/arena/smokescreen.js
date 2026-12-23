// A bank of smoke as a real volume: the shader walks through it, so light falls into it, a hot
// machine glows inside, blasts tear holes, and whatever stands in it sinks in step by step.
import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'
import {air} from '../render/layers.js'

const {min,max,exp,floor,sqrt}=Math,LAMPS=6,HOLES=5
export const LINGER=2.4                                  // seconds that thin rests hang on after the cloud stops hiding anything

// Tiling noise: round billows (r) and finer ones (g), from the distance to scattered points.
let billows=null
function noise(size=48){
  if(billows)return billows
  let seed=7919
  const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const cells=n=>{
    const at=Float32Array.from({length:n**3*3},rnd),out=new Float32Array(size**3),step=n/size
    for(let z=0,o=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++,o++){
      const u=x*step,v=y*step,w=z*step,a=floor(u),b=floor(v),c=floor(w)
      let near=9
      for(let k=-1;k<2;k++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
        const p=(((c+k+n)%n*n+(b+j+n)%n)*n+(a+i+n)%n)*3
        const dx=a+i+at[p]-u,dy=b+j+at[p+1]-v,dz=c+k+at[p+2]-w,d=dx*dx+dy*dy+dz*dz
        if(d<near)near=d
      }
      out[o]=1-min(1,sqrt(near))
    }
    return out
  }
  const wide=cells(4),mid=cells(8),fine=cells(16),px=new Uint8Array(size**3*2)
  for(let i=0;i<size**3;i++){px[i*2]=255*(wide[i]*.62+mid[i]*.27+fine[i]*.11);px[i*2+1]=255*(mid[i]*.6+fine[i]*.4)}
  billows=new T.Data3DTexture(px,size,size,size)
  billows.format=T.RGFormat;billows.minFilter=billows.magFilter=T.LinearFilter
  billows.wrapS=billows.wrapT=billows.wrapR=T.RepeatWrapping;billows.unpackAlignment=1;billows.needsUpdate=true
  return billows
}

const vertexShader=`
varying vec3 at;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
}`
const fragmentShader=`
precision highp sampler3D;
varying vec3 at;
uniform sampler3D billows;
uniform sampler2D depths;
uniform vec4 bank,lampAt[${LAMPS}],holes[${HOLES}],watched;
uniform vec3 lampHue[${LAMPS}],ahead,fogColor;
uniform vec2 lens,fogSpan;
uniform float erosion,thick,seed,age,grain;
${worldGLSL}
float wall(vec2 uv){
  if(seeing>0.)return solidDepth(uv);
  float z=texture2D(depths,uv).r;
  return lens.x*lens.y/(lens.y-z*(lens.y-lens.x));
}
// Smoke at a point, 0 to 1. The billows grow with the bank, and later they drift and rise.
float smoke(vec3 p,float fine){
  vec3 q=(p-bank.xyz)/bank.w;
  q.y*=q.y>0.?1.:.82;
  float r=length(q);
  if(r>1.02||p.y<0.)return 0.;
  vec3 s=q*bank.w*.036+vec3(seed,-age*.021,seed*1.7+age*.013);
  float n=texture(billows,s).r;
  float m=mix(.5,texture(billows,s*3.3+vec3(n*.12,-age*.05,0.)).g,fine);
  float d=(1.-r)*2.7+(n-.54)*3.4+(m-.45)*1.15*fine-1.5*smoothstep(.62,1.,r)-erosion;
  for(int i=0;i<${HOLES};i++){
    if(holes[i].w<=0.)continue;
    float k=length(p-holes[i].xyz)/holes[i].w;
    d-=2.4*(1.-smoothstep(.35,1.15,k));
  }
  return clamp(d,0.,1.);
}
void main(){
  vec3 ray=normalize(at-cameraPosition),from=cameraPosition;
  vec3 o=(from-bank.xyz)/bank.w;
  float b=dot(o,ray),root=b*b-dot(o,o)+1.05;
  if(root<=0.)discard;
  root=sqrt(root);
  float cosine=max(.05,dot(ray,ahead));
  float t=max(.3,(-b-root)*bank.w),end=min((-b+root)*bank.w,wall(gl_FragCoord.xy*pixel)/cosine);
  if(ray.y<0.)end=min(end,-from.y/ray.y);
  if(end<=t)discard;
  // A fixed stride keeps the look of the smoke when the camera moves.
  float stride=max(bank.w*2.1/STEPS,(end-t)/STEPS);
  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy+grain*vec2(5.588,3.11),vec2(.06711056,.00583715))));
  t+=stride*dither;
  float cosSun=dot(ray,keyDir),through=1.;
  // Smoke throws light mostly forward: a bright rim against the light, and an even face in front of it.
  float phase=.62+.38*cosSun*cosSun+1.5*pow(max(cosSun,0.),9.);
  vec3 sum=vec3(0.);
  float lineLength=max(.001,length(watched.xyz-from));vec3 toWatched=(watched.xyz-from)/lineLength;
  for(int i=0;i<int(STEPS);i++){
    if(t>=end||through<.02)break;
    vec3 p=from+ray*t;
    float d=smoke(p,1.);
    // Air between the camera and the machine it follows is kept thin, or its pilot could not see their own mech.
    if(watched.w>0.){
      // Behind that machine the bank closes at once, or the smoke would not hide the enemy from the pilot.
      vec3 w=p-from;float along=dot(w,toWatched),past=max(0.,along-lineLength);
      d*=mix(.03,1.,smoothstep(watched.w*.7,watched.w*1.4,length(w-toWatched*max(along,0.))+past*1.6));
    }
    d*=smoothstep(.5,5.,t);
    if(d>.004){
      vec3 q=(p-bank.xyz)/bank.w;
      float g=dot(q,keyDir),deep=max(0.,-g+sqrt(max(0.,g*g-dot(q,q)+1.)))*bank.w;
      // How much smoke lies between here and the light: the billow in front, and the bank behind it.
      float lee=smoke(p+keyDir*1.3,1.)+smoke(p+keyDir*3.4,0.)*1.6;
      float sun=exp(-deep*.085-lee*1.25)+.16*exp(-deep*.03-lee*.3);
      // Hollows between the billows see less of the sky.
      float open=exp(-1.5*d)*.75+.25;
      vec3 light=keyColor*sun*phase*1.25+mix(groundColor,skyColor*1.35,.5+.5*clamp(q.y*1.3+.1,-1.,1.))*open;
      light*=vec3(.8,.81,.83);
      for(int j=0;j<${LAMPS};j++){
        if(lampAt[j].w<=0.)continue;
        vec3 l=lampAt[j].xyz-p;
        // The first two are whole machines that glow, not points.
        if(j<2)l.y=sign(l.y)*max(0.,abs(l.y)-3.6);
        float far2=dot(l,l);
        light+=lampHue[j]*exp(-sqrt(far2)*(j<2?.3:.13))/(far2+lampAt[j].w);
      }
      float a=1.-exp(-d*thick*stride);
      sum+=light*a*through;through*=1.-a;
    }
    t+=stride;
  }
  float cover=1.-through;
  if(cover<.004)discard;
  vec3 mean=from+ray*min(t,end);
  vec3 colour=sum/cover;
  if(seeing>0.)colour=hazed(colour,mean);
  else colour=mix(colour,fogColor,smoothstep(fogSpan.x,fogSpan.y,length(mean-from)));
  gl_FragColor=vec4(colour*cover,cover);
}`

// Until the pipeline fills `world.solids`, the smoke draws the depth of the scene for itself.
class Depths{
  constructor(){
    this.target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(1,1)})
    this.plain=new T.MeshBasicMaterial({colorWrite:false});this.stamp=-1
  }
  take(r,scene,camera,hide){
    const old=r.getRenderTarget(),size=r.getDrawingBufferSize(new T.Vector2()),auto=r.shadowMap.autoUpdate,due=r.shadowMap.needsUpdate,over=scene.overrideMaterial
    const shown=hide.filter(o=>o.visible)
    for(const o of shown)o.visible=false
    this.target.setSize(max(1,size.x>>1),max(1,size.y>>1))
    r.shadowMap.autoUpdate=r.shadowMap.needsUpdate=false;scene.overrideMaterial=this.plain
    r.setRenderTarget(this.target);r.clear();r.render(scene,camera)
    r.setRenderTarget(old);scene.overrideMaterial=over;r.shadowMap.autoUpdate=auto;r.shadowMap.needsUpdate=due
    for(const o of shown)o.visible=true
  }
}

export function smokescreen({root,software}){
  const group=new T.Group(),box=new T.SphereGeometry(1.06,20,14),banks=[],spare=[],depths=new Depths(),ahead=new T.Vector3()
  const lamps=Array.from({length:LAMPS},()=>({at:new T.Vector4(),hue:new T.Vector3(),power:0,left:0,life:1}))
  const holes=[],hidden=[]
  let picture=0,drawn=-1
  root.add(group)
  const shared={
    billows:{value:noise()},depths:{value:depths.target.depthTexture},lens:{value:new T.Vector2(1,100)},ahead:{value:ahead},
    fogColor:{value:new T.Color(0)},fogSpan:{value:new T.Vector2(1e5,2e5)},watched:{value:new T.Vector4()},grain:{value:0},
    lampAt:{value:lamps.map(l=>l.at)},lampHue:{value:lamps.map(l=>l.hue)},holes:{value:Array.from({length:HOLES},()=>new T.Vector4())}
  }
  function make(){
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,defines:{STEPS:software?'14.':'34.'},transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      uniforms:{...world,...shared,bank:{value:new T.Vector4()},erosion:{value:0},thick:{value:.5},seed:{value:0},age:{value:0}}})
    const mesh=new T.Mesh(box,material);mesh.renderOrder=7;mesh.frustumCulled=true
    mesh.onBeforeRender=(r,scene,camera)=>{
      if(world.seeing.value||drawn===picture)return
      drawn=picture
      depths.take(r,scene,camera,[group,...hidden])
      const {fog}=scene
      if(fog?.isFog){shared.fogColor.value.copy(fog.color);shared.fogSpan.value.set(fog.near,fog.far)}
      const target=r.getRenderTarget()
      if(target)world.pixel.value.set(1/target.width,1/target.height)
    }
    group.add(mesh)
    return {mesh,material}
  }
  return {
    group,hidden,
    // A cloud of the battle. `from` is where its canister burst.
    open(cloud,from){
      const it=spare.pop()??make(),u=it.material.uniforms
      Object.assign(it,{id:cloud.id,from:from.clone(),at:cloud.at.clone(),radius:cloud.radius,life:cloud.life,left:cloud.left,age:0})
      u.seed.value=(cloud.id*.6180339)%1*7;it.mesh.visible=false
      banks.push(it)
    },
    // A light inside or next to the smoke that dies away: a shot, a blast.
    flash(at,color,power,life){
      const l=lamps.slice(2).reduce((a,b)=>b.power*b.left/b.life<a.power*a.left/a.life?b:a)
      l.at.set(at.x,at.y,at.z,14);l.color=color;l.power=power;l.left=l.life=life
    },
    // A steady one for this picture. There are two, for the machines that glow.
    glow(slot,at,color,power){
      const l=lamps[slot]
      l.at.set(at.x,at.y,at.z,power>0?5:0);l.hue.set(color.r,color.g,color.b).multiplyScalar(power)
    },
    // A blast pushes the smoke aside, and it closes again.
    tear(at,size){
      if(!banks.some(b=>b.at.distanceTo(at)<b.radius+size))return
      holes.unshift({at:at.clone(),size,age:0});holes.length=min(holes.length,HOLES)
    },
    watch(at,size){at?shared.watched.value.set(at.x,at.y,at.z,size):shared.watched.value.set(0,0,0,0)},
    update(dt,clouds){
      for(const l of lamps.slice(2)){
        l.left=max(0,l.left-dt)
        const k=l.power*(l.left/l.life)**1.6
        l.at.w=k>0?14:0
        if(k>0)l.hue.set(l.color.r,l.color.g,l.color.b).multiplyScalar(k)
      }
      for(const h of holes)h.age+=dt
      for(let i=holes.length-1;i>=0;i--)if(holes[i].age>2.6)holes.splice(i,1)
      shared.holes.value.forEach((v,i)=>{
        const h=holes[i]
        h?v.set(h.at.x,h.at.y,h.at.z,h.size*(1-exp(-h.age*16))*(1-T.MathUtils.smoothstep(h.age,.35,2.6))):v.set(0,0,0,0)
      })
      for(let i=banks.length-1;i>=0;i--){
        const it=banks[i],cloud=clouds.find(c=>c.id===it.id),u=it.material.uniforms
        it.age+=dt
        // The battle can cut its life short. What it no longer knows only lingers.
        it.left=cloud?cloud.left:min(0,it.left)-dt
        if(it.left<-LINGER){it.mesh.visible=false;banks.splice(i,1);spare.push(it);continue}
        const open=1-exp(-it.age*5.2),settle=1-exp(-it.age*2.4),fade=T.MathUtils.smoothstep(-it.left,-2.2,LINGER)
        const size=it.radius*(.14+.98*open)*(1+.1*fade)
        u.bank.value.set(it.from.x+(it.at.x-it.from.x)*settle,it.from.y+(5-it.from.y)*settle+1.6*fade,it.from.z+(it.at.z-it.from.z)*settle,size)
        u.erosion.value=.1+.5*(1-open)+3.1*fade;u.thick.value=.62*(1-.55*fade);u.age.value=it.age
        it.mesh.position.set(u.bank.value.x,u.bank.value.y,u.bank.value.z);it.mesh.scale.setScalar(size);it.mesh.visible=true
      }
    },
    face(camera){
      picture++
      shared.grain.value=picture%8;shared.lens.value.set(camera.near,camera.far);camera.getWorldDirection(ahead)
      if(world.seeing.value&&group.layers.mask===1)air(group)
      banks.forEach(b=>b.mesh.renderOrder=7-min(.9,b.mesh.position.distanceTo(camera.position)*.002))
    },
    reset(){while(banks.length){const it=banks.pop();it.mesh.visible=false;spare.push(it)}holes.length=0;for(const l of lamps){l.left=0;l.at.w=0}},
    get count(){return banks.length}
  }
}
