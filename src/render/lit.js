// Wrap a MeshStandardMaterial once, after its own onBeforeCompile is set. It then takes the shadows, the
// occlusion, the reflections and the lights of the pipeline. Objects that enter the scene without this
// are wrapped when they are first drawn.
import {Matrix4, Vector2, Vector3} from 'three'
import {noiseGLSL} from './screen.js'
import {shadeGLSL} from './shadows.js'
import {world, worldGLSL, blank, FLOODS, POOL} from './world.js'

export const rig={
  ...world,corners:{value:blank.white},cornerSize:{value:new Vector2(0,0)},shadeTaps:{value:10},channel:{value:0},
  probeAt:{value:new Vector3(0,9,0)},room:{value:0},indirect:{value:1},mirrored:{value:blank.black},wasView:{value:new Matrix4()}
}
const head=`
${noiseGLSL}
${worldGLSL}
${shadeGLSL}
uniform sampler2D corners;uniform vec2 cornerSize;uniform int channel;
uniform vec3 probeAt;uniform float room,indirect;
// Occlusion and contact shadow at this pixel. They come at half size, so only neighbours at the same depth count.
vec2 cornersFound=vec2(-1.);
vec2 cornersAt(float z){
  if(cornerSize.x<1.)return vec2(1.);
  if(cornersFound.x>=0.)return cornersFound;
  vec2 q=gl_FragCoord.xy*pixel*cornerSize-.5,f=fract(q);ivec2 i=ivec2(floor(q)),most=ivec2(cornerSize)-1;
  vec2 sum=vec2(0.);float all=0.;
  for(int k=0;k<4;k++){
    ivec2 c=ivec2(k&1,k>>1);
    vec4 s=texelFetch(corners,clamp(i+c,ivec2(0),most),0);
    float w=((c.x==0?1.-f.x:f.x)*(c.y==0?1.-f.y:f.y)+.002)/(.004+abs(s.z-z)/z);
    sum+=s.xy*w;all+=w;
  }
  return cornersFound=sum/all;
}
// The surroundings were photographed from one point. Seen from elsewhere, the walls around stand at another angle.
vec3 roomward(vec3 at,vec3 d){
  if(room<=0.)return d;
  float a=dot(d.xz,d.xz),b=dot(at.xz,d.xz),c=dot(at.xz,at.xz)-room*room;
  float t=a>1e-4&&c<0.?(-b+sqrt(max(b*b-a*c,0.)))/a:1e4;
  if(d.y<-1e-3)t=min(t,max(at.y,.05)/-d.y);
  return normalize(at+d*min(t,2e3)-probeAt);
}
// One of many lamps: a cheaper highlight than the key light gets, close to it for all but the smoothest steel.
void lamp(vec3 c,vec3 way,vec3 n,vec3 toEye,float a,inout vec3 color,inout vec3 shine){
  c*=min(1.,dot(n,way));color+=c;
  vec3 h=normalize(way+toEye);
  float nh=clamp(dot(n,h),0.,1.),lh=clamp(dot(way,h),0.,1.),a2=a*a,d=nh*nh*(a2-1.)+1.00001;
  shine+=c*min(a2/(d*d*max(.1,lh*lh)*(a*4.+2.)),400.);
}
vec3 manyBounces(float open,vec3 tone){
  vec3 a=2.0404*tone-.3324,b=-4.7951*tone+.6417,c=2.7552*tone+.6903;
  return max(vec3(open),((open*a+b)*open+c)*open);
}
`
const wet=`
  #ifndef LIT_WET
  if(wetness>0.){
    // Rain darkens what it soaks into and leaves a film of water on what faces the sky.
    float up=(vec4(normal,0.)*viewMatrix).y,soak=wetness*smoothstep(-.4,.5,up);
    diffuseColor.rgb*=1.-.42*soak*(1.-metalnessFactor);
    roughnessFactor=mix(roughnessFactor,max(.07,roughnessFactor*.42),soak*smoothstep(-.1,.7,up)*.85+soak*.1);
  }
  #endif
`
const light=`
  vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
  vec3 spotAt=eyeAt+(vec4(-vViewPosition,0.)*viewMatrix).xyz,faceN=(vec4(normal,0.)*viewMatrix).xyz;
  vec2 corner=cornersAt(vViewPosition.z);
  #ifdef STANDARD
    material.dfg=texture2D(dfgLUT,vec2(material.roughness,saturate(dot(geometryNormal,geometryViewDir)))).rg;
    material.multiScatteringCompensation=1.+material.specularColorBlended*(1./(material.dfg.x+material.dfg.y)-1.);
  #endif
  IncidentLight directLight;
  directLight.visible=true;
  float keyFace=dot(faceN,keyDir),keyLit=0.;
  #ifdef LIT_NORMAL
    keyFace=min(keyFace,dot(LIT_NORMAL,keyDir)*8.);
  #endif
  if(keyFace>0.){
    keyLit=keyReach(spotAt);
    if(keyLit>0.)keyLit*=min(keyShade(spotAt,faceN),corner.y);
    if(keyLit>0.){
      directLight.direction=normalize((viewMatrix*vec4(keyDir,0.)).xyz);directLight.color=keyColor*keyLit*PI;
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    }
  }
  float shut=mix(1.,corner.x,.75);
  vec3 toEye=(vec4(geometryViewDir,0.)*viewMatrix).xyz,lampColor=vec3(0.),lampShine=vec3(0.);
  #ifdef STANDARD
    float gloss=material.roughness*material.roughness;
  #else
    float gloss=1.;
  #endif
  for(int i=0;i<${FLOODS};i++){
    if(i>=floodCount)break;
    vec4 beam=floodDir[i];
    vec3 way=floodAt[i].xyz-spotAt;
    float along=-dot(way,beam.xyz),face=dot(way,faceN),far=dot(way,way);
    // Most points lie outside most beams, so that comes first.
    if(face<=0.||along<=0.||along*along<=beam.w*beam.w*far)continue;
    lamp(floodColor[i]*smoothstep(beam.w,mix(beam.w,1.,.7),along*inversesqrt(far))/(far+abs(floodAt[i].w)),way*inversesqrt(far),faceN,toEye,gloss,lampColor,lampShine);
  }
  // One box holds the reach of all of them, and most of the picture lies outside.
  if(all(lessThan(abs(spotAt-poolMiddle),poolSize)))for(int i=0;i<${POOL};i++){
    if(i>=poolCount)break;
    vec4 l=poolAt[i];vec3 way=l.xyz-spotAt;
    float face=dot(way,faceN),far=dot(way,way),edge=far/(l.w*l.w);
    if(face<=0.||edge>=1.)continue;
    edge=1.-edge*edge;
    lamp(poolColor[i]*edge*edge/max(far,.25),way*inversesqrt(max(far,1e-4)),faceN,toEye,gloss,lampColor,lampShine);
  }
  #ifdef LIT_KICK
    // What a film crew does for its hero: a light from behind and above, a little to one side, wherever the camera goes.
    vec3 off=normalize(vec3(-toEye.x+toEye.z*.45,.7,-toEye.z-toEye.x*.45));
    if(dot(off,faceN)>0.)lamp(kick*corner.x,off,faceN,toEye,gloss,lampColor,lampShine);
  #endif
  #ifdef STANDARD
    reflectedLight.directDiffuse+=lampColor*shut*material.diffuseContribution;
    reflectedLight.directSpecular+=lampShine*shut*material.specularColorBlended;
  #else
    reflectedLight.directDiffuse+=lampColor*shut*diffuseColor.rgb;
  #endif
  #if defined(RE_IndirectDiffuse)
    vec3 iblIrradiance=vec3(0.),irradiance=vec3(0.);
  #endif
  #if defined(RE_IndirectSpecular)
    vec3 radiance=vec3(0.),clearcoatRadiance=vec3(0.);
  #endif
`
const around=`
  #if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_PMREM)&&defined(STANDARD)
    iblIrradiance+=PI*textureLod(envMap,faceN,ENVMAP_MAX_LOD).rgb*envMapIntensity;
    vec3 bounce=reflect(-geometryViewDir,geometryNormal);
    bounce=normalize(mix(bounce,geometryNormal,pow4(material.roughness)));
    bounce=(vec4(bounce,0.)*viewMatrix).xyz;
    radiance+=textureLod(envMap,roomward(spotAt,bounce),roughnessToMip(material.roughness)).rgb*envMapIntensity;
    #ifdef LIT_MIRROR
      LIT_MIRROR
    #endif
  #else
    irradiance+=PI*mix(groundColor,skyColor,.5+.5*faceN.y);
  #endif
`
const corners=`
  reflectedLight.indirectDiffuse*=manyBounces(corner.x,diffuseColor.rgb)*indirect;
  #ifdef STANDARD
    reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),corner.x,material.roughness)*indirect;
  #endif
`
const show=`
  if(channel>0){
    if(channel==1)outgoingLight=vec3(corner.x);
    #ifdef STANDARD
      if(channel==2)outgoingLight=vec3(roughnessFactor);
    #endif
    if(channel==3)outgoingLight=vec3(keyLit);
    if(channel==4)outgoingLight=diffuseColor.rgb;
    if(channel==5)outgoingLight=totalEmissiveRadiance;
  }
  #include <opaque_fragment>
`
const standsFor={
  '#include <lights_physical_fragment>':wet+'#include <lights_physical_fragment>',
  '#include <lights_fragment_begin>':light,'#include <lights_fragment_maps>':around,'#include <aomap_fragment>':corners,
  '#include <opaque_fragment>':show,'#include <fog_fragment>':''
}
export function lit(material){
  if(material.userData.lit)return material
  const {onBeforeCompile:own}=material,key=Object.hasOwn(material,'customProgramCacheKey')?material.customProgramCacheKey.bind(material):()=>own.toString()
  material.userData.lit=true;material.fog=false
  material.onBeforeCompile=function(shader,r){
    own.call(this,shader,r)
    Object.assign(shader.uniforms,rig)
    for(const [from,to] of Object.entries(standsFor))shader.fragmentShader=shader.fragmentShader.replace(from,()=>to)
    shader.fragmentShader=head+shader.fragmentShader
  }
  material.customProgramCacheKey=()=>'lit '+key()
  material.needsUpdate=true
  return material
}
