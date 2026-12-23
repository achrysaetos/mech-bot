// What the hangar is made of. One material for everything that kit.js casts, one for the floor and one for
// stencils. All of it stands in the haze and in the light of the small lamps, which no real light stands for.
import * as T from 'three'
import {scans, scansGLSL} from '../render/scans.js'
import {mirror} from '../arena/materials.js'
import {BERTHS, DOOR, HALL} from './plan.js'

const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
// Tiling noise: two smooth clouds (r, a), fine grain (g) and scratches (b).
let noise=null
export function grit(){
  if(noise)return noise
  const size=512,px=new Uint8Array(size*size*4),rand=lcg(4411)
  const layer=(octaves,channel)=>{
    const sum=new Float32Array(size*size)
    let gain=1
    for(const n of octaves){
      const knots=Float32Array.from({length:n*n},()=>rand()-.5),k=n/size
      for(let y=0;y<size;y++){
        const v=y*k|0,t=y*k-v,s=t*t*(3-2*t),a=v*n,b=(v+1)%n*n
        for(let x=0;x<size;x++){
          const u=x*k|0,f=x*k-u,m=f*f*(3-2*f),w=(u+1)%n
          sum[y*size+x]+=gain*((knots[a+u]*(1-m)+knots[a+w]*m)*(1-s)+(knots[b+u]*(1-m)+knots[b+w]*m)*s)
        }
      }
      gain*=.56
    }
    for(let i=0;i<sum.length;i++)px[i*4+channel]=T.MathUtils.clamp(128+sum[i]*190,0,255)
  }
  layer([5,11,23,47,95],0);layer([7,15,31,63],3);layer([128,256],1)
  const nick=(x,y,v)=>{const i=((y&511)*512+(x&511))*4+2;px[i]=Math.max(px[i],v)}
  for(let i=0;i<520;i++){
    let x=rand()*size,y=rand()*size
    const a=(rand()<.7?.35:1.9)+(rand()-.5)*.5,l=10+rand()**3*170,v=40+rand()*150,c=Math.cos(a),s=Math.sin(a)
    for(let j=0;j<l;j++){nick(x|0,y|0,v*Math.min(1,j/6,(l-j)/6));x+=c;y+=s}
  }
  const t=noise=new T.DataTexture(px,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}

// ---- what all surfaces share ----
export const BAY=20/3,FRAMES=Array.from({length:13},(_,i)=>HALL.z[1]-i*BAY)       // a steel frame stands at each of these z
// Lamps that are too many to be real lights: one on every column, a line of them under the spine, two over the door.
export const LAMPS={column:[23.86,4.3],spine:20.12,door:[13.4,17.2,-57.4]}
// The launch door and what shines through it. `gap` is how far it stands open in metres, `dawn` the light of the arena
// and `source` where that light stands.
export const air={gap:{value:.4},dawn:{value:new T.Color(1,1,1)},source:{value:new T.Vector3(0,11,-88)},time:{value:0}}
// Lugs on the closing edge of each leaf reach across to the other one: `pitch` from one to the next, `reach` long, `tall` high.
export const TEETH={pitch:19/8,reach:.9,tall:.78}
const f=n=>n<0?'('+n.toFixed(4)+')':n.toFixed(4)
export const doorGLSL=`
uniform float gap;uniform vec3 dawn,source;
// How much of the opening a point of the door plane belongs to. soft is the width of the edge in metres.
// While the door is ajar its lugs still bridge the gap, and cut the light into a ladder. That closes again farther on.
float opening(vec2 q,float soft){
  float lug=abs(mod(q.y,${f(TEETH.pitch)})-${f(TEETH.pitch/2)})-${f(TEETH.tall/2)};
  return smoothstep(-soft,soft,gap*.5-abs(q.x))*smoothstep(-soft,soft,${f(DOOR.height)}-q.y)*smoothstep(-soft,soft,${f(DOOR.width/2)}-abs(q.x))
    *mix(1.,smoothstep(-soft,soft,lug),smoothstep(${f(TEETH.reach+.3)},${f(TEETH.reach)},gap)*smoothstep(.16,.05,soft));
}
`
const placeGLSL=`
uniform sampler2D grit;
// Light on a white surface, over pi, from the small lamps. The hall repeats itself, so the nearest lamp is found by folding.
vec3 lamplight(vec3 p,vec3 n){
  float k=clamp(floor((${f(HALL.z[1])}-p.z)/${f(BAY)}+.5),1.,12.),dz=${f(HALL.z[1])}-k*${f(BAY)}-p.z;
  vec3 a=vec3(sign(p.x)*${f(LAMPS.column[0])}-p.x,${f(LAMPS.column[1])}-p.y,dz),c=vec3(sign(p.x)*${f(LAMPS.door[0])}-p.x,vec2(${f(LAMPS.door[1])},${f(LAMPS.door[2])})-p.yz);
  vec2 b=vec2(-p.x,${f(LAMPS.spine)}-p.y);
  float da=dot(a,a),db=dot(b,b),dc=dot(c,c);
  return vec3(1.,.56,.25)*1.15*max(0.,dot(n,a)/sqrt(da)*.8+.2)/(.25+da)
    +vec3(.55,.78,1.)*.42*max(0.,dot(n.xy,b)/sqrt(db)*.8+.2)/(.7+sqrt(db))
    +vec3(.62,.83,1.)*13.*max(0.,dot(n,c)/sqrt(dc)*.85+.15)/(3.+dc);
}
`
const shared=doorGLSL+placeGLSL
const common={get grit(){return {value:grit()}},...air}

// ---- steelwork ----
// The last channel of `finish` says what kind of surface it is. kit.js writes 1 everywhere.
export const KIND={plain:1,riveted:.9,clad:.8,concrete:.6,tread:.4,grate:.2,glass:.1,dawn:.05}
// Works out how far each corner of a flat face is from the four sides of it, in metres. steelwork() needs that to know
// where paint chips off and where dirt collects. Without it a piece only gets the wear in the middle of a plate.
const REACH=64
export function edges(geometry){
  const {position:P,normal:N}=geometry.attributes,ids=geometry.index.array,count=ids.length/3
  if(geometry.attributes.rim)return geometry
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),flat=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    a.fromBufferAttribute(P,ids[i*3]);b.fromBufferAttribute(P,ids[i*3+1]).sub(a);c.fromBufferAttribute(P,ids[i*3+2]).sub(a)
    n.crossVectors(b,c);const l=n.length();n.divideScalar(l||1);flat.set([n.x,n.y,n.z,l/2],i*4)
  }
  // Join triangles that share a side and look the same way.
  const face=Int32Array.from({length:count},(_,i)=>i),find=i=>{while(face[i]!==i)i=face[i]=face[face[i]];return i}
  const sides=new Map(),key=(i,j)=>i<j?i*P.count+j:j*P.count+i
  for(let i=0;i<count;i++)for(let k=0;k<3;k++){
    const e=key(ids[i*3+k],ids[i*3+(k+1)%3]),j=sides.get(e)
    if(j===undefined)sides.set(e,i)
    else if(flat[i*4]*flat[j*4]+flat[i*4+1]*flat[j*4+1]+flat[i*4+2]*flat[j*4+2]>.9995){face[find(i)]=find(j);sides.set(e,-1)}
  }
  const groups=new Map()
  for(let i=0;i<count;i++){const g=find(i);(groups.get(g)??groups.set(g,[]).get(g)).push(i)}
  const area=new Float32Array(P.count),rim=new Uint16Array(P.count*4),bent=new Uint8Array(P.count)
  const list=[...groups.values()].map(t=>({t,area:t.reduce((s,i)=>s+flat[i*4+3],0)})).sort((p,q)=>p.area-q.area)
  for(const {t,area:size} of list){
    n.set(flat[t[0]*4],flat[t[0]*4+1],flat[t[0]*4+2])
    // The longest side of the outline is one axis of the face.
    let long=0;const once=new Map()
    for(const i of t)for(let k=0;k<3;k++){const p=ids[i*3+k],q=ids[i*3+(k+1)%3],e=key(p,q);once.has(e)?once.set(e,null):once.set(e,[p,q])}
    for(const e of once.values())if(e){
      b.fromBufferAttribute(P,e[1]).sub(c.fromBufferAttribute(P,e[0]))
      const l=b.lengthSq();if(l>long){long=l;a.copy(b)}
    }
    a.normalize();b.crossVectors(n,a)
    if(Math.abs(a.y)>Math.abs(b.y))c.copy(a),a.copy(b),b.copy(c)
    if(b.y<0)b.negate()
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;const own=new Set(t.flatMap(i=>[ids[i*3],ids[i*3+1],ids[i*3+2]]))
    for(const i of own){c.fromBufferAttribute(P,i);const u=c.dot(a),v=c.dot(b);u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
    for(const i of own){
      if(area[i]>size*.25&&Math.min(u1-u0,v1-v0)>.004)bent[i]=1     // one of the strips of a round shape
      area[i]=size;c.fromBufferAttribute(P,i);const u=c.dot(a),v=c.dot(b)
      ;[u-u0,u1-u,v-v0,v1-v].forEach((d,k)=>rim[i*4+k]=Math.min(65535,Math.max(1,Math.round(d/REACH*65535))))
    }
  }
  for(let i=0;i<P.count;i++)if(bent[i])rim.fill(0,i*4,i*4+4)
  geometry.setAttribute('rim',new T.BufferAttribute(rim,4,true))
  return geometry
}

