import {Group, BufferGeometry, BufferAttribute, Float32BufferAttribute, Mesh, MeshStandardMaterial, Box3, Vector3, Color} from 'three'
import {toTriangles} from '../../geometry-quality-kit/procedural-mesh.js'
import {auditMeshData, auditTriangleSoup} from '../../geometry-quality-kit/mesh-topology-audit.js'
import {Forge} from './forge.js'
import {GLOW, plain} from './palette.js'
import {aged, climate, rims, wearer} from './worn.js'
import {press} from './marks.js'
import {hull} from './hull.js'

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
        if(near){const j=k/3*4;rim.push(near[j],near[j+1],near[j+2],near[j+3]);age(p[k],p[k+1],p[k+2],wear,wear.length)}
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
// Which corners of a piece are the same: place, normal and edges within what the eye can tell.
// A hash of whole numbers, because a text for every corner took most of the loading time.
function corners(most){
  const size=2**Math.ceil(Math.log2(most*2+2)),table=new Int32Array(size),seen=new Int32Array(most*10),now=new Int32Array(10)
  let mask=0,first=0,known=0
  function find(p,n,k,near){
    for(let c=0;c<3;c++){now[c]=Math.round(p[k+c]*1e5);now[c+3]=Math.round(n[k+c]*200)}
    if(near)for(let c=0;c<4;c++)now[c+6]=near[k/3*4+c]>>5
    let h=0
    for(let c=0;c<10;c++)h=Math.imul(h^now[c],0x9E3779B1)^h>>>15
    for(let slot=(h^h>>>13)&mask;;slot=slot+1&mask){
      const id=table[slot]-1
      if(id<0){seen.set(now,known*10);table[slot]=++known;return first+known-1}
      let c=0
      while(c<10&&seen[id*10+c]===now[c])c++
      if(c===10)return first+id
    }
  }
  // The next piece has `count` corners and its first one gets the number `from`.
  find.start=(count,from)=>{mask=2**Math.ceil(Math.log2(count*2+2))-1;table.fill(0,0,mask+1);now.fill(0);first=from;known=0}
  return find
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
// third of the triangles. `pieces` tells which vertices and indices each drawn piece has, in the order of design(),
// but the guns that the mech may only pick up in a fight come first, so that a view can leave them out.
export function compact(mech,level='fight'){
  const bones=Object.keys(mech.parts),names=Object.keys(mech.finishes)
  const looks=names.map(n=>{
    const [hex,metal,rough,glow=0,strength=0]=mech.finishes[n]
    const c=new Color(hex),e=new Color(glow)
    const paint=plain(n)?0:1
    // Linear colour in eight bits bands in the dark tones, so tints keep sixteen.
    const share=(list,most)=>list.map(n=>Math.round(Math.min(1,n)*most))
    return {tint:share([c.r,c.g,c.b],65535),finish:share([metal,rough,strength/GLOW,paint],255),glow:share([e.r,e.g,e.b],255)}
  })
  const pieces=[],boxes=bones.map(()=>new Box3()),corner=new Vector3()
  // The arena's buildings are drawn here too. They have no legs to get dusty.
  const worn=mech.weapons&&wearer(climate(mech),mech.finishes)
  const {guns={},home}=mech.hand??{},spare=new Set(Object.keys(guns).flatMap(id=>id===home?[]:mech.zones[id].parts))
  const drawn=design(mech,level)
  if(level==='fight'&&mech.joints)hull(mech,drawn)
  const parts=drawn.sort((a,b)=>spare.has(b.unit)-spare.has(a.unit)).map(p=>({p,...toTriangles(p.m)})),most=parts.reduce((n,{positions})=>n+positions.length/3,0)
  // Room for the case that no two corners are alike.
  const data=Object.fromEntries(Object.entries({position:[Float32Array,3],normal:[Int8Array,3],bone:[Uint16Array,4],weight:[Uint8Array,4],tint:[Uint16Array,3],finish:[Uint8Array,4],glow:[Uint8Array,3],rim:[Uint16Array,4],worn:[Uint8Array,4]})
    .filter(([k])=>worn||k!=='rim'&&k!=='worn').map(([k,[Kind,size]])=>[k,new Kind(most*size)]))
  const index=new Uint32Array(most),find=corners(most)
  let count=0,used=0
  for(const {p,positions,normals} of parts){
    const look=looks[names.indexOf(p.mat)],bone=bones.indexOf(p.unit),near=worn&&rims(p.m,p.tag),age=worn?.(p)
    const piece={part:p.unit,mat:p.mat,layer:p.layer,vertices:[count,0],indices:[used,0]}
    pieces.push(piece);find.start(positions.length/3,count)
    for(let k=0;k<positions.length;k+=3){
      const id=find(positions,normals,k,near)
      index[used++]=id
      if(id<count)continue
      const i=count++*3,j=id*4
      boxes[bone].expandByPoint(corner.fromArray(positions,k))
      for(let c=0;c<3;c++){
        data.position[i+c]=positions[k+c];data.normal[i+c]=Math.round(normals[k+c]*127)
        data.tint[i+c]=look.tint[c];data.glow[i+c]=look.glow[c]
      }
      for(let c=0;c<4;c++)data.finish[j+c]=look.finish[c]
      data.bone[j]=bone;data.weight[j]=255
      if(near){
        for(let c=0;c<4;c++)data.rim[j+c]=near[k/3*4+c]
        age(positions[k],positions[k+1],positions[k+2],data.worn,j)
      }
    }
    piece.vertices[1]=count-piece.vertices[0];piece.indices[1]=used-piece.indices[0]
  }
  const g=new BufferGeometry(),give=(name,list,size,share=true)=>g.setAttribute(name,new BufferAttribute(list.slice(0,count*size),size,share))
  give('position',data.position,3,false);give('normal',data.normal,3);give('skinIndex',data.bone,4,false);give('skinWeight',data.weight,4)
  give('color',data.tint,3);give('finish',data.finish,4);give('glow',data.glow,3)
  if(worn){give('rim',data.rim,4);give('worn',data.worn,4)}
  g.setIndex(new BufferAttribute(count>65535?index:Uint16Array.from(index),1))
  const centres=Object.fromEntries(bones.map((n,i)=>[n,boxes[i].getCenter(new Vector3())]))
  // From as far as a crowd is seen, nobody can read a mark.
  const {meshes:[{geometry}],marks}=level==='crowd'?{meshes:[{geometry:g}],marks:[]}:press(mech,[{geometry:g,pieces}])
  return {geometry,pieces,centres,marks,stats:{triangles:geometry.index.count/3,vertices:geometry.attributes.position.count}}
}
