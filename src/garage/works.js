// What the berths and the gun wall share: finishes, one worn-steel material, moving copies, hoses, signs,
// and the way heavy things move.
import * as T from 'three'
import {flatShade, prism, tubeAlong} from '../../geometry-quality-kit/procedural-mesh.js'
import {compact} from '../mech/build.js'
import {LAYER, scans, scansGLSL} from '../render/scans.js'
import {lit} from '../render/lit.js'
import {O, PI, finishes as basic, nut, rect} from './kit.js'

export const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
const {STEEL,CAST,RUBBER,PAINT,HOSE,TREAD,CLAD}=LAYER
// Layers of this file only: open grating with its bars along z or along x, and wire mesh.
const GRATE_Z=20,GRATE_X=21,MESH=22
// Which circuit a lamp hangs on. Every copy of a piece has its own four levels, see put().
export const WORK=0,GREEN=1,AMBER=2,RED=3
// Colour, metallic share, roughness, light, its strength. Then the scanned surface, and the circuit of a lamp.
const FINISHES={
  ...basic,
  steel:[0x424a50,.1,.6],deep:[0x282e33,.1,.62],iron:[0x25272a,.7,.58,0,0,CAST],gap:[0x060708,0,.9,0,0,RUBBER],bright:[0x9b9fa2,.85,.34,0,0,STEEL],
  galv:[0x747a7d,.45,.5,0,0,STEEL],tread:[0x6a6d6e,.3,.55,0,0,TREAD],
  ochre:[0x9a6a1c,.05,.56],signal:[0x7d2415,.05,.55],sage:[0x46534b,.08,.6],blue:[0x24405a,.08,.56],chalk:[0xa9a89d,.02,.66],primer:[0x5d5f5a,.02,.75],
  rubber:[0x16171a,0,.8,0,0,RUBBER],line:[0x101113,0,.62,0,0,HOSE],brass:[0xa07a3a,.92,.36,0,0,STEEL],chrome:[0xc8ccd0,1,.14,0,0,STEEL],
  grateZ:[0x777d80,.5,.48,0,0,GRATE_Z],grateX:[0x777d80,.5,.48,0,0,GRATE_X],mesh:[0x5a5f62,.8,.5,0,0,MESH],sheet:[0x3c4347,.15,.6,0,0,CLAD],
  flood:[0xffffff,0,.3,0xffe3bd,8,PAINT,WORK],strip:[0xffffff,0,.3,0xffd9a6,7,PAINT,WORK],
  green:[0x9fd8b0,0,.4,0x2dff78,4,PAINT,GREEN],amber:[0xd89a60,0,.4,0xff8420,7,PAINT,AMBER],red:[0xc06050,0,.4,0xff1e0e,6,PAINT,RED]
}
// The geometry of one piece. draw(f) gets a Forge with the finishes above, or with those of `more`.
export function cast(draw,more={}){
  const finishes={...FINISHES,...more},base=()=>({base:new T.Matrix4(),frame:new T.Matrix4()})
  const {geometry,pieces}=compact({id:'dock',finishes,parts:{body:base()},build(f){f.kit.lite=false;draw(f.part('body'))}})
  const stuff=new Uint8Array(geometry.attributes.position.count*2)
  for(const {mat,vertices:[from,n]} of pieces){
    const [,,,,,layer=PAINT,line=WORK]=finishes[mat]
    for(let i=from;i<from+n;i++){stuff[i*2]=layer;stuff[i*2+1]=line}
  }
  geometry.setAttribute('stuff',new T.BufferAttribute(stuff,2))
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight')
  return geometry
}

// ---- drawing ----
// The turn that points +z along v and keeps y up.
export function facing(v){
  const z=new T.Vector3(...v).normalize(),x=new T.Vector3(z.z,0,-z.x);if(x.lengthSq()<1e-8)x.set(1,0,0)
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x.normalize(),new T.Vector3().crossVectors(z,x),z))
}
const way=(p,q)=>q.map((n,i)=>n-p[i])
// A box. A long thin one has no ends: they sit in other steel, and there are thousands.
const BOX=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[3,0,4,7]]
export function bar(f,mat,p,w,h,d,turn=O){
  const verts=[-1,1].flatMap(z=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[x*w/2,y*h/2,z*d/2])),long=Math.max(w,h,d),thick=[w,h,d].sort((a,b)=>b-a)[1]
  const ends=long<9*thick?-1:long===d?0:long===h?2:4
  return f.at(p,turn).add(mat,flatShade({verts,faces:BOX.filter((_,i)=>i>>1!==ends>>1||ends<0)}))
}
// A bar from p to q, w wide and h high. A pipe is round.
export const strut=(f,mat,p,q,w=.12,h=w)=>bar(f,mat,p.map((n,i)=>(n+q[i])/2),w,h,Math.hypot(...way(p,q)),facing(way(p,q)))
export const pipe=(f,mat,p,q,r,n=8)=>f.at(p,facing(way(p,q))).turn(mat,O,'z',[[r,0],[r,Math.hypot(...way(p,q))]],n)

