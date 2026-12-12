import { Group, BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Box3, Vector3 } from 'three'
import { toTriangles } from '../geometry-quality-kit/procedural-mesh.js'
import { auditMeshData, auditTriangleSoup } from '../geometry-quality-kit/mesh-topology-audit.js'
import { Forge } from './forge.js'
import { core } from './core.js'
import { dorsal } from './dorsal.js'
import { legs } from './legs.js'
import { arms } from './arms.js'
import { equipment } from './equipment.js'

// swatch (sRGB), metallic fraction, perceptual roughness, emitter (linear strength)
const finishes={
  light:[0x908981,.28,.51],armor:[0x7f786f,.36,.487],mid:[0x635d5b,.46,.475],
  frame:[0x47464b,.59,.439],graphite:[0x585456,.53,.46],dark:[0x2b2b31,.53,.438],
  rubber:[0x1f1e21,.076,.67],gap:[0x111117,.28,.62],nickel:[0x999899,.84,.32],
  bronze:[0x82634e,.69,.451],chrome:[0xc6c7c4,.89,.206],ivory:[0xeae4cf,.11,.424],amber:[0xf19c47,.32,.39],
  glass:[0x331320,.51,.141],signal:[0xe31232,.11,.235,0xff0022,2.25],hot:[0xff9595,.07,.21,0xff2349,4.8]
}
export function design(){
  const f=new Forge([])
  const torso=f.at([0,.58,0])
  for(const build of [core,arms,dorsal,equipment]) build(torso)
  legs(f)
  return f.parts
}
function stock(rows){
  const position=[],normal=[],index=[]
  // Preserve hard normal islands, never weld mating parts.
  for(const row of rows){
    const {positions:p,normals:n}=row.soup
    const seen=new Map()
    for(let k=0;k<p.length;k+=3){
      const key=p[k]+','+p[k+1]+','+p[k+2]+','+(n[k]*1e6|0)+','+(n[k+1]*1e6|0)+','+(n[k+2]*1e6|0)
      let id=seen.get(key)
      if(id===undefined){
        id=position.length/3;seen.set(key,id)
        position.push(p[k],p[k+1],p[k+2]);normal.push(n[k],n[k+1],n[k+2])
      }
      index.push(id)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere()
  return g
}

export function compile({named=false}={}){
  const parts=design(),root=new Group()
  root.name='Kestrel_07'
  const materials=Object.fromEntries(Object.entries(finishes).map(([name,[color,metalness,roughness,emissive=0,emissiveIntensity=1]])=>[name,new MeshStandardMaterial({name,color,metalness,roughness,emissive,emissiveIntensity})]))
  const stats={parts:parts.length,triangles:0,vertices:0,units:{},materials:Object.keys(materials).length}
  for(const p of parts){
    const r=auditMeshData(p.m)
    if(!r.ok)throw Error(p.name+JSON.stringify(r.issues[0]))
    p.soup=toTriangles(p.m)
    const a=auditTriangleSoup(p.soup)
    if(!a.ok)throw Error(p.name+JSON.stringify(a.issues[0]))
  }
  for(const [unit,sub] of Object.entries(Object.groupBy(parts,p=>p.unit))){
    const assembly=new Group();assembly.name=unit;root.add(assembly)
    let n=0
    for(const [slot,rows] of Object.entries(Object.groupBy(sub,p=>named?p.name:p.mat))){
      const g=stock(rows), m=new Mesh(g,materials[rows[0].mat])
      n+=g.index.count/3;stats.vertices+=g.attributes.position.count
      m.name=named?slot:unit+'_'+slot
      m.castShadow=m.receiveShadow=true
      assembly.add(m)
    }
    stats.units[unit]={parts:sub.length,triangles:n};stats.triangles+=n
  }
  const box=new Box3().setFromObject(root)
  stats.size=box.getSize(new Vector3()).toArray().map(a=>+a.toFixed(4))
  stats.min=box.min.toArray();stats.max=box.max.toArray()
  return {root,stats}
}
