import * as T from 'three'
import {GLOW} from './mech/palette.js'
import {controls as aging, vertexGLSL, fillGLSL, wornGLSL} from './mech/worn.js'
import {vertexGLSL as scarVertex, fillGLSL as scarFill, scarsGLSL} from './damage/scars.js'

// One periodic field: overspray at three scales, fine abrasions and occasional scoring.
// Projection uses the original vertex frame, so it survives inspection and turntable motion.
export function coating(seed=7007){
  let rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const size=512,px=new Uint8Array(size*size*4), tone=new Float32Array(size*size)
  for(let n of [8,32,128]){
    const knots=Float32Array.from({length:n*n},()=>rnd()-.5)
    const read=(x,y)=>knots[(y%n)*n+x%n]
    for(let i=0;i<tone.length;i++){
      const u=(i%size)*n/size,v=Math.floor(i/size)*n/size,x=Math.floor(u),y=Math.floor(v),t=u-x,s=v-y
      tone[i]+=(read(x,y)*(1-t)+read(x+1,y)*t)*(1-s)+(read(x,y+1)*(1-t)+read(x+1,y+1)*t)*s
    }
  }
  for(let i=0;i<tone.length;i++){
    px[i*4]=T.MathUtils.clamp((tone[i]*.31+.5+(rnd()-.5)*.31)*255,0,255)
    px[i*4+1]=rnd()*255;px[i*4+2]=rnd()*255;px[i*4+3]=0
  }
  for(let i=0;i<720;i++){
    let x=rnd()*size,y=rnd()*size,a=rnd()*Math.PI,l=1+rnd()**5*27
    for(let j=0;j<l;j++){
      const idx=((y&511)*512+(x&511))*4
      px[idx+3]=Math.floor(26+rnd()*185)
      x+=Math.cos(a);y+=Math.sin(a)
    }
  }
  const t=new T.DataTexture(px,size,size);t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}

