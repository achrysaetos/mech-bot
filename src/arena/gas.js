// Fire, smoke, dust and dirt. Five looks were simulated once as real gas, tools/gas/, and every pixel
// of them knows how much light it sends to the eye when it is lit from each of six sides. So one
// large sprite takes the light of the place, of the sky and of every flash around it.
import * as T from 'three'
import {POOL, FLOODS, world, worldGLSL} from '../render/world.js'
import {Rows, between, clouds} from './particles.js'
import {size as CELL, grid as GRID, small as SMALL, hot as HOT, mean, basis, looks} from './gas/table.js'
import motion from './gas/motion.avif'
import blastLight from './gas/blast-light.avif'
import blastBody from './gas/blast-body.avif'
import jetLight from './gas/jet-light.avif'
import jetBody from './gas/jet-body.avif'
import puffLight from './gas/puff-light.avif'
import puffBody from './gas/puff-body.avif'
import flameLight from './gas/flame-light.avif'
import flameBody from './gas/flame-body.avif'
import plumeLight from './gas/plume-light.avif'
import plumeBody from './gas/plume-body.avif'

const {min,max,exp,random,floor}=Math,{smoothstep}=T.MathUtils
const PICTURES=[[blastLight,blastBody],[jetLight,jetBody],[puffLight,puffBody],[flameLight,flameBody],[plumeLight,plumeBody]]
const FRAMES=GRID*GRID,LAST=FRAMES-1,WIDTH=25,EVER=1e9
const FACING=0,UPRIGHT=1,ALONG=2
// `from` is the point of the sprite that sits at the place it is put, in parts of the simulated box.
// `size` of a sprite is what `grown` measures in frame `at`: a radius, a reach or a height, in metres.
const span=([x0,x1,y0,y1])=>(x1-x0+y1-y0)/4
const LOOKS={
  blast:{from:[.5,.43],stand:FACING,at:22,grown:span},
  jet:{from:[.1,.5],stand:ALONG,at:20,grown:r=>r[1]-.1},
  puff:{from:[.5,.47],stand:FACING,at:22,grown:span},
  flame:{from:[.5,.09],stand:UPRIGHT,at:0,grown:r=>r[3]-.09},
  plume:{from:[.5,0],stand:UPRIGHT,at:16,grown:r=>r[3]}
}
const NAMES=Object.keys(looks)
export const BLAST=0,JET=1,PUFF=2,FLAME=3,PLUME=4
const rect=(name,i)=>looks[name].rects.slice(i*4,i*4+4)

