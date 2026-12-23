// Sharpens the picture over time. Every picture is drawn a fraction of a pixel aside, and the last ones
// are moved to where things are now and added up. It also enlarges: the result has all pixels of the screen.
import {HalfFloatType, LinearFilter, Matrix3, Matrix4, NearestFilter, RGBAFormat, Vector2, WebGLRenderTarget} from 'three'
import {Pass} from './screen.js'
import {world, worldGLSL} from './world.js'

// What the smoothing reads, worked out once per drawn pixel: its colour before the lights in the air are drawn,
// and how the nearest solid around it has moved, so that edges take their object along.
const tones=`
vec3 squash(vec3 c){c=clamp(c,0.,400.);return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 expand(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.0024);}
vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 toRGB(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
`
const GATHER=tones+`
uniform sampler2D now;uniform highp sampler2D solidsBefore,surfacesBefore;uniform mat4 wasView;uniform mat3 eyeTurn;
// The corners and not the sides, or slanted edges get teeth.
const ivec2 CROSS[5]=ivec2[5](ivec2(0),ivec2(-1,-1),ivec2(1,1),ivec2(1,-1),ivec2(-1,1));
layout(location=0) out vec4 colour;   // a: how much this pixel should trust the new picture. 1 where it was hidden before
layout(location=1) out vec4 moves;    // xy: across the picture, zw: the part of it that is not the camera's
// Where a pixel was if only the camera moves, and how far away. Sky and skyline are only turned.
vec3 before(vec2 uv,float z){
  float solid=z<3900.?1.:0.;
  vec4 c=wasView*vec4(eyeAt*solid+eyeTurn*vec3((uv*2.-1.+aside)*lens,-1.)*(solid>0.?z:1.),solid);
  return vec3(c.xy/c.w*.5+.5,c.w);
}
void main(){
  ivec2 mid=ivec2(gl_FragCoord.xy),most=textureSize(now,0)-1,pick=mid;
  vec2 size=vec2(most+1),uv=(vec2(mid)+.5)/size;
  float own=texelFetch(solids,mid,0).r,near=own;
  for(int k=1;k<5;k++){
    ivec2 t=clamp(mid+CROSS[k],ivec2(0),most);
    float z=texelFetch(solids,t,0).r;
    if(z<near){near=z;pick=t;}
  }
  vec4 s=texelFetch(now,mid,0);
  vec2 move=texelFetch(surfaces,pick,0).xy,at=(vec2(pick)+.5)/size,still=at-before(at,near).xy;
  // What moves by its own shader is taken to stand still, and forgets fast.
  bool lost=abs(move.x)>9.;
  moves=lost?vec4(still,0.,0.):vec4(move,move-still);
  // What something nearer hid in the last picture starts afresh, or the colour of that would stay for a while.
  vec2 mine=texelFetch(surfaces,mid,0).xy;vec3 was=before(uv,own);
  if(abs(mine.x)<9.)was.xy=uv-mine;
  ivec2 back=ivec2(floor(was.xy*size));
  float limit=min(was.z,own)*.95-.3,hidden=step(texelFetch(solidsBefore,clamp(back,ivec2(0),most),0).r,limit);
  if(hidden>0.){
    // Something that slid past. Without that it may only be the edge of a thing at rest, or one that dissolves in a
    // pattern of dots, and needs a wider look: all eight around it.
    vec2 his=texelFetch(surfacesBefore,clamp(back,ivec2(0),most),0).xy;
    if(abs(his.x)>9.||length((his-(uv-was.xy))*size)<.3)for(int k=0;k<9;k++)hidden*=step(texelFetch(solidsBefore,clamp(back+ivec2(k%3,k/3)-1,ivec2(0),most),0).r,limit);
  }
  float slides=own>near*1.02?smoothstep(.15,.8,length((move-mine)*size)):0.;
  colour=vec4(toY(squash(s.rgb)),hidden>0.&&own<3900.?1.:s.a*.16+(lost&&near<3900.?.25:0.)+slides*.2);
}`
// Lights in the air burn for one picture or move without a trace, so they have no history. They are
// what the picture has gained since, and come back after the smoothing. Smoke among them takes light away, and
// that is a share of what stands behind it: as an amount, what a lamp loses would turn the wall beside it black.
const LIFT=tones+`
uniform sampler2D now,tone;
out vec4 o;                           // rgb: what the picture gained, a: the share of it that comes through
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy);
  vec3 c=clamp(texelFetch(now,t,0).rgb,0.,400.),was=expand(max(toRGB(texelFetch(tone,t,0).rgb),0.));
  o=vec4(0.,0.,0.,1.);
  if(dot(abs(c-was),vec3(1.))>dot(c,vec3(.01))+3e-4){
    vec3 k=(c+luma(was)*.05+1e-3)/(was+luma(was)*.05+1e-3);
    o.a=min(1.,min(k.r,min(k.g,k.b)));o.rgb=max(c-was*o.a,0.);
  }
}`
const RESOLVE=tones+`
uniform sampler2D tone,moves,was;uniform vec2 inSize,outSize,jitter;uniform float fresh;
out vec4 o;
// The last picture, read with a filter that keeps it sharp.
vec4 before(vec2 uv){
  vec2 p=uv*outSize,c=floor(p-.5)+.5,f=p-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
  vec2 a=(c-1.)/outSize,b=(c+w2/w)/outSize,d=(c+2.)/outSize;
  vec4 s=vec4(0.);float all=0.,k;
  k=w.x*w0.y;s+=vec4(squash(texture(was,vec2(b.x,a.y)).rgb),1.)*k;all+=k;
  k=w0.x*w.y;s+=vec4(squash(texture(was,vec2(a.x,b.y)).rgb),1.)*k;all+=k;
  vec4 m=texture(was,b);
  k=w.x*w.y;s+=vec4(squash(m.rgb),1.)*k;all+=k;
  k=w3.x*w.y;s+=vec4(squash(texture(was,vec2(d.x,b.y)).rgb),1.)*k;all+=k;
  k=w.x*w3.y;s+=vec4(squash(texture(was,vec2(b.x,d.y)).rgb),1.)*k;all+=k;
  return vec4(max(s.rgb/all,0.),m.a);
}
void main(){
  vec2 u=st*inSize;ivec2 mid=ivec2(floor(u+jitter)),most=ivec2(inSize)-1;
  vec2 move=texelFetch(moves,clamp(mid,ivec2(0),most),0).xy,old=st-move;
  bool gone=fresh>.5||any(greaterThan(abs(old-.5),vec2(.5)));
  vec4 past=gone?vec4(0.):before(old);
  float afresh=texelFetch(tone,clamp(mid,ivec2(0),most),0).a;
  if(afresh>.9)past.a=0.;
  // How wide a drawn pixel reaches. Once a place has a history, only samples close to it may count, or the
  // result would be as soft as what is drawn. A new place takes what there is, and so does one that trusts the new
  // picture more than its history, such as the ground beside a moving mech.
  float size=outSize.x/inSize.x,speed=length(move*outSize),narrow=mix(1.,size*size,smoothstep(2.,8.,past.a)*(1.-.7*smoothstep(.5,6.,speed)));
  narrow=mix(narrow,1.,min(1.,afresh*4.));
  vec3 sum=vec3(0.),mean=vec3(0.),square=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float all=0.,trust=0.,best=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec4 s=texelFetch(tone,clamp(mid+ivec2(x,y),ivec2(0),most),0);vec3 c=s.rgb;
    vec2 d=vec2(mid+ivec2(x,y))+.5-jitter-u;
    float w=exp(-2.3*dot(d,d)*narrow)+1e-6;
    sum+=c*w;all+=w;best=max(best,w);trust+=s.a*w;mean+=c;square+=c*c;lo=min(lo,c);hi=max(hi,c);
  }
  vec3 cur=sum/all;trust/=all;mean/=9.;
  if(gone){o=vec4(expand(max(toRGB(cur),0.)),best);return;}
  vec3 spread=sqrt(max(square/9.-mean*mean,0.))*mix(1.35,1.,clamp(speed*.2,0.,1.));
  vec3 h=toY(past.rgb),a=max(mean-spread,lo),b=min(mean+spread,hi),half_=(b-a)*.5+1e-4,centre=(a+b)*.5;
  vec3 v=(h-centre)/half_;float out_=max(abs(v.x),max(abs(v.y),abs(v.z)));
  h=out_>1.?centre+(h-centre)/out_:h;
  // Weight of the new picture. Alpha counts the samples that a pixel has seen, so a fresh one settles at once.
  // More where air drifts past, and where things move.
  // A pixel that no sample came close to still takes a little, or dots of what has moved away would stay.
  float seen=min(past.a,24.)+best,k=max(best/max(seen,.2),max(.075*best,mix(.008,.11,smoothstep(.2,4.,speed))))+trust;
  o=vec4(expand(max(toRGB(mix(h,cur,clamp(k,0.,.9))),0.)),out_>1.?mix(seen,min(seen,3.),clamp(out_-1.,0.,1.)):seen);
}`
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r}
const half=(w,h,filter,count=1)=>new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RGBAFormat,depthBuffer:false,magFilter:filter,minFilter:filter,count})
export class Resolve{
  constructor(){
    const u=this.uniforms={...world,now:{value:null},tone:{value:null},moves:{value:null},was:{value:null},solidsBefore:{value:null},surfacesBefore:{value:null},inSize:{value:new Vector2()},outSize:{value:new Vector2()},jitter:{value:new Vector2()},wasView:{value:new Matrix4()},eyeTurn:{value:new Matrix3()},fresh:{value:1}}
    this.pass=new Pass('taa',u,RESOLVE);this.gather=new Pass('taa gather',u,worldGLSL+GATHER);this.lift=new Pass('taa air',u,LIFT);this.turn=0;this.fresh=true
  }
  // Where in the pixel the next picture is taken, in pixels.
  next(scale){
    const many=Math.min(32,Math.ceil(8/scale**2)),i=this.turn++%many+1
    return this.uniforms.jitter.value.set(halton(i,2)-.5,halton(i,3)-.5)
  }
  // The picture before the lights in the air are drawn.
  remember(r,source,[surfacesBefore,solidsBefore]){
    const {width:w,height:h}=source,u=this.uniforms
    u.surfacesBefore.value=surfacesBefore;u.solidsBefore.value=solidsBefore
    if(this.seen?.width!==w||this.seen.height!==h){
      this.seen?.dispose();this.air?.dispose();this.seen=half(w,h,NearestFilter,2);this.air=half(w,h,LinearFilter)
    }
    u.now.value=source.texture;[u.tone.value,u.moves.value]=this.seen.textures;this.gather.run(r,this.seen)
  }
  run(r,source,w,h){
    if(this.a?.width!==w||this.a.height!==h){
      this.a?.dispose();this.b?.dispose()
      this.a=half(w,h,LinearFilter);this.b=half(w,h,LinearFilter);this.fresh=true
    }
    const u=this.uniforms,{a,b}=this
    u.now.value=source.texture;this.lift.run(r,this.air)
    u.was.value=b.texture;u.inSize.value.set(source.width,source.height);u.outSize.value.set(w,h);u.fresh.value=this.fresh?1:0
    this.pass.run(r,a)
    this.a=b;this.b=a;this.fresh=false
    return a
  }
  free(){for(const t of [this.a,this.b,this.seen,this.air])t?.dispose();this.a=this.b=this.seen=this.air=null;this.fresh=true}
}
