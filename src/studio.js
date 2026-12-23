import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {ambientPass,surface} from './surface.js'
import {PLAIN} from './mech/palette.js'

// A floor matte is built from the actual model. The height bands of the silhouette
// get progressively wider penumbrae, while the rubber tread stays in contact.
function floorMatte(model){
  const size=1024, scale=size/32
  function layer(){
    const el=document.createElement('canvas')
    el.width=el.height=size
    return el.getContext('2d')
  }
  const final=layer(),levels=[[.14,.035,.87],[.56,.128,.57],[1.5,.337,.51],[5,.823,.45],[15,1.65,.49]]
  const layers=levels.map(()=>layer())
  model.traverse(node=>{
    if(!node.isMesh)return
    const {index,attributes}=node.geometry
    const p=attributes.position.array,ids=index.array
    for(let k=0;k<ids.length;k+=3){
      const i=ids[k]*3,j=ids[k+1]*3,l=ids[k+2]*3
      let h=(p[i+1]+p[j+1]+p[l+1])/3
      if(h>2&&k%9!==0)continue
      const slab=levels.findIndex(a=>h<=a[0])
      if(slab<0)continue
      const c=layers[slab]
      const x=512+scale*h*.21,y=512-scale*h*.295
      c.beginPath()
      c.moveTo(x+p[i]*scale,y+p[i+2]*scale)
      c.lineTo(x+p[j]*scale,y+p[j+2]*scale)
      c.lineTo(x+p[l]*scale,y+p[l+2]*scale)
      c.closePath();c.fill()
    }
  })
  levels.forEach(([,spread,a],i)=>{
    final.globalAlpha=a;final.filter='blur('+Math.max(.8,spread*scale)+'px)'
    final.drawImage(layers[i].canvas,0,0)
  })
  const map=new T.CanvasTexture(final.canvas)
  const plane=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshBasicMaterial({color:0x010104,map,transparent:true,opacity:.79,depthWrite:false}))
  plane.position.y=-.007;plane.rotation.x=-Math.PI/2
  return plane
}
function setLighting(r,scene){
  const studio=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(r)
  const env=pmrem.fromScene(studio,.057)
  scene.environment=env.texture;scene.environmentIntensity=.475
  studio.dispose();pmrem.dispose()
  function softbox(c,p,intensity,shadow=false){
    const l=new T.DirectionalLight(c,intensity)
    l.position.set(...p);l.target.position.set(0,6.5,0)
    if(shadow){
      l.castShadow=true
      l.shadow.mapSize.setScalar(Math.min(r.capabilities.maxTextureSize,3072))
      Object.assign(l.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:3,far:35})
      l.shadow.camera.updateProjectionMatrix()
      l.shadow.bias=-.000048;l.shadow.normalBias=.0075;l.shadow.radius=3.6
    }
    scene.add(l,l.target)
    return l
  }
  const key=softbox(0xfff2e5,[-6.3,18.2,10],2.06,true)
  softbox(0xc5e0ff,[6.2,12.5,-8],2.63)
  softbox(0xf9e0d2,[-6,8.5,-9],.91)
  scene.add(new T.HemisphereLight(0xf2f4ff,0xe8d6cd,.48))
  const lamp=new T.PointLight(0xff0923,0,.76,2)
  scene.add(lamp)
  r.toneMapping=T.ACESFilmicToneMapping
  r.toneMappingExposure=.962
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
  r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
  return {key,lamp}
}

const vertexShader=`
varying vec2 vUv;
void main(){
  vUv=uv;gl_Position=vec4(position.xy,0.,1.);
}`
const extraction=`
varying vec2 vUv;
uniform sampler2D radiance;
void main(){
  vec3 s=texture2D(radiance,vUv).rgb;
  // Lights are the bright and strongly coloured pixels: one or two channels far above the rest.
  float one=max(s.r-1.45*s.g,max(s.g-1.45*max(s.r,s.b),s.b-1.45*max(s.r,s.g)));
  float two=max(min(s.g,s.b)-1.45*s.r,max(min(s.r,s.b)-1.45*s.g,min(s.r,s.g)-1.45*s.b));
  float m=smoothstep(.5,1.52,max(one,two));
  gl_FragColor=vec4(s*m,1.);
}`
const composite=`
varying vec2 vUv;
uniform sampler2D radiance,glare;
uniform float theme,amount,aspect;
uniform bool linearPreview,cutout;
void main(){
  vec4 src=texture2D(radiance,vUv);
  src.a=clamp(src.a,0.,1.);
  vec3 rays=vec3(0.);
  if(amount>0.){
    rays=textureLod(glare,vUv,1.).rgb*.28+textureLod(glare,vUv,2.).rgb*.28
        +textureLod(glare,vUv,3.).rgb*.32+textureLod(glare,vUv,4.).rgb*.23;
  }
  vec3 body=src.rgb/max(.0001,src.a);
  gl_FragColor=vec4(body+rays*amount,1.);
  if(!linearPreview){
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
  vec2 q=(vUv-vec2(.49,.485))*vec2(min(aspect,1.6),.966);
  float pool=exp(-3.4*dot(q,q));
  float floorWash=exp(-19.*(vUv.y-.28)*(vUv.y-.28));
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  vec3 dark=vec3(.052,.063,.08)+pool*vec3(.19,.21,.232)+floorWash*vec3(.057,.059,.062);
  vec3 light=vec3(.743,.758,.766)+pool*vec3(.173,.16,.139)+floorWash*.046;
  vec3 base=mix(dark,light,theme)+noise*.0058;
  vec3 result=mix(base+rays*amount,gl_FragColor.rgb,src.a);
  gl_FragColor=cutout?vec4(gl_FragColor.rgb,src.a):vec4(result,1.);
}`

