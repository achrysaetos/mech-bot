// Shadow maps of the key light. One follows the action and is drawn for every picture. One holds the
// whole place, is drawn once from what stands still, and serves everything further away.
import {DepthTexture, DoubleSide, FloatType, MeshDepthMaterial, NearestFilter, OrthographicCamera, RedFormat, Box3, Vector3, WebGLRenderTarget} from 'three'
import {world, blank} from './world.js'
import {NEARBY, STILL} from './layers.js'

const only=new MeshDepthMaterial({name:'shadow',colorWrite:false,side:DoubleSide})
const spot=new Vector3(),corner=new Vector3(),unit=new Vector3()
class Map{
  constructor(layer,names){
    this.camera=new OrthographicCamera();this.camera.layers.set(layer)
    this.names=names;this.target=null
  }
  size(n){
    if(this.target?.width===n)return false
    this.free()
    this.target=new WebGLRenderTarget(n,n,{format:RedFormat,magFilter:NearestFilter,minFilter:NearestFilter,depthTexture:new DepthTexture(n,n,FloatType)})
    return true
  }
  free(){
    this.target?.dispose();this.target=null
    const [map,,facts]=this.names
    world[map].value=blank.bright;world[facts].value.w=0
  }
  // `half` metres to each side of the centre, `back` metres towards the light and `front` away from it.
  draw(r,scene,centre,dir,half,back,front){
    const {camera,target}=this,[map,box,facts]=this.names,texel=2*half/target.width
    camera.left=camera.bottom=-half;camera.right=camera.top=half;camera.near=0;camera.far=back+front
    camera.up.set(0,Math.abs(dir.y)>.99?0:1,Math.abs(dir.y)>.99?1:0)
    camera.position.set(0,0,0);camera.lookAt(unit.copy(dir).negate());camera.updateMatrixWorld()
    // Move in whole texels, or the edges of the shadows would crawl when the camera does.
    spot.copy(centre).applyMatrix4(camera.matrixWorldInverse)
    spot.x=Math.round(spot.x/texel)*texel;spot.y=Math.round(spot.y/texel)*texel
    camera.position.copy(spot.applyMatrix4(camera.matrixWorld)).addScaledVector(dir,back)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    world[map].value=blank.bright
    const {overrideMaterial,background}=scene
    scene.overrideMaterial=only;scene.background=null
    r.setRenderTarget(target);r.render(scene,camera)
    scene.overrideMaterial=overrideMaterial;scene.background=background
    world[map].value=target.depthTexture
    world[box].value.makeScale(.5,.5,.5).setPosition(.5,.5,.5).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
    world[facts].value.set(1/target.width,2*half,back+front,1)
  }
}
export class Shadows{
  constructor(r,scene){
    this.r=r;this.scene=scene
    this.near=new Map(NEARBY,['nearShade','nearBox','nearFacts']);this.far=new Map(STILL,['farShade','farBox','farFacts'])
    this.centre=new Vector3(0,6,0);this.span=12;this.stale=true;this.drawn=new Vector3();this.wait=0;this.box=new Box3()
  }
  aim(centre,span){this.centre.set(centre.x,6,centre.z);this.span=span}
  // `still` lists the meshes that never move.
  update(size,still){
    const {r,scene,near,far}=this,dir=world.keyDir.value
    if(!size||world.keyColor.value.getHex()===0&&world.keyColor.value.r+world.keyColor.value.b<=0){near.free();far.free();this.stale=true;return}
    near.size(size)
    const half=1.12**Math.ceil(Math.log(this.span*1.15)/Math.log(1.12))
    near.draw(r,scene,this.centre,dir,half,260,Math.max(60,half*2.2))
    if(!still.length){if(far.target)far.free();return}
    if(far.size(size))this.stale=true
    this.wait--
    if(this.stale){
      const {box}=this;box.makeEmpty()
      for(const o of still)box.expandByObject(o)
    }
    if(this.stale||this.wait<0&&dir.dot(this.drawn)<.99997){
      this.stale=false;this.wait=6;this.drawn.copy(dir)
      const {box}=this,{min,max}=box,middle=box.getCenter(new Vector3())
      let half=0,back=0,front=0
      const side=new Vector3(0,Math.abs(dir.y)>.99?0:1,Math.abs(dir.y)>.99?1:0).cross(dir).normalize(),up=new Vector3().crossVectors(dir,side)
      for(let i=0;i<8;i++){
        corner.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z).sub(middle)
        half=Math.max(half,Math.abs(corner.dot(side)),Math.abs(corner.dot(up)))
        back=Math.max(back,corner.dot(dir));front=Math.max(front,-corner.dot(dir))
      }
      far.draw(r,scene,middle,dir,half+1,back+1,front+1)
    }
  }
}
// How much of the key light reaches a surface. The further the thing that shades it, the softer the edge.
export const shadeGLSL=`
uniform int shadeTaps;
float softShade(sampler2D map,mat4 box,vec4 facts,vec3 at,vec3 n,float turn){
  float texel=facts.y*facts.x;
  vec3 q=(box*vec4(at+n*texel*1.2,1.)).xyz;
  vec3 m=mat3(box)*n;m*=vec3(facts.y*facts.y,facts.y*facts.y,facts.z*facts.z);
  // The surface itself falls away from the light. Without this it would shade itself where the light grazes it.
  vec2 lean=clamp(-m.xy/(abs(m.z)<1e-3?1e-3:m.z),-5.*facts.y/facts.z,5.*facts.y/facts.z);
  float bias=(.012+texel*.35)/facts.z,most=min(28.*facts.x,1.6/facts.y);
  float look=clamp(keySize*18./facts.y,2.5*facts.x,most),sum=0.,count=0.;
  for(int i=0;i<6;i++){
    vec2 o=vogel(i,6,turn)*look;
    float d=texture2D(map,q.xy+o).r;
    if(d<q.z+dot(lean,o)-bias){sum+=d;count++;}
  }
  // Nothing in the way, or shade all around: the edge is far and needs no closer look.
  if(count<.5)return 1.;
  if(count>5.5)return 0.;
  float gap=max(0.,q.z-sum/count)*facts.z,wide=clamp(gap*keySize/facts.y,.8*facts.x,most),light=0.;
  for(int i=0;i<24;i++){
    if(i>=shadeTaps)break;
    vec2 o=vogel(i,shadeTaps,turn)*wide;
    light+=step(q.z+dot(lean,o)-bias,texture2D(map,q.xy+o).r);
  }
  return light/float(shadeTaps);
}
float keyShade(vec3 at,vec3 n){
  float turn=dither(gl_FragCoord.xy+turnBy)*6.2831853,edge=1.,near=1.,far=1.;
  if(nearFacts.w>0.){
    vec3 e=abs((nearBox*vec4(at,1.)).xyz-.5);
    edge=smoothstep(.44,.49,max(e.x,max(e.y,e.z)));
    if(edge<1.)near=softShade(nearShade,nearBox,nearFacts,at,n,turn);
  }
  if(edge>0.&&farFacts.w>0.){
    vec3 e=abs((farBox*vec4(at,1.)).xyz-.5);
    if(max(e.x,max(e.y,e.z))<.499)far=softShade(farShade,farBox,farFacts,at,n,turn);
  }
  return mix(near,far,edge);
}
`
