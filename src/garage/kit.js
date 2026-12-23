// Tools for building the hangar: pieces drawn with the same Forge as the mechs, one draw call per piece.
// +x runs along a piece, +y is up, +z is its front. All lengths are in metres.
import {InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, Vector3} from 'three'
import {O, PI, shape} from '../mech/forge.js'
import {compact} from '../mech/build.js'
import {annularPrism, ccw, flatShade, insetPoly, prism} from '../../geometry-quality-kit/procedural-mesh.js'
import {steelwork} from './surfaces.js'

// Colour, metallic share, roughness, then light and its strength. Paint is dull, lamps are small and bright.
export const finishes={
  steel:[0x4b5157,.55,.5],deep:[0x2b3035,.55,.55],iron:[0x17191c,.6,.6],gap:[0x07080a,.2,.8],bright:[0x8f959a,.9,.34],
  wall:[0x3a4046,.15,.72],paint:[0x59615f,.12,.6],ochre:[0xa8701f,.1,.55],signal:[0x8e2f1c,.1,.55],chalk:[0xb9b8ad,.05,.65],
  rubber:[0x141414,0,.85],brass:[0xa07a3a,.9,.38],wood:[0x5b4a35,0,.85],canvas:[0x4a4a38,0,.95],
  flood:[0xffffff,0,.3,0xffe9cf,8],strip:[0xffffff,0,.3,0xdfeaff,6],amber:[0xffc48a,0,.4,0xff8a2a,6],red:[0xff8a7a,0,.4,0xff2412,6],green:[0xb8ffd0,0,.4,0x37ff7d,4],screen:[0x9fc4d8,0,.4,0x5fa8c8,1.6]
}
export {O, PI, shape}
export const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
export const bar=(f,mat,p,w,h,d,turn=O)=>f.at(p,turn).add(mat,flatShade(prism(rect(w,h),-d/2,d/2)))
// A bar from p to q with a square section.
export function strut(f,mat,p,q,w=.12,d=w){
  const a=new Vector3(...p),b=new Vector3(...q),m=a.clone().add(b).multiplyScalar(.5),v=b.sub(a),l=v.length()
  return bar(f,mat,m.toArray(),w,d,l,[-Math.asin(v.y/l),Math.atan2(v.x,v.z),0])
}
export const nut=(f,x,y,z,r=.06)=>f.turn('bright',[x,y,z],'z',[[r,-.02],[r*.86,r*.6]],6,'nut')
export const nuts=(f,z,r,...at)=>at.forEach(([x,y])=>nut(f,x,y,z,r))
// A plate over a dark joint.
export function panel(f,mat,poly,z0,z1,w=.05,depth=.06,b=.025){
  const o=ccw(poly)
  f.add('gap',flatShade(prism(o,z0,z1-depth)));f.plate(mat,'z',insetPoly(o,w),z1-depth-.01,z1,b,'lid')
}
export function vent(f,p,w,h,rows,mat='deep',depth=.1){
  const g=f.at(p),pitch=(h-.16)/rows,o=ccw(shape(w,h,.08))
  bar(g,'gap',O,w-.08,h-.08,.03);g.add(mat,flatShade(annularPrism(o,insetPoly(o,.08),-.02,depth,0,1)))
  for(let i=0;i<rows;i++)bar(g,'iron',[0,(i-(rows-1)/2)*pitch,depth*.4],w-.16,pitch*.62,.02,[-.62,0,0])
}
// An I beam along x.
export function beam(f,mat,p,length,h=.5,w=.3,t=.05,turn=O){
  const g=f.at(p,turn)
  for(const s of [-1,1])bar(g,mat,[0,s*(h-t)/2,0],length,t,w)
  bar(g,mat,O,length,h-t,t)
}
// A guard rail along x, 1.1 m high, with a kick plate.
export function rail(f,p,length,turn=O,mat='ochre',every=1.6){
  const g=f.at(p,turn),n=Math.max(1,Math.round(length/every))
  for(const y of [.55,1.1])bar(g,mat,[0,y,0],length,.045,.045)
  for(let i=0;i<=n;i++)bar(g,mat,[(i/n-.5)*length,.55,0],.05,1.1,.05)
  bar(g,'steel',[0,.07,0],length,.14,.012)
}

// The geometry of one piece. draw(f) gets a Forge with the finishes above.
export function cast(draw){
  const {geometry}=compact({id:'hangar',finishes,parts:{body:{base:new Matrix4(),frame:new Matrix4()}},build(f){f.kit.lite=false;draw(f.part('body'))}})
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight')
  return geometry
}
const frame=new Object3D()
// Put copies of a piece into the world: places is a list of [at,yaw=0,size=1]. mesh.lit(i,k) dims the
// lamps of copy i, where 1 is full.
export function put(parent,geometry,places,{shadow=true,material=steelwork()}={}){
  const mesh=new InstancedMesh(geometry,material,places.length)
  places.forEach(([at,yaw=0,size=1],i)=>{
    frame.position.set(...at);frame.rotation.set(0,yaw,0);frame.scale.setScalar(size);frame.updateMatrix();mesh.setMatrixAt(i,frame.matrix)
  })
  const lit=new InstancedBufferAttribute(new Float32Array(places.length).fill(1),1)
  geometry.setAttribute('lit',lit)
  mesh.lit=(i,k)=>{if(lit.getX(i)!==k){lit.setX(i,k);lit.needsUpdate=true}}
  mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.userData.still=true
  mesh.computeBoundingSphere();parent.add(mesh)
  return mesh
}