const header=`
uniform sampler2D surveyZ;
uniform sampler2D enamel;
uniform vec2 raster;
uniform vec2 planes;
uniform float focal;
uniform vec2 guard;
uniform int channel;
uniform float indirectAmount;
uniform float rangeAO;
varying vec3 vehicleP;
varying vec3 vehicleN;
vec4 coatField(vec3 p,vec3 n){
  vec3 w=pow(abs(n),vec3(6.));
  w/=max(dot(w,vec3(1.)),.001);
  return texture2D(enamel,p.zy)*w.x + texture2D(enamel,p.xz)*w.y + texture2D(enamel,p.xy)*w.z;
}
// Project a horizon search in metres, fading samples at depth breaks instead of
// letting the edge of a foreground panel draw a halo on a distant surface.
float contact(vec3 p, vec3 n){
  vec2 uv=gl_FragCoord.xy/raster;
  float sizeM=-p.z/focal;
  float radius=min(rangeAO/sizeM,raster.y*.154);
  float sum=0.;
  float turn=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  float angle=turn*.6981317;
  vec2 dir=vec2(cos(angle),sin(angle));
  for(int k=0;k<9;k++){
    float horizon=0.;
    for(int j=0;j<6;j++){
      float b=(float(j)+.37+.43*fract(turn+float(k)*.618034))/6.;
      vec2 stepPix=dir*(1.12+b*b*radius);
      vec2 q=(uv+stepPix/raster-.5)*guard+.5;
      float d=texture2D(surveyZ,q).r;
      float z=planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
      vec3 v=vec3(p.xy*(z/-p.z-1.)+stepPix*z/focal,-z-p.z);
      float r2=dot(v,v)+1e-7;
      float h=(dot(n,v)-max(.0009,sizeM*.22))*inversesqrt(r2);
      float w=1.-smoothstep(.09,1.25,r2/(rangeAO*rangeAO));
      horizon=max(horizon,w*max(0.,h-.032));
    }
    sum+=horizon;
    dir=mat2(.76604444,.64278761,-.64278761,.76604444)*dir;
  }
  return max(.065,pow(max(1.-sum/9.,.0),2.42));
}
`
// Materials of the fight version carry metalness, roughness, glow and paint per vertex, and read
// scorch marks and hit flashes for each part from a small texture.
const perPart={
  vertex:`
attribute vec4 finish;
attribute vec3 glow;
uniform sampler2D wear;
varying vec4 partFinish;
varying vec3 partGlow;
varying vec2 partWear;
varying mat3 restTurn;
`+scarVertex,
  fill:`
      partFinish=finish;partGlow=glow*finish.z*${GLOW.toFixed(1)};
      partWear=texelFetch(wear,ivec2(int(skinIndex.x),0),0).xy;
      restTurn=mat3(modelViewMatrix)*mat3(bindMatrixInverse)*mat3(getBoneMatrix(skinIndex.x))*mat3(bindMatrix);
`+scarFill,
  fragment:`
varying vec4 partFinish;
varying vec3 partGlow;
varying vec2 partWear;
varying mat3 restTurn;
#define enamelAmount partFinish.w
`+scarsGLSL
}
export function surface(mat,controls,paint=true){
  const {wear,weather:old}=mat.userData
  const u={...controls,...(wear?{wear:{value:wear},...mat.userData.scars}:{enamelAmount:{value:paint?1:0}}),...old&&aging(old)}
  mat.customProgramCacheKey=()=>(wear?'fight':'full')+(old?' worn':'')
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec3 vehicleP; varying vec3 vehicleN;\n'+(wear?perPart.vertex:'')+(old?vertexGLSL:'')+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vehicleP = position;
      vehicleN = normal;
    `+(wear?perPart.fill:'')+(old?fillGLSL:''))
    s.fragmentShader=(wear?perPart.fragment:'uniform float enamelAmount;\n')+header+(old?wornGLSL:'')+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      `+(wear?'roughnessFactor*=partFinish.y;':'')+`
      vec4 paint = coatField(vehicleP*.88,normalize(vehicleN));
      float aged=(paint.r-.5)*enamelAmount;
      float scrape=paint.a*enamelAmount;
      diffuseColor.rgb *= 1.+aged*.35+scrape*.64;
      roughnessFactor=clamp(roughnessFactor+aged*.39-scrape*.26,.12,.89);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 grain = vec3(paint.yz-.5,paint.g*.5-paint.b*.5);
      normal = normalize(normal + mat3(viewMatrix)*grain*.125*enamelAmount);
      float cavity = indirectAmount>0. ? contact(-vViewPosition,normalize(normal)) : 1.;
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      `+(wear?'metalnessFactor*=partFinish.x;':'')+`
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      `+(wear?'totalEmissiveRadiance=partGlow*(1.-partWear.x)+vec3(2.6,1.5,.7)*partWear.y;':'')+(old?`
      vec3 lip=vec3(0.);
      worn(diffuseColor.rgb,roughnessFactor,metalnessFactor,lip,vehicleP,normalize(vehicleN),vRim,vWorn,cavity,max(0.,dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.))),enamel);
      normal=normalize(normal+mat3(viewMatrix)*lip);`:'')+(wear?`
      vec3 cut=vec3(0.),ember=vec3(0.);
      scars(diffuseColor.rgb,roughnessFactor,metalnessFactor,cut,ember,vehicleP,normalize(vehicleN),cavity,enamel);
      normal=normalize(normal+restTurn*cut);totalEmissiveRadiance+=ember;`:'')+`
    `).replace('#include <aomap_fragment>',`
      float vis=mix(1.,cavity,indirectAmount);
      reflectedLight.indirectDiffuse*=vis;
      reflectedLight.indirectSpecular*=pow(vis,.83);
    `).replace('#include <opaque_fragment>',`
      if(channel==1)outgoingLight=vec3(cavity);
      if(channel==2)outgoingLight=vec3(roughnessFactor);
      if(channel==3)outgoingLight=vec3(paint.r);
      if(channel==4)outgoingLight=diffuseColor.rgb;
      if(channel==5)outgoingLight=totalEmissiveRadiance;
      #include <opaque_fragment>
    `)
  }
  return mat
}
export function ambientPass(r,seed){
  const z=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  const zOnly=new T.MeshDepthMaterial({colorWrite:false})
  const cam=new T.PerspectiveCamera()
  const uniforms={
    surveyZ:{value:z.depthTexture},raster:{value:new T.Vector2()},
    planes:{value:new T.Vector2()},focal:{value:1},guard:{value:new T.Vector2()},
    enamel:{value:coating(seed)},channel:{value:0},indirectAmount:{value:1},rangeAO:{value:.725}
  }
  return {uniforms,prepare(scene,camera,w,h,amount){
    uniforms.indirectAmount.value=amount
    if(amount===0)return
    const W=Math.ceil(w*1.18),H=Math.ceil(h*1.18)
    cam.copy(camera);cam.zoom*=h/H;cam.aspect=W/H;cam.updateProjectionMatrix()
    uniforms.planes.value.set(camera.near,camera.far)
    uniforms.focal.value=camera.projectionMatrix.elements[5]*h*.5
    uniforms.guard.value.set(w/W,h/H);uniforms.raster.value.set(w,h)
    z.setSize(W,H)
    const previous=scene.overrideMaterial,update=r.shadowMap.needsUpdate
    try{
      scene.overrideMaterial=zOnly;r.setRenderTarget(z);r.shadowMap.needsUpdate=false
      r.render(scene,cam)
    }finally{
      r.setRenderTarget(null);scene.overrideMaterial=previous;r.shadowMap.needsUpdate=update
    }
  }}
}