// ---- steelwork that both use ----
// A column of three plates, its flanges facing z.
export function column(f,mat,x,z,y0,y1,w=.3,d=w,t=.035){
  const h=y1-y0,y=(y0+y1)/2
  for(const s of [-1,1])bar(f,mat,[x,y,z+s*(d-t)/2],w,h,t)
  bar(f,mat,[x,y,z],t,h,d-2*t)
}
export const band=(f,mat,p,a,r,w,n=12)=>f.turn(mat,p,a,[[r,-w/2],[r,w/2]],n)
// A guard rail along x, 1.1 m high, with a kick plate.
export function rail(f,p,l,turn=O){
  const g=f.at(p,turn),n=Math.max(1,Math.round(l/2))
  for(const y of [.55,1.08])bar(g,'ochre',[0,y,0],l,.045,.045)
  for(let i=0;i<=n;i++)bar(g,'ochre',[(i/n-.5)*(l-.05),.54,0],.05,1.08,.05)
  bar(g,'steel',[0,.07,0],l,.14,.012)
}
export const ALONG=[0,PI/2,0]
// Hazard stripes as slanted plates on a dark ground, facing z.
export function stripes(f,p,w,h,turn=O,pitch=h*1.1){
  const g=f.at(p,turn),n=Math.floor(w/pitch/2),verts=[],faces=[]
  bar(g,'iron',O,w,h,.012)
  for(let i=0;i<n;i++){const x=(i-(n-1)/2)*2*pitch,o=verts.length;for(const [a,b] of [[-pitch/2-h*.4,-h/2],[pitch/2-h*.4,-h/2],[pitch/2+h*.4,h/2],[h*.4-pitch/2,h/2]])verts.push([x+a,b,.009]);faces.push([o,o+1,o+2,o+3])}
  g.add('ochre',flatShade({verts,faces}))
}
// A lamp under a walkway: a housing with a bright glass that looks down.
export function bulkhead(f,p,l=.7,turn=O){
  const g=f.at(p,turn)
  bar(g,'iron',[0,.05,0],.2,.08,l+.1);bar(g,'strip',[0,-.005,0],.11,.03,l)
  for(const z of [-.3,.3])bar(g,'bright',[0,-.02,z*l],.19,.012,.012)
}
// A work light with cooling ribs, shining along `to`.
export function floodlight(f,p,to,r=.2){
  const g=f.at(p,facing(to))
  g.turn('iron',O,'z',[[r*.55,-r*1.1],[r*1.02,-.02],[r*1.12,r*.35],[r*.96,.04]],9);band(g,'flood',[0,0,.04],'z',r*.95,.02,9)
  for(const x of [-.4,.4])bar(g,'iron',[x*r*2,0,r*.36],.014,r*2,.014);for(const s of [-1,1])bar(g,'steel',[s*r*1.22,0,-r*.3],.03,.09,r*1.5)
}
// A shaded lamp on a bent pipe that lights a sign below it.
export function gooseneck(f,p,out=.55){
  const k=out/.55,g=f.at(p,O,[k,k,k])
  pipe(g,'iron',O,[0,.2,.33],.018,5);pipe(g,'iron',[0,.2,.33],[0,.08,.55],.018,5)
  const h=g.at([0,.06,.55],[.5,0,0]);h.turn('sage',O,'y',[[.17,-.1],[.15,-.06],[.05,.03],[.03,.09]],9);band(h,'flood',[0,-.095,0],'y',.1,.012,8)
}
// Red, amber and green over each other, as on a machine tool.
export function stack(f,p){
  const g=f.at(p)
  pipe(g,'galv',O,[0,.3,0],.025,6);for(const [i,m] of ['green','amber','red'].entries())g.turn(m,[0,.36+i*.14,0],'y',[[.06,-.055],[.066,.05]],8);band(g,'iron',[0,.79,0],'y',.07,.06,8)
}
export function cage(f,x,z,y0,y1){
  // The ladder stands .2 in front of z. Rungs .3 apart, hoops from head height on.
  for(const s of [-1,1])bar(f,'ochre',[x+s*.23,(y0+y1)/2,z+.2],.06,y1-y0,.02)
  for(let y=y0+.3;y<y1;y+=.3)bar(f,'bright',[x,y,z+.2],.44,.026,.026)
  for(let y=y0+.4;y<y1;y+=2.4)for(const s of [-1,1])bar(f,'steel',[x+s*.23,y,z+.1],.05,.05,.2)
  const arc=r=>Array.from({length:7},(_,i)=>[Math.cos(PI*i/6)*r,Math.sin(PI*i/6)*r*1.12]),hoop=[...arc(.375),...arc(.36).reverse()]
  for(let y=y0+2.3;y<y1+.1;y+=1.1)f.at([x,y,z+.2],[PI/2,0,0]).add('ochre',flatShade(prism(hoop,-.03,.03)))
  for(const a of [.12,.31,.5,.69,.88])bar(f,'ochre',[x+Math.cos(PI*a)*.368,(y0+2.3+y1)/2,z+.2+Math.sin(PI*a)*.368*1.12],.035,y1-y0-2.3,.012,[0,PI/2-PI*a,0])
}
// A big plate with a frame of angle bars, on the outside of a tower.
export function clad(f,p,w,h,turn=O,mat='steel'){
  const g=f.at(p,turn)
  g.plate(mat,'z',rect(w,h),-.02,.02,.008);for(const s of [-1,1]){bar(g,'deep',[s*(w/2-.04),0,-.05],.07,h,.07);bar(g,'deep',[0,s*(h/2-.04),-.05],w,.07,.07)}
}

