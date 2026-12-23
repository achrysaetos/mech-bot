// Smoke, fire and light along a line, drawn as real volumes. A tube is a soft-edged rod between two
// points. For each pixel the shader works out how much of it the view ray passes through, so a trail
// looks right from the side, from behind and from the inside, and tubes that meet leave no seam.
//   SMOKE  hides what is behind it, takes the light of the scene, and glows while it is hot
//   LIGHT  a tracer: only adds light. Its heat is how white the core is, and the tail keeps its colour
//   FLAME  burning gas, marched through in short steps. The head is the nozzle, the tail is the tip
//   BEAM   light that dust in the air scatters towards the eye
//   HEAT   hot air: shifts the picture behind it
// Smoke belongs in a Tubes on the MIST layer, heat in one on WARP, and the rest in one on AIR.
import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'
import {gas} from './gas.js'

export const SMOKE=0,LIGHT=1,FLAME=2,BEAM=3,HEAT=4
const {min,max}=Math,WIDTH=20,NAMES=['tail','head','tone','power','span']

// tail, head   where it ends, and how thick it is there: the distance at which it falls to 61%
// tone         colour of the smoke or the light, and the kind
// power        at the tail and the head: how much light gets lost in the middle of the smoke, or how
//              bright the middle of the light is, seen from the side. Then heat, and age in seconds
// span         metres along the path at the tail and the head, a random number, and one more: how ragged
//              smoke is, how fast a flame flows in metres a second, how white the core of a beam is
const shared=`
flat varying vec3 from,axis,sideA,sideB;
flat varying vec2 thick,level,facts;
flat varying vec4 hue,course;
flat varying float run;
varying vec3 ray,nearby;
varying float sunny,veil;
`
const vertex='#define VERTEX\n'+worldGLSL+NAMES.map(n=>'attribute vec4 '+n+';').join('\n')+shared+`
// Light from the lamps and the fires around, once for each end. The rocket's own flame lights its smoke.
vec3 lamplight(vec3 at){
  vec3 sum=vec3(0.),d;
  for(int i=0;i<floodCount;i++)sum+=floodLight(i,at,d)*.35;
  for(int i=0;i<poolCount;i++){
    vec4 l=poolAt[i];d=l.xyz-at;
    float far=dot(d,d),edge=max(0.,1.-far/(l.w*l.w));
    sum+=poolColor[i]*edge*edge/max(far,60.)*.2;
  }
  return sum;
}
void main(){
  vec3 a=(viewMatrix*vec4(tail.xyz,1.)).xyz,b=(viewMatrix*vec4(head.xyz,1.)).xyz,line=b-a;
  run=max(length(line),.001);from=a;axis=line/run;
  // The two directions across the tube. They must not turn from one piece of a trail to the next.
  vec3 along=head.xyz-tail.xyz,up=abs(along.y)>.97*run?vec3(1.,0.,0.):vec3(0.,1.,0.);
  vec3 over=normalize(cross(along,up));
  sideA=mat3(viewMatrix)*over;sideB=cross(sideA,axis);
  // Never thinner than a pixel. What would be thinner gets fainter instead, so it does not flicker.
  vec2 fine=max(vec2(-a.z,-b.z),.5)*pixel.y*1.1/projectionMatrix[1][1];
  thick=max(vec2(tail.w,head.w),fine);
  level=power.xy*vec2(tail.w,head.w)/thick;
  vec3 here=position.x>0.?head.xyz:tail.xyz;
  nearby=tone.w==0.?lamplight(here):vec3(0.);sunny=tone.w==0.?keyReach(here)*keyOnce(here):0.;veil=throughSmoke(here);
  hue=tone;facts=power.zw;course=span;
  // The part in front of the eye, and a square around it on the screen.
  if(a.z>-.4&&b.z<-.4)a=mix(b,a,(-.4-b.z)/(a.z-b.z));
  else if(b.z>-.4&&a.z<-.4)b=mix(a,b,(-.4-a.z)/(b.z-a.z));
  vec3 v=position.x>0.?b:a,other=a+b-v,eye=normalize(v);
  float c=dot(eye,axis),wide=max(thick.x,thick.y)*(hue.w==0.?2.45:hue.w==2.?1.7:3.),cap=min(wide,run*.75);
  vec3 way=(b-a)-eye*dot(b-a,eye);
  float l=length(way);
  way=l>.001?way/l:normalize(cross(eye,vec3(0.,1.,.001)));
  // Its near side is closer to the eye than its middle, and so looks larger. Seen nearly along the line,
  // one end can cover the other on the screen. Then both corners go around the larger one.
  float near=1.+wide/max(.5,-v.z),scale=length(v)/max(length(other),.4),big=wide*scale*(1.+wide/max(.5,-other.z)),past=big-l*scale;
  float out_=near*(wide*abs(c)+cap*sqrt(max(0.,1.-c*c))),side=near*wide;
  if(past>out_){out_=past;side=max(side,big);}
  v+=way*position.x*out_+cross(eye,way)*position.y*side;
  ray=v;
  gl_Position=projectionMatrix*vec4(v,1.);
  float z=min(v.z+wide,v.z*.5);
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`