// A bevel is often thinner than a pixel. Values are then taken inside of it, because values from beside it would
// stand in another light and flicker as white dots.
const inside=way=>'#undef varying\n#define varying centroid '+way+'\n'
let steel=null
export function steelwork(){
  if(steel)return steel
  steel=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  steel.onBeforeCompile=s=>{
    Object.assign(s.uniforms,common,scans)
    s.vertexShader=inside('out')+'attribute vec4 finish,rim;attribute vec3 glow;attribute float lit;varying vec4 coat,edgeIn;varying vec3 shine,spot,local,side;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coat=finish;edgeIn=rim*${REACH}.;shine=glow*finish.z*8.*lit;side=normal;
      spot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      // Walls run on from one piece to the next. Everything else carries its own dirt.
      local=finish.w<.85&&finish.w>.5?(abs(normal.y)>.7?spot:vec3(spot.x+spot.z,spot.y,spot.x+spot.z)):position+dot(instanceMatrix[3].xz,vec2(.713,.437));`)
    s.fragmentShader=inside('in')+scansGLSL+'varying vec4 coat,edgeIn;varying vec3 shine,spot,local,side;\n'+shared+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 edge=max(edgeIn,0.);
      vec3 w=abs(side),lx=dFdx(local),ly=dFdy(local);
      vec2 q,qx,qy;
      if(w.y>.72){q=local.xz;qx=lx.xz;qy=ly.xz;}else if(w.x>w.z){q=local.zy;qx=lx.zy;qy=ly.zy;}else{q=local.xy;qx=lx.xy;qy=ly.xy;}
      float kind=coat.w,metal=coat.x,dull=coat.y,upright=1.-smoothstep(.5,.8,w.y),pix=max(length(qx),length(qy));
      bool bare=metal>.45,wall=kind<.7&&kind>.5,clad=kind<.85&&kind>.7,tread=kind<.5&&kind>.3,grate=kind<.3&&kind>.15,soft=!bare&&metal<.01&&dull>.8&&!wall;
      float layer=wall?WALL:clad?CLAD:tread?TREAD:grate?GRATE:bare?STEEL:soft?RUBBER:PAINT,metres=wall||clad?4.:grate?1.6:tread?1.5:bare?1.7:1.4;
      vec4 skin=textureGrad(scanMap,vec3(q/metres,layer),qx/metres,qy/metres),age=textureGrad(scanMap,vec3(q/2.7+.37,WEAR),qx/2.7,qy/2.7);
      vec4 broad=textureGrad(grit,q/11.3,qx/11.3,qy/11.3);
      if(grate&&skin.r<.2)discard;
      // How near the side of the plate is, and how far below its upper side this is.
      bool known=edge.x+edge.y>0.;
      float rimmed=known?min(min(edge.x,edge.y),min(edge.z,edge.w)):9.,below=known?edge.w:3.,fine=min(1.,.03/pix);
      float worn=exp(-rimmed*(26.+30.*broad.a))*mix(.35,1.,fine),floorward=1.-smoothstep(0.,1.9,spot.y+(broad.r-.5)*2.2);
      float dust=smoothstep(.55,.95,side.y)*(.3+.6*age.b),streak=upright*smoothstep(.5,.86,age.a+(broad.r-.5)*.5);
      float grime=upright*(.75*exp(-below*1.7)*smoothstep(.3,.7,age.a)+.42*smoothstep(.5,.8,age.b))+.5*floorward;
      float loss=bare||soft||wall?0.:scanChips(age.r,clamp(.006+.05*smoothstep(.52,.75,broad.r)+.7*worn*(.25+broad.a)+.12*floorward,0.,1.));
      float rusty=smoothstep(.42,.6,broad.a+.25*(age.b-.5)),polish=bare?worn:0.;
      vec3 rust=mix(vec3(.105,.042,.018),vec3(.2,.085,.034),age.g+skin.r*.5);
      diffuseColor.rgb*=mix(1.,skin.r*2.,clad||bare?.95:.8)*(.8+.4*broad.r);
      if(wall){
        vec3 own=scanColor(WALL,q/4.).rgb;
        diffuseColor.rgb*=own/max(.02,dot(own,vec3(.3333)));
        // Water has run down from the joints for years.
        diffuseColor.rgb*=1.-.5*streak*(.4+.6*broad.a);
      }
      diffuseColor.rgb*=1.-.62*min(1.,grime);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.62,.36)+rust*.12,streak*rusty*(soft?0.:.75));
      diffuseColor.rgb+=(1.-loss)*age.g*(bare?.05:.03);
      diffuseColor.rgb*=1.+1.3*polish;
      vec3 under=mix(vec3(.27,.275,.28)*(.5+skin.r),rust,rusty);
      diffuseColor.rgb=mix(diffuseColor.rgb,under,loss);
      if(bare)diffuseColor.rgb=mix(diffuseColor.rgb,rust,smoothstep(.62,.8,broad.a*.6+age.b*.5)*.7);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.078,.068),dust*.62);
      // Rows of rivets, for as long as they are larger than a pixel.
      vec2 dome=vec2(0.);
      if(kind<.95&&kind>.85&&known&&pix<.04){
        vec2 across=vec2(min(edge.x,edge.y),min(edge.z,edge.w));
        vec2 r1=vec2(across.x-.075,mod(edge.z,.22)-.11),r2=vec2(mod(edge.x,.22)-.11,across.y-.075),r=dot(r1,r1)<dot(r2,r2)?r1:r2;
        r1.x*=edge.x<edge.y?1.:-1.;r2.y*=edge.z<edge.w?1.:-1.;r=dot(r1,r1)<dot(r2,r2)?r1:r2;
        float d=length(r),show=1.-smoothstep(.012,.04,pix);
        dome=r/.026*step(d,.026)*show;
        diffuseColor.rgb*=1.-.55*show*smoothstep(.05,.026,d)*step(.026,d);
      }`)
      .replace('#include <roughnessmap_fragment>',`
      float span=clad||bare||tread||grate?.34:.26;
      float roughnessFactor=clamp(dull+(skin.g-.5)*span+(broad.r-.5)*.12-.14*polish-.16*age.g+.16*grime,.12,.98);
      roughnessFactor=mix(mix(roughnessFactor,mix(.4,.88,rusty),loss),.93,dust*.8);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(mix(metal,.85*(1.-rusty),loss),0.,max(dust*.8,grime*.4));')
      .replace('#include <normal_fragment_maps>',`
      float relief=wall?.8:clad?1.5:tread||grate?1.1:bare?.2:.12;
      vec3 e1=dFdx(vViewPosition),e2=dFdy(vViewPosition),c1=cross(e2,normal),c2=cross(normal,e1),tu=c1*qx.x+c2*qy.x,tv=c1*qx.y+c2*qy.y;
      float scale=inversesqrt(max(max(dot(tu,tu),dot(tv,tv)),1e-12))*-1.;
      vec2 tilt=(.5-skin.ba)*2.*relief+dome*1.1;
      normal=normalize(normal+(tu*tilt.x+tv*tilt.y)*scale);`)
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance=shine;
      // Old glass: every pane lets through a different share of the light.
      if(kind<.07){vec2 o=spot.xy-source.xy;totalEmissiveRadiance=dawn*(.42+3.4*exp(-o.x*o.x*.02-o.y*o.y*.028))*(.75+.5*broad.r);}
      else if(kind<.15){vec2 cell=floor(vec2((spot.x+spot.z)*1.02,spot.y*.667));totalEmissiveRadiance*=(.12+1.2*pow(fract(sin(dot(cell,vec2(12.99,78.23)))*4375.85),2.))*(.3+broad.r)*(1.-.75*age.b)*(.35+.9*smoothstep(0.,1.,edge.z/3.));}`)
      .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      // The front of the door never sees the light behind it. The shadow map is too coarse for its thin edges.
      if(spot.z<${f(Z0+.9)}&&spot.z>${f(Z0-2.4)}&&abs(spot.x)>gap*.5+.12){reflectedLight.directDiffuse*=0.;reflectedLight.directSpecular*=0.;}`)
      .replace('#include <opaque_fragment>',`
      vec3 up=inverseTransformDirection(normal,viewMatrix);
      outgoingLight=min(outgoingLight-totalEmissiveRadiance+diffuseColor.rgb*(1.-.6*metalnessFactor)*lamplight(spot,up),vec3(1.7))+totalEmissiveRadiance;
      #include <opaque_fragment>`)
  }
  return steel
}

