// Marks that stay for the whole match. The floor has one picture and all cover shares another. Each mark is
// stamped once, on the graphics card, so a thousand of them cost no more than one.
//   R  how deep the concrete is broken out, 1 is about half a metre. In steel it is a dent
//   G  soot      B  concrete dust that lies there      A  bare scrapes
// Other parts read the floor:  uniforms: {...scars}   shader: scarGLSL, then vec4 scar(vec2 xz)
import * as T from 'three'

export const REACH=250                            // metres of floor that the picture covers
const MOST=256                                     // stamps for one picture. The rest waits for the next
export const POCK=0,BLAST=1,SCRAPE=2,DUST=3,CRUSH=4

const vertexShader=`
attribute vec4 place,look,rim;attribute float grain;
varying vec2 st;varying vec4 kind,edge;varying vec2 at;varying float seed;
uniform vec2 span;
void main(){
  float c=cos(place.w),s=sin(place.w);
  st=position.xy;kind=look;edge=rim;seed=grain;
  // place: middle and size in the units of the sheet, and the turn. look: sort, strength, length, soot.
  vec2 p=mat2(c,s,-s,c)*(position.xy*vec2(look.z,1.)*place.z);
  at=place.xy+p;
  gl_Position=vec4(at/span*2.-1.,0.,1.);
}`
const fragmentShader=`
varying vec2 st;varying vec4 kind,edge;varying vec2 at;varying float seed;
float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15;}
void main(){
  if(at.x<edge.x||at.y<edge.y||at.x>edge.z||at.y>edge.w)discard;
  float r=length(st),a=atan(st.y,st.x),sort=kind.x,k=kind.y,soot=kind.w;
  vec2 q=st*3.+seed*19.;
  vec4 c=vec4(0.);
  float fade=1.-smoothstep(.82,1.,r);
  if(sort<.5){
    // A shot: a hole with a chipped rim, chips around it, a breath of soot.
    float edgeAt=.42+.2*(fbm(vec2(a*1.6+seed*9.,seed*31.))-.5)+.1*(n2(vec2(a*5.,seed*17.))-.5);
    c.r=k*smoothstep(edgeAt,edgeAt*.25,r)+k*.5*smoothstep(.62,.7,n2(q*2.4))*smoothstep(.75,.4,r);
    c.g=soot*pow(max(0.,1.-r),1.6)*(.6+.8*fbm(q));
    c.b=.7*smoothstep(1.,.45,r)*fbm(q*1.7)*(1.-soot);
  }else if(sort<1.5){
    // An explosion: a shallow bowl, soot thrown out in rays, splinter marks.
    float ray=.7*fbm(vec2(a*2.4+seed*7.,r*1.2+seed*13.))+.3*n2(vec2(a*8.,seed*23.));
    float bowl=.3+.16*(fbm(vec2(a*1.4+seed*9.,seed*21.))-.5);
    c.r=k*(.75*smoothstep(bowl*1.08,bowl*.25,r)+.35*smoothstep(bowl*1.1,bowl*.9,r)*n2(q*2.6))+k*.5*smoothstep(.76,.84,n2(q*3.4))*smoothstep(.8,.3,r);
    c.g=soot*.85*smoothstep(.4+.7*ray,.1,r)*(.6+.55*fbm(q*1.4))*(1.-.25*smoothstep(bowl,bowl*.4,r));
    c.b=.6*smoothstep(1.,.45,r)*smoothstep(.2,.5,r)*fbm(q*2.);
  }else if(sort<2.5){
    // Something heavy slid here. Long lines along x.
    float line=n2(vec2(st.x*.8+seed*9.,st.y*14.+seed*50.))*.6+n2(vec2(st.x*2.,st.y*37.))*.4,ends=smoothstep(1.,.6,abs(st.x))*smoothstep(1.,.75,abs(st.y));
    c.a=k*smoothstep(.42,.75,line)*ends;c.r=k*.3*smoothstep(.72,.9,line)*ends;c.b=.4*ends*fbm(q);
  }else if(sort<3.5){
    c.b=k*smoothstep(1.,.2,r+.5*(fbm(q*.8)-.5))*(.35+.9*fbm(q*1.3));fade=1.;
  }else{
    // Broken by weight: cracks between plates, crushed in the middle.
    vec2 g=st*4.+seed*11.,i=floor(g),f=fract(g);float d1=9.,d2=9.;
    for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(float(x),float(y)),w=o+vec2(h2(i+o),h2(i+o+41.))-f;float d=dot(w,w);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}
    float gap=sqrt(d2)-sqrt(d1),near=smoothstep(1.,.15,r+.35*(fbm(q)-.5));
    c.r=k*near*max(1.-smoothstep(.03,.12,gap),.55*smoothstep(.45,.0,r)*fbm(q*2.));c.b=.6*near*fbm(q*1.5);
  }
  gl_FragColor=clamp(c*fade,0.,1.);
}`

