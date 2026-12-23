// A bank of smoke as a real volume: the shader walks through it, so light falls into it, a hot
// machine glows inside, blasts tear holes, and whatever stands in it sinks in step by step. It also tells
// every other shader where the banks are, see throughSmoke() in src/render/world.js.
import * as T from 'three'
import {world, worldGLSL, BANKS, FLOODS} from '../render/world.js'
import {mist} from '../render/layers.js'

const {min,max,exp,floor,sqrt}=Math,LAMPS=6,HOLES=5,POOLED=.3 // share of a flash that the smoke sends on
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
#define VERTEX
${worldGLSL}
uniform vec4 bank;
varying vec3 at;flat varying vec3 key,floods;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
  // Lamps far away light the whole bank alike.
  vec3 middle=bank.xyz+vec3(0.,bank.w*.4,0.),d;
  key=keyColor*keyReach(middle);floods=vec3(0.);
  for(int i=0;i<${FLOODS};i++){if(i>=floodCount)break;floods+=floodLight(i,middle,d)*.35;}
}`
const fragmentShader=`
precision highp sampler3D;
${worldGLSL}
varying vec3 at;flat varying vec3 key,floods;
uniform sampler3D billows;
uniform vec4 bank,lampAt[${LAMPS}],holes[${HOLES}];
uniform vec3 lampHue[${LAMPS}],ahead;
uniform float erosion,thick,seed,age,steps;
// Smoke at a point: none at 0 and below, full from 1 up. The billows grow with the bank, and later they drift
// and rise. fine is 0 for a rough answer from one look at the noise.
float smoke(vec3 p,float fine){
  vec3 q=(p-bank.xyz)/bank.w;
  q.y*=q.y>0.?1.:.82;
  float r=length(q);
  if(r>1.02||p.y<0.)return 0.;
  // A small cloud has all its billows already. They grow with it.
  vec3 s=q*max(bank.w,12.)*.036+vec3(seed,-age*.021,seed*1.7+age*.013);
  float n=texture(billows,s).r,d=(1.-r)*2.7+(n-.54)*3.4-1.5*smoothstep(.62,1.,r)-erosion;
  // Most of the way through the rim is clear air, whatever the finer billows say.
  if(fine>0.&&d>-.64)d+=(texture(billows,s*3.3+vec3(n*.12,-age*.05,0.)).g-.45)*1.15*fine;
  return d;
}
// How much of it the blasts took away.
float torn(vec3 p){
  float gone=0.;
  for(int i=0;i<${HOLES};i++){
    if(holes[i].w<=0.)continue;
    gone+=2.4*(1.-smoothstep(.35,1.15,length(p-holes[i].xyz)/holes[i].w));
  }
  return gone;
}
void main(){
  vec3 ray=normalize(at-eyeAt),from=eyeAt;
  vec3 o=(from-bank.xyz)/bank.w;
  float b=dot(o,ray),root=b*b-dot(o,o)+1.05;
  if(root<=0.)discard;
  root=sqrt(root);
  float cosine=max(.05,dot(ray,ahead));
  float solid=solidDepth(gl_FragCoord.xy*pixel)/cosine,t=max(.3,(-b-root)*bank.w),end=min((-b+root)*bank.w,solid);
  if(ray.y<0.)end=min(end,-from.y/ray.y);
  if(end<=t)discard;
  // Short strides through the thin rim, where each of them would show.
  float stride=max(bank.w*.9,end-t)/steps;
  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy+turnBy,vec2(.06711056,.00583715))));
  float past=t;t+=stride*dither;
  float cosSun=dot(ray,keyDir),through=1.;
  // Smoke throws light mostly forward: a bright rim against the light, and an even face in front of it.
  float phase=.62+.38*cosSun*cosSun+1.5*pow(max(cosSun,0.),9.);
  vec3 sum=vec3(0.);
  float was=0.;
  for(float i=0.;i<=steps;i++){
    // The last stride ends where the ray does, so that a machine in the smoke is covered evenly.
    t=min(t,end);
    vec3 p=from+ray*t;
    float d=clamp(smoke(p,1.)-torn(p),0.,1.)*parted(p)*smoothstep(.5,5.,t);
    // The mean of the two ends of a stride keeps the rim free of grain.
    float mean=(was+d)*.5;was=d;
    if(mean>.004){
      p-=ray*(t-past)*.5;
      vec3 q=(p-bank.xyz)/bank.w;
      float g=dot(q,keyDir),deep=max(0.,-g+sqrt(max(0.,g*g-dot(q,q)+1.)))*bank.w;
      // How much smoke lies between here and the light: the billow in front, and the bank behind it.
      float lee=clamp(smoke(p+keyDir*1.3,1.),0.,1.)+clamp(smoke(p+keyDir*3.4,0.),0.,1.)*1.6;
      float sun=exp(-deep*.085-lee*1.25)+.16*exp(-deep*.03-lee*.3);
      // Hollows between the billows see less of the sky.
      float open=exp(-1.5*d)*.75+.25;
      vec3 light=key*sun*phase*1.25+(floods+mix(groundColor,skyColor*1.35,.5+.5*clamp(q.y*1.3+.1,-1.,1.)))*open;
      light*=vec3(.8,.81,.83);
      for(int j=0;j<${LAMPS};j++){
        if(lampAt[j].w<=0.)continue;
        vec3 l=lampAt[j].xyz-p;
        // The first two are whole machines that glow, not points.
        if(j<2)l.y=sign(l.y)*max(0.,abs(l.y)-3.6);
        float far2=dot(l,l);
        light+=lampHue[j]*exp(-sqrt(far2)*(j<2?.3:.13))/(far2+lampAt[j].w);
      }
      float a=1.-exp(-mean*thick*(t-past));
      sum+=light*a*through;through*=1.-a;
    }
    if(t>=end||through<.03)break;
    // The less there is left to see, the longer the strides.
    past=t;t+=stride*(2.-through);
  }
  // A machine that glows stands as a dark shape before the smoke that it lights.
  vec3 hit=from+ray*end;
  for(int j=0;j<2;j++){
    if(lampAt[j].w<=0.||solid>end)continue;
    vec3 l=lampAt[j].xyz-hit;
    sum*=1.-.3*min(1.,lampHue[j].r*.02)*smoothstep(6.8,4.6,length(l.xz))*smoothstep(-9.,-7.5,l.y)*smoothstep(.1,.9,hit.y);
  }
  float cover=1.-through;
  if(cover<.004)discard;
  vec3 back=from+ray*min(t,end);
  gl_FragColor=vec4(hazed(sum/cover,back)*cover,cover);
}`

export function smokescreen({root}){
  const group=new T.Group(),box=new T.SphereGeometry(1.06,20,14),banks=[],spare=[],ahead=new T.Vector3()
  const lamps=Array.from({length:LAMPS},()=>({at:new T.Vector4(),hue:new T.Vector3()}))
  const holes=[],{bankAt,bankIs,bankCount,aisle}=world
  root.add(group)
  const shared={
    billows:{value:noise()},ahead:{value:ahead},steps:{value:14},
    lampAt:{value:lamps.map(l=>l.at)},lampHue:{value:lamps.map(l=>l.hue)},holes:{value:Array.from({length:HOLES},()=>new T.Vector4())}
  }
  function make(){
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      uniforms:{...world,...shared,bank:{value:new T.Vector4(0,-99,0,1)},erosion:{value:0},thick:{value:.5},seed:{value:0},age:{value:0}}})
    const mesh=mist(new T.Mesh(box,material));mesh.renderOrder=7;mesh.frustumCulled=false
    group.add(mesh)
    return {mesh,material}
  }
  // The strongest flashes of the last picture light the smoke from where they are: shots, blasts, jets.
  function light(seen){
    const {poolAt:{value:at},poolColor:{value:hue},poolCount}=world,best=[]
    for(let i=0;i<poolCount.value;i++){
      const x=at[i*4],y=at[i*4+1],z=at[i*4+2],far=min(...seen.map(({mesh:{position:p,scale}})=>max(0,Math.hypot(p.x-x,p.y-y,p.z-z)-scale.x)))
      if(far<at[i*4+3])best.push({i,rank:max(hue[i*3],hue[i*3+1],hue[i*3+2])*exp(-far*.13)/(far*far+14)})
    }
    best.sort((a,b)=>b.rank-a.rank)
    lamps.slice(2).forEach((l,n)=>{
      const i=best[n]?.i
      if(i===undefined){l.at.w=0;return}
      l.at.set(at[i*4],at[i*4+1],at[i*4+2],14);l.hue.fromArray(hue,i*3).multiplyScalar(POOLED)
    })
  }
  // One bank is there from the start, far below the floor. The first picture draws it, so that its
  // shader is not compiled in the middle of a fight.
  const first=make();first.mesh.position.y=-99;spare.push(first)
  let fresh=true
  return {
    group,
    // A cloud of the battle. `from` is where its canister burst.
    open(cloud,from){
      const it=spare.pop()??make(),u=it.material.uniforms
      Object.assign(it,{id:cloud.id,from:from.clone(),at:cloud.at.clone(),radius:cloud.radius,life:cloud.life,left:cloud.left,age:0})
      u.seed.value=(cloud.id*.6180339)%1*7;it.mesh.visible=false
      banks.push(it)
    },
    // The first two lamps are for machines that glow through the smoke.
    glow(slot,at,color,power){
      const l=lamps[slot]
      l.at.set(at.x,at.y,at.z,power>0?5:0);l.hue.set(color.r,color.g,color.b).multiplyScalar(power)
    },
    // A blast pushes the smoke aside, and it closes again.
    tear(at,size){
      if(!banks.some(b=>b.at.distanceTo(at)<b.radius+size))return
      holes.unshift({at:at.clone(),size,age:0});holes.length=min(holes.length,HOLES)
    },
    // The machine that the camera follows, and how wide the smoke in front of it is kept thin.
    watch(at,size){at?aisle.value.set(at.x,at.y,at.z,size):aisle.value.set(0,0,0,0)},
    update(dt,clouds){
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
    // `steps` is how many strides the shader takes through a bank.
    face(camera,steps=14){
      if(!fresh&&spare.includes(first))first.mesh.visible=false
      fresh=false
      shared.steps.value=steps;camera.getWorldDirection(ahead)
      banks.forEach(b=>b.mesh.renderOrder=7-min(.9,b.mesh.position.distanceTo(camera.position)*.002))
      const seen=banks.filter(b=>b.mesh.visible).slice(-BANKS)
      seen.forEach(({material:{uniforms:u}},i)=>{u.bank.value.toArray(bankAt.value,i*4);bankIs.value[i*2]=u.thick.value;bankIs.value[i*2+1]=u.erosion.value})
      bankCount.value=seen.length
      if(seen.length)light(seen)
    },
    // Nothing outside the fight may look through smoke that is not there.
    clear(){bankCount.value=aisle.value.w=0},
    reset(){while(banks.length){const it=banks.pop();it.mesh.visible=false;spare.push(it)}holes.length=0;for(const l of lamps)l.at.w=0;this.clear()},
    get count(){return banks.length}
  }
}
