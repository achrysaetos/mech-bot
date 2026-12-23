import {Group, BufferGeometry, BufferAttribute, Float32BufferAttribute, Mesh, MeshStandardMaterial, Box3, Vector3, Color} from 'three'
import {toTriangles} from '../../geometry-quality-kit/procedural-mesh.js'
import {auditMeshData, auditTriangleSoup} from '../../geometry-quality-kit/mesh-topology-audit.js'
import {Forge} from './forge.js'
import {GLOW, plain} from './palette.js'
import {aged, climate, rims, wearer} from './worn.js'
import {press} from './marks.js'

export function design(mech,lite=false){
  const f=new Forge({mech,lite,parts:[]})
  mech.build(f)
  const empty=Object.keys(mech.parts).filter(name=>!f.parts.some(p=>p.unit===name))
  if(empty.length)throw Error(mech.id+' builds no geometry for '+empty.join(', '))
  return f.parts
}
function stock(rows,worn){
  const position=[],normal=[],index=[],rim=[],wear=[],pieces=[]
  // Preserve hard normal islands, never weld mating parts.
  for(const row of rows){
    const {positions:p,normals:n}=row.soup
    const seen=new Map(),near=worn&&rims(row.m,row.tag),age=worn?.(row)
    for(let k=0;k<p.length;k+=3){
      const key=p[k]+','+p[k+1]+','+p[k+2]+','+(n[k]*1e6|0)+','+(n[k+1]*1e6|0)+','+(n[k+2]*1e6|0)+(near?rimKey(near,k/3*4):'')
      let id=seen.get(key)
      if(id===undefined){
        id=position.length/3;seen.set(key,id)
        position.push(p[k],p[k+1],p[k+2]);normal.push(n[k],n[k+1],n[k+2])
        if(near){const j=k/3*4;rim.push(near[j],near[j+1],near[j+2],near[j+3]);age(p[k],p[k+1],p[k+2],wear)}
      }
      index.push(id)
    }
    const corners=p.length/3
    pieces.push({part:row.unit,mat:row.mat,vertices:[position.length/3-seen.size,seen.size],indices:[index.length-corners,corners]})
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  if(worn)aged(g,rim,wear)
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere()
  return {geometry:g,pieces}
}
const rimKey=(r,j)=>'|'+(r[j]>>5)+','+(r[j+1]>>5)+','+(r[j+2]>>5)+','+(r[j+3]>>5)

// Where a faulty piece is and how big it is, to find the call that drew it.
function flaw({name,mat,m},{message}){
  const axes=[0,1,2].map(i=>{const at=m.verts.map(v=>v[i]);return [Math.min(...at),Math.max(...at)]})
  const list=f=>axes.map(([a,b])=>f(a,b).toFixed(2)).join(', ')
  return `${name} (${mat}) at [${list((a,b)=>(a+b)/2)}], size [${list((a,b)=>b-a)}]: ${message}`
}

// The full-detail model: one group per part, one mesh per finish inside it. `worn` ages the paint and puts the marks on it.
export function compile(mech,{named=false,audit=true,worn=false}={}){
  const parts=design(mech),root=new Group(),flaws=[],drawn=[],age=worn?wearer(climate(mech),mech.finishes):null
  root.name=mech.name.replace(/\W+/g,'_')
  const materials=Object.fromEntries(Object.entries(mech.finishes).map(([name,[color,metalness,roughness,emissive=0,emissiveIntensity=1]])=>[name,new MeshStandardMaterial({name,color,metalness,roughness,emissive,emissiveIntensity})]))
  const stats={parts:parts.length,triangles:0,vertices:0,units:{},materials:Object.keys(materials).length}
  for(const p of parts){
    if(audit){
      const {ok,issues}=auditMeshData(p.m)
      if(!ok){flaws.push(flaw(p,issues[0]));continue}
    }
    p.soup=toTriangles(p.m)
    if(audit){
      const {ok,issues}=auditTriangleSoup(p.soup)
      if(!ok)flaws.push(flaw(p,issues[0]))
    }
  }
  if(flaws.length)throw Error(flaws.length+' pieces have a faulty mesh:\n'+flaws.join('\n'))
  for(const [unit,sub] of Object.entries(Object.groupBy(parts,p=>p.unit))){
    const assembly=new Group();assembly.name=unit;root.add(assembly)
    let n=0
    for(const [slot,rows] of Object.entries(Object.groupBy(sub,p=>named?p.name:p.mat))){
      const {geometry:g,pieces}=stock(rows,age), m=new Mesh(g,materials[rows[0].mat])
      drawn.push({mesh:m,geometry:g,pieces});n+=g.index.count/3;stats.vertices+=g.attributes.position.count
      m.name=named?slot:unit+'_'+slot
      m.castShadow=m.receiveShadow=true
      assembly.add(m)
    }
    stats.units[unit]={parts:sub.length,triangles:n};stats.triangles+=n
  }
  const {meshes,marks}=worn?press(mech,drawn):{meshes:[],marks:[]}
  for(const {mesh,geometry} of meshes)mesh.geometry=geometry
  const box=new Box3().setFromObject(root)
  stats.size=box.getSize(new Vector3()).toArray().map(a=>+a.toFixed(4))
  stats.min=box.min.toArray();stats.max=box.max.toArray()
  return {root,marks,stats}
}

// The fight version: the whole mech in one mesh with one bone per part and its colours in the
// vertices, so that it takes a single draw call. Bone order follows mech.parts. The level 'crowd' has a
// third of the triangles. `pieces` tells which vertices and indices each drawn piece has, in the order of design().
export function compact(mech,level='fight'){
  const bones=Object.keys(mech.parts),names=Object.keys(mech.finishes)
  const looks=names.map(n=>{
    const [hex,metal,rough,glow=0,strength=0]=mech.finishes[n]
    const c=new Color(hex),e=new Color(glow)
    const paint=plain(n)?0:1
    return {tint:[c.r,c.g,c.b],finish:[metal,rough,strength/GLOW,paint],glow:[e.r,e.g,e.b]}
  })
  const data={position:[],normal:[],bone:[],tint:[],finish:[],glow:[],rim:[],wear:[]},index=[],pieces=[],seen=new Map()
  // The arena's buildings are drawn here too. They have no legs to get dusty.
  const worn=mech.weapons&&wearer(climate(mech),mech.finishes)
  const boxes=bones.map(()=>new Box3()),corner=new Vector3()
  for(const p of design(mech,level)){
    const slot=names.indexOf(p.mat),bone=bones.indexOf(p.unit)
    const {positions,normals}=toTriangles(p.m),look=looks[slot],near=worn&&rims(p.m,p.tag),age=worn?.(p)
    const piece={part:p.unit,mat:p.mat,layer:p.layer,vertices:[data.bone.length,0],indices:[index.length,0]}
    seen.clear();pieces.push(piece)
    for(let k=0;k<positions.length;k+=3){
      const j=k/3*4,key=[0,1,2].map(i=>Math.round(positions[k+i]*1e5)+','+Math.round(normals[k+i]*200)).join()+(near?rimKey(near,j):'')
      let id=seen.get(key)
      if(id===undefined){
        id=data.bone.length;seen.set(key,id);boxes[bone].expandByPoint(corner.fromArray(positions,k))
        data.position.push(positions[k],positions[k+1],positions[k+2]);data.normal.push(normals[k],normals[k+1],normals[k+2])
        data.bone.push(bone);data.tint.push(...look.tint);data.finish.push(...look.finish);data.glow.push(...look.glow)
        if(near)data.rim.push(near[j],near[j+1],near[j+2],near[j+3]),age(positions[k],positions[k+1],positions[k+2],data.wear)
      }
      index.push(id)
    }
    piece.vertices[1]=data.bone.length-piece.vertices[0];piece.indices[1]=index.length-piece.indices[0]
  }
  const count=data.bone.length,g=new BufferGeometry(),bytes=(list,size,scale=255)=>new BufferAttribute(Uint8Array.from(list,n=>Math.round(Math.min(1,n)*scale)),size,true)
  g.setAttribute('position',new Float32BufferAttribute(data.position,3))
  g.setAttribute('normal',new BufferAttribute(Int8Array.from(data.normal,n=>Math.round(n*127)),3,true))
  g.setAttribute('skinIndex',new BufferAttribute(Uint16Array.from({length:count*4},(_,i)=>i%4?0:data.bone[i/4]),4))
  g.setAttribute('skinWeight',new BufferAttribute(Uint8Array.from({length:count*4},(_,i)=>i%4?0:255),4,true))
  // Linear colour in eight bits bands in the dark tones, so tints keep sixteen.
  g.setAttribute('color',new BufferAttribute(Uint16Array.from(data.tint,n=>Math.round(n*65535)),3,true))
  g.setAttribute('finish',bytes(data.finish,4))
  g.setAttribute('glow',bytes(data.glow,3))
  if(worn)aged(g,data.rim,data.wear)
  g.setIndex(index)
  const centres=Object.fromEntries(bones.map((n,i)=>[n,boxes[i].getCenter(new Vector3())]))
  // From as far as a crowd is seen, nobody can read a mark.
  const {meshes:[{geometry}],marks}=level==='crowd'?{meshes:[{geometry:g}],marks:[]}:press(mech,[{geometry:g,pieces}])
  return {geometry,pieces,centres,marks,stats:{triangles:geometry.index.count/3,vertices:geometry.attributes.position.count}}
}