// ---- stencils ----
// Blurred on purpose: the shaders cut them at half height, which keeps the edge sharp at any size.
const WORDS=[['1',1],['2',1],['3',1],['4',1],['5',1],['6',1],['C7',2],['KEEP CLEAR',4],['LAUNCH',4],['SERVICE HALL',5],['16 T',2],['CLEAR HEIGHT 19 M',5],['ARMED ORDNANCE',5],
  ['EAR PROTECTION',5],['HIGH VOLTAGE',4],['CRANE OVERHEAD',5],['NO ENTRY',3],['EXIT',2],['BERTH',2],['>>',2],['HOT SURFACE',4],['STAND CLEAR OF DOORS',6]]
const ROW=192,SHEET=2048
const sketch=(w,h)=>{const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d',{willReadFrequently:true})}
let sheet=null
export function stencils(){
  if(sheet)return sheet
  const flat=sketch(SHEET,SHEET/2),out=sketch(SHEET,SHEET/2),at={}
  flat.fillStyle='#000';flat.fillRect(0,0,SHEET,SHEET);flat.textAlign='center';flat.textBaseline='alphabetic'
  let x=0,y=0
  for(const [text,wide] of WORDS){
    flat.font='900 '+(ROW*.98)+'px "Arial Black",Arial,sans-serif'
    const w=text.length===1?ROW*.8:Math.min(SHEET,wide*ROW*.72)
    if(x+w>SHEET){x=0;y+=ROW}
    flat.save();flat.beginPath();flat.rect(x+4,y+4,w-8,ROW-8);flat.clip();flat.fillStyle='#fff'
    const m=flat.measureText(text).width,k=Math.min(1.12,(w-26)/m);flat.translate(x+w/2,y+ROW*.86);flat.scale(k,1);flat.fillText(text,0,0)
    // The bridges that hold the middle of a cut letter.
    flat.fillStyle='#000';let u=-m/2;for(const c of text){const s=flat.measureText(c).width;if(!'1TIL >VHNM'.includes(c))flat.fillRect(u+s/2-3.5/k,-ROW,7/k,ROW*1.2);u+=s}
    flat.restore();at[text]={rect:[x/SHEET,1-2*(y+ROW)/SHEET,w/SHEET,2*ROW/SHEET],aspect:w/ROW};x+=w
  }
  out.filter='blur(3px)';out.drawImage(flat.canvas,0,0)
  const t=new T.CanvasTexture(out.canvas);t.anisotropy=8
  return sheet={map:t,at}
}
const strokeGLSL=`
uniform sampler2D stencil;
// Line and dash coverage, averaged over the footprint f of a pixel. Thin paint fades instead of shimmering.
float line(float d,float w,float f){return clamp((min(d+f*.5,w)-max(d-f*.5,-w))/f,0.,1.);}
float dash(float x,float period,float duty,float f){return mix(line(mod(x+.5*period,period)-.5*period,period*duty*.5,f),duty,smoothstep(.4,.9,f/period));}
float stencilled(vec4 cell,vec2 p,float f){
  vec2 c=clamp(p,.01,.99);
  float v=texture2D(stencil,cell.xy+c*cell.zw).r;
  return clamp((v-.5)/clamp(f*28.,.05,1.)+.5,0.,1.)*step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5);
}
`
// Paint on steel and concrete: quads that show a word of the sheet. Cut out, not blended, so they belong to the solids.
export function lettering(){
  const m=new T.MeshStandardMaterial({roughness:.7,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,alphaToCoverage:true})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,common,{stencil:{value:stencils().map}})
    s.vertexShader='attribute vec4 cell;attribute vec3 tint;varying vec4 word;varying vec3 hue,spot,faces;varying vec2 on;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      on=uv;word=cell;hue=tint;spot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;faces=mat3(instanceMatrix)*normal;`)
    s.fragmentShader='varying vec4 word;varying vec3 hue,spot,faces;varying vec2 on;\n'+shared+strokeGLSL+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 q=vec2(spot.x+spot.z,spot.y);vec4 wear=texture2D(grit,q*.31),fleck=texture2D(grit,q*1.7);
      float ink=word.z<0.?1.:stencilled(word,on,max(fwidth(on.x)*word.z*10.,fwidth(on.y)));
      diffuseColor=vec4(hue*(.72+.5*wear.r),ink*(1.-.8*smoothstep(.7,.8,wear.r*.45+wear.a*.35+fleck.g*.22+fleck.b*.2)));
      if(diffuseColor.a<.3)discard;`)
      .replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*lamplight(spot,normalize(faces));
      #include <opaque_fragment>`)
  }
  return m
}

