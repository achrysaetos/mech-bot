// Scenery between the eye and the player's own mech dissolves, so that a pillar never hides the
// fight. Spread `peep` into the uniforms of a material that draws scenery, put `peepGLSL` in front
// of its fragment shader and call `peepAt(world)` first thing in main, with the world position. The prepass
// leaves the same pixels open for a material with `userData.peeps`.
import {Vector3, Vector4} from 'three'

export const peep={peepEye:{value:new Vector4(0,0,0,0)},peepMech:{value:new Vector4(0,0,0,1)},peepLook:{value:new Vector3(0,0,1)}}   // w: strength, and radius in metres
export const peepGLSL=`
#ifndef PEEP_TURN
#define PEEP_TURN 0.
#endif
uniform vec4 peepEye,peepMech;uniform vec3 peepLook;
void peepAt(vec3 at){
  if(peepEye.w<=0.)return;
  vec3 way=peepMech.xyz-peepEye.xyz,p=at-peepEye.xyz;
  float far=dot(way,peepLook),deep=dot(p,peepLook);
  if(deep>far-1.5)return;
  // A cone round the mech and one round the crosshair.
  float k=mix(.45,1.,clamp(deep/far,0.,1.)),open=peepMech.w*k;
  vec3 a=p-way*(deep/far),b=p-peepLook*deep;
  float gone=peepEye.w*(1.-smoothstep(open*.8,open*1.15,min(length(a),length(b)*1.3)));
  if(gone>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+PEEP_TURN,vec2(.06711056,.00583715))))*.98+.01)discard;
}
`
