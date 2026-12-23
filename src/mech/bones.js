// Every corner of a mech hangs on one bone, so one matrix moves it. three.js reads and blends four of them for every
// corner in every pass, and on an M1 that took a fifth of the time that the mechs need.
import {ShaderChunk} from 'three'

const move=v=>`(bindMatrixInverse*(boneMatX*(bindMatrix*${v}))).xyz`
ShaderChunk.skinbase_vertex=`
#ifdef USE_SKINNING
  mat4 boneMatX=getBoneMatrix(skinIndex.x);
#endif`
ShaderChunk.skinnormal_vertex=`
#ifdef USE_SKINNING
  objectNormal=${move('vec4(objectNormal,0.)')};
  #ifdef USE_TANGENT
    objectTangent=${move('vec4(objectTangent,0.)')};
  #endif
#endif`
ShaderChunk.skinning_vertex=`
#ifdef USE_SKINNING
  transformed=${move('vec4(transformed,1.)')};
#endif`
