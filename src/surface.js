import * as T from 'three'
import {GLOW} from './mech/palette.js'
import {controls as aging, vertexGLSL, fillGLSL, wornGLSL} from './mech/worn.js'
import {vertexGLSL as scarVertex, fillGLSL as scarFill, scarsGLSL} from './damage/scars.js'
import {lit} from './render/lit.js'
import {scans, scansGLSL} from './render/scans.js'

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

// Materials of the fight version carry metalness, roughness, glow and paint per vertex, and read what has
// happened to each part from a small texture: soot, the flash of a hit, and heat.
const perPart={
  vertex:`
attribute vec4 finish;
attribute vec3 glow;
uniform highp sampler2D wear;
varying vec4 partFinish;
varying vec3 partGlow;
varying vec3 partWear;
`+scarVertex,
  fill:`
      partFinish=finish;partGlow=glow*finish.z*${GLOW.toFixed(1)};
      partWear=texelFetch(wear,ivec2(int(skinIndex.x),0),0).xyz;
`+scarFill,
  fragment:`
varying vec4 partFinish;
varying vec3 partGlow;
varying vec3 partWear;
#define enamelAmount partFinish.w
#define LIT_KICK
`+scarsGLSL
}
const fragment=`
uniform sampler2D enamel;
varying vec3 vehicleP;
varying vec3 vehicleN;
// Steel that is this hot, from 0 to 1, gives off this light: dull red, orange, yellow, nearly white.
vec3 ember(float hot){
  float k=mix(800.,2150.,hot);
  vec3 c=exp(-vec3(22150.,26640.,31200.)/k)/exp(-vec3(22150.,26640.,31200.)/2150.);
  return c*vec3(10.,6.4,2.7)*smoothstep(0.,.12,hot);
}
`
// The paint, metal and rubber of a mech. The scans give the fine grain, worn() the years in the field.
export function surface(mat,shared,paint=true){
  const {wear,weather:old}=mat.userData
  const u={...shared,...scans,...(wear?{wear:{value:wear},...mat.userData.scars}:{enamelAmount:{value:paint?1:0}}),...old&&aging(old)}
  mat.customProgramCacheKey=()=>(wear?'fight':'full')+(old?' worn':'')
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec3 vehicleP; varying vec3 vehicleN;\n'+(wear?perPart.vertex:'')+(old?vertexGLSL:'')+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vehicleP = position;
      vehicleN = normal;
    `+(wear?perPart.fill:'')+(old?fillGLSL:''))
    s.fragmentShader=(wear?perPart.fragment:'uniform float enamelAmount;\n')+scansGLSL+fragment+(old?wornGLSL:'')+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      `+(wear?'roughnessFactor*=partFinish.y;':'')+`
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      `+(wear?'metalnessFactor*=partFinish.x;':'')+`
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 restN=normalize(vehicleN),lip=vec3(0.),grain;
      float cavity=cornersAt(vViewPosition.z).x;
      `+(old?`
      // Rolled plate under paint, cast steel in the joints and frames, moulded rubber in the hoses.
      float kind=vWorn.x>.75?PAINT:vWorn.x>.25?(partMetal(metalnessFactor)>.5?CAST:STEEL):RUBBER;
      vec4 fine=scanBox(kind,vehicleP/(kind==PAINT?1.4:kind==CAST?.9:1.1),restN,grain);
      diffuseColor.rgb*=mix(1.,fine.r*2.,(kind==PAINT?.35:.7)*enamelAmount);
      roughnessFactor=clamp(roughnessFactor+(fine.g-.5)*(kind==PAINT?.3:.42)*enamelAmount,.1,.97);
      lip+=grain*(kind==PAINT?.07:.22)*enamelAmount;
      worn(diffuseColor.rgb,roughnessFactor,metalnessFactor,lip,vehicleP,restN,vRim,vWorn,cavity,max(0.,(vec4(normal,0.)*viewMatrix).y),enamel);`:'')+(wear?`
      // What the fight did: marks, soot and scorching.
      totalEmissiveRadiance=partGlow*(1.-partWear.x)+vec3(2.6,1.5,.7)*partWear.y;
      scars(diffuseColor.rgb,roughnessFactor,metalnessFactor,lip,totalEmissiveRadiance,vehicleP,restN,cavity,gaze(),enamel);
      if(partWear.z>0.)totalEmissiveRadiance+=ember(partWear.z)*mix(.03,1.,smoothstep(.3,.7,metalnessFactor));`:'')+`
      normal=normalize(normal+tilted(lip,restN,normal));
    `).replace('void main() {',`
float partMetal(float m){return step(.55,m);}
// A tilt that was found in the pose the model was drawn in, turned with the part to where it is now.
vec3 tilted(vec3 lip,vec3 rest,vec3 now){
  vec3 px=dFdx(vehicleP),py=dFdy(vehicleP),qx=dFdx(-vViewPosition),qy=dFdy(-vViewPosition);
  mat3 from=mat3(px,py,rest*length(px)),to=mat3(qx,qy,now*length(px));
  return determinant(from)==0.?vec3(0.):to*(inverse(from)*lip);
}
// The way that the eye looks at this point, in that same pose. The slopes of both places say how the part is turned.
vec3 gaze(){
  vec3 px=dFdx(vehicleP),py=dFdy(vehicleP),qx=dFdx(vViewPosition),qy=dFdy(vViewPosition),m=cross(qx,qy);
  return (px*dot(vViewPosition,cross(qy,m))+py*dot(vViewPosition,cross(m,qx))-cross(px,py)*dot(vViewPosition,m))/max(dot(m,m),1e-30);
}
void main() {`)
  }
  return lit(mat)
}