const fragment=worldGLSL+shared+`
uniform highp sampler3D gas;
float erf(float x){float y=x*x;return sign(x)*sqrt(1.-exp(-y*(1.2732+.147*y)/(1.+.147*y)));}
// The colour of glowing soot, from dark red through orange to nearly white.
vec3 glowing(float t){float k=t*t*t;return vec3(1.,.2+.5*t*t,.015+.34*k*t)*k;}
void main(){
  vec3 d=normalize(ray);
  float kind=hue.w,c=dot(d,axis),flatness=max(1.-c*c,1e-4),lean=inversesqrt(flatness);
  // Where the ray passes the middle line: t along the ray, s along the line.
  float s0=-dot(from,axis),t=(c*s0+dot(d,from))/flatness,s=s0+t*c;
  vec3 gap=t*d-from-s*axis;
  float held=clamp(s,0.,run),share=held/run,wide=mix(thick.x,thick.y,share),far=dot(gap,gap)/(wide*wide);
  if(far>9.)discard;
  // The amount in the ray's way, as a share of what a ray straight through the side meets.
  float cap=min(wide,run*.3),soft=1.4142*sqrt(cap*cap+wide*wide*c*c/flatness);
  float body=exp(-.5*far)*.5*(erf(s/soft)-erf((s-run)/soft))*lean;
  float at=dot(d,from+axis*held),deep=min(wide*lean,wide+run*.5);
  // Only what lies between the eye and the solid behind it.
  float solid=solidDepth(gl_FragCoord.xy*pixel)/-d.z;
  body*=smoothstep(-1.4,1.4,(solid-at)/deep)*smoothstep(-.8,1.2,at/deep);
  if(body<.002)discard;
  mat3 back=transpose(mat3(viewMatrix));
  vec3 place=cameraPosition+back*d*at;
  float level_=mix(level.x,level.y,share),heat=facts.x,age=facts.y,ragged=course.w;

  if(kind==4.){
    // Rolls backwards and up, finer than the smoke. In parts of the height of the picture, so less far away.
    vec3 q=back*(from+axis*held)+cameraPosition;
    vec2 push=texture(gas,q*.45+vec3(0.,-clock*.9,clock*.4)).rg+texture(gas,q*1.3-vec3(clock*.7,clock*1.6,0.)).gr*.6-.8;
    gl_FragColor=vec4(push*level_*body*min(1.,14./at),0.,0.);
    return;
  }
  if(kind==1.){
    float core=exp(-1.6*far)*heat*smoothstep(0.,.5,share),light=min(body,4.)*level_;
    gl_FragColor=vec4(mix(hue.rgb,vec3(1.,.9,.76)*max(hue.r,hue.b),core*.8)*light*clearness(place),0.);
    return;
  }
  if(kind==3.){
    // Dust drifts through the beam. A few grains flare up.
    vec3 q=back*(from+axis*held)+cameraPosition;
    vec4 n=texture(gas,q*.17+vec3(0.,-clock*.05,0.)),m=texture(gas,q*1.3+n.rgb*.2);
    float dust=.35+1.1*n.r*(.5+m.b)+2.6*pow(m.a,9.);
    // As it dies it leaves the straight line, thins out in places and comes apart.
    vec2 off=vec2(dot(gap,sideA),dot(gap,sideB))/wide+(vec2(n.g,n.b)-.5)*4.*heat;
    float torn=smoothstep(heat-.22,heat+.16,n.r*.75+m.r*.25+.02);
    body*=exp(.5*(far-dot(off,off)));far=dot(off,off);
    float core=exp(-3.*far)*(1.-.7*heat);
    gl_FragColor=vec4(mix(hue.rgb,vec3(1.,.95,.92),core*ragged)*min(body,2.2)*level_*dust*mix(1.,torn,step(.001,heat))*clearness(place),0.);
    return;
  }

  // Coordinates that travel with the gas: across the tube in widths, along it in metres.
  float reach=sqrt(max(0.,5.-far));
  if(kind==2.){
    // From where the ray enters the flame to where it leaves it, at its side or at one of its ends.
    float slope=abs(c)<1e-3?1e-3:c,e0=-s0/slope,e1=(run-s0)/slope,in_=max(max(t-reach*wide*lean,min(e0,e1)),.3),step_=(min(t+reach*wide*lean,max(e0,e1))-in_)/9.;
    if(step_<=0.)discard;
    vec3 sum=vec3(0.);float through=1.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy+turnBy,vec2(.06711056,.00583715))));
    for(int i=0;i<9;i++){
      vec3 p=d*(in_+(float(i)+jitter)*step_)-from;
      float z=dot(p,axis)/run;
      vec2 r=vec2(dot(p,sideA),dot(p,sideB))/wide;
      float down=1.-z,flow=clock*course.w;
      vec4 n=textureLod(gas,vec3(r*.13,(z*run+flow)*.16)+course.z,0.),m=textureLod(gas,vec3(r*.3+n.gb*.12,(z*run+flow)*.33)-course.z,0.);
      // Narrow at the nozzle, bulging behind it, torn into tongues at the tip.
      float shape=mix(1.,1.5,smoothstep(0.,.15,down))*(1.-.45*down),q=length(r+(n.rg-.5)*1.5*down)/shape;
      float gas_=smoothstep(1.,.25,q)*smoothstep(1.,.72,down)-(1.-m.b*.6-n.r*.55)*mix(.15,1.5,down);
      if(gas_<=0.)continue;
      float hot=clamp(gas_*1.35,0.,1.)*mix(1.05,.55,down);
      // The first stretch is clean and burns white in beads.
      hot+=.35*smoothstep(.42,0.,down)*smoothstep(.7,0.,q)*(.6+.4*cos(down*run*8.));
      float a=1.-exp(-gas_*step_*3.2/wide);
      sum+=through*a*glowing(min(hot,1.25))*mix(vec3(1.),hue.rgb,.55);
      through*=1.-a*.2;
    }
    gl_FragColor=vec4(sum*level_*clearAir(place),1.-through)*veil;
    return;
  }

  // The lumps are those of the near side of the smoke, where the ray meets it.
  vec3 front=d*(at-reach*wide*.62)-from;
  float along=dot(front,axis);
  vec3 skin=(front-axis*along)/wide,local=vec3(dot(skin,sideA),dot(skin,sideB),mix(course.x,course.y,along/run)*.9);
  vec3 q=vec3(local.xy*.15,local.z*.3)+course.z+vec3(0.,0.,-age*.02);
  vec4 n=texture(gas,q);
  vec4 m=texture(gas,q*2.7+(n.gbr-.5)*.16);
  float lumps=n.r*.5+m.b*.32+m.r*.18;
  float loss=body*level_*mix(1.,1.75*lumps+.12,ragged);
  // The edge is eaten away, so that it curls instead of fading out. Old smoke breaks up into puffs.
  float old=min(age*.4,1.);
  loss*=mix(1.,smoothstep(.06+.3*old,.62+.16*old,exp(-.5*far)+(lumps-.5)*(1.5+1.3*old)),ragged)*smoothstep(6.,4.,far);
  float cover=1.-exp(-loss);
  cover*=smoothstep(.6,5.,at);
  if(cover<.003)discard;
  vec3 sun=mat3(viewMatrix)*keyDir,n_=normalize(skin+(gap/wide)*.6);
  vec3 toSun=vec3(dot(sun,sideA)*.15,dot(sun,sideB)*.15,dot(sun,axis)*.3/max(wide,.2)*wide)*.9;
  float shade=texture(gas,q+toSun).r*.6+m.b*.4;
  float thickness=1.-exp(-level_*.8),facing=dot(n_,sun);
  float lit=mix(.8,clamp(.36+.62*facing+(lumps-shade)*3.4,.02,1.5),thickness);
  // Smoke between the eye and the light shines at its thin edges.
  lit+=pow(max(dot(d,sun),0.),5.)*(1.15-cover);
  float up=(back*n_).y*.5+.5;
  // Heat goes out at the edges first and lasts longest between the lumps. Hot smoke is still soot.
  float ember=heat*clamp(1.35-far*.4,0.,1.)*(.35+1.3*lumps);
  vec3 color=hue.rgb*(1.-.7*min(ember,1.))*(keyColor*lit*sunny+(mix(groundColor,skyColor,up)+nearby)*(.5+.8*lumps));
  color+=glowing(clamp(ember,0.,1.1))*16.;
  gl_FragColor=vec4(hazed(color,place)*cover,cover)*veil;
}`

