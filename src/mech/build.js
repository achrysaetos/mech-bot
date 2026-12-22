import {Group, BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Box3, Vector3} from 'three'
import {toTriangles} from '../../geometry-quality-kit/procedural-mesh.js'
import {auditMeshData, auditTriangleSoup} from '../../geometry-quality-kit/mesh-topology-audit.js'
import {Forge} from './forge.js'

export function design(mech){
  const f=new Forge(mech)
  mech.build(f)
  const empty=Object.keys(mech.parts).filter(name=>!f.parts.some(p=>p.unit===name))
  if(empty.length)throw Error(mech.id+' builds no geometry for '+empty.join(', '))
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

// The full-detail model: one group per part, one mesh per finish inside it.
export function compile(mech,{named=false,audit=true}={}){
  const parts=design(mech),root=new Group()
  root.name=mech.name.replace(/\W+/g,'_')
  const materials=Object.fromEntries(Object.entries(mech.finishes).map(([name,[color,metalness,roughness,emissive=0,emissiveIntensity=1]])=>[name,new MeshStandardMaterial({name,color,metalness,roughness,emissive,emissiveIntensity})]))
  const stats={parts:parts.length,triangles:0,vertices:0,units:{},materials:Object.keys(materials).length}
  for(const p of parts){
    if(!materials[p.mat])throw Error(p.name+' uses unknown finish '+p.mat)
    if(audit){
      const r=auditMeshData(p.m)
      if(!r.ok)throw Error(p.name+JSON.stringify(r.issues[0]))
    }
    p.soup=toTriangles(p.m)
    if(audit){
      const a=auditTriangleSoup(p.soup)
      if(!a.ok)throw Error(p.name+JSON.stringify(a.issues[0]))
    }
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