class Sheet{
  constructor(width,height,units){
    this.target=new T.WebGLRenderTarget(width,height,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:4})
    this.span=new T.Vector2(...units);this.waiting=[];this.wiping=[];this.clean=true
  }
  // x and y in units of the sheet, size is half the width. rim keeps a mark inside its own tile.
  stamp(sort,x,y,size,{turn=Math.random()*6.283,power=1,long=1,soot=0,rim=null}={}){
    if(this.waiting.length<2000)this.waiting.push([x,y,size,turn,sort,power,long,soot,...(rim||[0,0,this.span.x,this.span.y]),Math.random()])
  }
  // Empty one tile, for a new piece in the place of an old one.
  wipe(tile){this.wiping.push(tile)}
  clear(){this.waiting.length=this.wiping.length=0;this.clean=true}
}
export const floorSheet=new Sheet(2048,2048,[REACH,REACH]),coverSheet=new Sheet(2048,2048,[2048,2048])
export const scars={scarMap:{get value(){return floorSheet.target.texture}}}
export const scarGLSL=`
#ifndef SCARS
#define SCARS
uniform sampler2D scarMap;
// R depth of broken concrete, 1 is about .5 m. G soot. B concrete dust. A bare scrapes.
vec4 scar(vec2 xz){return texture2D(scarMap,xz/${REACH.toFixed(1)}+.5);}
// How the ground tilts there, for a normal in the world: normal=normalize(normal+scarBump(xz)).
vec3 scarBump(vec2 xz){
  const float e=.13;
  return vec3(scar(xz+vec2(e,0.)).r-scar(xz-vec2(e,0.)).r,0.,scar(xz+vec2(0.,e)).r-scar(xz-vec2(0.,e)).r)*2.2;
}
#endif
`
// A mark on the floor, in metres.
export const floorMark=(sort,x,z,size,more)=>floorSheet.stamp(sort,x+REACH/2,z+REACH/2,size,more)

const quad=new T.InstancedBufferGeometry(),data=new T.InstancedInterleavedBuffer(new Float32Array(MOST*13),13).setUsage(T.DynamicDrawUsage)
quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));quad.setIndex([0,1,2,0,2,3])
;[['place',4,0],['look',4,4],['rim',4,8],['grain',1,12]].forEach(([name,n,o])=>quad.setAttribute(name,new T.InterleavedBufferAttribute(data,n,o)))
// The deepest mark wins. Marks on top of each other do not add up to white.
const pen=new T.Mesh(quad,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{span:{value:new T.Vector2()}},side:T.DoubleSide,depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor}))
pen.frustumCulled=false
const desk=new T.Scene(),view=new T.Camera(),old=new T.Color();desk.add(pen)
// Draw what has been stamped since the last picture. Call it before the picture is drawn.
export function flushScars(renderer){
  for(const sheet of [floorSheet,coverSheet]){
    if(!sheet.clean&&!sheet.waiting.length&&!sheet.wiping.length)continue
    const was=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.needsUpdate;renderer.getClearColor(old)
    renderer.setRenderTarget(sheet.target);renderer.autoClear=false;renderer.shadowMap.needsUpdate=false
    renderer.setClearColor(0,0)
    if(sheet.clean){renderer.clear(true,false,false);sheet.clean=false}
    for(const {x,y,w,h,k} of sheet.wiping.splice(0)){
      sheet.target.scissor.set(x-1,y-1,w*k+2,h*k+2);sheet.target.scissorTest=true;renderer.setRenderTarget(sheet.target);renderer.clear(true,false,false)
      sheet.target.scissorTest=false;renderer.setRenderTarget(sheet.target)
    }
    const some=sheet.waiting.splice(0,MOST)
    some.forEach((row,i)=>data.array.set(row,i*13));quad.instanceCount=some.length;data.needsUpdate=true
    pen.material.uniforms.span.value.copy(sheet.span)
    renderer.render(desk,view)
    renderer.setRenderTarget(was);renderer.autoClear=auto;renderer.setClearColor(old,alpha);renderer.shadowMap.needsUpdate=shadow
  }
}

// ---- the sheet that all cover shares ----
// Every piece gets a rectangle for its unwrapped sides: {x,y,k,h} turns metres into places on the sheet.
export function tiles(list){
  for(let k=16;k>3;k-=.5){
    let x=0,y=0,row=0,fits=true
    const out=new Map()
    for(const {id,span:[w,h]} of [...list].sort((a,b)=>b.span[1]-a.span[1])){
      const W=Math.ceil(w*k)+4,H=Math.ceil(h*k)+4
      if(x+W>2048){x=0;y+=row;row=0}
      if(y+H>2048||W>2048){fits=false;break}
      out.set(id,{x:x+2,y:y+2,k,w,h});x+=W;row=Math.max(row,H)
    }
    if(fits)return out
  }
  throw Error('Too much cover for one sheet of marks')
}
// A mark on a piece, at u and v metres on its unwrapped sides.
export const coverMark=(tile,sort,u,v,size,more)=>coverSheet.stamp(sort,tile.x+u*tile.k,tile.y+v*tile.k,size*tile.k,{...more,rim:[tile.x-1,tile.y-1,tile.x+tile.w*tile.k+1,tile.y+tile.h*tile.k+1]})
