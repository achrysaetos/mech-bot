// What a film camera adds: blur while the shutter is open, light that spreads in the lens, an exposure
// that follows the scene, the curve of the film. The last step brings the result to the size of the screen.
import {AdditiveBlending, HalfFloatType, LinearFilter, NearestFilter, RGBAFormat, WebGLRenderTarget} from 'three'
import {Pass} from './screen.js'
import {world, worldGLSL} from './world.js'

const MOVE=`
const float BEND=.0042;
uniform sampler2D now,air,moves,warps;uniform vec2 inSize,outSize,jitter;uniform float airy,blur,warped;
out vec4 o;
void main(){
  vec2 uv=st;
  // All that bends the picture is added up here. However many there are, it moves by less than BEND of its height.
  if(warped>0.){vec2 w=texture(warps,st).rg;uv+=w*BEND/(BEND+length(w))*vec2(outSize.y/outSize.x,1.);}
  vec3 sum=texture(now,uv).rgb;vec4 light=airy>0.?texture(air,uv+jitter/inSize):vec4(0.,0.,0.,1.);
  // Only what moves by itself smears. When the camera turns, the picture stays sharp.
  vec2 v=blur>0.?texture(moves,uv).zw*blur:vec2(0.);
  float far=length(v*outSize);v*=min(1.,40./max(far,1e-3));
  if(far<2.){o=vec4(sum*light.a+light.rgb,1.);return;}
  float all=1.,z=solidDepth(uv),jump=dither(gl_FragCoord.xy+turnBy)-.5;
  for(int i=0;i<8;i++){
    vec2 q=uv+v*((float(i)+.5+jump)/8.-.5);
    // A sharp thing in front must not smear into what moves behind it.
    float w=solidDepth(q)>z*.93?1.:.15;
    sum+=texture(now,q).rgb*w;all+=w;
  }
  o=vec4(sum/all*light.a+light.rgb,1.);
}`
const DOWN=`
uniform sampler2D from;uniform vec2 texel;uniform float first;
out vec4 o;
vec3 at(float x,float y){return min(texture(from,st+vec2(x,y)*texel).rgb,vec3(300.));}
vec4 calm(vec3 c){float w=first>0.?1./(1.+luma(c)):1.;return vec4(c*w,w);}
void main(){
  vec4 s=calm((at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.))*.25)*.5;
  vec3 m=at(0.,0.),l=at(-2.,0.),r=at(2.,0.),t=at(0.,2.),b=at(0.,-2.);
  s+=calm((at(-2.,-2.)+l+b+m)*.25)*.125+calm((at(2.,-2.)+r+b+m)*.25)*.125+calm((at(-2.,2.)+l+t+m)*.25)*.125+calm((at(2.,2.)+r+t+m)*.25)*.125;
  o=vec4(s.rgb/s.a,1.);
}`
const UP=`
uniform sampler2D from;uniform vec2 texel;uniform float weight;
out vec4 o;
void main(){
  vec3 s=texture(from,st).rgb*4.;
  s+=(texture(from,st+vec2(texel.x,0.)).rgb+texture(from,st-vec2(texel.x,0.)).rgb+texture(from,st+vec2(0.,texel.y)).rgb+texture(from,st-vec2(0.,texel.y)).rgb)*2.;
  s+=texture(from,st+texel).rgb+texture(from,st-texel).rgb+texture(from,st+texel*vec2(1.,-1.)).rgb+texture(from,st+texel*vec2(-1.,1.)).rgb;
  o=vec4(s/16.*weight,1.);
}`
const METER=`
uniform sampler2D from,was;uniform float quick;
out vec4 o;
void main(){
  float sum=0.,all=0.;
  for(int y=0;y<8;y++)for(int x=0;x<12;x++){
    vec2 p=(vec2(x,y)+.5)/vec2(12.,8.),q=p-vec2(.5,.45);
    float w=exp(-dot(q,q)*5.);
    sum+=log2(clamp(luma(texture(from,p).rgb),.002,8.))*w;all+=w;
  }
  float now=sum/all,old=texelFetch(was,ivec2(0),0).r;
  o=vec4(mix(old,now,quick),0.,0.,1.);
}`
// The grade of a place: how far its shadows lean to one colour and its lights to another.
export const NEUTRAL={contrast:1.16,saturation:1.12,warm:[1.015,1,.975],cool:[.96,1,1.05]}
const FILM=`
uniform sampler2D now,glare,meter;uniform vec2 outSize;uniform float bloom,spread,exposure,adapt,contrast,saturation,vignette,plain,cutout,backdrop,theme,aspect;
uniform vec3 warm,cool;
out vec4 o;
const mat3 IN=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
const mat3 OUT=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
const mat3 WIDE=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956);
const mat3 NARROW=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
vec3 curve(vec3 x){vec3 a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;}
vec3 film(vec3 c){
  c=IN*(WIDE*c);
  c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
  // More contrast around middle grey than the neutral curve has.
  c=clamp((c-.606)*contrast+.606,0.,1.);
  c=curve(c);
  c=max(OUT*c,0.);c=pow(c,vec3(2.2));
  return clamp(NARROW*c,0.,1.);
}
vec3 screen(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  vec4 src=texture(now,st);src.a=clamp(src.a,0.,1.);
  vec3 c=src.rgb;
  if(backdrop>0.)c/=max(src.a,1e-4);
  vec3 rays=bloom>0.?texture(glare,st).rgb*spread:vec3(0.);
  if(backdrop>0.)c+=rays*bloom*.5;else c=mix(c,rays,bloom);
  float e=exposure;
  if(adapt>0.)e*=exp2(clamp((-2.6-texelFetch(meter,ivec2(0),0).r)*adapt,-1.1,1.1));
  if(plain>0.){c=screen(clamp(c,0.,1.));}
  else{
    vec2 q=st-.5;
    c*=e*(1.-vignette*smoothstep(.12,.75,dot(q,q)*2.));
    c=film(c);
    float l=luma(c);
    c=mix(vec3(l),c,saturation);
    // Shadows a little cold, lights a little warm.
    c*=mix(cool,warm,smoothstep(.02,.5,l));
    c=screen(clamp(c,0.,1.));
  }
  c+=speck(gl_FragCoord.xy+91.)/255.;
  if(cutout>0.){o=vec4(c,src.a);return;}
  if(backdrop>0.){
    vec2 q=(st-vec2(.49,.485))*vec2(min(aspect,1.6),.966);
    float pool=exp(-3.4*dot(q,q)),wash=exp(-19.*(st.y-.28)*(st.y-.28));
    vec3 dark=vec3(.052,.063,.08)+pool*vec3(.19,.21,.232)+wash*vec3(.057,.059,.062);
    vec3 light=vec3(.743,.758,.766)+pool*vec3(.173,.16,.139)+wash*.046;
    c=mix(mix(dark,light,theme)+speck(gl_FragCoord.xy+91.)*.004+rays*bloom*.5,c,src.a);
  }
  o=vec4(c,1.);
}`
// From the smoothed picture to every pixel of the screen. The browser would only stretch it, which is soft. The curve
// goes through the pixels instead of between them, and small differences to what lies around are drawn stronger.
const ENLARGE=`
uniform sampler2D now;uniform vec2 inSize;uniform float sharpen;
out vec4 o;
void main(){
  vec2 p=st*inSize,c=floor(p-.5)+.5,f=p-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
  vec2 a=(c-1.)/inSize,b=(c+w2/w)/inSize,d=(c+2.)/inSize;
  vec3 mid=texture(now,b).rgb,n=texture(now,vec2(b.x,a.y)).rgb,s=texture(now,vec2(b.x,d.y)).rgb,l=texture(now,vec2(a.x,b.y)).rgb,r=texture(now,vec2(d.x,b.y)).rgb;
  float k0=w.x*w.y,k1=w.x*w0.y,k2=w.x*w3.y,k3=w0.x*w.y,k4=w3.x*w.y;
  vec3 col=(mid*k0+n*k1+s*k2+l*k3+r*k4)/(k0+k1+k2+k3+k4);
  vec3 lo=min(mid,min(min(n,s),min(l,r))),hi=max(mid,max(max(n,s),max(l,r)));
  // Strong edges are sharp already and would get a bright line.
  float edge=luma(hi)-luma(lo);
  col+=(col-(n+s+l+r)*.25)*sharpen*(1.-smoothstep(.1,.6,edge));
  o=vec4(clamp(col,lo-.03,hi+.03)+speck(gl_FragCoord.xy+91.)/255.,1.);
}`
const target=(w,h,type=HalfFloatType,filter=LinearFilter)=>new WebGLRenderTarget(w,h,{type,format:RGBAFormat,depthBuffer:false,magFilter:filter,minFilter:filter})
export class Lens{
  constructor(){
    this.move=new Pass('motion blur',{...world,now:{value:null},air:{value:null},moves:{value:null},inSize:{value:[1,1]},jitter:{value:[0,0]},airy:{value:0},warps:{value:null},outSize:{value:[1,1]},blur:{value:0},warped:{value:0}},worldGLSL+MOVE)
    this.down=new Pass('bloom down',{from:{value:null},texel:{value:[0,0]},first:{value:0}},DOWN)
    this.up=new Pass('bloom up',{from:{value:null},texel:{value:[0,0]},weight:{value:1}},UP,{transparent:true,blending:AdditiveBlending})
    this.meter=new Pass('meter',{from:{value:null},was:{value:null},quick:{value:1}},METER)
    this.film=new Pass('final',{now:{value:null},glare:{value:null},meter:{value:null},outSize:{value:[1,1]},bloom:{value:0},spread:{value:1},exposure:{value:1},adapt:{value:0},
      contrast:{value:1},saturation:{value:1},vignette:{value:0},plain:{value:0},cutout:{value:0},backdrop:{value:0},theme:{value:0},aspect:{value:1},warm:{value:[1,1,1]},cool:{value:[1,1,1]}},FILM)
    this.enlarge=new Pass('enlarge',{now:{value:null},inSize:{value:[1,1]},sharpen:{value:.5}},ENLARGE)
    this.levels=[];this.eyes=[target(1,1,HalfFloatType,NearestFilter),target(1,1,HalfFloatType,NearestFilter)];this.fresh=true
  }
  // Blur along the way that things have moved, for the share of the picture time in which the shutter is open.
  // resolve holds how they moved, and the lights that it left out.
  blur(r,source,w,h,share,warps,resolve){
    if(this.moved?.width!==w||this.moved.height!==h){this.moved?.dispose();this.moved=target(w,h)}
    const u=this.move.uniforms
    u.now.value=source.texture;u.outSize.value=[w,h];u.blur.value=resolve?share:0;u.warps.value=warps?.texture??null;u.warped.value=warps?1:0
    u.airy.value=resolve?1:0
    if(resolve){const v=resolve.uniforms;u.air.value=resolve.air.texture;u.moves.value=v.moves.value;u.inSize.value=v.inSize.value;u.jitter.value=v.jitter.value}
    this.move.run(r,this.moved)
    return this.moved
  }
  // The film's picture at a smaller size than the canvas, and from there to the canvas.
  finish(r,w,h){
    if(this.filmed?.width!==w||this.filmed.height!==h){this.filmed?.dispose();this.filmed=target(w,h)}
    this.film.run(r,this.filmed)
    const u=this.enlarge.uniforms;u.now.value=this.filmed.texture;u.inSize.value=[w,h];this.enlarge.run(r,null)
  }
  // Every level holds twice the width of the one before. Added up they fall off like light in a real lens.
  bloom(r,source,w,h,count){
    const size=i=>[Math.max(1,Math.round(w/2**(i+1))),Math.max(1,Math.round(h/2**(i+1)))]
    if(this.levels.length!==count||this.levels[0].width!==size(0)[0]||this.levels[0].height!==size(0)[1]){
      this.levels.forEach(l=>l.dispose());this.levels=Array.from({length:count},(_,i)=>target(...size(i)))
    }
    const {levels,down,up}=this
    let from=source
    levels.forEach((to,i)=>{
      down.uniforms.from.value=from.texture;down.uniforms.texel.value=[1/from.width,1/from.height];down.uniforms.first.value=i?0:1
      down.run(r,to);from=to
    })
    for(let i=count-2;i>=0;i--){
      up.uniforms.from.value=levels[i+1].texture;up.uniforms.texel.value=[1/levels[i+1].width,1/levels[i+1].height];up.uniforms.weight.value=.85
      up.run(r,levels[i])
    }
    this.film.uniforms.glare.value=levels[0].texture;this.film.uniforms.spread.value=1/levels.reduce((sum,_,i)=>sum+.85**i,0)
  }
  expose(r,source,dt){
    const {meter,eyes}=this
    meter.uniforms.from.value=source.texture;meter.uniforms.was.value=eyes[1].texture;meter.uniforms.quick.value=this.fresh?1:1-Math.exp(-dt*1.6)
    meter.run(r,eyes[0]);eyes.reverse();this.fresh=false
    return eyes[1]
  }
  free(){
    this.moved?.dispose();this.filmed?.dispose();this.moved=this.filmed=null
    this.levels.forEach(l=>l.dispose());this.levels=[]
  }
}
