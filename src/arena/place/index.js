import * as T from 'three'
import {SLOT, WALLS, BAYS, GATES, piece} from './stadium.js'
import * as gates from './gates.js'
import * as cranes from './cranes.js'
import * as harbour from './harbour.js'
import * as ground_ from './floor.js'
import {grounds} from '../grounds.js'
import {signs} from './signs.js'
import {crowd} from './crowd.js'

// Until the shared materials land: colour, metal, roughness and glow per vertex, and nothing else.
export function plain(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 finish;attribute vec3 glow;varying vec4 coat;varying vec3 shine;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoat=finish;shine=glow*finish.z*8.;')
    s.fragmentShader='varying vec4 coat;varying vec3 shine;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=coat.y;').replace('#include <metalnessmap_fragment>','float metalnessFactor=coat.x;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=shine;')
  }
  return m
}
export function place({ground=grounds[0]}={}){
  const root=new T.Group(),mat=plain(),o=new T.Object3D()
  // One mesh for each run of neighbours, so that what is behind the camera is skipped.
  const put=(geometry,slots,run=4)=>{
    const runs=[];for(const i of slots.toSorted((a,b)=>a-b))runs.at(-1)?.length<run&&runs.at(-1).at(-1)===i-1?runs.at(-1).push(i):runs.push([i])
    for(const list of runs){
      const mesh=new T.InstancedMesh(geometry,mat,list.length)
      list.forEach((i,k)=>{o.rotation.set(0,i*SLOT,0);o.updateMatrix();mesh.setMatrixAt(k,o.matrix)})
      mesh.computeBoundingSphere();root.add(mesh)
    }
  }
  put(piece('wall'),WALLS,8);put(piece('frames'),BAYS,8);put(piece('stand'),BAYS);put(piece('roof'),BAYS)
  put(piece('rib'),[11,17,35,47].map(i=>i),1)
  put(piece('cheek'),[16.5,31.5],1)
  put(gates.piece('tower'),GATES,1)
  const solo=(g,at=[0,0,0],yaw=0,into=root)=>{const m=new T.Mesh(g,mat);m.position.set(...at);m.rotation.y=yaw;into.add(m);return m}
  const E=gates.piece('leafE'),W=gates.piece('leafW')
  const doors=GATES.map(i=>{const g=new T.Group();g.rotation.y=i*SLOT;root.add(g);return [solo(E,[0,0,gates.DOOR.at],0,g),solo(W,[0,0,gates.DOOR.at],0,g)]})
  const gate=(i,open)=>doors[i].forEach((d,k)=>{d.position.x=(k?-1:1)*open*gates.DOOR.run})
  const mast=cranes.piece('mast');cranes.MASTS.forEach(a=>solo(mast,[0,0,0],a))
  const head=cranes.piece('head'),trolley=cranes.piece('trolley'),block=cranes.piece('block')
  solo(cranes.piece('portal'),[0,0,-146])
  cranes.CRANES.map((c,i)=>{solo(cranes.piece(i?'shaftS':'shaftN'),[c.at[0],0,c.at[1]]);const h=solo(head,[c.at[0],c.deck,c.at[1]],c.rest);solo(trolley,[0,0,60],0,h);solo(block,[0,66-c.deck,60],0,h)})
  const far=new T.Group();solo(harbour.piece('quay'));solo(harbour.piece('docks'),undefined,0,far);solo(harbour.piece('hills'),undefined,0,far)
  const sea=new T.Mesh(new T.PlaneGeometry(9000,5000).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x0b1518,roughness:.22,metalness:.1}));sea.position.set(0,harbour.SEA,-196-2500);far.add(sea)
  // The floor
  const paint=ground_.floorPaint(ground),wet={value:0},fm=new T.MeshStandardMaterial({roughness:1,metalness:1})
  fm.onBeforeCompile=s=>{
    Object.assign(s.uniforms,paint.uniforms,{wet})
    s.vertexShader='varying vec2 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=position.xz;')
    s.fragmentShader='uniform float wet;\n'+paint.glsl+s.fragmentShader.replace('#include <color_fragment>',paint.color).replace('#include <roughnessmap_fragment>',paint.rough).replace('#include <metalnessmap_fragment>',paint.metal).replace('#include <normal_fragment_maps>',paint.normal)
  }
  root.add(new T.Mesh(ground_.floorShape(ground),fm))
  const plates=ground.corners.map(({at:[x,z]})=>{solo(ground_.piece('pit'),[x,0,z]);return solo(ground_.piece('lift'),[x,0,z])})
  const lift=(i,depth)=>{plates[i].position.y=-depth}
  const air=(m,order=2)=>{m.renderOrder=order;m.userData.air=true;return m}
  const sign=signs({bays:BAYS,put:m=>root.add(m)}),people=crowd({bays:BAYS,put:m=>root.add(m),air})
  return {root,far,gate,lift,people,sign,pose(p){
    people.uniforms.time.value=p.time??3;people.uniforms.mood.value=p.crowd??.35;if(p.mood==='night'){people.uniforms.phones.value=.16;people.uniforms.spill.value.set(.3,.36,.45)}if(p.burst)people.uniforms.burst.value.set(...p.burst)
if(p.gate!==undefined)[0,1,2].forEach(i=>gate(i,p.gate));if(p.lift)lift(0,p.lift);wet.value=p.wet??(p.mood==='storm'?1:0)}}
}