const vertex=`
#define VERTEX
${worldGLSL}
attribute vec4 place,way,tone,state;
uniform sampler2D rects;
uniform vec4 stand[${NAMES.length}];
uniform vec4 share[6];uniform float plain[6];
varying vec4 st;varying vec4 body;varying vec3 l0,l1,l2,l3,l4,where;varying float ahead,above;varying vec2 root;
flat varying vec4 cells;flat varying vec4 spread;flat varying vec4 fire;flat varying float left,soft;
vec3 X,Y,Z;
// Light from one side adds to all the numbers at once, however many lights there are.
void lit(vec3 toward,vec3 hue){
  vec3 d=vec3(dot(toward,X),dot(toward,Y),dot(toward,Z)),q=d*d;
  int a=d.x>0.?0:1,b=d.y>0.?2:3,c=d.z>0.?4:5;
  vec4 k=share[a]*q.x+share[b]*q.y+share[c]*q.z;
  l0+=hue*(plain[a]*q.x+plain[b]*q.y+plain[c]*q.z);l1+=hue*k.x;l2+=hue*k.y;l3+=hue*k.z;l4+=hue*k.w;
}
void main(){
  int look=int(way.w);
  vec4 s=stand[look];
  float frame=state.x,first=floor(frame),next=look==${FLAME}?mod(first+1.,${FRAMES}.):min(first+1.,${LAST}.);
  vec4 a=texelFetch(rects,ivec2(int(first),look),0),b=texelFetch(rects,ivec2(int(next),look),0);
  vec2 low=min(a.xz,b.xz),high=max(a.yw,b.yw),at=mix(low,high,position.xy*.5+.5);
  st=vec4((at-a.xz)/(a.yw-a.xz),(at-b.xz)/(b.yw-b.xz));
  vec3 eye=normalize(cameraPosition-place.xyz),right=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  Z=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  float reach=1.,down=smoothstep(.12,.5,eye.y);
  if(s.w<.5){
    float c=cos(state.z),n=sin(state.z);
    X=right*c+up*n;Y=up*c-right*n;
  }else if(s.w<1.5){
    Y=vec3(0.,1.,0.);X=normalize(cross(Y,eye));Z=cross(X,Y);
  }else{
    // A jet that points at the eye is drawn shorter, but never as a line.
    vec3 flatway=way.xyz-eye*dot(way.xyz,eye);
    float l=length(flatway);
    X=l>.02?flatway/l:right;Y=cross(eye,X);Z=eye;reach=max(l,.42);
  }
  if(state.w<0.&&s.w<1.5)X=-X;
  vec2 p=(at-s.xy)*place.w*s.z;
  where=place.xyz+X*p.x*reach+Y*p.y;
  // From above, the near half of a cloud on the floor lies in front of it, and must not end in a line at the floor.
  // A plume stands on that line, so there its foot fades.
  above=s.w>1.5?2.:look==${PLUME}?p.y/(place.w*.35)+1.9-2.1*smoothstep(.05,.2,eye.y):(where.y+place.w*.3*down)/(place.w*(.2+.4*down)+.05);
  // The simulated flame stood on a floor and is flat below. One that burns up in the air needs a round foot.
  vec2 foot=(at-s.xy)*s.z;
  root=look==${FLAME}?vec2(foot.x*10.,(.2-foot.y)*4.5*smoothstep(.05,.3,place.y/place.w)):vec2(0.);
  l0=l1=l2=l3=l4=vec3(0.);
  vec3 at3=mix(place.xyz,where,.5),d;
  // The shadow is read at a few depths on the way out to this corner, so that its edge moves over a cloud and does not jump.
  float open=0.;
  for(int i=0;i<6;i++)open+=keyOnce(mix(place.xyz,where,.1+.15*float(i))+Z*place.w*(.5*float((i*5)%6)/5.-.25));
  lit(keyDir,keyColor*keyReach(at3)*open*.1417);
  lit(vec3(0.,1.,0.),skyColor*.7);lit(vec3(0.,-1.,0.),groundColor);
  lit(right,skyColor*.3);lit(-right,skyColor*.3);lit(Z,skyColor*.3);
  for(int i=0;i<${FLOODS};i++){if(i>=floodCount)break;vec3 hue=floodLight(i,at3,d);lit(d,hue*.5);}
  for(int i=0;i<${POOL};i++){
    if(i>=poolCount)break;
    vec4 lamp=poolAt[i];d=lamp.xyz-place.xyz;
    float far=dot(d,d),edge=max(0.,1.-far*far/(lamp.w*lamp.w*lamp.w*lamp.w));
    // Close to a large cloud the light comes from all around the near side.
    lit(normalize(d+Z*place.w*.35),poolColor[i]*edge*edge/(far*1.5+place.w*place.w*3.+30.));
  }
  // One number carries two: how thick the cloud is, in hundredths, and what is left of it.
  left=fract(tone.a);body=vec4(tone.rgb,floor(tone.a)*.01);
  cells=vec4(mod(first,${GRID}.),floor(first/${GRID}.),mod(next,${GRID}.),floor(next/${GRID}.));
  spread=vec4(1./(a.yw-a.xz),1./(b.yw-b.xz));
  soft=clamp(place.w*.4,.35,3.);
  fire=vec4(state.y,way.w,frame-first,abs(state.w));
  vec4 v=viewMatrix*vec4(where,1.);
  gl_Position=projectionMatrix*v;
  // The depth test uses a point nearer to the eye, so that a cloud wraps the thing it sits on.
  float z=min(v.z+min(place.w*(.45+.75*down),6.),v.z*.5);
  ahead=-z;
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`
const fragment=`
precision highp sampler2DArray;
${worldGLSL}
uniform sampler2DArray bulk,core;uniform sampler2D motion,clouds;
uniform float push[${NAMES.length}];
varying vec4 st;varying vec4 body;varying vec3 l0,l1,l2,l3,l4,where;varying float ahead,above;varying vec2 root;
flat varying vec4 cells;flat varying vec4 spread;flat varying vec4 fire;flat varying float left,soft;
const float EDGE=.5/${CELL}.;
vec2 cell(vec2 uv,vec2 c){return (c+vec2(uv.x,1.-uv.y))/${GRID}.;}
float inside(vec2 uv){vec2 e=step(vec2(0.),uv)*step(uv,vec2(1.));return e.x*e.y;}
void main(){
  int look=int(fire.y);
  float k=fire.z,tall=float(look);
  vec2 a=st.xy,b=st.zw;
  // The gas moves on between two pictures instead of fading from one to the other.
  vec2 f=(texture(motion,vec2((tall+cell(clamp(a,.03,.97),cells.xy).x)/${NAMES.length}.,cell(clamp(a,.03,.97),cells.xy).y)).rg*2.-1.)*push[look];
  a-=f*k*spread.xy;b+=f*(1.-k)*spread.zw;
  vec2 ga=dFdx(st.xy)/${GRID}.,gb=dFdy(st.xy)/${GRID}.;
  float ia=inside(a),ib=inside(b);
  vec2 ua=cell(clamp(a,EDGE,1.-EDGE),cells.xy),ub=cell(clamp(b,EDGE,1.-EDGE),cells.zw);
  vec4 pa=textureGrad(bulk,vec3(ua,tall),ga,gb),pb=textureGrad(bulk,vec3(ub,tall),ga,gb);
  vec2 qa=textureGrad(core,vec3(ua,tall),ga,gb).rg,qb=textureGrad(core,vec3(ub,tall),ga,gb).rg;
  pa.a*=ia;pb.a*=ib;
  // The small floors take off what the picture compression leaves in the empty parts.
  float cover=max(0.,mix(pa.a,pb.a,k)-.03)*1.031,heat=max(0.,mix(qa.r*ia,qb.r*ib,k)-.07)*1.075;
  // Finer billows than the simulation had, which grow with the cloud.
  vec2 grain=mix(st.xy,st.zw,k);
  vec4 n=texture(clouds,grain*.55+fire.w*3.7),n2=texture(clouds,grain*1.7+fire.w*1.3+n.xy*.06);
  float rough=n.r*.5+n2.g*.5;
  // A dying cloud loses its thin parts first.
  float gone=1.-left;
  cover=clamp((cover-gone*.75*(.5+rough))/(1.-gone*.75),0.,1.);
  cover*=mix(1.,smoothstep(.05,.75,cover+rough*.7-.25),.55);
  float low=max(0.,root.y),keep=1.-smoothstep(.35,1.,low*(low+root.x*root.x+(rough-.5)*.8));
  cover*=keep;heat*=keep;
  if(cover<.004&&heat<.02)discard;
  float wa=pa.a*(1.-k)+.0001,wb=pb.a*k+.0001;
  vec4 c=(vec4(pa.rgb,qa.g)*wa+vec4(pb.rgb,qb.g)*wb)/(wa+wb)*2.-1.;
  vec3 light=max(vec3(0.),l0+l1*c.x+l2*c.y+l3*c.z+l4*c.w)*(.72+.56*rough);
  float e=pow(heat,3.)*${HOT*4}.*fire.x*(.45+1.1*n2.b);
  // Fire deep in the cloud shines through the smoke around it.
  float deep=textureLod(core,vec3(ua,tall),4.).r*ia;
  light+=vec3(1.,.36,.09)*pow(deep,2.5)*fire.x*${HOT}.*.5;
  vec3 hot=e*mix(mix(vec3(1.,.1,.004),vec3(1.,.36,.02),clamp(e*.3,0.,1.)),vec3(1.,.72,.3),clamp(e/40.,0.,1.));
  float touch=smoothstep(0.,1.,above+(rough-.5)*.9*step(above,1.9))*soften(ahead,soft);
  float seen=throughSmoke(where),clear=clearAir(where)*seen,alpha=cover*touch*body.a*seen;
  gl_FragColor=vec4(hazed(body.rgb*light,where)*alpha+hot*touch*clear*smoothstep(0.,.25,left),alpha);
}`