// ---- floor ----
const [X0,X1]=HALL.x,[Z0,Z1]=HALL.z
// Everything that happened here in twenty years, seen from above: rubber and soot (r), concrete that steel feet have
// scraped (g), oil (b) and standing water (a).
function pastMap(){
  const k=20,w=(X1-X0)*k,h=(Z1-Z0)*k,rand=lcg(90125),dirt=sketch(w,h),pool=sketch(w,h),at=(x,z)=>[(x-X0)*k,(z-Z0)*k]
  for(const c of [dirt,pool]){c.fillStyle='#000';c.fillRect(0,0,w,h);c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round'}
  const blot=(c,x,z,r,rgb,a,flat=1)=>{
    const [u,v]=at(x,z),q=r*k,g=c.createRadialGradient(0,0,0,0,0,q)
    for(const [s,m] of [[0,1],[.45,.8],[.75,.25],[1,0]])g.addColorStop(s,'rgba('+rgb+','+a*m+')')
    c.save();c.translate(u,v);c.scale(1,flat);c.fillStyle=g;c.fillRect(-q,-q,2*q,2*q);c.restore()
  }
  const trail=(points,wide,rgb,a,c=dirt)=>{
    c.strokeStyle='rgba('+rgb+','+a+')';c.lineWidth=wide*k;c.beginPath()
    points.forEach((p,i)=>{const [u,v]=at(...p);i?c.lineTo(u,v):c.moveTo(u,v)});c.stroke()
  }
  const curve=(p,steps=26)=>new T.CatmullRomCurve3(p.map(([x,z])=>new T.Vector3(x,0,z))).getPoints(steps).map(v=>[v.x,v.z])
  const beside=(line,off)=>line.map(([x,z],i)=>{const [a,b]=line[Math.max(0,i-1)],[c,d]=line[Math.min(line.length-1,i+1)],l=Math.hypot(c-a,d-b)||1;return [x-(d-b)/l*off,z+(c-a)/l*off]})
  // Tyres of loaders: two dark tracks that swing from the aisle to the berths.
  for(let i=0;i<64;i++){
    const z=Z1-4-rand()*78,s=rand()<.5?-1:1,x=(rand()-.5)*11,turn=rand()<.45,end=turn?s*(9+rand()*8):x+(rand()-.5)*5
    const line=curve([[x,z],[x+(rand()-.5),z-5-rand()*4],[turn?(x+end)/2:x+(rand()-.5)*2,z-10-rand()*2],[end,turn?z-11-rand()*2:z-20-rand()*20]]),a=.05+rand()**2*.26,g=.55+rand()*.35,wide=.1+rand()*.12
    for(const o of [-g,g])trail(beside(line,o),wide,'255,0,0',a)
  }
  // The machines walk out of their berths and turn to the door. Their feet drag.
  for(const b of BERTHS)for(let n=0;n<(b.n===6?3:9);n++){
    const s=Math.sign(b.at[0]),lane=s*(1.5+rand()*3.4),z=b.at[1]
    const line=curve([[s*16,z],[s*11.4,z+(rand()-.5)],[s*7.2,z-1.4-rand()*1.6],[lane,z-7-rand()*3],[lane*.8,z-16],[lane*.55,Math.min(z-17,-60)]],60)
    for(const o of [-2.05,2.05]){
      const foot=beside(line,o+(rand()-.5)*.5)
      for(let i=1+(o>0?2:0);i<foot.length-3;i+=5){
        const p=foot.slice(i,i+3),a=.1+rand()*.2,late=1-i/foot.length*.55
        for(let j=0;j<7;j++)trail(beside(p,(rand()-.5)*1.5),.03+rand()**3*.24,'0,255,0',a*late*(.4+rand()))
        blot(dirt,...p[1],1.1+rand()*.5,'0,255,0',.1*late);if(rand()<.6)trail(beside(p,(rand()-.5)*1.4),.1+rand()*.2,'255,0,0',.16*late)
      }
    }
  }
  // Long scratches from things that were dragged.
  for(let i=0;i<150;i++){
    const x=X0+3+rand()*44,z=Z0+4+rand()*78,a=(rand()-.5)*(rand()<.6?.5:3),l=1+rand()**3*9
    trail([[x,z],[x+Math.sin(a)*l*.5+(rand()-.5)*.1,z+Math.cos(a)*l*.5],[x+Math.sin(a)*l,z+Math.cos(a)*l]],.012+rand()**4*.07,'0,255,0',.25+rand()*.5)
  }
  for(const b of BERTHS)for(let i=0;i<13;i++)blot(dirt,b.at[0]+(rand()+rand()-1)*5,b.at[1]+(rand()+rand()-1)*5.6,.18+rand()**2*1.2,'0,0,255',.35+rand()*.6)
  for(let i=0;i<70;i++)blot(dirt,X0+rand()*50,Z0+rand()*86,.1+rand()**3*1.3,'0,0,255',.3+rand()*.6)
  for(let i=0;i<34;i++)blot(dirt,X0+rand()*50,Z0+rand()*86,1.5+rand()*4,'255,0,0',.1+rand()*.16)
  // Rain blows in at the launch door and dries in the hollows. The drains stay wet.
  const wet=(x,z,r,n,a=.55)=>{for(let i=0;i<n;i++)blot(pool,x+(rand()+rand()-1)*r,z+(rand()+rand()-1)*r*1.5,(.3+rand()*.7)*r*.62,'255,255,255',a,1+rand()*.8)}
  wet(0,-55,6,16,.5);wet(-2,-42,3.2,9);wet(2.6,-33,3.6,10);wet(-1.2,-24,2.6,8);wet(1.2,-14.5,3.4,11);wet(-3.4,-7,2.4,7);wet(3.4,1.5,2.6,8);wet(-.6,8.6,2.7,9);wet(2.4,13.6,1.7,6)
  wet(-9.4,-14,1.8,6);wet(9.6,-13.6,2,6);wet(-10,6,1.6,5);wet(10.4,-34,1.9,6);wet(15,-43,3,8);wet(-18,14,2,6);wet(17,13,2.4,7)
  // A trail of small ones where the title looks along the floor at the door.
  wet(1,14.6,.5,5,.75);wet(1.1,11.4,.9,7,.7);wet(.7,6,1.3,8,.7);wet(.9,-3,1.4,7,.7)
  for(const s of [-1,1])for(let i=0;i<46;i++)blot(pool,s*4.9+(rand()-.5)*.7,Z0+rand()*86,.25+rand()*.7,'255,255,255',.3+rand()*.3,1.6)
  const px=new Uint8Array(dirt.getImageData(0,0,w,h).data.buffer),wetness=pool.getImageData(0,0,w,h).data
  for(let i=0;i<px.length;i+=4)px[i+3]=wetness[i]
  const t=new T.DataTexture(px,w,h)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return t
}
export const RAIL=3.2,DRAIN=4.9
export function floorwork(){
  const m=new T.MeshStandardMaterial({roughness:1,metalness:1}),{map,at}=stencils(),cell=t=>'vec4('+at[t].rect.map(f).join()+')'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,common,scans,{past:{value:pastMap()},stencil:{value:map}})
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='#define LIT_MIRROR vec4 seen=vec4(0.);if(material.roughness<.42)seen=mirrorAt(spotAt,bounce,0.);seen.a*=1.-smoothstep(.2,.42,material.roughness);radiance=mix(radiance,seen.rgb,seen.a);\n'+mirror+scansGLSL+'varying vec3 spot;uniform sampler2D past;\n'+shared+strokeGLSL+`
    const vec3 CHALK=vec3(.27,.27,.25),OCHRE=vec3(.36,.17,.025),COAL=vec3(.014,.014,.015);
    `+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=spot.xz,m=vec2(abs(p.x),p.y),fp=max(fwidth(p),vec2(.0004));
      float fx=fp.x,fz=fp.y,fd=max(fx,fz),pix=length(fp)*.7;
      vec4 broad=texture2D(grit,p/33.),near=texture2D(grit,p.yx/5.3+.37),grain=texture2D(grit,p*1.13),mottle=texture2D(grit,p.yx/1.7+.11),old=texture2D(past,vec2((p.x-${f(X0)})/${f(X1-X0)},(p.y-${f(Z0)})/${f(Z1-Z0)}));
      vec4 s1=scanGround(CONCRETE,p/4.),s2=scanGround(CRACKS,p/6.+.31);
      vec3 tint=scanColor(CONCRETE,p/4.).rgb;vec4 age=scan(WEAR,p/2.9);
      // The nearest berth, and the frame of it: a.x from the wall of the hall to the aisle, a.y along the aisle.
      float berth=clamp(floor((-4.-p.y)/20.+.5),0.,2.);vec2 a=vec2(m.x-15.,p.y+4.+20.*berth);
      float number=berth*2.+(p.x<0.?0.:1.);

      // Concrete, poured in slabs between the frames. Some slabs were cast again later.
      vec2 slab=vec2(6.25,${f(BAY)}),g=vec2(p.x,${f(Z1)}-p.y)/slab,id=floor(g);g=(fract(g)-.5)*slab;
      vec3 dice=fract(sin(vec3(dot(id,vec2(12.71,31.17)),dot(id,vec2(26.95,18.33)),dot(id,vec2(41.92,37.19))))*4375.85453);
      float split=smoothstep(.46,.62,near.a*.35+broad.a*.65+(dice.z-.5)*.3),jointed=max(line(slab.x*.5-abs(g.x),.012,fx),line(slab.y*.5-abs(g.y),.012,fz));
      vec4 ground=mix(s1,s2,split);
      float pores=mix(s1.r*2.,s2.r*2.,split);vec3 body=tint*pores*pores*(.55+.9*grain.g)*(.42+1.15*mottle.r)*(1.+.8*grain.b*grain.b+.5*mottle.b)*(.1+.17*broad.r)*(.66+.62*dice.x)*mix(vec3(1.),vec3(1.04,.99,.92),dice.y);
      float rough=.8+(ground.g-.5)*.26+(mottle.r-.5)*.3,bright=0.;
      vec2 tilt=(.5-ground.ba)*2.*mix(.7,1.2,split);

      // Steel in the floor: checker plates under each machine, two rails along the aisle, and gratings over the drains.
      vec2 plate=vec2(1.75,2.2),h=(fract((a+vec2(3.5,4.4))/plate)-.5)*plate;
      float deck=step(abs(a.x),3.5)*step(abs(a.y),4.4),lip=min(plate.x*.5-abs(h.x),plate.y*.5-abs(h.y));
      float rail=line(m.x-${f(RAIL)},.055,fx),groove=line(m.x-${f(RAIL-.1)},.045,fx),drain=line(m.x-${f(DRAIN)},.21,fx),frame=line(abs(m.x-${f(DRAIN)})-.235,.025,fx);
      if(deck>0.){
        vec4 t=scan(TREAD,(p+a.yx*0.)/1.5);vec3 c=scanColor(TREAD,p/1.5).rgb;
        body=c*t.r*2.*(.24+.3*near.r)*vec3(.95,.97,1.);rough=.5+(t.g-.5)*.34;tilt=(.5-t.ba)*2.;bright=.85;
        float gapped=1.-smoothstep(.004,.004+fd,lip);
        body=mix(body,vec3(.012),gapped);bright*=1.-gapped;
        vec2 bolt=abs(h)-plate*.5+.12;float knob=length(bolt);
        body*=1.-.6*smoothstep(.045,.03,knob)*step(.02,knob);
      }
      if(drain>0.&&deck<1.){
        vec4 t=scan(GRATE,p.yx/1.6);float hole=1.-smoothstep(.12,.3,scanColor(GRATE,p.yx/1.6).a);
        vec3 c=scanColor(GRATE,p.yx/1.6).rgb*t.r*.5*(1.-.93*hole);
        body=mix(body,c,drain);rough=mix(rough,.5,drain);bright=mix(bright,.2*(1.-hole),drain);tilt=mix(tilt,(.5-t.ab)*2.*.7,drain);
      }
      body=mix(body,vec3(.035),frame*.8);
      body=mix(body,vec3(.36,.35,.34)*(.7+.6*near.r),rail);rough=mix(rough,.24+.2*near.a,rail);bright=mix(bright,.95,rail);tilt*=1.-rail;
      body=mix(body,vec3(.006),groove);rough=mix(rough,.95,groove);
      body=mix(body,vec3(.02,.019,.018),jointed*(1.-deck)*.9);

      // Paint.
      float chalk=0.,ochre=0.,coal=0.,hatch=dash((p.x+p.y)*.7071,.9,.5,fd);
      chalk=max(chalk,line(m.x-5.6,.06,fx));chalk=max(chalk,line(m.x-7.4,.06,fx));
      ochre=max(ochre,line(p.x,.08,fx)*dash(p.y,4.,.55,fz)*step(-52.,p.y));
      // The box of a berth: a line all around and a striped edge towards the aisle.
      float inX=line(a.x+.2,5.9,fx),inZ=line(a.y,5.95,fz);
      ochre=max(ochre,max(line(abs(a.y)-5.9,.07,fz)*inX,line(a.x-5.6,.07,fx)*inZ));
      float edging=line(a.x+6.1,.42,fx)*inZ;ochre=max(ochre,edging*hatch);coal=max(coal,edging*(1.-hatch));
      // Its number, upright for a person who comes in from the far end.
      vec2 n=vec2(p.x-sign(p.x)*10.35,-(a.y-3.1))/vec2(2.05,4.2)+.5;
      vec4 digit=number<.5?${cell('1')}:number<1.5?${cell('2')}:number<2.5?${cell('3')}:number<3.5?${cell('4')}:number<4.5?${cell('5')}:${cell('6')};
      chalk=max(chalk,stencilled(digit,n,max(fx/2.05,fz/4.2)));
      // In front of the launch door.
      float sill=line(p.y+58.3,1.1,fz)*step(m.x,13.);ochre=max(ochre,sill*hatch);coal=max(coal,sill*(1.-hatch));
      ochre=max(ochre,line(p.y+56.9,.09,fz)*step(m.x,13.));
      chalk=max(chalk,stencilled(${cell('KEEP CLEAR')},vec2(p.x/9.6,-(p.y+53.6)/3.4)+.5,max(fx/9.6,fz/3.4)));
      chalk=max(chalk,stencilled(${cell('LAUNCH')},vec2(p.x/4.4,-(p.y-6.2)/2.6)+.5,max(fx/4.4,fz/2.6)));
      float arrow=abs(p.x)*1.5-(p.y-1.2);chalk=max(chalk,line(arrow-.8,.55,fd*1.8)*line(p.y-2.7,1.5,fz));

      // Boots, tyres and steel feet polish the aisle.
      rough*=1.-.3*smoothstep(3.1,1.2,m.x)*(.35+.65*near.a)*(1.-rail);
      float scraped=old.g*(.35+.8*near.b+.6*s1.r),keep=smoothstep(.62,.4,near.r*.3+near.a*.25+s1.r*.24+old.g*.55+split*.12)*(1.-.55*jointed);
      keep*=.86-.5*smoothstep(.35,.8,near.b);
      float laid=min(1.,chalk+ochre+coal)*keep*(1.-drain)*(1.-rail)*(1.-groove);
      vec3 paint=(CHALK*chalk+OCHRE*ochre+COAL*coal)/max(.001,chalk+ochre+coal);
      body=mix(body,paint*(.45+ground.r*.8),laid*.88);rough=mix(rough,.6+(ground.g-.5)*.3,laid);bright*=1.-laid;tilt*=1.-.35*laid;

      // Dirt on all of it.
      float soot=clamp(old.r*1.9*(.4+1.1*near.r)*(.5+ground.r)+.4*smoothstep(.5,.9,age.b*.6+broad.a*.5),0.,1.),oil=smoothstep(.34,.72,old.b+(near.a-.5)*.55+(near.r-.5)*.3);
      body=mix(body,body*.8+vec3(.04,.039,.037),min(1.,scraped)*.6*(1.-deck));rough-=.2*min(1.,scraped);
      body+=vec3(.06,.058,.054)*age.g*(1.-bright)*(.3+scraped);rough-=.14*age.g;
      body*=1.-.72*soot;
      body*=mix(1.,.8,smoothstep(.42,.8,near.a*.6+ground.r*.4)*(1.-bright));
      float damp1=smoothstep(.22,.42,old.a+(near.r-.5)*.3+(s1.r-.5)*.14),wet=smoothstep(.45,.6,old.a+(near.r-.5)*.34+(ground.r-.5)*.3-.4*rail);
      body*=1.-.5*damp1*(1.-bright*.7);
      body=mix(body,vec3(.009,.0085,.008),oil*.86);rough=mix(rough,.3+.2*near.r,oil*.8);tilt*=1.-.7*oil;
      rough=mix(rough,rough*.72,damp1);rough=mix(rough,.055,wet);tilt*=1.-.965*wet;
      diffuseColor.rgb=body;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.05,.98);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=bright*(1.-oil)*(1.-wet*.8);')
      .replace('#include <normal_fragment_maps>','vec3 up=normalize(vec3(tilt.x,1.,tilt.y));normal=normalize(mat3(viewMatrix)*up);')
      // Dust and pores swallow the glare of a low lamp. Water and steel do not.
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      reflectedLight.directSpecular*=mix(.5*pores*pores*(1.-.7*soot)*(.6+.8*near.r),1.,max(max(wet,bright),oil*.6));
      // Bright concrete keeps its grain.
      reflectedLight.directDiffuse/=1.+.75*max(reflectedLight.directDiffuse.g,0.);`)
      .replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*(1.-.7*metalnessFactor)*lamplight(spot,up);
      outgoingLight=min(outgoingLight,vec3(5.));
      #include <opaque_fragment>`)
  }
  return m
}