export function studio(r,scene,seed){
  const occ=ambientPass(r,seed)
  const modes={
    clay:surface(new T.MeshStandardMaterial({color:0xaeaca8,roughness:.681}),occ.uniforms,false),
    wire:new T.MeshBasicMaterial({color:0xbed5e0,wireframe:true}),
    normal:new T.MeshNormalMaterial()
  }
  const {key,lamp}=setLighting(r,scene)
  let driving=false,matte=null
  // Give a mech view the shared wear, ambient occlusion and shading modes.
  function adopt(view){
    for(const m of view.materials)surface(m,occ.uniforms,!PLAIN.includes(m.name))
  }
  // The inspection stage: a painted floor shadow and the light in the mech's eye.
  function stage(view){
    if(matte){scene.remove(matte);matte.material.map.dispose();matte.material.dispose();matte.geometry.dispose()}
    matte=floorMatte(view.model);scene.add(matte)
    lamp.intensity=view.mech.lamp?.power??0
    if(view.mech.lamp){lamp.position.set(...view.mech.lamp.at);lamp.color.set(view.mech.lamp.color)}
  }
  // Fit the sharp shadow box around a point on the floor. Wider boxes give softer shadows.
  const aim=new T.Vector3(),from=new T.Vector3()
  function shadow(centre,span,reach=42){
    Object.assign(key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.3,far:reach})
    key.shadow.camera.updateProjectionMatrix()
    aim.set(centre.x,6.5,centre.z)
    key.position.copy(from.set(-5.4,14.5,7.5).setLength(reach*.42)).add(aim)
    key.target.position.copy(aim)
    r.shadowMap.needsUpdate=true
  }
  function pilot(active){
    driving=active
    const span=active?11.5:8
    Object.assign(key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:active?.3:3,far:active?42:35})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.radius=active?4.5:3.6
    key.position.set(active?-5.4:-6.3,active?21:18.2,active?7.5:10)
    key.target.position.set(0,6.5,0)
    lamp.visible=!active
    r.shadowMap.needsUpdate=true
  }
  const hasHDR=r.extensions.has('EXT_color_buffer_float')
  const type=hasHDR?T.HalfFloatType:T.UnsignedByteType
  const color=new T.WebGLRenderTarget(1,1,{type,samples:Math.min(r.capabilities.maxSamples,4)})
  const glow=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
  const uniforms={radiance:{value:color.texture},glare:{value:glow.texture},aspect:{value:1},amount:{value:0},theme:{value:0},linearPreview:{value:false},cutout:{value:false}}
  const fullscreen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const post=frag=>new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:frag,depthTest:false,depthWrite:false}))
  const bright=post(extraction),finish=post(composite)
  const settings={mode:'final',light:false,bloom:.32,occlusion:1,shadow:true}
  let shadowOn=true
  // `deck` is scenery that must not darken the ambient occlusion of the mechs.
  function draw(camera,deck=null){
    const {mode,light,bloom,occlusion,shadow}=settings
    const W=r.domElement.width,H=r.domElement.height
    const channel={ao:1,roughness:2,paint:3,albedo:4,emission:5}[mode]||0
    if(shadowOn!==shadow){r.shadowMap.enabled=shadow;shadowOn=shadow;r.shadowMap.needsUpdate=shadow}
    occ.uniforms.channel.value=channel
    scene.overrideMaterial=modes[mode]||null
    if(matte)matte.visible=false
    if(deck){deck.visible=false;r.shadowMap.needsUpdate=true}
    const ao=mode==='base'||mode==='wire'||mode==='normal'||channel>1?0:occlusion
    occ.prepare(scene,camera,W,H,ao)
    if(deck)deck.visible=true
    const raw=mode==='base'
    uniforms.cutout.value=!!settings.cutout
    if(matte)matte.visible=!driving&&!settings.cutout&&!channel&&!modes[mode]&&!raw
    color.setSize(W,H);r.setRenderTarget(color)
    r.render(scene,camera)
    const geometry={...r.info.render}
    uniforms.theme.value=light?1:0;uniforms.aspect.value=W/H
    uniforms.amount.value=mode==='final'?bloom:0
    uniforms.linearPreview.value=!!channel||mode==='pregrade'||mode==='normal'||mode==='wire'
    if(uniforms.amount.value>0){
      glow.setSize(Math.ceil(W/2),Math.ceil(H/2));r.setRenderTarget(glow);r.render(bright,fullscreen)
    }
    r.setRenderTarget(null);r.render(finish,fullscreen)
    return geometry
  }
  // The names that the other parts of the game build against. The passes behind them follow.
  const quality={scale:1,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.5,shadowSize:2048,motionBlur:true,depthOfField:false,bloomLevels:6,detail:1}
  // A light that dies away after `life` seconds, and one that lasts for this picture only.
  function flash(at,color,power,life){}
  function glow(at,color,power,radius){}
  // Take the light of a place from now on: place.light and place.weather, read again for every picture.
  function light(place,weather){}
  // Something that stood still has moved. Draws its shadow and its reflection again.
  function stale(){}
  return {settings,quality,draw,pilot,adopt,stage,shadow,flash,glow,light,stale}
}