// ---- the material ----
// Painted steel that has worked for years: chips down to dark metal with a rim of rust, thicker near the
// floor and on narrow edges, grime that runs down, dust on top. `open` cuts gratings and wire mesh.
// `near` gives the small lamps of a place, as [x,y,z,power,circuit], in the frame that `fold` makes of a point
// in the world. They light only what they hang on, so they cost no light of the scene.
const vertex=`
attribute vec4 finish;attribute vec3 glow;attribute vec2 stuff;
#ifdef USE_SKINNING
#define lamps vec4(boneMatX[0].w,boneMatX[1].w,boneMatX[2].w,boneMatX[3].w)
#else
attribute vec4 lamps;
#endif
varying vec4 coat;varying vec3 shine,spot,local,side,toEye;flat varying vec2 made;flat varying vec4 circuit;flat varying mat3 turn;
`
const spots=`
#include <begin_vertex>
mat4 own=mat4(1.);float which=0.;
#if defined(USE_INSTANCING)
own=instanceMatrix;which=float(gl_InstanceID);
#elif defined(USE_SKINNING)
own=boneMatX;which=skinIndex.x;
#endif
mat3 copy=mat3(own);vec3 size=vec3(length(copy[0]),length(copy[1]),length(copy[2]));copy=mat3(copy[0]/size.x,copy[1]/size.y,copy[2]/size.z);
coat=finish;made=stuff;circuit=lamps;side=normal;
shine=glow*finish.z*8.*(stuff.y<.5?lamps.x:stuff.y<1.5?lamps.y:stuff.y<2.5?lamps.z:lamps.w);
turn=mat3(modelViewMatrix)*copy;
spot=(modelMatrix*vec4((own*vec4(position,1.)).xyz,1.)).xyz;
local=position*size+which*vec3(3.71,0.,5.13);
toEye=(cameraPosition-spot)*mat3(modelMatrix)*copy;`
const pars=`
varying vec4 coat;varying vec3 shine,spot,local,side,toEye;flat varying vec2 made;flat varying vec4 circuit;flat varying mat3 turn;
`
const colour=`
#include <color_fragment>
vec3 flat_=normalize(side),bump=vec3(0.),lean=abs(flat_);
vec2 q=lean.y>.72?local.xz:lean.x>lean.z?local.zy:local.xy;
float rough=coat.y,metal=coat.x,relief=.12;
#ifdef OPEN
if(made.x>19.5){
  // Bars .03 deep. How far a look through them slips sideways decides whether it gets past. Far away the
  // bars grow, so that they never get thinner than a pixel, and as much stays open as before.
  bool wire=made.x>21.5,along=made.x<20.5;
  float a=along?local.x:local.z,b=along?local.z:local.x,slip=-.03*(along?toEye.x:toEye.z)/max(abs(toEye.y),.02);
  if(wire){a=q.x+q.y;b=q.x-q.y;slip=0.;}
  float pitch=wire?.07:.042,rod=wire?.07:.105,grow=exp2(ceil(max(0.,log2(max(fwidth(a),fwidth(b))*3.2/pitch))));
  float w=slip/pitch,u=fract(a/(pitch*grow)),v=fract(b/(rod*grow)),thick=wire?.13:.14,reach=clamp(w,-1.,1.);
  bool top=u<thick,cross=v<(wire?.13:.09);
  bool side_=reach>0.?u+reach>1.:u+reach<thick;
  if(!top&&!cross&&!side_&&(lean.y>.5||wire))discard;
  if(!top&&!cross&&!wire&&lean.y>.5){
    float deep=reach>0.?(1.-u)/reach:(u-thick)/max(-reach,1e-3);
    flat_=(along?vec3(1.,0.,0.):vec3(0.,0.,1.))*-sign(slip);diffuseColor.rgb*=mix(.8,.3,clamp(deep,0.,1.));
    normal_=turn*flat_;
  }
  vec4 s=scan(STEEL,q/1.3);diffuseColor.rgb*=s.r*2.;rough+=(s.g-.5)*.3;
}else
#endif
{
  float layer=made.x,metres=layer==PAINT?1.4:layer==STEEL?1.6:layer==CAST?1.2:layer==TREAD?1.5:layer==HOSE?.5:layer==CLAD?3.:1.;
  vec4 s=scanBox(layer,local/metres,flat_,bump),wear=scan(WEAR,q/2.3+.17);
  // A change of direction within a few centimetres is a narrow edge or a thin pipe.
  float bend=smoothstep(9.,38.,length(fwidth(side))/max(length(fwidth(local)),1e-4));
  float foot=1.-smoothstep(0.,2.2,spot.y+(wear.b-.5)*2.),up=flat_.y>.7?1.:0.,painted=layer==PAINT?coat.w*step(shine.x+shine.y+shine.z,.001):0.;
  float amount=painted*(.012+.10*foot+.30*bend+.05*up),bare=scanChips(wear.r,amount),rust=scanChips(wear.r,amount*2.1+.01*painted)*(1.-bare);
  float grime=smoothstep(.42,.78,wear.b),run=smoothstep(.5,.8,wear.a)*(1.-lean.y);
  diffuseColor.rgb*=mix(1.,s.r*2.,layer==PAINT?.75:1.);
  diffuseColor.rgb*=1.-(.34*grime+.30*run)*(layer==PAINT?1.:.5);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.045,.018)*(.5+s.r),rust*.8);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.128,.124)*s.r*2.,bare);
  diffuseColor.rgb+=wear.g*.035*(1.-metal);
  float dust=(up*.34+foot*.3)*(.35+wear.b)*(layer==HOSE||layer==RUBBER?1.4:1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.082,.075,.064),clamp(dust,0.,.6));
  metal=mix(metal,.85,bare)*(1.-.7*clamp(dust,0.,1.));
  rough=mix(rough+(s.g-.5)*(layer==PAINT?.36:.34)-.1*wear.g+.14*grime*painted,.44,bare*.8);rough=mix(rough,.95,clamp(dust+rust*.6,0.,.8));
  relief=layer==TREAD||layer==CLAD?1.1:layer==HOSE?.45:layer==RUBBER?.3:layer==CAST?.32:.1;
}`
const lamplight=(near,fold)=>`
{
  const vec4 LAMP[${near.length}]=vec4[](${near.map(([x,y,z,p])=>`vec4(${[x,y,z,p].map(n=>n.toFixed(3)).join()})`).join()});
  const float LINE[${near.length}]=float[](${near.map(l=>(l[4]??0).toFixed(1)).join()});
  vec3 at;mat3 back;fold(spot,at,back);
  IncidentLight small;small.visible=true;
  for(int i=0;i<${near.length};i++){
    vec3 d=LAMP[i].xyz-at;float r2=dot(d,d),fade=max(0.,1.-r2/30.);
    if(fade<=0.)continue;
    // They hang under something, so they shine down and to the sides.
    d*=inversesqrt(r2);float hood=smoothstep(-.12,.3,d.y);
    vec3 c=LINE[i]<.5?vec3(1.,.8,.56)*circuit.x:vec3(.12,1.,.4)*circuit.y*.4+vec3(1.,.42,.08)*circuit.z+vec3(1.,.07,.03)*circuit.w;
    small.direction=normalize(mat3(viewMatrix)*(back*d));small.color=c*LAMP[i].w*fade*fade*hood/(r2+.12);
    RE_Direct(small,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  }
}`
const known=new Map()
export function gear({open=false,near=[],fold=''}={}){
  const key='gear'+open+fold+near.join()
  if(known.has(key))return known.get(key)
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  if(open)m.defines={...m.defines,OPEN:1}
  m.customProgramCacheKey=()=>key
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,scans)
    s.vertexShader=vertex+s.vertexShader.replace('#include <begin_vertex>',spots)
    s.fragmentShader=pars+scansGLSL+(near.length?`void fold(vec3 w,out vec3 at,out mat3 back){${fold}}\n`:'')+s.fragmentShader
      .replace('#include <color_fragment>','vec3 normal_=vec3(0.);'+colour)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.12,.98);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>','if(normal_!=vec3(0.))normal=normalize(normal_);normal=normalize(normal+turn*bump*relief);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=shine;')
      .replace('#include <lights_fragment_end>',(near.length?lamplight(near,fold):'')+'\n#include <lights_fragment_end>')
  }
  known.set(key,lit(m))
  return m
}

