// How open each point is to the sky (red), and whether something small right beside it blocks the key
// light (green). Blue keeps the depth, so that edges stay clean when the result is enlarged.
import {HalfFloatType, NearestFilter, RGBAFormat, WebGLRenderTarget} from 'three'
import {Pass} from './screen.js'
import {world, worldGLSL} from './world.js'

const GATHER=`
uniform mat3 toView;uniform vec2 shift;uniform float reach;uniform int slices,steps;
out vec4 o;
vec3 place(vec2 uv){float z=solidDepth(uv);return vec3((uv*2.-1.+shift)*lens*z,-z);}
void main(){
  float far=solidDepth(st);
  if(far>900.){o=vec4(1.,1.,far,1.);return;}
  vec3 p=place(st)*.9985,n=solidNormal(st),v=normalize(-p);
  float spin=dither(gl_FragCoord.xy+turnBy),jump=dither(gl_FragCoord.yx*1.31+17.+turnBy*1.7);
  float wide=reach*(1.+far*.012),r=min(wide/(far*lens.y*2.),.22),open=0.;
  vec2 shape=vec2(lens.y/lens.x,1.);
  for(int s=0;s<slices;s++){
    float a=(float(s)+spin)*3.14159265/float(slices);
    vec2 d=vec2(cos(a),sin(a));
    vec3 along=vec3(d,0.),ortho=along-dot(along,v)*v,axis=normalize(cross(ortho,v)),flatN=n-axis*dot(n,axis);
    float size=length(flatN),c=clamp(dot(flatN,v)/max(size,1e-4),0.,1.),tilt=sign(dot(ortho,flatN))*acos(c);
    float low0=cos(tilt+1.5707963),low1=cos(tilt-1.5707963),h0=low0,h1=low1;
    for(int k=0;k<steps;k++){
      float t=(float(k)+jump)/float(steps);
      vec2 off=d*shape*(t*t*r+pixel.y*1.3);
      vec3 e=place(st+off)-p,f=place(st-off)-p;
      float le=length(e),lf=length(f);
      h0=max(h0,mix(low0,dot(e/le,v),clamp((wide-le)/(wide*.7),0.,1.)));
      h1=max(h1,mix(low1,dot(f/lf,v),clamp((wide-lf)/(wide*.7),0.,1.)));
    }
    float a0=tilt+clamp(-acos(clamp(h1,-1.,1.))-tilt,-1.5707963,1.5707963),a1=tilt+clamp(acos(clamp(h0,-1.,1.))-tilt,-1.5707963,1.5707963),q=sin(tilt);
    open+=size*.25*(2.*c+2.*(a0+a1)*q-cos(2.*a0-tilt)-cos(2.*a1-tilt));
  }
  open=clamp(open/float(slices),.03,1.);
  // A short march towards the key light. It finds the small gaps that a shadow map is too coarse for.
  float key=1.;vec3 l=toView*keyDir;
  if(far<140.&&dot(n,l)>0.){
    float len=min(1.1,.25+far*.02);
    vec3 at=place(st)+n*(.012+far*.0011);
    for(int k=0;k<9;k++){
      vec3 q=at+l*len*(float(k)+jump+.15)/9.;
      vec2 uv=(q.xy/(-q.z)/lens-shift)*.5+.5;
      if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
      float behind=-q.z-solidDepth(uv);
      if(behind>.02+far*.0009&&behind<.5+far*.01){key=smoothstep(.55,1.,(float(k)+jump)/9.);break;}
    }
  }
  o=vec4(open,key,far,1.);
}`
const SMOOTH=`
uniform sampler2D raw;uniform vec2 texel;
out vec4 o;
void main(){
  vec4 c=texture(raw,st);
  if(c.z>900.){o=c;return;}
  vec3 n=solidNormal(st);
  float turn=dither(gl_FragCoord.xy+turnBy)*6.2831853,all=1.;vec2 sum=c.xy;
  for(int i=0;i<10;i++){
    vec2 uv=st+vogel(i,10,turn)*3.1*texel;
    vec4 s=texture(raw,uv);
    float w=exp(-abs(s.z-c.z)/(.012*c.z+.04))*pow(max(dot(n,solidNormal(uv)),0.),6.);
    sum+=s.xy*w;all+=w;
  }
  o=vec4(sum/all,c.z,1.);
}`
export class Occlusion{
  constructor(){
    const u={...world,toView:{value:null},shift:{value:[0,0]},reach:{value:2.4},slices:{value:2},steps:{value:4},raw:{value:null},texel:{value:null}}
    this.gather=new Pass('ao',u,worldGLSL+GATHER);this.smooth=new Pass('ao smooth',u,worldGLSL+SMOOTH);this.uniforms=u
  }
  run(r,w,h,toView,fine){
    if(this.a?.width!==w||this.a.height!==h){
      this.free()
      const make=()=>new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RGBAFormat,depthBuffer:false,magFilter:NearestFilter,minFilter:NearestFilter})
      this.a=make();this.b=make()
      this.uniforms.texel.value=[1/w,1/h]
    }
    const {uniforms:u,a,b}=this
    u.toView.value=toView;u.slices.value=fine?5:2;u.steps.value=fine?6:4;u.raw.value=a.texture
    this.gather.run(r,a);this.smooth.run(r,b)
    return b.texture
  }
  free(){this.a?.dispose();this.b?.dispose();this.a=this.b=null}
}
