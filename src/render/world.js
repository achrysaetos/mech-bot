// What every shader may know about the light, the air and the solids behind it. Spread `world` into the
// uniforms of a material, without cloning it, and put `worldGLSL` in front of its shader.
import {Color, DataTexture, FloatType, Matrix4, RedFormat, RGFormat, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4} from 'three'

const v=value=>({value})
const dot=(data,format,type)=>{const t=new DataTexture(data,1,1,format,type);t.needsUpdate=true;return t}
export const blank={
  white:dot(new Uint8Array([255,255,255,255]),RGBAFormat,UnsignedByteType),
  black:dot(new Uint8Array(4),RGBAFormat,UnsignedByteType),
  away:dot(new Float32Array([4000]),RedFormat,FloatType),                   // no solid in sight
  bright:dot(new Float32Array([1]),RedFormat,FloatType)                     // nothing in the way of the key light
}
export const POOL=16,FLOODS=20,BANKS=4
export const world={
  keyDir:v(new Vector3(-.314,.843,.436)),keyColor:v(new Color(1,1,1)),keySize:v(.01),
  keyAt:v(new Vector4(0,0,0,0)),                                            // a lamp instead of a sun: where, and 1/cos of its cone
  skyColor:v(new Color(.2,.23,.28)),groundColor:v(new Color(.06,.06,.065)),
  pixel:v(new Vector2(1,1)),clock:v(0),shutter:v(1/80),
  solids:v(blank.away),surfaces:v(blank.black),lens:v(new Vector2(1,1)),    // linear depth, motion with normal, tan of half the view
  aside:v(new Vector2()),                                                   // how far the middle of the view lies beside the middle of the picture
  eyeAt:v(new Vector3()),turnBy:v(0),
  kick:v(new Color(0,0,0)),                                                 // a light behind whatever you look at, for its edges
  hazeColor:v(new Color(0,0,0)),hazeSun:v(new Color(0,0,0)),hazeShape:v(new Vector3(0,40,0)),
  nearShade:v(blank.bright),farShade:v(blank.bright),nearBox:v(new Matrix4()),farBox:v(new Matrix4()),
  nearFacts:v(new Vector4(1,1,1,0)),farFacts:v(new Vector4(1,1,1,0)),      // one texel in uv, width and depth in metres, in use
  poolAt:v(new Float32Array(POOL*4)),poolColor:v(new Float32Array(POOL*3)),poolCount:v(0),poolMiddle:v(new Vector3()),poolSize:v(new Vector3()),
  floodAt:v(new Float32Array(FLOODS*4)),floodDir:v(new Float32Array(FLOODS*4)),floodColor:v(new Float32Array(FLOODS*3)),floodCount:v(0),
  beamCount:v(0),searching:v(0),                                            // the last floods only show in the air. How bright searchlights burn
  bankAt:v(new Float32Array(BANKS*4)),bankIs:v(new Float32Array(BANKS*2)),bankCount:v(0),   // smoke: middle and radius, how thick and how worn
  aisle:v(new Vector4(0,0,0,0)),                                            // what the camera follows, and how wide the smoke in front of it stays thin
  wetness:v(0),raining:v(0),
  seeing:v(0)                                                               // 1 while solids holds the depth of this picture
}
export const worldGLSL=`
#ifndef WORLD
#define WORLD
uniform vec3 keyDir,keyColor,kick,skyColor,groundColor,eyeAt,hazeColor,hazeSun,hazeShape;
uniform vec4 keyAt,nearFacts,farFacts;
uniform vec2 pixel,lens,aside;
uniform float keySize,clock,shutter,turnBy,wetness,raining,seeing,searching;
uniform highp sampler2D solids,surfaces,nearShade,farShade;
uniform mat4 nearBox,farBox;
uniform vec4 poolAt[${POOL}],floodAt[${FLOODS}],floodDir[${FLOODS}];
uniform vec3 poolColor[${POOL}],floodColor[${FLOODS}];
uniform vec4 bankAt[${BANKS}],aisle;
uniform vec2 bankIs[${BANKS}];
uniform int poolCount,floodCount,beamCount,bankCount;
uniform vec3 poolMiddle,poolSize;

// Metres along the view axis to the solid behind this pixel. uv is gl_FragCoord.xy*pixel.
float solidDepth(vec2 uv){return texture2D(solids,uv).r;}
vec3 unfold(vec2 e){
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  float t=max(-n.z,0.);
  n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;
  return normalize(n);
}
// Its normal in view space.
vec3 solidNormal(vec2 uv){return unfold(texture2D(surfaces,uv).zw);}
#ifndef VERTEX
// 0 where air touches a solid, 1 when it is this many metres in front of it.
float soften(float viewDistance,float metres){
  return clamp((solidDepth(gl_FragCoord.xy*pixel)-viewDistance)/metres,0.,1.);
}
#endif

// What is left of the light after the air between the eye and a point. hazeShape is the density at the
// floor, the height over which it falls to a third, and the density that stays at any height.
float clearAir(vec3 at){
  vec3 d=at-eyeAt;
  float far=length(d),h=max(hazeShape.y,.1),b=clamp(d.y/h,-30.,30.),fall=abs(b)<.001?1.:(1.-exp(-b))/b;
  return exp(-far*(hazeShape.x*exp(-max(eyeAt.y/h,-1.))*fall+hazeShape.z));
}
// Air between the camera and the machine it follows is kept thin, or its pilot could not see their own mech.
// Behind that machine the smoke closes at once, or it would not hide the enemy from the pilot.
float parted(vec3 at){
  if(aisle.w<=0.)return 1.;
  vec3 way=aisle.xyz-eyeAt,d=at-eyeAt;
  float far=max(.001,length(way)),along=dot(d,way)/far;
  return mix(.03,1.,smoothstep(aisle.w*.7,aisle.w*1.4,length(d-way*max(along,0.)/far)+max(0.,along-far)*1.6));
}
// What is left after the banks of smoke between the eye and a point. The banks themselves are in
// src/arena/smokescreen.js, and this knows only their round shape.
float throughSmoke(vec3 at){
  if(bankCount==0)return 1.;
  vec3 way=at-eyeAt;
  float far=length(way),lost=0.;way/=max(far,.001);
  for(int i=0;i<${BANKS};i++){
    if(i>=bankCount)break;
    vec4 k=bankAt[i];vec3 o=eyeAt-k.xyz;
    float b=dot(o,way),root=b*b-dot(o,o)+k.w*k.w;
    if(root<=0.)continue;
    root=sqrt(root);
    float t=max(0.,-b-root),e=min(far,root-b),l=e-t;
    if(l<=0.)continue;
    for(int j=0;j<3;j++){
      float s=t+l*(float(j)+.5)/3.;vec3 p=eyeAt+way*s;
      lost+=clamp((1.-length(p-k.xyz)/k.w)*2.7-bankIs[i].y,0.,1.)*parted(p)*smoothstep(.5,5.,s)*l*bankIs[i].x/3.;
    }
  }
  return exp(-lost);
}
// For light. A cloud or anything else that covers what is behind it uses hazed(), and multiplies its colour
// and its alpha by throughSmoke().
float clearness(vec3 at){return clearAir(at)*throughSmoke(at);}
// The haze itself: skylight from all sides, and the key light, which shines through it towards the eye.
// Dust throws light mostly onward, so the air is bright towards the sun and clear with the sun behind the eye.
float forward(float c){float f=max(c,0.);return .2+.08*c*c+.44*f*f+1.5*pow(f,14.);}
vec3 hazeLight(vec3 toward){return hazeColor+hazeSun*forward(dot(toward,keyDir))*.6;}
vec3 hazed(vec3 color,vec3 at){
  float t=clearAir(at);
  return color*t+hazeLight(normalize(at-eyeAt))*(1.-t);
}

// Is this point in the key light? One look at the map, for air.
float keyOnce(vec3 at){
  if(nearFacts.w>0.){
    vec3 q=(nearBox*vec4(at,1.)).xyz,e=abs(q-.5);
    if(max(e.x,max(e.y,e.z))<.49)return step(q.z-.15/nearFacts.z,texture2D(nearShade,q.xy).r);
  }
  if(farFacts.w>0.){
    vec3 q=(farBox*vec4(at,1.)).xyz,e=abs(q-.5);
    if(max(e.x,max(e.y,e.z))<.499)return step(q.z-.4/farFacts.z,texture2D(farShade,q.xy).r);
  }
  return 1.;
}
// A key that is a lamp: its cone and its distance. 1 everywhere for a sun.
float keyReach(vec3 at){
  if(keyAt.w==0.)return 1.;
  vec3 d=keyAt.xyz-at;
  return smoothstep(keyAt.w,mix(keyAt.w,1.,.35),dot(normalize(d),keyDir));
}
// Light from one lamp that arrives here, before the angle of the surface. d points to the lamp.
vec3 poolLight(int i,vec3 at,out vec3 d){
  vec4 l=poolAt[i];d=l.xyz-at;
  float far=dot(d,d),edge=far/(l.w*l.w);
  if(edge>1.)return vec3(0.);
  d*=inversesqrt(max(far,1e-4));
  return poolColor[i]*(1.-edge*edge)*(1.-edge*edge)/max(far,.25);
}
vec3 floodLight(int i,vec3 at,out vec3 d){
  vec4 l=floodAt[i],a=floodDir[i];d=l.xyz-at;
  float far=dot(d,d);d*=inversesqrt(max(far,1e-4));
  return floodColor[i]*smoothstep(a.w,mix(a.w,1.,l.w<-2.?.7:.5),-dot(d,a.xyz))/(far+abs(l.w));
}
// All light that arrives at a point in the air, for smoke and dust. As bright as white paint would be in it.
vec3 airLight(vec3 at){
  vec3 sum=keyColor*keyReach(at)*keyOnce(at)*.6+mix(groundColor,skyColor,.6),d;
  for(int i=0;i<${FLOODS};i++){if(i>=floodCount)break;sum+=floodLight(i,at,d)*.35;}
  for(int i=0;i<${POOL};i++){if(i>=poolCount)break;sum+=poolLight(i,at,d)*.6;}
  return sum;
}
#endif
`