// ---- copies ----
const frame=new T.Object3D(),ONE=[1,1,1,1]
export const place=(at,yaw=0)=>{frame.position.set(...at);frame.rotation.set(0,yaw,0);frame.scale.setScalar(1);frame.updateMatrix();return frame.matrix.clone()}
// Copies of a piece that stand still. mesh.lamps(i,work,green,amber,red) sets the four circuits of copy i.
export function put(parent,geometry,matrices,{material=gear(),shadow=true}={}){
  const mesh=new T.InstancedMesh(geometry,material,matrices.length)
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
  const levels=new T.InstancedBufferAttribute(new Float32Array(matrices.length*4).fill(1),4)
  geometry.setAttribute('lamps',levels)
  mesh.lamps=(i,...v)=>{const a=levels.array,o=i*4;if(v.some((n,k)=>Math.abs(a[o+k]-n)>.004)){a.set(v,o);levels.needsUpdate=true}}
  mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.userData.still=true
  mesh.computeBoundingSphere()
  parent.add(mesh)
  return mesh
}
// Everything that moves on its own, in one mesh and one draw call: a skinned mesh with one bone per copy of a
// piece. Skinning never reads the last row of a bone's matrix, so that row holds the copy's four lamp circuits.
export class Rig{
  constructor(){this.pieces=[];this.count=0}
  // n copies of a piece. The handle sets copy i with place(i,matrix) and lamps(i,work,green,amber,red).
  add(name,geometry,n=1){
    const first=this.count;this.pieces.push({name,geometry,n,first});this.count+=n
    return {
      place:(i,m)=>{const a=this.data,o=(first+i)*16;for(let k=0;k<16;k++)if((k&3)!==3)a[o+k]=m.elements[k];this.wet()},
      lamps:(i,...v)=>{const a=this.data,o=(first+i)*16;v.forEach((n,k)=>{a[o+k*4+3]=n});this.wet()}
    }
  }
  wet(){if(this.bones.boneTexture)this.bones.boneTexture.needsUpdate=true}
  build(parent,material=gear()){
    const names=['position','normal','color','finish','glow','stuff'],sum=k=>this.pieces.reduce((s,p)=>s+p.n*k(p.geometry),0),total=sum(g=>g.attributes.position.count),g=new T.BufferGeometry()
    const out=Object.fromEntries(names.map(k=>{const {itemSize,array}=this.pieces[0].geometry.attributes[k];return [k,new T.BufferAttribute(new array.constructor(total*itemSize),itemSize)]}))
    const bone=new Uint16Array(total*4),weight=new Uint8Array(total*4),index=new Uint32Array(sum(g=>g.index.count))
    let v=0,t=0
    for(const {geometry:q,n,first} of this.pieces)for(let c=0;c<n;c++){
      const many=q.attributes.position.count
      for(const k of names)out[k].array.set(q.attributes[k].array,v*out[k].itemSize)
      for(let i=v;i<v+many;i++){bone[i*4]=first+c;weight[i*4]=255}
      for(const i of q.index.array)index[t++]=i+v
      v+=many
    }
    for(const k of names)g.setAttribute(k,out[k])
    g.setAttribute('skinIndex',new T.BufferAttribute(bone,4));g.setAttribute('skinWeight',new T.BufferAttribute(weight,4,true));g.setIndex(new T.BufferAttribute(index,1))
    const still=new T.Bone(),mesh=this.mesh=new T.SkinnedMesh(g,material),bones=this.bones=new T.Skeleton(Array(this.count).fill(still),Array.from({length:this.count},()=>new T.Matrix4()))
    bones.computeBoneTexture();bones.update=()=>{}            // place() writes the matrices, there are no bones to read
    this.data=bones.boneTexture.image.data;this.data.fill(0)
    mesh.bind(bones,new T.Matrix4());mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
    parent.add(mesh)
    return mesh
  }
}

