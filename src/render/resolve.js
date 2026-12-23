// Sharpens the picture over time. Every picture is drawn a fraction of a pixel aside, and the last ones
// are moved to where things are now and added up. It also enlarges: the result has all pixels of the screen.
import {HalfFloatType, LinearFilter, Matrix3, Matrix4, NearestFilter, RedFormat, RGBAFormat, Vector2, WebGLRenderTarget} from 'three'
import {Pass} from './screen.js'
import {world, worldGLSL} from './world.js'

// Lights in the air burn for one picture or move without a trace, so they have no history. They are
// taken out of what is smoothed, by how much brighter they made each pixel, and added again afterwards.
const strength='float strength(vec3 c){return dot(c,vec3(.25,.5,.25));}'
export const airGLSL=`
uniform sampler2D thin;
${strength}
// The share of a pixel's light that was there before the air was drawn.
float solidShare(ivec2 t,vec3 c){float b=texelFetch(thin,t,0).r,l=strength(c);return l>b*1.004+1e-4?b/l:1.;}
`
const BEFORE=`
uniform sampler2D now;
out vec4 o;
${strength}
void main(){o=vec4(strength(texelFetch(now,ivec2(gl_FragCoord.xy),0).rgb),0.,0.,1.);}`
const RESOLVE=airGLSL+`
uniform sampler2D now,was;uniform vec2 inSize,outSize,jitter;uniform mat4 wasView;uniform mat3 eyeTurn;uniform float fresh;
out vec4 o;
vec3 squash(vec3 c){c=clamp(c,0.,400.);return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 expand(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.0024);}
vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 toRGB(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
// The last picture, read with a filter that keeps it sharp.
vec4 before(vec2 uv){
  vec2 p=uv*outSize,c=floor(p-.5)+.5,f=p-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
  vec2 a=(c-1.)/outSize,b=(c+w2/w)/outSize,d=(c+2.)/outSize;
  vec4 s=vec4(0.);float all=0.,k;
  k=w.x*w0.y;s+=vec4(squash(texture(was,vec2(b.x,a.y)).rgb),1.)*k;all+=k;
  k=w0.x*w.y;s+=vec4(squash(texture(was,vec2(a.x,b.y)).rgb),1.)*k;all+=k;
  k=w.x*w.y;s+=vec4(squash(texture(was,b).rgb),1.)*k;all+=k;
  k=w3.x*w.y;s+=vec4(squash(texture(was,vec2(d.x,b.y)).rgb),1.)*k;all+=k;
  k=w.x*w3.y;s+=vec4(squash(texture(was,vec2(b.x,d.y)).rgb),1.)*k;all+=k;
  return max(s/all,0.);
}
void main(){
  vec2 u=st*inSize;ivec2 mid=ivec2(floor(u+jitter)),most=ivec2(inSize)-1;
  // The nearest solid around this pixel says how it moves, so that edges take their object along.
  float near=1e9;ivec2 pick=mid;
  vec3 sum=vec3(0.),mean=vec3(0.),square=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float all=0.,cover=0.,best=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 t=clamp(mid+ivec2(x,y),ivec2(0),most);
    float z=texelFetch(solids,t,0).r;
    if(z<near){near=z;pick=t;}
    vec4 s=texelFetch(now,t,0);vec3 c=toY(squash(s.rgb*solidShare(t,s.rgb)));
    vec2 d=vec2(mid+ivec2(x,y))+.5-jitter-u;
    float w=exp(-2.3*dot(d,d));
    sum+=c*w;all+=w;best=max(best,w);cover+=s.a*w;mean+=c;square+=c*c;lo=min(lo,c);hi=max(hi,c);
  }
  vec3 cur=sum/all;cover/=all;mean/=9.;
  vec2 move=texelFetch(surfaces,pick,0).xy;bool lost=false;
  if(abs(move.x)>9.){
    // Sky and skyline, and what moves by its own shader: that is taken to stand still, and forgets fast.
    lost=near<3900.;
    vec4 c=wasView*vec4(eyeAt*(near<3900.?1.:0.)+eyeTurn*vec3((st*2.-1.)*lens,-1.)*(near<3900.?near:1.),near<3900.?1.:0.);
    move=st-(c.xy/c.w*.5+.5);
  }
  vec2 old=st-move;
  float speed=length(move*outSize);
  if(fresh>.5||any(greaterThan(abs(old-.5),vec2(.5)))){o=vec4(expand(max(toRGB(cur),0.)),best);return;}
  vec3 spread=sqrt(max(square/9.-mean*mean,0.))*mix(1.35,1.,clamp(speed*.2,0.,1.));
  vec3 h=toY(before(old).rgb),a=max(mean-spread,lo),b=min(mean+spread,hi),half_=(b-a)*.5+1e-4,centre=(a+b)*.5;
  vec3 v=(h-centre)/half_;float out_=max(abs(v.x),max(abs(v.y),abs(v.z)));
  h=out_>1.?centre+(h-centre)/out_:h;
  // Weight of the new picture. Alpha counts the samples that a pixel has seen, so a fresh one settles at once.
  // More where air drifts past, and where things move.
  float seen=min(texture(was,old).a,24.)+best,k=max(best/max(seen,.2),mix(.03,.075,best))+cover*.16+clamp(speed*.004,0.,.08)+(lost?.25:0.);
  o=vec4(expand(max(toRGB(mix(h,cur,clamp(k,.03,.9))),0.)),out_>1.?mix(seen,min(seen,3.),clamp(out_-1.,0.,1.)):seen);
}`
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r}
export class Resolve{
  constructor(){
    const u=this.uniforms={...world,thin:{value:null},now:{value:null},was:{value:null},inSize:{value:new Vector2()},outSize:{value:new Vector2()},jitter:{value:new Vector2()},wasView:{value:new Matrix4()},eyeTurn:{value:new Matrix3()},fresh:{value:1}}
    this.pass=new Pass('taa',u,worldGLSL+RESOLVE);this.before=new Pass('before the air',{now:u.now},BEFORE);this.turn=0;this.fresh=true
  }
  // Where in the pixel the next picture is taken, in pixels.
  next(scale){
    const many=Math.min(32,Math.ceil(8/scale**2)),i=this.turn++%many+1
    return this.uniforms.jitter.value.set(halton(i,2)-.5,halton(i,3)-.5)
  }
  // How bright each pixel is before the lights in the air are drawn.
  remember(r,source){
    const {width:w,height:h}=source,u=this.uniforms
    if(this.thin?.width!==w||this.thin.height!==h){
      this.thin?.dispose();this.thin=new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RedFormat,depthBuffer:false,magFilter:NearestFilter,minFilter:NearestFilter})
    }
    u.now.value=source.texture;u.thin.value=this.thin.texture;this.before.run(r,this.thin)
  }
  run(r,source,w,h){
    if(this.a?.width!==w||this.a.height!==h){
      this.a?.dispose();this.b?.dispose()
      const make=()=>new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RGBAFormat,depthBuffer:false,magFilter:LinearFilter,minFilter:LinearFilter})
      this.a=make();this.b=make();this.fresh=true
    }
    const u=this.uniforms,{a,b}=this
    u.now.value=source.texture;u.was.value=b.texture;u.inSize.value.set(source.width,source.height);u.outSize.value.set(w,h);u.fresh.value=this.fresh?1:0
    this.pass.run(r,a)
    this.a=b;this.b=a;this.fresh=false
    return a
  }
  free(){this.a?.dispose();this.b?.dispose();this.thin?.dispose();this.a=this.b=this.thin=null;this.fresh=true}
}
