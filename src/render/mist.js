// Smoke, dust and gas at half size. They have no fine edges, so a quarter of the pixels is enough, and a
// blast may stack many of them. The solids hide them by depth, and their edges are kept when it is laid over.
import {AlwaysDepth, CustomBlending, DepthTexture, HalfFloatType, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, RGBAFormat, UnsignedIntType, Vector2, WebGLRenderTarget} from 'three'
import {MIST} from './layers.js'
import {Pass} from './screen.js'
import {world, worldGLSL} from './world.js'

const DEPTH=`
uniform vec2 fold;
out vec4 o;
void main(){
  // The depth that the camera itself would write there.
  float z=solidDepth(st);
  gl_FragDepth=clamp(.5+.5*(fold.y/z-fold.x),0.,1.);
  o=vec4(0.);
}`
const LAY=`
uniform sampler2D mist;uniform vec2 size;
out vec4 o;
void main(){
  float z=solidDepth(st);
  vec2 q=st*size-.5,f=fract(q);ivec2 i=ivec2(floor(q)),most=ivec2(size)-1;
  vec4 sum=vec4(0.);float all=0.;
  for(int k=0;k<4;k++){
    ivec2 c=ivec2(k&1,k>>1),t=clamp(i+c,ivec2(0),most);
    float d=solidDepth((vec2(t)+.5)/size),w=(c.x==0?1.-f.x:f.x)*(c.y==0?1.-f.y:f.y)/(.03+abs(d-z)/z)+1e-5;
    sum+=texelFetch(mist,t,0)*w;all+=w;
  }
  o=sum/all;
  if(o.a+o.r+o.g+o.b<.0005)discard;
}`
export class Mist{
  constructor(){
    const u=this.uniforms={...world,mist:{value:null},size:{value:new Vector2()},fold:{value:new Vector2()}}
    this.depth=new Pass('mist depth',u,worldGLSL+DEPTH,{depthTest:true,depthWrite:true,depthFunc:AlwaysDepth})
    this.lay=new Pass('mist',u,worldGLSL+LAY,{transparent:true,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor})
  }
  run(r,scene,camera,target){
    const w=Math.ceil(target.width/2),h=Math.ceil(target.height/2),{uniforms:u}=this,{autoClear}=r,{elements:p}=camera.projectionMatrix,{pixel}=world
    if(this.a?.width!==w||this.a.height!==h){
      this.free()
      this.a=new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RGBAFormat,magFilter:NearestFilter,minFilter:NearestFilter,depthTexture:new DepthTexture(w,h,UnsignedIntType)})
    }
    u.size.value.set(w,h);u.fold.value.set(p[10],p[14]);u.mist.value=this.a.texture
    this.depth.run(r,this.a)
    pixel.value.set(1/w,1/h);camera.layers.set(MIST)
    r.autoClear=false;r.setRenderTarget(this.a);r.render(scene,camera);r.autoClear=autoClear
    pixel.value.set(1/target.width,1/target.height)
    this.lay.run(r,target)
  }
  free(){this.a?.depthTexture.dispose();this.a?.dispose();this.a=null}
}
