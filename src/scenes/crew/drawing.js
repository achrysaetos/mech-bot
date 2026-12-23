// What the crews and their machines are drawn with: one material, and one instanced mesh per piece.
import * as T from 'three'
import {compact} from '../../mech/build.js'
import {GLOW} from '../../mech/palette.js'
import {lit} from '../../render/lit.js'
import {scans, scansGLSL} from '../../render/scans.js'

// sRGB colour, metal, roughness, glow, its strength. Dull working paint: the light has to bring the colour.
const finishes={
  paint:[0x9c6a1c,.12,.55],pale:[0x8d8b84,.14,.55],steel:[0x565b60,.8,.42],dark:[0x26292d,.6,.52],iron:[0x17191c,.45,.6],
  frame:[0x2a2d31,.6,.5],mid:[0x565b60,.7,.45],nickel:[0x8f9294,.85,.35],bronze:[0x6d5540,.7,.45],rubber:[0x141517,0,.85],gap:[0x07080a,0,.9],chrome:[0xb9bcbe,.95,.18],bottle:[0x274a52,.2,.45],red:[0x7d1c14,.12,.5],
  ivory:[0xc9c6ba,.05,.6],black:[0x15161a,.1,.6],glass:[0x0b1014,.3,.1],
  lamp:[0xfff0da,0,.4,0xffe3bd,7.5],beacon:[0xffb14a,0,.4,0xff8a18,6],tail:[0xff4a30,0,.4,0xff1a0a,2.4],arc:[0xffffff,0,.4,0xcfe2ff,8]
}
// One rigid piece, drawn with the same tools as the mechs.
export function piece(id,draw){
  const {geometry}=compact({id:'crew-'+id,finishes,parts:{body:{base:new T.Matrix4(),frame:new T.Matrix4()}},build(f){f.kit.lite=false;draw(f.part('body'))}})
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight')
  return geometry
}
// A soft shape for people: rings from top to bottom, [y, half width, half depth, x, z, look, squareness].
// A look is [colour, roughness, glow]. A ring that repeats the height of the one before starts a new colour.
export function body(rings,sides=14){
  const g=new T.BufferGeometry(),position=[],normal=[],color=[],finish=[],glow=[],index=[],c=new T.Color(),n=new T.Vector3()
  const at=([y,w,d,x=0,z=0,,k=1],a)=>{const s=Math.sin(a),o=Math.cos(a);return [x+w*Math.sign(s)*Math.abs(s)**k,y,z+d*Math.sign(o)*Math.abs(o)**k]}
  rings.forEach((r,i)=>{
    const [tint,rough=.85,light=0]=r[5],up=rings[i-1]??r,low=rings[i+1]??r,step=up[0]===r[0]?rings[i-2]??r:up,next=low[0]===r[0]?rings[i+2]??r:low
    c.set(tint)
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2,p=at(r,a),q=at(r,a+.05),o=at(r,a-.05),t=at(step,a),b=at(next,a)
      const u=[q[0]-o[0],0,q[2]-o[2]],v=[t[0]-b[0],t[1]-b[1],t[2]-b[2]]
      n.set(v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]);if(n.lengthSq()<1e-12)n.set(0,i?-1:1,0);n.normalize()
      if(n.x*(p[0]-(r[3]??0))+n.z*(p[2]-(r[4]??0))<-1e-6)n.negate()
      position.push(...p);normal.push(n.x,n.y,n.z);color.push(c.r,c.g,c.b);finish.push(0,rough,light/GLOW,0);glow.push(c.r,c.g,c.b)
      if(i&&j<sides){const k=i*(sides+1)+j,l=k-sides-1;index.push(l,k,k+1,l,k+1,l+1)}
    }
  })
  for(const [name,list,size] of [['position',position,3],['normal',normal,3],['color',color,3],['finish',finish,4],['glow',glow,3]])g.setAttribute(name,new T.Float32BufferAttribute(list,size))
  g.setIndex(index)
  return g
}
export function join(...parts){
  const g=new T.BufferGeometry(),index=[]
  let from=0
  for(const p of parts){for(const i of p.index.array)index.push(i+from);from+=p.attributes.position.count}
  for(const name of ['position','normal','color','finish','glow']){
    const size=parts[0].attributes[name].itemSize
    g.setAttribute(name,new T.Float32BufferAttribute(parts.flatMap(p=>{const a=p.attributes[name];return Array.from({length:a.count*size},(_,i)=>a.getComponent(i/size|0,i%size))}),size))
  }
  return g.setIndex(index)
}
export const moved=(g,at,turn=[0,0,0])=>g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromEuler(new T.Euler(...turn)),new T.Vector3(1,1,1)))

// Paint that chips down to the steel, grime that runs down, bare metal and cloth.
export function material(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,scans)
    s.vertexShader='attribute vec4 finish;attribute vec3 glow;varying vec4 coat;varying vec3 shine,local,side;varying float high;varying mat3 way;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coat=finish;shine=glow*finish.z*${GLOW.toFixed(1)};local=position+instanceMatrix[3].xzx*vec3(.013,.007,.011);side=normal;
      high=(modelMatrix*instanceMatrix*vec4(position,1.)).y;way=mat3(viewMatrix)*mat3(instanceMatrix);`)
    s.fragmentShader='varying vec4 coat;varying vec3 shine,local,side;varying float high;varying mat3 way;\n'+scansGLSL+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 facing=normalize(side),bump=vec3(0.),lean;float rough=coat.y,metal=coat.x;
      if(coat.w>.5){
        vec4 base=metal>.45?scanBox(CAST,local/1.2,facing,bump):scanBox(PAINT,local/1.4,facing,bump),worn=scanBox(WEAR,local/1.7,facing,lean);
        float low=1.-smoothstep(0.,1.6,high),chip=metal>.45?0.:scanChips(worn.r,.05+.1*low),grime=smoothstep(.42,.78,worn.b*.55+worn.a*.45+.16*low);
        diffuseColor.rgb*=.5+base.r;rough+=(base.g-.5)*.3;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.155,.15),chip);metal=mix(metal,.85,chip);rough=mix(rough,.45,chip);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.03,.026),grime*.62);rough=mix(rough,.9,grime*.7);metal*=1.-grime*.7;
        bump*=metal>.45?.3:.1;
      }else{
        vec4 base=scanBox(RUBBER,local*3.,facing,bump);
        diffuseColor.rgb*=.72+.56*base.r;bump*=.3;
      }`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.1,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(metal,0.,1.);')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+way*bump);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=shine;')
  }
  m.customProgramCacheKey=()=>'crew'
  return lit(m)
}
// A piece that stands in many places at once. Call start() for every picture and put() for each place.
export class Many{
  constructor(root,geometry,look,most){
    const mesh=this.mesh=new T.InstancedMesh(geometry,look,most)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // From the start, because the first colour would compile the shaders again in the middle of a fight.
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(most*3).fill(1),3)
    mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.count=0;mesh.userData.quick=true
    root.add(mesh)
  }
  start(){this.mesh.count=0}
  put(matrix,tint){
    const {mesh}=this,i=mesh.count++
    mesh.setMatrixAt(i,matrix);if(tint){mesh.setColorAt(i,tint);mesh.instanceColor.needsUpdate=true}
    mesh.instanceMatrix.needsUpdate=true
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.dispose()}
}
