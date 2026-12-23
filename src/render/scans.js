import {ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType} from 'three'

// Real scanned surfaces, all in two texture arrays, so that they cost two of the 16 texture slots.
// See scans/README.md for what each layer is and how to use it.
//
// This file holds no pictures, so tests in Node can import it. The page loads scans/sheets.js, which hands
// the pictures to loadScans(). Until they are decoded every surface is flat and grey.
export const LAYERS=['WEAR','STEEL','RUST','CONCRETE','CRACKS','TREAD','RUBBLE','CAST','RUBBER','PAINT','GLASS','WALL','ASPHALT','GRATE','CLAD','HOSE','MARKS']
export const LAYER=Object.fromEntries(LAYERS.map((name,i)=>[name,i]))
const SIZE=1024,TINT=512

function array(size,fill,more){
  const layer=size*size*4,data=new Uint8Array(layer*LAYERS.length)
  new Uint32Array(data.buffer).fill(new Uint32Array(Uint8Array.from(fill).buffer)[0])
  // No marks until their picture is there.
  data.fill(0,LAYER.MARKS*layer,(LAYER.MARKS+1)*layer)
  const t=new DataArrayTexture(data,size,size,LAYERS.length)
  Object.assign(t,{format:RGBAFormat,type:UnsignedByteType,wrapS:RepeatWrapping,wrapT:RepeatWrapping,wrapR:ClampToEdgeWrapping,
    magFilter:LinearFilter,minFilter:LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8,needsUpdate:true},more)
  return t
}
// Made when they are first asked for: 90 MB is too much for a test that never draws.
let map,tint
export const scans={
  finer:{value:1},
  scanMap:{get value(){return map??=array(SIZE,[128,128,128,128])}},
  scanTint:{get value(){return tint??=array(TINT,[188,188,188,128],{colorSpace:SRGBColorSpace})}}
}

export const scansGLSL=`
#ifndef SCANS
#define SCANS
uniform mediump sampler2DArray scanMap;
uniform mediump sampler2DArray scanTint;
// The picture is drawn small and added up to a larger one, so surfaces have to be read as finely as that needs.
uniform float finer;
${LAYERS.map((name,i)=>`const float ${name}=${i}.;`).join('')}
// Brightness, roughness and slope, or the four masks of WEAR and GLASS. One read.
vec4 scan(float layer,vec2 uv){return texture(scanMap,vec3(uv,layer),log2(finer));}
// The real colour, linear, without the fine brightness that scan().r adds. a is the height, 0 to 1.
vec4 scanColor(float layer,vec2 uv){return texture(scanTint,vec3(uv,layer),log2(finer));}
// How far to tilt a normal for a slope on a surface that has u along U and v along V.
vec3 scanBump(vec4 s,vec3 U,vec3 V){return (.5-s.b)*2.*U+(.5-s.a)*2.*V;}
// The same surface on any shape, from three sides. p is in repeats of the picture, n is the normal, both in one frame,
// and the tilt comes back in that frame: normal=normalize(n+bump*strength). Upright faces keep v along y.
// Faces that look along one axis cost one read, slanted ones two or three.
vec4 scanBox(float layer,vec3 p,vec3 n,out vec3 bump){
  vec3 w=pow(abs(n),vec3(8.));w/=w.x+w.y+w.z;
  w=max(w-.03,0.);w/=w.x+w.y+w.z;
  vec3 dx=dFdx(p)*finer,dy=dFdy(p)*finer;vec4 sum=vec4(0.),s;bump=vec3(0.);
  if(w.x>0.){s=textureGrad(scanMap,vec3(p.zy,layer),dx.zy,dy.zy);sum+=s*w.x;bump+=w.x*scanBump(s,vec3(0.,0.,1.),vec3(0.,1.,0.));}
  if(w.y>0.){s=textureGrad(scanMap,vec3(p.xz,layer),dx.xz,dy.xz);sum+=s*w.y;bump+=w.y*scanBump(s,vec3(1.,0.,0.),vec3(0.,0.,1.));}
  if(w.z>0.){s=textureGrad(scanMap,vec3(p.xy,layer),dx.xy,dy.xy);sum+=s*w.z;bump+=w.z*scanBump(s,vec3(1.,0.,0.),vec3(0.,1.,0.));}
  bump-=n*dot(bump,n);
  return sum;
}
// A wide floor or wall without a visible repeat: two copies of the picture, shifted by an amount that changes from place
// to place, and blended where the amount changes. Two reads. Not for patterns (TREAD, GRATE, CLAD, HOSE): they would break.
vec4 scanGround(float layer,vec2 uv){
  float k=4.+1.7*sin(uv.x*.61+1.3*sin(uv.y*.37))+1.7*sin(uv.y*.53+1.9*sin(uv.x*.29)),i=floor(k),f=k-i;
  vec2 dx=dFdx(uv)*finer,dy=dFdy(uv)*finer;
  vec4 A=textureGrad(scanMap,vec3(uv+sin(vec2(3.,7.)*i),layer),dx,dy),B=textureGrad(scanMap,vec3(uv+sin(vec2(3.,7.)*(i+1.)),layer),dx,dy);
  return mix(A,B,smoothstep(.3,.7,f-.5*(A.r-B.r)));
}
// How much of the paint is gone, 0 or 1 with a soft edge. chips is scan(WEAR,..).r and amount is the share of the surface.
float scanChips(float chips,float amount){float t=1.-sqrt(clamp(amount,0.,1.));return smoothstep(t-.012,t+.03,chips)*step(1e-4,amount);}
#endif
`

