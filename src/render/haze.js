// The air of the place. Light from the key and the floodlights shows in it, and so do the shadows.
import {CustomBlending, HalfFloatType, Matrix3, NearestFilter, OneFactor, RGBAFormat, SrcAlphaFactor, WebGLRenderTarget, ZeroFactor} from 'three'
import {Pass} from './screen.js'
import {world, worldGLSL, FLOODS, POOL} from './world.js'

const MARCH=`
uniform mat3 eyeTurn;uniform int steps;uniform float shafts;
out vec4 o;
float thick(float y){return hazeShape.x*exp(-max(y,0.)/hazeShape.y)+hazeShape.z;}
// The light that air throws towards the eye between two angles of a ray around a lamp: mostly what shines
// nearly straight at the eye. It is the integral of .022+.4*sin^8 for the half of the ray before the lamp.
float thrown(float a){
  float b=min(a,0.),s=sin(b),q=s*s;
  return .022*a+.4*(.2734375*b-cos(b)*s*(.2734375+q*(.1822917+q*(.1458333+q*.125))));
}
void main(){
  vec3 ray=vec3((st*2.-1.+aside)*lens,-1.);
  float slant=length(ray),far=solidDepth(st)*slant,end=min(far,340.),past=0.,left=1.;
  ray=eyeTurn*(ray/slant);
  vec3 sum=vec3(0.);
  float jump=dither(gl_FragCoord.xy+turnBy),face=forward(dot(ray,keyDir))*.6;
  for(int i=0;i<steps;i++){
    float next=end*pow((float(i)+1.)/float(steps),1.5),s=mix(past,next,jump);
    vec3 p=eyeAt+ray*s;
    float soak=thick(p.y)*(next-past),keep=exp(-soak);
    vec3 l=hazeColor;
    if(shafts>0.&&keySize<.05){
      l+=hazeSun*face*keyOnce(p)*keyReach(p);
    }else l+=hazeSun*face*.75;
    sum+=left*(1.-keep)*l;left*=keep;past=next;
  }
  // Floodlights. The ray is cut with each cone first, and the few steps are taken only inside it, closer
  // together where the lamp is near.
  if(shafts>0.)for(int k=0;k<${FLOODS};k++){
    if(k>=beamCount)break;
    vec4 lamp=floodAt[k],beam=floodDir[k];
    if(lamp.w<0.)continue;
    vec3 away=eyeAt-lamp.xyz;
    float ra=dot(ray,beam.xyz),ca=dot(away,beam.xyz),cr=dot(away,ray),cc=dot(away,away),w=beam.w*beam.w;
    float a=ra*ra-w,b=ra*ca-w*cr,disc=b*b-a*(ca*ca-w*cc);
    if(disc<=0.)continue;
    float root=sqrt(disc),t0=(-b-root)/a,t1=(-b+root)/a,from=min(t0,t1),to=max(t0,t1);
    if(a>0.){if(ra>0.){from=to;to=end;}else{to=from;from=0.;}}
    else if(ca+ra*(from+to)*.5<=0.)continue;
    from=max(from,0.);to=min(to,end);
    if(to<=from)continue;
    float h=sqrt(max(cc-cr*cr,.1)),low=atan((from+cr)/h),high=atan((to+cr)/h),part=(high-low)/4.;
    float light=0.,before=thrown(low);
    for(int i=0;i<4;i++){
      float t=h*tan(low+(float(i)+jump)*part)-cr,after=thrown(low+(float(i)+1.)*part);
      vec3 p=eyeAt+ray*t,d=lamp.xyz-p;d*=inversesqrt(max(dot(d,d),.01));
      light+=smoothstep(beam.w,mix(beam.w,1.,.5),-dot(d,beam.xyz))*(after-before)*thick(p.y)*clearness(p);
      before=after;
    }
    sum+=floodColor[k]*light/h;
  }
  // Lamps and flashes: the light they leave along the whole ray, which needs no steps.
  for(int k=0;k<${POOL};k++){
    if(k>=poolCount)break;
    vec4 a=poolAt[k];vec3 to=a.xyz-eyeAt;
    float b=dot(to,ray),h=max(sqrt(max(dot(to,to)-b*b,0.)),.6);
    float edge=clamp(1.-h/a.w,0.,1.);
    if(edge<=0.)continue;
    sum+=poolColor[k]*edge*edge*(atan((end-b)/h)-atan(-b/h))/h*(thick(a.y)+.0008)*.11*exp(-thick(a.y)*max(b,0.));
  }
  // The sky brings the haze of its own distance along.
  if(far>end&&far<3900.*slant){
    float b=ray.y/hazeShape.y,more=hazeShape.z*(far-end);
    vec3 p=eyeAt+ray*end;
    more+=hazeShape.x*exp(-max(p.y,0.)/hazeShape.y)*(b<1e-4?far-end:(1.-exp(-b*(far-end)))/b);
    float keep=exp(-more);
    sum+=left*(1.-keep)*(hazeColor+hazeSun*face);left*=keep;
  }
  o=vec4(sum,left);
}`
// The steps start at another place in each pixel, so that they do not show as bands. Any nine neighbours hold all of
// the places, so their middle is smooth, and the noise is gone before the picture is enlarged.
const CALM=`
uniform sampler2D mist;
out vec4 o;
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy),most=textureSize(mist,0)-1;vec2 one=1./vec2(most+1);
  float z=solidDepth(st),all=1.;
  vec4 sum=texelFetch(mist,at,0);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
    ivec2 t=at+ivec2(x,y);
    if(x==0&&y==0||t!=clamp(t,ivec2(0),most))continue;
    float w=max(0.,1.-abs(solidDepth(st+vec2(x,y)*one)-z)/(z*.12));
    sum+=texelFetch(mist,t,0)*w;all+=w;
  }
  o=sum/all;
}`
const LAY=`
uniform sampler2D mist;uniform vec2 size;
out vec4 o;
void main(){
  float z=solidDepth(st);
  vec2 q=st*size-.5,f=fract(q);ivec2 i=ivec2(floor(q)),most=ivec2(size)-1;
  vec4 sum=vec4(0.);float all=0.;
  for(int k=0;k<4;k++){
    ivec2 c=ivec2(k&1,k>>1),t=clamp(i+c,ivec2(0),most);
    float w=(c.x==0?1.-f.x:f.x)*(c.y==0?1.-f.y:f.y);
    float d=solidDepth((vec2(t)+.5)/size);
    w=w/(.02+abs(d-z)/z)+1e-5;
    sum+=texelFetch(mist,t,0)*w;all+=w;
  }
  o=sum/all;
}`
export class Haze{
  constructor(){
    const u=this.uniforms={...world,eyeTurn:{value:new Matrix3()},steps:{value:12},shafts:{value:1},mist:{value:null},size:{value:[1,1]}}
    this.march=new Pass('shafts',u,worldGLSL+MARCH)
    this.calm=new Pass('shafts, smooth',u,worldGLSL+CALM)
    // The alpha channel starts again at zero. From here on it counts how much air covers a pixel.
    this.lay=new Pass('haze',u,worldGLSL+LAY,{transparent:true,blending:CustomBlending,blendSrc:OneFactor,blendDst:SrcAlphaFactor,blendSrcAlpha:ZeroFactor,blendDstAlpha:ZeroFactor})
  }
  run(r,w,h,target,eyeTurn,shafts){
    if(this.a?.width!==w||this.a.height!==h){
      this.free();[this.a,this.b]=[0,1].map(()=>new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RGBAFormat,depthBuffer:false,magFilter:NearestFilter,minFilter:NearestFilter}))
    }
    const {uniforms:u,a,b}=this
    u.eyeTurn.value.copy(eyeTurn);u.shafts.value=shafts?1:0;u.steps.value=shafts&&world.keySize.value<.05?14:5;u.mist.value=a.texture;u.size.value=[w,h]
    this.march.run(r,a);this.calm.run(r,b);u.mist.value=b.texture;this.lay.run(r,target)
  }
  free(){this.a?.dispose();this.b?.dispose();this.a=this.b=null}
}
