// Scenery between the eye and the player's own mech dissolves, so that a pillar never hides the
// fight. From the high view the enemy under the crosshair shows through too: `peepFoe`, and whatever stands
// tall in front of the mech is open above PEEP_LOW metres: `peepCut`, 0 to 1. Spread `peep` into the uniforms of a material that draws scenery, put `peepGLSL` in front
// of its fragment shader and call `peepAt(world)` first thing in main, with the world position. The prepass
// leaves the same pixels open for a material with `userData.peeps`.
import {Vector3, Vector4} from 'three'

export const peep={peepEye:{value:new Vector4(0,0,0,0)},peepMech:{value:new Vector4(0,0,0,1)},peepFoe:{value:new Vector4(0,0,0,0)},peepLook:{value:new Vector3(0,0,1)},peepCut:{value:0}}   // w: strength, and radius in metres
export const peepGLSL=`
#define PEEP_LOW 5.5
#ifndef PEEP_TURN
#define PEEP_TURN 0.
#endif
uniform vec4 peepEye,peepMech,peepFoe;uniform vec3 peepLook;uniform float peepCut;
void peepAt(vec3 at){
  if(peepEye.w<=0.)return;
  vec3 way=peepMech.xyz-peepEye.xyz,p=at-peepEye.xyz;
  float far=dot(way,peepLook),deep=dot(p,peepLook);
  float gone=0.;
  // A cone round the mech and one round the crosshair.
  if(deep<far-1.5){
    float open=peepMech.w*mix(.45,1.,clamp(deep/far,0.,1.));
    vec3 a=p-way*(deep/far),b=p-peepLook*deep;
    gone=1.-smoothstep(open*.8,open*1.15,min(length(a),length(b)*1.3));
  }
  if(peepFoe.w>0.){
    vec3 to=peepFoe.xyz-peepEye.xyz;
    float d=length(to),u=dot(p,to)/d,open=peepFoe.w*mix(.45,1.,clamp(u/d,0.,1.));
    if(u<d-2.5)gone=max(gone,1.-smoothstep(open*.8,open*1.15,length(p-to*(u/d))));
  }
  if(peepCut>0.&&at.y>PEEP_LOW&&(length(at.xz)<122.||max(at.z,abs(at.x))>.98*length(at.xz))){
    float to=length(way.xz),ahead=dot(p.xz,way.xz)/to;
    gone=max(gone,peepCut*smoothstep(PEEP_LOW,PEEP_LOW+1.5,at.y)*smoothstep(3.,6.,to-ahead));
  }
  gone*=peepEye.w;
  if(gone>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+PEEP_TURN,vec2(.06711056,.00583715))))*.98+.01)discard;
}
`