// ---- loading ----
async function pixels(bytes,type){
  const picture=await createImageBitmap(new Blob([bytes],{type}),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
  const {width,height}=picture,canvas=typeof OffscreenCanvas==='undefined'?Object.assign(document.createElement('canvas'),{width,height}):new OffscreenCanvas(width,height)
  const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(picture,0,0);picture.close()
  return {width,height,data:c.getImageData(0,0,width,height).data}
}
// A grey sheet holds the four channels as quarters: R G above B A. Its rows run from the top, where v is 1.
// It comes as pixels of four equal bytes, so one 32-bit read and a mask are enough.
function unpack({width,data},into,layer,size){
  const half=width/2,from=new Uint32Array(data.buffer),to=new Uint32Array(into.buffer,into.byteOffset+layer*size*size*4,size*size)
  if(half===size){
    for(let y=0;y<size;y++){
      const o=(size-1-y)*size,a=y*width,b=a+size,c=(y+size)*width,d=c+size
      for(let x=0;x<size;x++)to[o+x]=from[a+x]&0xff|from[b+x]&0xff00|from[c+x]&0xff0000|(from[d+x]&0xff)<<24
    }
    return
  }
  // A sheet of half the size: smooth enlargement to twice, wrapping round the borders of each quarter.
  if(half*2!==size)throw Error('A sheet must be as large as the array, or half')
  const start=[0,half,half*width,half*width+half],line=[new Uint8Array(half),new Uint8Array(half)]
  for(let k=0;k<4;k++)for(let y=0;y<size;y++){
    const near=y>>1,next=(near+(y&1?1:half-1))%half
    for(const [n,row] of [near,next].entries())for(let x=0,s=start[k]+row*width;x<half;x++)line[n][x]=data[(s+x)*4]
    const [p,q]=line,o=((size-1-y)*size+layer*size*size)*4+k
    for(let x=0;x<size;x++){const i=x>>1,j=x&1?(i+1)%half:(i+half-1)%half;into[o+x*4]=(9*p[i]+3*p[j]+3*q[i]+q[j]+8)>>4}
  }
}
// A colour picture with its height as a grey copy underneath.
function unpackTint({width,data},into,layer,size){
  const out=layer*size*size*4
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const o=out+((size-1-y)*size+x)*4,i=(y*width+x)*4,h=((y+size)*width+x)*4
    into[o]=data[i];into[o+1]=data[i+1];into[o+2]=data[i+2];into[o+3]=data[h]
  }
}
// Milliseconds spent waiting for pictures and unpacking them, for tests.
export const scansTime={decode:0,unpack:0}
const breathe=()=>new Promise(done=>setTimeout(done))
let loading
// sheets is {steel:{map:Uint8Array,tint:Uint8Array},..}. The browser decodes on threads of its own, so the next few layers
// are on their way while one is unpacked. Not all at once: a decoded layer takes 20 MB. The pause between layers keeps the
// page awake.
const AHEAD=3
export function loadScans(sheets,type='image/avif'){
  return loading??=(async()=>{
    const {value:m}=scans.scanMap,{value:t}=scans.scanTint,all=Object.entries(sheets),coming=[]
    const decode=({map,tint})=>Promise.all([pixels(map,type),tint&&pixels(tint,type)])
    for(const [i,[name]] of all.entries()){
      const layer=LAYER[name.toUpperCase()]
      if(layer===undefined)throw Error('No layer for the scan '+name)
      while(coming.length<Math.min(all.length,i+AHEAD))coming.push(decode(all[coming.length][1]))
      const a=performance.now(),[grey,tinted]=await coming[i],b=performance.now()
      coming[i]=null
      unpack(grey,m.image.data,layer,SIZE)
      if(tinted)unpackTint(tinted,t.image.data,layer,TINT)
      scansTime.decode+=b-a;scansTime.unpack+=performance.now()-b
      await breathe()
    }
    m.needsUpdate=t.needsUpdate=true
  })()
}
// Resolves when every surface is there, or at once if the page has no pictures.
export const scansReady=()=>loading??Promise.resolve()