// ---- how heavy things move ----
// From 0 to 1: it breaks loose slowly, gathers speed, hits the stop and rebounds a little.
export function heave(u,bounce=.045){
  if(u<=0)return 0
  if(u>=1)return 1
  const hit=.8
  if(u<hit)return (u/hit)**2.3
  const t=(u-hit)/(1-hit)
  return 1-bounce*(t<.62?Math.sin(t/.62*Math.PI):.3*Math.sin((t-.62)/.38*Math.PI))
}
// The way back: a gentle start, a long run, and a firm press at the end.
export function press(u){
  if(u<=0)return 0
  if(u>=1)return 1
  return u<.86?1.012*(1-Math.cos(u/.86*Math.PI))/2:1.012-.012*T.MathUtils.smoothstep(u,.86,1)
}

// ---- hoses ----
// Each hose is a chain of points with weight that hangs from `from`. While `plug` holds, its end sits on
// `to`. All hoses share one mesh, and only those that still swing are worked out.
const STEP=1/90,NODES=15,SIDES=5
export class Hoses{
  // specs: {from,to,r,length,loose,keep(points,i)}. `loose` is its length once it is unplugged and reeled in.
  // Without `to` it hangs loose from the start.
  constructor(parent,specs,material){
    this.list=specs.map(s=>{
      const h={...s,plug:s.to?1:0,reel:s.to?s.length:s.loose,awake:1,ease:1,p:new Float32Array(NODES*3),o:new Float32Array(NODES*3)},to=s.to??s.from.map((n,k)=>k===1?n-s.loose:n)
      for(let i=0;i<NODES;i++)for(let k=0;k<3;k++){const t=i/(NODES-1);h.p[i*3+k]=h.o[i*3+k]=s.from[k]+(to[k]-s.from[k])*t-(k===1&&s.to?Math.sin(t*Math.PI)*.5:0)}
      return h
    })
    // A straight tube gives the triangles. Its rings follow the points from then on. The last rings are the coupling.
    const ring=Array.from({length:SIDES},(_,i)=>[Math.cos(i/SIDES*2*Math.PI),Math.sin(i/SIDES*2*Math.PI)])
    const {faces}=tubeAlong(Array.from({length:NODES+3},(_,i)=>[0,0,i]),ring,{up:[0,1,0]}),RINGS=NODES+3
    this.rings=RINGS
    const count=specs.length*RINGS*SIDES,g=this.geometry=new T.BufferGeometry(),index=[]
    const data=(size,Kind,norm)=>new T.BufferAttribute(new Kind(count*size),size,norm)
    for(const [name,a] of Object.entries({position:data(3,Float32Array),normal:data(3,Float32Array),color:data(3,Float32Array),finish:data(4,Float32Array),glow:data(3,Float32Array),stuff:data(2,Uint8Array)}))g.setAttribute(name,a)
    specs.forEach((s,h)=>{
      for(const f of faces)if(f.length<=4)for(let k=2;k<f.length;k++)index.push(...[f[0],f[k-1],f[k]].map(i=>i+h*RINGS*SIDES))
      for(let i=0;i<RINGS*SIDES;i++){
        const o=h*RINGS*SIDES+i,metal=i>=(RINGS-4)*SIDES,c=new T.Color(metal?0x8a8f92:s.color??0x101113)
        g.attributes.color.setXYZ(o,c.r,c.g,c.b);g.attributes.finish.setXYZW(o,metal?.9:0,metal?.4:.62,0,0);g.attributes.stuff.setXY(o,metal?STEEL:HOSE,WORK)
      }
    })
    g.setIndex(index);g.attributes.position.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage)
    this.mesh=put(parent,g,[new T.Matrix4()],{material});this.mesh.userData.still=false
    this.spare=0
    for(const h of this.list)for(let i=0;i<260;i++)this.step(h)
    this.list.forEach((h,i)=>{h.awake=0;this.draw(h,i)})
    g.computeBoundingSphere();this.mesh.computeBoundingSphere();this.mesh.boundingSphere.radius+=8
  }
  pull(i){const h=this.list[i];if(h.plug){h.plug=0;h.awake=6;h.o[NODES*3-1]+=.03*(1+i%3)}}      // a kick away from the mech
  join(i){const h=this.list[i];if(!h.plug){h.plug=1;h.awake=6;h.ease=0;h.start=[...h.p.slice(-3)]}}
  step(h){
    const {p,o}=h,n=NODES,want=h.plug?h.length:h.loose??h.length
    h.reel+=T.MathUtils.clamp(want-h.reel,-STEP*2.6,STEP*3.4)
    const link=h.reel/(n-1)
    for(let i=1;i<n;i++)for(let k=0;k<3;k++){
      const j=i*3+k,v=(p[j]-o[j])*.991;o[j]=p[j];p[j]+=v-(k===1?9.8*STEP*STEP:0)
    }
    if(h.plug){
      h.ease=Math.min(1,h.ease+STEP/1.1);const e=T.MathUtils.smootherstep(h.ease,0,1),s=h.start??h.to
      for(let k=0;k<3;k++)p[(n-1)*3+k]=o[(n-1)*3+k]=s[k]+(h.to[k]-s[k])*e+(k===1?Math.sin(e*Math.PI)*.25:0)
    }
    for(let round=0;round<14;round++){
      for(let k=0;k<3;k++)p[k]=h.from[k]
      for(let i=1;i<n;i++){
        const a=(i-1)*3,b=i*3,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.hypot(x,y,z)||1e-6,fixA=i===1,fixB=h.plug&&i===n-1
        const c=(l-link)/l*(fixA||fixB?1:.5)
        if(!fixA){p[a]+=x*c;p[a+1]+=y*c;p[a+2]+=z*c}
        if(!fixB){p[b]-=x*c;p[b+1]-=y*c;p[b+2]-=z*c}
      }
      // A hose resists a kink: every second point is pushed apart when they come too close.
      for(let i=2;i<n;i++){
        const a=(i-2)*3,b=i*3,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.hypot(x,y,z)||1e-6,least=link*1.86
        if(l>=least)continue
        const c=(l-least)/l*.22
        if(i>2){p[a]+=x*c;p[a+1]+=y*c;p[a+2]+=z*c}
        if(!(h.plug&&i===n-1)){p[b]-=x*c;p[b+1]-=y*c;p[b+2]-=z*c}
      }
    }
    if(h.keep)for(let i=1;i<n-(h.plug?1:0);i++)h.keep(p,i*3,h)
    let rush=0
    for(let j=3;j<n*3;j++)rush=Math.max(rush,Math.abs(p[j]-o[j]))
    h.awake=rush>.0009||h.ease<1||Math.abs(want-h.reel)>.001?Math.max(h.awake,.4):h.awake-STEP
  }
  draw(h,at){
    const {position:P,normal:N}=this.geometry.attributes,{p}=h,n=NODES,base=at*this.rings*SIDES
    const get=i=>[p[i*3],p[i*3+1],p[i*3+2]],last=get(n-1),prev=get(n-2),dx=last.map((v,k)=>v-prev[k]),dl=Math.hypot(...dx)||1
    // The coupling sits on the last hand's breadth of the hose.
    const cup=t=>last.map((v,k)=>v+dx[k]/dl*t),path=[...Array.from({length:n-1},(_,i)=>[get(i),h.r]),[cup(-.24),h.r],[cup(-.23),h.r*1.75],[cup(-.04),h.r*1.75],[cup(0),h.r*1.3]]
    let ux=1,uy=0,uz=0
    path.forEach(([c,r],i)=>{
      const a=path[Math.max(0,i-1)][0],b=path[Math.min(path.length-1,i+1)][0]
      let tx=b[0]-a[0],ty=b[1]-a[1],tz=b[2]-a[2];const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l
      const d=ux*tx+uy*ty+uz*tz;ux-=d*tx;uy-=d*ty;uz-=d*tz;const m=Math.hypot(ux,uy,uz)||1;ux/=m;uy/=m;uz/=m
      const vx=ty*uz-tz*uy,vy=tz*ux-tx*uz,vz=tx*uy-ty*ux
      for(let s=0;s<SIDES;s++){
        const co=Math.cos(s/SIDES*2*Math.PI),si=Math.sin(s/SIDES*2*Math.PI),nx=ux*co+vx*si,ny=uy*co+vy*si,nz=uz*co+vz*si,j=base+i*SIDES+s
        P.setXYZ(j,c[0]+nx*r,c[1]+ny*r,c[2]+nz*r);N.setXYZ(j,nx,ny,nz)
      }
    })
    P.needsUpdate=N.needsUpdate=true
  }
  update(dt){
    this.spare=Math.min(.15,this.spare+dt)
    let steps=0
    while(this.spare>=STEP){this.spare-=STEP;steps++}
    this.list.forEach((h,i)=>{
      if(h.awake<=0)return
      for(let s=0;s<steps;s++)this.step(h)
      if(steps)this.draw(h,i)
    })
  }
}