export class Tubes{
  constructor(most){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));g.setIndex([0,1,2,2,1,3])
    this.most=min(most,4096);this.count=0
    this.rows=new Float32Array(this.most*WIDTH);this.keys=new Uint32Array(this.most)
    this.buffer=new T.InstancedInterleavedBuffer(new Float32Array(this.most*WIDTH),WIDTH);this.buffer.setUsage(T.DynamicDrawUsage)
    NAMES.forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(this.buffer,4,i*4)))
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{...world,gas:{value:gas()}}})
    this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=8
  }
  clear(){this.count=0;this.mesh.geometry.instanceCount=0}
  // The numbers follow the order of the table above.
  put(ax,ay,az,ar,bx,by,bz,br,r,g,b,kind,pa,pb,heat,age,ua,ub,seed,ragged){
    if(this.count===this.most)return
    const d=this.rows,i=this.count++*WIDTH
    d[i]=ax;d[i+1]=ay;d[i+2]=az;d[i+3]=ar;d[i+4]=bx;d[i+5]=by;d[i+6]=bz;d[i+7]=br
    d[i+8]=r;d[i+9]=g;d[i+10]=b;d[i+11]=kind;d[i+12]=pa;d[i+13]=pb;d[i+14]=heat;d[i+15]=age
    d[i+16]=ua;d[i+17]=ub;d[i+18]=seed;d[i+19]=ragged
  }
  // Far ones first. The distance sits in the high bits of the key and the row in the low ones.
  end(camera){
    const {rows,keys,buffer,mesh}=this,{x,y,z}=camera.position,e=camera.matrixWorld.elements,to=buffer.array
    let n=0
    for(let k=0;k<this.count;k++){
      const i=k*WIDTH,a=-((rows[i]-x)*e[8]+(rows[i+1]-y)*e[9]+(rows[i+2]-z)*e[10]),b=-((rows[i+4]-x)*e[8]+(rows[i+5]-y)*e[9]+(rows[i+6]-z)*e[10])
      if(max(a,b)<.4)continue
      keys[n++]=((1-min(1,max(0,a+b)/840))*1048575<<12|k)>>>0
    }
    keys.subarray(0,n).sort()
    for(let j=0,k=0;j<n;j++)for(let i=(keys[j]&4095)*WIDTH,last=i+WIDTH;i<last;i++)to[k++]=rows[i]
    mesh.geometry.instanceCount=n
    if(!n)return
    buffer.clearUpdateRanges();buffer.addUpdateRange(0,n*WIDTH);buffer.needsUpdate=true
  }
}