// Two pictures of a look, laid out for the graphics card: what the smoke is, and what burns in it.
const packing=part=>new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{light:{value:null},body:{value:null}},
  vertexShader:'varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 at;uniform sampler2D light,body;void main(){gl_FragColor='+part+';}'})
const store=format=>new T.WebGLArrayRenderTarget(CELL*GRID,CELL*GRID,NAMES.length,
  {format,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:false})

export class Gas{
  constructor(most){
    // `cover` is how many times the clouds of the last picture cover the screen, `full` the same over some time.
    this.cover=this.full=0
    // What a player has to see: smoke between the eye and these points clears early. Smoke dropped on purpose is not a gas cloud.
    this.sights=[]
    this.rows=new Rows(most,WIDTH);this.most=most;this.held=new Map();this.names=0;this.keys=new Uint32Array(most)
    const table=new Float32Array(FRAMES*NAMES.length*4)
    NAMES.forEach((name,i)=>table.set(looks[name].rects,i*FRAMES*4))
    const rects=new T.DataTexture(table,FRAMES,NAMES.length,T.RGBAFormat,T.FloatType);rects.needsUpdate=true
    this.bulk=store(T.RGBAFormat);this.core=store(T.RGFormat)
    const g=this.geometry=new T.InstancedBufferGeometry(),buffer=this.buffer=new T.InstancedInterleavedBuffer(new Float32Array(most*16),16)
    buffer.setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));g.setIndex([0,1,2,2,1,3])
    ;['place','way','tone','state'].forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4)))
    this.uniforms={...world,rects:{value:rects},bulk:{value:this.bulk.texture},core:{value:this.core.texture},motion:{value:null},clouds:{value:clouds()},
      stand:{value:NAMES.map(name=>{const {from,stand,at,grown}=LOOKS[name];return new T.Vector4(...from,1/grown(rect(name,at)),stand)})},
      push:{value:NAMES.map(name=>looks[name].push)},plain:{value:mean},
      share:{value:mean.map((_,i)=>new T.Vector4(...basis.slice(i*4,i*4+4)))}}
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.uniforms,vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=8;this.mesh.visible=false
  }
  // Decodes the pictures and hands them to the graphics card. The clouds stay hidden until then, and for good
  // in a browser that can't read the pictures.
  load(renderer){
    if(!this.ready){
      const fill=()=>this.fill(renderer).catch(e=>console.warn('No smoke or fire: '+e.message))
      this.ready=fill()
      // What was drawn into textures is lost with the graphics context.
      renderer.domElement.addEventListener('webglcontextrestored',fill)
    }
    return this.ready
  }
  async fill(renderer){
    const open=async bytes=>{
      const picture=new T.Texture(await createImageBitmap(new Blob([bytes],{type:'image/avif'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'}))
      picture.flipY=false;picture.generateMipmaps=false;picture.minFilter=T.LinearFilter;picture.needsUpdate=true
      return picture
    }
    const [flow,...pairs]=await Promise.all([open(motion),...PICTURES.map(pair=>Promise.all(pair.map(open)))])
    const camera=new T.Camera(),square=new T.Mesh(new T.PlaneGeometry(2,2)),was=renderer.getRenderTarget()
    square.frustumCulled=false
    for(const [target,part] of [[this.bulk,'vec4(texture(light,at).rgb,texture(body,at).r)'],[this.core,'vec4(texture(body,at).gb,0.,1.)']]){
      const material=square.material=packing(part)
      pairs.forEach(([light,body],i)=>{
        material.uniforms.light.value=light;material.uniforms.body.value=body
        target.texture.generateMipmaps=i===pairs.length-1
        renderer.setRenderTarget(target,i);renderer.render(square,camera)
      })
      material.dispose()
    }
    renderer.setRenderTarget(was)
    for(const picture of pairs.flat()){picture.image.close();picture.dispose()}
    square.geometry.dispose()
    this.uniforms.motion.value=flow
    this.mesh.visible=true
  }
  // look, where, speed, then: size m, life s, drag 1/s, rise m/s², color, opacity, burn (1 as simulated), glare (more light in the
  // first moment), delay s, turn, spin, way (for a jet), swell (how much it grows on top), wind (how much of the wind it follows, 0 to 1).
  add(look,x,y,z,vx,vy,vz,{size=1,life=1,drag=1,rise=0,color=[.07,.066,.062],opacity=1,burn=1,glare=0,delay=0,turn=between(-.5,.5),spin=0,way=null,start=0,swell=0,wind=.5}={}){
    const {rows}=this,d=rows.data,vary=between(.9,1.1),full=rows.count===rows.most
    let i=rows.next()
    // With no row left, a new cloud takes the place of an old one, but never of one that is held.
    while(full&&d[i+24])i=rows.next()
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=vx;d[i+4]=vy;d[i+5]=vz;d[i+6]=start*life-delay;d[i+7]=life;d[i+8]=size;d[i+9]=drag;d[i+10]=rise
    d[i+11]=color[0]*vary;d[i+12]=color[1]*vary;d[i+13]=color[2]*vary;d[i+14]=opacity;d[i+15]=burn;d[i+16]=glare
    d[i+17]=turn;d[i+18]=spin;d[i+19]=(random()<.5?-1:1)*between(.05,1)
    d[i+20]=look;d[i+21]=swell;d[i+22]=wind
    if(way){d[i+17]=way[0];d[i+18]=way[1];d[i+23]=way[2]}
    d[i+24]=0
    return i
  }
  // One cloud that stays until it is told to go, for a fire on something that moves. Returns
  // {x,y,z,size,left,over}: write to it as often as you like. `left` is how much of it is there, from 0
  // to 1, and `over` ends it.
  hold(look,options){
    const cloud={x:0,y:0,z:0,size:1,left:0,over:false},i=this.add(look,0,0,0,0,0,0,{...options,life:EVER})
    this.rows.data[i+24]=++this.names;this.held.set(this.names,cloud)
    return cloud
  }
  // `wind` is the wind over the arena in m/s, for x and z. The stands take most of it off near the floor.
  step(dt,[blowX,blowZ]=[0,0]){
    const {rows}=this,d=rows.data
    for(let k=rows.count-1;k>=0;k--){
      const i=k*WIDTH
      if((d[i+6]+=dt)>=d[i+7]){rows.drop(k);continue}
      if(d[i+6]<0)continue
      if(d[i+24]){
        const cloud=this.held.get(d[i+24])
        if(cloud.over){this.held.delete(d[i+24]);rows.drop(k);continue}
        d[i]=cloud.x;d[i+1]=cloud.y;d[i+2]=cloud.z;d[i+8]=cloud.size;d[i+9]=cloud.left
        continue
      }
      const slow=exp(-d[i+9]*dt),air=min(1,.1+d[i+1]*.09)*d[i+22],a=blowX*air,b=blowZ*air
      d[i+3]=a+(d[i+3]-a)*slow;d[i+4]=(d[i+4]+d[i+10]*dt)*slow;d[i+5]=b+(d[i+5]-b)*slow
      d[i]+=d[i+3]*dt;d[i+1]=max(0,d[i+1]+d[i+4]*dt);d[i+2]+=d[i+5]*dt
      if(d[i+20]!==JET)d[i+17]+=d[i+18]*dt
    }
  }
  draw(camera){
    const {rows,keys,buffer}=this,d=rows.data,{x,y,z}=camera.position,e=camera.matrixWorld.elements,to=buffer.array
    const depth=i=>-((d[i]-x)*e[8]+(d[i+1]-y)*e[9]+(d[i+2]-z)*e[10])
    const tall=1.05/Math.tan(camera.fov*Math.PI/360),thin=1-.55*smoothstep(this.full,2,6)
    let n=0,m=0,cover=0
    // Far clouds first. The depth sits in the high bits of the key and the row in the low ones.
    for(let k=0;k<rows.count;k++){
      const i=k*WIDTH,far=depth(i)
      if(d[i+6]>=0&&far>-d[i+8]*1.5)keys[n++]=(((1-min(1,max(0,far)/600))*1048575)<<12|k)>>>0
    }
    keys.subarray(0,n).sort()
    for(let j=0;j<n;j++){
      const i=(keys[j]&4095)*WIDTH,look=d[i+20],age=d[i+6],t=age/d[i+7],size=d[i+8]*(1+d[i+21]*t),far=depth(i)
      const {early,loop}=TIMING[look],frame=loop?(age/loop*FRAMES+d[i+19]*FRAMES+FRAMES)%FRAMES:LAST*t**early
      // When the screen is full of smoke, all of it clears earlier.
      const high=size*tall/max(1,far),clear=near(far,size,high)*(loop?1:this.open(camera.position,d[i],d[i+1],d[i+2],size*WIDE[look],age)),fade=d[i+24]?d[i+9]:loop?min(1,t*9,(1-t)*3.5):1-smoothstep(t,.55*thin,thin)
      const left=fade*clear
      if(left<.01)continue
      // Its part of the screen, from where it stands and how much of the picture this look fills.
      const k=tall/max(1,far),span=high*FILL[look]
      const across=((d[i]-x)*e[0]+(d[i+1]-y)*e[1]+(d[i+2]-z)*e[2])*k,up=((d[i]-x)*e[4]+(d[i+1]-y)*e[5]+(d[i+2]-z)*e[6])*k
      cover+=overlap(span,across,camera.aspect)*overlap(span,up,1)/(4*camera.aspect)
      const at=m++*16
      to[at]=d[i];to[at+1]=d[i+1];to[at+2]=d[i+2];to[at+3]=size
      if(look===JET){to[at+4]=d[i+17];to[at+5]=d[i+18];to[at+6]=d[i+23]}
      to[at+7]=look
      to[at+8]=d[i+11];to[at+9]=d[i+12];to[at+10]=d[i+13];to[at+11]=Math.round(d[i+14]*100)+min(.996,left)
      to[at+12]=frame;to[at+13]=d[i+15]*(1+d[i+16]*(.8*exp(-age*28)+.2*exp(-age*9)))*clear;to[at+14]=d[i+17];to[at+15]=d[i+19]
    }
    this.geometry.instanceCount=m
    this.cover=cover;this.full+=(cover-this.full)*.1
    if(!m)return
    buffer.clearUpdateRanges();buffer.addUpdateRange(0,m*16);buffer.needsUpdate=true
  }
  // How much of a point is lost in the smoke between it and the eye, from 0 to 1. Smoke that draw() clears
  // away in front of the camera does not count. `tv` is the half tangent of the lens.
  hides(from,to,tv=.36){
    const {rows}=this,d=rows.data,x=to.x-from.x,y=to.y-from.y,z=to.z-from.z,l=x*x+y*y+z*z,long=Math.sqrt(l)
    let clear=1
    for(let k=0;k<rows.count&&clear>.05;k++){
      const i=k*WIDTH,look=d[i+20],t=d[i+6]/d[i+7]
      if(t<0)continue
      const size=d[i+8]*(1+d[i+21]*t),r=size*WIDE[look]
      if(r<1)continue
      const a=d[i]-from.x,b=d[i+1]-from.y+(look===PLUME||look===FLAME?size*.45:0),c=d[i+2]-from.z,u=(a*x+b*y+c*z)/l
      if(u<=0||u>1)continue
      const off=((a-x*u)**2+(b-y*u)**2+(c-z*u)**2)/(r*r)
      if(off<1)clear*=1-d[i+14]*(1-off)*min(1,(1-t)*2)*near(u*long,size,size*1.05/tv/max(1,u*long))*(look===FLAME?1:this.open(from,d[i],d[i+1],d[i+2],r,d[i+6]))
    }
    return 1-clear
  }
  // How much is left of smoke at i,j,k that reaches r metres, when it stands between the eye and a point of
  // `sights`. Its first moment is the flash that tells what happened, so that stays.
  open({x,y,z},i,j,k,r,age){
    const late=smoothstep(age,.1,.36)
    let left=1
    if(late)for(const s of this.sights){
      const sx=s.x-x,sy=s.y-y,sz=s.z-z,a=i-x,b=j-y,c=k-z,l=sx*sx+sy*sy+sz*sz,u=(a*sx+b*sy+c*sz)/l
      if(u<=0||u>1.06)continue
      const off=Math.hypot(a-sx*u,b-sy*u,c-sz*u)/(r+BODY*u)
      left=min(left,1-.85*late*(1-smoothstep(off,.7,1.15))*(1-smoothstep(u,1,1.06)))
    }
    return left
  }
  clear(){this.rows.count=this.cover=this.full=0;this.held.clear()}
}
// How wide the picture of a look is on average, as a share of twice its size.
// Smoke right in front of the camera would hide the fight, and costs the most to draw. `high` is the share
// of the picture's height that a cloud fills.
// How far a cloud reaches, in parts of its size, and half the width of the mech behind it in metres.
const WIDE=NAMES.map(name=>({plume:.6,jet:.4,flame:.4}[name]??.8)),BODY=3.5
const near=(far,size,high)=>smoothstep(far,size*.7,2+size*1.9)*(1-smoothstep(high,.85,1.8))
const FILL=[.76,.34,.86,.53,.44],overlap=(size,at,edge)=>max(0,min(edge,at+size)-max(-edge,at-size))
const TIMING=NAMES.map(name=>({early:1/(looks[name].early||1),loop:looks[name].loop||0}))