// ---- signs ----
// Plates, stencils and small screens: flat pieces with a picture from one sheet, in one mesh.
export class Signs{
  constructor(size=[2048,2048]){
    this.canvas=document.createElement('canvas');[this.canvas.width,this.canvas.height]=size
    this.ctx=this.canvas.getContext('2d');this.x=this.y=this.row=0;this.cells=new Map();this.quads=[];this.rand=lcg(90210)
  }
  // A picture w by h pixels. Drawn once per name.
  cell(name,w,h,draw){
    if(!this.cells.has(name)){
      if(this.x+w+6>this.canvas.width){this.x=0;this.y+=this.row+6;this.row=0}
      if(this.y+h>this.canvas.height)throw Error('The sheet of signs is full at '+name)
      const c=this.ctx;c.save();c.translate(this.x,this.y);c.beginPath();c.rect(0,0,w,h);c.clip();draw(c,w,h,this.rand);c.restore()
      this.cells.set(name,[this.x,this.y,w,h]);this.x+=w+6;this.row=Math.max(this.row,h)
    }
    return name
  }
  // An enamelled plate with lines of text, or with `ground:null` a stencil on what lies behind.
  text(lines,{ink='#c9c6b8',ground='#23282c',edge=null,px=54,pad=.42,weight=700}={}){
    const rows=[lines].flat(),font=k=>`${weight} ${Math.round(px*k)}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`,c=this.ctx,size=i=>i?.52:1
    c.font=font(1);const wide=Math.max(...rows.map((t,i)=>{c.font=font(size(i));return c.measureText(t).width})),w=Math.ceil(wide+2*pad*px),h=Math.ceil(rows.reduce((s,_,i)=>s+px*size(i)*1.02,0)+pad*px*1.1)
    return this.cell('t'+rows.join('|')+ink+ground+px+edge,w,h,c=>{
      if(ground){c.fillStyle=ground;c.fillRect(0,0,w,h)}
      if(edge){c.strokeStyle=edge;c.lineWidth=px*.09;c.strokeRect(px*.12,px*.12,w-px*.24,h-px*.24)}
      c.fillStyle=ink;c.textAlign='center';c.textBaseline='alphabetic'
      let y=pad*px*.35
      rows.forEach((t,i)=>{c.font=font(size(i));y+=px*size(i)*.98;c.fillText(t,w/2,y)})
      // Bridges of a stencil, and wear.
      if(!ground)for(let x=px*.31;x<w;x+=px*.47)c.clearRect(x,0,px*.035,h)
      this.scuff(c,w,h,ground?.35:.6)
    })
  }
  scuff(c,w,h,k){
    const r=this.rand
    c.save();c.globalCompositeOperation='destination-out'
    for(let i=0;i<w*h/900*k;i++){c.globalAlpha=.5+r()*.5;const s=1+r()**4*7;c.fillRect(r()*w,r()*h,s,s*(.4+r()))}
    c.restore()
  }
  // h is the height in metres. The picture faces +z, turned by yaw and then tilted back by pitch. A glow up to 1
  // is a painted plate with a lamp on it, more is a screen.
  add(name,at,h,{yaw=0,pitch=0,roll=0,glow=0,frame=null,wide=0}={}){
    const [,,cw,ch]=this.cells.get(name),w=wide||h*cw/ch,m=new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromEuler(new T.Euler(-pitch,yaw,roll,'YXZ')),new T.Vector3(1,1,1))
    this.quads.push({name,m:frame?frame.clone().multiply(m):m,w,h,glow})
    return this
  }
  texture(){
    const t=this.map=new T.CanvasTexture(this.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
    return t
  }
  geometry(quads=this.quads){
    const {width:W,height:H}=this.canvas,pos=[],nor=[],uv=[],glow=[],index=[],v=new T.Vector3()
    for(const {name,m,w,h,glow:g} of quads){
      const [x,y,cw,ch]=this.cells.get(name),o=pos.length/3
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        v.set(a*w/2,b*h/2,0).applyMatrix4(m);pos.push(v.x,v.y,v.z);v.set(0,0,1).transformDirection(m);nor.push(v.x,v.y,v.z)
        uv.push((x+(a+1)/2*cw)/W,1-(y+(1-b)/2*ch)/H);glow.push(g)
      }
      index.push(o,o+1,o+2,o,o+2,o+3)
    }
    const g=new T.BufferGeometry(),f=(a,n)=>new T.Float32BufferAttribute(a,n)
    g.setAttribute('position',f(pos,3));g.setAttribute('normal',f(nor,3));g.setAttribute('uv',f(uv,2));g.setAttribute('shine',f(glow,1));g.setIndex(index)
    return g
  }
  material(){
    if(this.look)return this.look
    const m=new T.MeshStandardMaterial({map:this.texture(),alphaTest:.45,roughness:.58,metalness:.05,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
    m.customProgramCacheKey=()=>'signs'
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,scans)
      s.vertexShader='attribute float shine;varying float bright;varying vec3 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbright=shine;spot=(modelMatrix*vec4(position,1.)).xyz;')
      s.fragmentShader='varying float bright;varying vec3 spot;\n'+scansGLSL+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 wear=scan(WEAR,vec2(spot.x+spot.z,spot.y)/1.7);vec3 picture=diffuseColor.rgb;
        if(bright<1.)diffuseColor.rgb*=(1.-.5*smoothstep(.45,.8,wear.b)-.3*smoothstep(.5,.8,wear.a));else diffuseColor.rgb*=.1;`)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=bright>1.?.2:clamp(.5+(wear.b-.5)*.5,.2,.9);')
        .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=picture*bright;')
    }
    return this.look=lit(m)
  }
  build(parent){
    const mesh=new T.Mesh(this.geometry(),this.material());mesh.receiveShadow=true;mesh.userData.still=true
    parent.add(mesh)
    return mesh
  }
}
