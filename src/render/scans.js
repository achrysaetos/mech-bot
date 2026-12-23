import {ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType} from 'three'

// Real scanned surfaces, all in two texture arrays, so that they cost two of the 16 texture slots.
// See scans/README.md for what each layer is and how to use it.
//
// This file holds no pictures, so tests in Node can import it. The page loads scans/sheets.js, which hands
// the pictures to loadScans(). Until they are decoded every surface is flat and grey.
export const LAYERS=['WEAR','STEEL','RUST','CONCRETE','CRACKS','TREAD','RUBBLE','CAST','RUBBER','PAINT','GLASS','WALL','ASPHALT','GRATE','CLAD','HOSE']
export const LAYER=Object.fromEntries(LAYERS.map((name,i)=>[name,i]))
const SIZE=1024,TINT=512

function array(size,fill,more){
  const data=new Uint8Array(size*size*4*LAYERS.length)
  for(let i=0;i<data.length;i+=4)data.set(fill,i)
  const t=new DataArrayTexture(data,size,size,LAYERS.length)
  Object.assign(t,{format:RGBAFormat,type:UnsignedByteType,wrapS:RepeatWrapping,wrapT:RepeatWrapping,wrapR:ClampToEdgeWrapping,
    magFilter:LinearFilter,minFilter:LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8,needsUpdate:true},more)
  return t
}
// Made when they are first asked for: 90 MB is too much for a test that never draws.
let map,tint
export const scans={
  scanMap:{get value(){return map??=array(SIZE,[128,128,128,128])}},
  scanTint:{get value(){return tint??=array(TINT,[188,188,188,128],{colorSpace:SRGBColorSpace})}}
}

export const scansGLSL=`
#ifndef SCANS
#define SCANS
uniform mediump sampler2DArray scanMap;
uniform mediump sampler2DArray scanTint;
${LAYERS.map((name,i)=>`const float ${name}=${i}.;`).join('')}
// Brightness, roughness and slope, or the four masks of WEAR and GLASS. One read.
vec4 scan(float layer,vec2 uv){return texture(scanMap,vec3(uv,layer));}
// The real colour, linear, without the fine brightness that scan().r adds. a is the height, 0 to 1.
vec4 scanColor(float layer,vec2 uv){return texture(scanTint,vec3(uv,layer));}
// How far to tilt a normal for a slope on a surface that has u along U and v along V.
vec3 scanBump(vec4 s,vec3 U,vec3 V){return (.5-s.b)*2.*U+(.5-s.a)*2.*V;}
// The same surface on any shape, from three sides. p is in repeats of the picture, n is the normal, both in one frame,
// and the tilt comes back in that frame: normal=normalize(n+bump*strength). Upright faces keep v along y.
// Faces that look along one axis cost one read, slanted ones two or three.
vec4 scanBox(float layer,vec3 p,vec3 n,out vec3 bump){
  vec3 w=pow(abs(n),vec3(8.));w/=w.x+w.y+w.z;
  w=max(w-.03,0.);w/=w.x+w.y+w.z;
  vec3 dx=dFdx(p),dy=dFdy(p);vec4 sum=vec4(0.),s;bump=vec3(0.);
  if(w.x>0.){s=textureGrad(scanMap,vec3(p.zy,layer),dx.zy,dy.zy);sum+=s*w.x;bump+=w.x*scanBump(s,vec3(0.,0.,1.),vec3(0.,1.,0.));}
  if(w.y>0.){s=textureGrad(scanMap,vec3(p.xz,layer),dx.xz,dy.xz);sum+=s*w.y;bump+=w.y*scanBump(s,vec3(1.,0.,0.),vec3(0.,0.,1.));}
  if(w.z>0.){s=textureGrad(scanMap,vec3(p.xy,layer),dx.xy,dy.xy);sum+=s*w.z;bump+=w.z*scanBump(s,vec3(1.,0.,0.),vec3(0.,1.,0.));}
  bump-=n*dot(bump,n);
  return sum;
}
// A wide floor or wall without a visible repeat: two copies of the picture, shifted by an amount that changes from place
// to place, and blended where the amount changes. Three reads.
vec4 scanGround(float layer,vec2 uv){
  float k=texture(scanMap,vec3(uv*.043+.17,WEAR)).b*8.,i=floor(k),f=fract(k);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec2 a=sin(vec2(3.,7.)*i),b=sin(vec2(3.,7.)*(i+1.));
  vec4 A=textureGrad(scanMap,vec3(uv+a,layer),dx,dy),B=textureGrad(scanMap,vec3(uv+b,layer),dx,dy);
  return mix(A,B,smoothstep(.2,.8,f-.35*(A.r-B.r)));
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
function unpack({width,data},into,layer,size){
  const half=width/2,out=layer*size*size*4,step=half/size
  const start=[0,half,half*width,half*width+half]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const o=out+((size-1-y)*size+x)*4
    for(let k=0;k<4;k++){
      if(step>=1)into[o+k]=data[(start[k]+Math.floor(y*step)*width+Math.floor(x*step))*4]
      else{
        // A small sheet: smooth enlargement that wraps round the borders of the quarter.
        const fx=(x+.5)*step-.5+half,fy=(y+.5)*step-.5+half,ix=Math.floor(fx),iy=Math.floor(fy),s=fx-ix,t=fy-iy
        const x0=ix%half,x1=(ix+1)%half,y0=start[k]+iy%half*width,y1=start[k]+(iy+1)%half*width
        into[o+k]=(data[(y0+x0)*4]*(1-s)+data[(y0+x1)*4]*s)*(1-t)+(data[(y1+x0)*4]*(1-s)+data[(y1+x1)*4]*s)*t+.5
      }
    }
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
const breathe=()=>new Promise(done=>setTimeout(done))
let loading
// sheets is {steel:{map:Uint8Array,tint:Uint8Array},..}. One layer at a time, with a pause between, so that the page stays awake.
export function loadScans(sheets,type='image/avif'){
  return loading??=(async()=>{
    const {value:m}=scans.scanMap,{value:t}=scans.scanTint
    for(const [name,sheet] of Object.entries(sheets)){
      const layer=LAYER[name.toUpperCase()]
      if(layer===undefined)throw Error('No layer for the scan '+name)
      unpack(await pixels(sheet.map,type),m.image.data,layer,SIZE)
      if(sheet.tint)unpackTint(await pixels(sheet.tint,type),t.image.data,layer,TINT)
      await breathe()
    }
    m.needsUpdate=t.needsUpdate=true
  })()
}
// Resolves when every surface is there, or at once if the page has no pictures.
export const scansReady=()=>loading??Promise.resolve()
