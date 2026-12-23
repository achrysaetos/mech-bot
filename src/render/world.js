// What every shader may know about the light and about the solids behind it. Spread `world` into the
// uniforms of a material, without cloning it, and put `worldGLSL` in front of its fragment shader.
import {Color, Matrix4, Vector2, Vector3} from 'three'

const v=value=>({value})
export const world={
  keyDir:v(new Vector3(-.314,.843,.436)),keyColor:v(new Color(1,1,1)),      // towards the key light, and its light on white
  skyColor:v(new Color(.2,.23,.28)),groundColor:v(new Color(.06,.06,.065)),
  pixel:v(new Vector2(1,1)),clock:v(0),shutter:v(1/80),                    // one pixel in uv, seconds, seconds
  solids:v(null),surfaces:v(null),                                         // linear depth, and motion with normal
  eyeAt:v(new Vector3()),eyeRay:v(new Matrix4()),
  hazeColor:v(new Color(.0052,.0098,.0168)),hazeSun:v(new Color(0,0,0)),hazeShape:v(new Vector3(.0,40,0)),
  seeing:v(0)                                                              // 1 once `solids` holds this picture
}
export const worldGLSL=`
#ifndef WORLD
#define WORLD
uniform vec3 keyDir,keyColor,skyColor,groundColor,eyeAt,hazeColor,hazeSun,hazeShape;
uniform vec2 pixel;
uniform float clock,shutter,seeing;
uniform highp sampler2D solids,surfaces;
// Metres along the view axis to the solid behind this pixel. uv is gl_FragCoord.xy*pixel.
float solidDepth(vec2 uv){return seeing>0.?texture2D(solids,uv).r:4000.;}
// Its normal in view space.
vec3 solidNormal(vec2 uv){
  vec2 e=texture2D(surfaces,uv).zw;
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  float t=max(-n.z,0.);
  n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);
  return normalize(n);
}
// 0 where air touches a solid, 1 when it is this many metres in front of it.
float soften(float viewDistance,float metres){
  return clamp((solidDepth(gl_FragCoord.xy*pixel)-viewDistance)/metres,0.,1.);
}
// What is left of the light after the air between the eye and a point. hazeShape is the density at the
// floor, the height over which it falls to a third, and the density that stays at any height.
float clearness(vec3 at){
  vec3 d=at-eyeAt;float far=length(d),h=max(hazeShape.y,.1);
  float a=eyeAt.y/h,b=d.y/h,fall=abs(b)<.001?1.:(1.-exp(-b))/b;
  return exp(-far*(hazeShape.x*exp(-max(a,-1.))*fall+hazeShape.z));
}
// The haze itself: skylight from all sides, and the key light, which shines through it towards the eye.
vec3 hazeLight(vec3 toward){
  float c=dot(toward,keyDir);
  return hazeColor+hazeSun*(.25+.75*c*c+1.6*pow(max(c,0.),18.));
}
vec3 hazed(vec3 color,vec3 at){
  float t=clearness(at);
  return color*t+hazeLight(normalize(at-eyeAt))*(1.-t);
}
#endif
`
