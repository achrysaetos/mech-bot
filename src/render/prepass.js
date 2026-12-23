// The solids once without light: how far away they are, which way they face, and how far they have
// moved across the picture since the last one.
import {DepthTexture, FloatType, GLSL3, HalfFloatType, Matrix4, NearestFilter, RedFormat, RGBAFormat, ShaderMaterial, UnsignedIntType, WebGLRenderTarget} from 'three'
import {world} from './world.js'
import {SOLID} from './layers.js'
import {peep, peepGLSL} from './peep.js'

export class Prepass{
  constructor(){
    this.now=new Matrix4();this.was=new Matrix4()
    this.uniforms={wasWorld:{value:new Matrix4()},nowView:{value:this.now},wasView:{value:this.was},wasBones:{value:null},quick:{value:0},...peep,peeps:{value:0},turnBy:world.turnBy}
    this.material=new ShaderMaterial({name:'prepass',glslVersion:GLSL3,uniforms:this.uniforms,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2,
      vertexShader:`
#include <common>
#include <skinning_pars_vertex>
uniform mat4 wasWorld,nowView,wasView;
uniform highp sampler2D wasBones;
out highp vec4 nowAt,wasAt;out vec3 side;out highp float away;out highp vec3 place;
#ifdef USE_SKINNING
mat4 wasBone(float i){
  int size=textureSize(wasBones,0).x,j=int(i)*4,x=j%size,y=j/size;
  return mat4(texelFetch(wasBones,ivec2(x,y),0),texelFetch(wasBones,ivec2(x+1,y),0),texelFetch(wasBones,ivec2(x+2,y),0),texelFetch(wasBones,ivec2(x+3,y),0));
}
#endif
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  side=transformedNormal;away=-mvPosition.z;
  vec4 now=vec4(transformed,1.),was=vec4(position,1.);
  #ifdef USE_INSTANCING
    now=instanceMatrix*now;was=instanceMatrix*was;
  #endif
  now=modelMatrix*now;place=now.xyz;
  #ifdef USE_SKINNING
    vec4 rest=bindMatrix*was;
    was=wasBone(skinIndex.x)*rest*skinWeight.x+wasBone(skinIndex.y)*rest*skinWeight.y+wasBone(skinIndex.z)*rest*skinWeight.z+wasBone(skinIndex.w)*rest*skinWeight.w;
  #else
    was=wasWorld*was;
  #endif
  nowAt=nowView*now;wasAt=wasView*was;
}`,
      fragmentShader:`
layout(location=0) out highp vec4 surface;
layout(location=1) out highp vec4 depth;
uniform float quick;
in highp vec4 nowAt,wasAt;in vec3 side;in highp float away;in highp vec3 place;uniform float peeps,turnBy;
#define PEEP_TURN turnBy
`+peepGLSL+`
void main(){
  if(peeps>.5)peepAt(place);
  vec3 n=normalize(side);n/=abs(n.x)+abs(n.y)+abs(n.z);
  if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
  surface=vec4(quick>.5||wasAt.w<=0.?vec2(99.):(nowAt.xy/nowAt.w-wasAt.xy/wasAt.w)*.5,n.xy);
  depth=vec4(away,0.,0.,1.);
}`})
    this.target=null
  }
  tell(o){
    const {uniforms:u,material}=this
    u.wasWorld.value.copy(o.userData.was&&!o.userData.still?o.userData.was:o.matrixWorld)
    u.wasBones.value=o.isSkinnedMesh?o.skeleton.was:null
    u.quick.value=o.userData.quick?1:0;u.peeps.value=o.material.userData?.peeps?1:0
    material.uniformsNeedUpdate=true
  }
  size(w,h){
    if(this.target?.width===w&&this.target.height===h)return
    this.free()
    this.depth=new DepthTexture(w,h,UnsignedIntType)
    const near={magFilter:NearestFilter,minFilter:NearestFilter,format:RGBAFormat,type:HalfFloatType}
    const make=()=>{
      const t=new WebGLRenderTarget(w,h,{...near,count:2,depthTexture:this.depth})
      t.textures[1].format=RedFormat;t.textures[1].type=FloatType
      return t
    }
    this.target=make();this.older=make()
  }
  // The surfaces and solids of the picture before this one.
  get before(){return this.older.textures}
  run(r,scene,camera){
    const {overrideMaterial,background}=scene,{mask}=camera.layers,{autoClear}=r,gl=r.getContext();
    [this.target,this.older]=[this.older,this.target]
    scene.overrideMaterial=this.material;scene.background=null
    camera.layers.set(SOLID)
    r.setRenderTarget(this.target);r.clear()
    gl.clearBufferfv(gl.COLOR,0,[99,99,0,0]);gl.clearBufferfv(gl.COLOR,1,[4000,0,0,1])
    r.autoClear=false;r.render(scene,camera);r.autoClear=autoClear
    camera.layers.mask=mask;scene.overrideMaterial=overrideMaterial;scene.background=background
    world.surfaces.value=this.target.textures[0];world.solids.value=this.target.textures[1]
  }
  free(){this.target?.dispose();this.older?.dispose();this.depth?.dispose();this.target=this.older=null}
}
