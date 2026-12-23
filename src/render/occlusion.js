// How open each point is to the sky (red), and whether something small right beside it blocks the key
// light (green). Blue keeps the depth, so that edges stay clean when the result is enlarged.
import {FloatType, HalfFloatType, NearestFilter, RGBAFormat, RGFormat, WebGLRenderTarget} from 'three'
import {Pass} from './screen.js'
import {world, worldGLSL} from './world.js'

// Distance and normal of the solids in one small picture. The samples below lie far apart, and a card
// reads a large picture slowly that way.
const FOLD=`
out vec4 o;
void main(){
  vec2 n=floor(clamp(texture(surfaces,st).zw*.5+.5,0.,1.)*4095.+.5);
  o=vec4(solidDepth(st),n.x+n.y*4096.,0.,1.);
}`
const GATHER=`
uniform highp sampler2D small;
uniform mat3 toView;uniform vec2 shift;uniform float reach;uniform int slices,steps;
out vec4 o;
vec3 place(vec2 uv){
  ivec2 size=textureSize(small,0),i=clamp(ivec2(uv*vec2(size)),ivec2(0),size-1);
  float z=texelFetch(small,i,0).r;
  return vec3(((vec2(i)+.5)/vec2(size)*2.-1.+shift)*lens*z,-z);
}
// acos, within .01 degrees.
float bow(float x){
  float y=min(abs(x),1.),a=(((-.0187293*y+.0742610)*y-.2121144)*y+1.5707288)*sqrt(1.-y);
  return x<0.?3.1415927-a:a;
}
void main(){
  vec2 own=texelFetch(small,ivec2(gl_FragCoord.xy),0).rg;
  float far=own.r;
  if(far>900.){o=vec4(1.,1.,far,0.);return;}
  vec2 fold=vec2(mod(own.g,4096.),floor(own.g/4096.))/4095.*2.-1.;
  vec3 p=place(st)*.9985,n=unfold(fold),v=normalize(-p);
  float spin=dither(gl_FragCoord.xy+turnBy),jump=dither(gl_FragCoord.yx*1.31+17.+turnBy*1.7);
  float wide=reach*(1.+far*.012),r=min(wide/(far*lens.y*2.),.22),open=0.;
  vec2 shape=vec2(lens.y/lens.x,1.);
  for(int s=0;s<slices;s++){
    float a=(float(s)+spin)*3.14159265/float(slices);
    vec2 d=vec2(cos(a),sin(a));
    vec3 along=vec3(d,0.),ortho=along-dot(along,v)*v,axis=normalize(cross(ortho,v)),flatN=n-axis*dot(n,axis);
    float size=length(flatN),c=clamp(dot(flatN,v)/max(size,1e-4),0.,1.),tilt=sign(dot(ortho,flatN))*bow(c);
    float low0=cos(tilt+1.5707963),low1=cos(tilt-1.5707963),h0=low0,h1=low1;
    for(int k=0;k<steps;k++){
      float t=(float(k)+jump)/float(steps);
      vec2 off=d*shape*(t*t*r+pixel.y*1.3);
      vec3 e=place(st+off)-p,f=place(st-off)-p;
      float le=length(e),lf=length(f);
      h0=max(h0,mix(low0,dot(e/le,v),clamp((wide-le)/(wide*.7),0.,1.)));
      h1=max(h1,mix(low1,dot(f/lf,v),clamp((wide-lf)/(wide*.7),0.,1.)));
    }
    float a0=tilt+clamp(-bow(clamp(h1,-1.,1.))-tilt,-1.5707963,1.5707963),a1=tilt+clamp(bow(clamp(h0,-1.,1.))-tilt,-1.5707963,1.5707963),q=sin(tilt);
    open+=size*.25*(2.*c+2.*(a0+a1)*q-cos(2.*a0-tilt)-cos(2.*a1-tilt));
  }
  open=clamp(open/float(slices),.03,1.);
  // A short march towards the key light. It finds the small gaps that a shadow map is too coarse for. A
  // cloudy sky leaves none.
  float key=1.;vec3 l=toView*keyDir;
  if(far<90.&&keySize<.05&&dot(n,l)>0.){
    float len=min(1.1,.25+far*.02);
    vec3 at=place(st)+n*(.012+far*.0011);
    for(int k=0;k<7;k++){
      vec3 q=at+l*len*(float(k)+jump+.15)/7.;
      vec2 uv=(q.xy/(-q.z)/lens-shift)*.5+.5;
      if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
      float behind=-q.z-solidDepth(uv);
      if(behind>.02+far*.0009&&behind<.5+far*.01){key=smoothstep(.55,1.,(float(k)+jump)/7.);break;}
    }
  }
  vec2 rough=floor((fold*.5+.5)*31.+.5);
  o=vec4(open,key,far,rough.x+rough.y*32.);
}`
const SMOOTH=`
uniform sampler2D raw;uniform vec2 texel;
out vec4 o;
vec3 facing(float a){return unfold(vec2(mod(a,32.),floor(a/32.))/31.*2.-1.);}
void main(){
  vec4 c=texture(raw,st);
  if(c.z>900.){o=c;return;}
  vec3 n=facing(c.a);
  float turn=dither(gl_FragCoord.xy+turnBy)*6.2831853,all=1.;vec2 sum=c.xy;
  for(int i=0;i<8;i++){
    vec2 uv=st+vogel(i,8,turn)*3.1*texel;
    vec4 s=texture(raw,uv);
    float w=exp(-abs(s.z-c.z)/(.012*c.z+.04))*pow(max(dot(n,facing(s.a)),0.),6.);
    sum+=s.xy*w;all+=w;
  }
  o=vec4(sum/all,c.z,1.);
}`
export class Occlusion{
  constructor(){
    const u={...world,toView:{value:null},shift:{value:[0,0]},reach:{value:2.4},slices:{value:2},steps:{value:4},small:{value:null},raw:{value:null},texel:{value:null}}
    this.fold=new Pass('ao fold',u,worldGLSL+FOLD);this.gather=new Pass('ao',u,worldGLSL+GATHER);this.smooth=new Pass('ao smooth',u,worldGLSL+SMOOTH);this.uniforms=u
  }
  run(r,w,h,toView,fine){
    if(this.a?.width!==w||this.a.height!==h){
      this.free()
      const make=(type,format)=>new WebGLRenderTarget(w,h,{type,format,depthBuffer:false,magFilter:NearestFilter,minFilter:NearestFilter})
      this.a=make(HalfFloatType,RGBAFormat);this.b=make(HalfFloatType,RGBAFormat);this.small=make(FloatType,RGFormat)
      this.uniforms.texel.value=[1/w,1/h]
    }
    const {uniforms:u,a,b}=this
    u.toView.value=toView;u.slices.value=fine?5:2;u.steps.value=fine?6:4;u.raw.value=a.texture;u.small.value=this.small.texture
    this.fold.run(r,this.small);this.gather.run(r,a);this.smooth.run(r,b)
    return b.texture
  }
  free(){for(const t of [this.a,this.b,this.small])t?.dispose();this.a=this.b=this.small=null}
}
