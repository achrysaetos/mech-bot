import {Bone, BufferGeometry, DataTexture, FloatType, Group, MeshStandardMaterial, NearestFilter, RGBAFormat, Skeleton, SkinnedMesh, Sphere, Vector3, Matrix4} from 'three'
import {compile, compact} from './build.js'
import {dress} from './support.js'
import {climate} from './worn.js'
import './bones.js'
import {controls, WIDE, ROWS} from '../damage/scars.js'

const UP=new Vector3(0,1,0)
// Bones without a part, for plates that come loose in a fight. src/damage/ uses them.
const SPARES=64
// The bodies of the mechs that were on show last. Those that are in use now stay with their views.
const built=new Map(),KEPT=10
const light=(mech,level)=>{
  // A blueprint of a few parts of a mech keeps its body to itself, or a look through the garage would push the mechs out.
  if(mech.piece)return mech.piece[level]??=compact(mech,level)
  const of=built.get(mech)||{}
  built.delete(mech);built.set(mech,of)
  if(built.size>KEPT)built.delete(built.keys().next().value)
  return of[level]??=compact(mech,level)
}

// The visible body of one mech. detail 'full' is the inspection model, 'fight' is for
// up to four mechs and 'crowd' for more.
// Add `root` to a scene, pass the view to pipeline.adopt(), and call apply(drive) after drive.pose().
export class MechView{
  constructor(mech,{detail='fight'}={}){
    this.mech=mech
    this.names=Object.keys(mech.parts)
    this.root=new Group();this.root.name=mech.id
    this.loose=new Set();this.hidden=new Set();this.flying=[]
    if(detail==='full'){
      const {root,stats}=compile(mech,{audit:false,worn:true})
      this.model=root;this.root.add(root);this.stats=stats
      this.nodes=this.names.map(n=>root.getObjectByName(n))
      this.materials=[...new Set(this.nodes.flatMap(n=>n.children.map(m=>m.material)))]
      this.equip()
      for(const m of this.materials)m.userData.weather=climate(mech)
      return
    }
    // One texel per bone: how charred it is, how brightly it flashes from a hit, how hot it is, and
    // the part it belongs to. The rows below hold wounds, see damage/scars.js.
    this.wear=new DataTexture(new Float32Array(WIDE*ROWS*4),WIDE,ROWS,RGBAFormat,FloatType)
    this.names.forEach((_,i)=>this.wear.image.data[i*4+3]=i)
    this.wear.magFilter=this.wear.minFilter=NearestFilter;this.wear.needsUpdate=true
    const material=new MeshStandardMaterial({name:'fight',vertexColors:true,metalness:1,roughness:1})
    Object.assign(material.userData,{wear:this.wear,weather:climate(mech),scars:controls()})
    this.materials=[material]
    this.nodes=this.names.map(name=>{const b=new Bone();b.name=name;return b})
    this.spares=Array.from({length:Math.min(SPARES,WIDE-this.names.length)},()=>new Bone())
    this.bodies={}
    const bones=[...this.nodes,...this.spares],mesh=this.model=new SkinnedMesh(undefined,material)
    this.refine(detail)
    mesh.bind(new Skeleton(bones,bones.map(()=>new Matrix4())),new Matrix4())
    mesh.castShadow=mesh.receiveShadow=true
    mesh.boundingSphere=new Sphere(new Vector3(0,mech.height*.5,0),mech.height*1.3)
    this.root.add(mesh,...bones)
    this.equip()
  }
  // Change to the body with more or with less detail, for a mech that comes near or stands far away. The first
  // time, that body is built, which takes a while.
  refine(detail){
    if(this.detail===detail)return
    this.detail=detail
    const {geometry:shared,pieces,stats,centres}=this.base=light(this.mech,detail)
    this.stats=stats;this.centres=centres;this.starts={}
    for(const {part,indices:[from]} of pieces)this.starts[part]??=from
    // Mechs of one kind share the corners, but each draws its own stretch of the index, see trim().
    this.model.geometry=this.bodies[detail]??=Object.assign(new BufferGeometry(),{index:shared.index,attributes:shared.attributes})
    this.model.geometry.setDrawRange(0,shared.index.count)
    this.trim()
  }
  // Show the support systems that it carries, with what is left of them. Takes ids or fighter.support.
  equip(systems=this.mech.support?.fits??[]){dress(this,systems)}
  apply(drive,{world=true}={}){
    this.names.forEach((name,i)=>{
      if(this.loose.has(name))return
      const {joint}=this.mech.parts[name],{p,q}=drive.joints[joint],node=this.nodes[i]
      node.quaternion.copy(q)
      node.position.fromArray(this.mech.joints[joint].at).applyQuaternion(q).negate().add(p)
    })
    for(const [part,signal] of this.mech.heats){
      const hot=Math.round(Math.min(1,Math.max(0,drive.levels[signal]))*255)/255
      if(this.wear&&hot!==this.wear.image.data[this.names.indexOf(part)*4+2])this.mark({hot},[part])
    }
    this.root.quaternion.setFromAxisAngle(UP,drive.yaw)
    if(world)this.root.position.copy(drive.pos)
  }
  node(part){
    const i=this.names.indexOf(part)
    if(i<0)throw Error(this.mech.id+' has no part '+part)
    return this.nodes[i]
  }
  hide(part,hidden=true){
    const node=this.node(part)
    this.hidden[hidden?'add':'delete'](part)
    if(!this.wear){node.visible=!hidden;return}
    node.scale.setScalar(hidden?0:1);this.trim()
  }
  // A hidden part has no size, but its corners still take time in every pass. Skip what is hidden at the start
  // of the index, where compact() puts the guns that the mech was not built with.
  trim(){
    const {geometry}=this.model,{start,count}=geometry.drawRange,end=start+count
    const from=this.names.reduce((n,name)=>this.hidden.has(name)?n:Math.min(n,this.starts[name]),end)
    geometry.setDrawRange(from,end-from)
  }
  // Break a part off. Its node moves to the parent of `root` and is yours to animate from then on.
  // Its geometry is centred on `centre` in the node's own coordinates, not on the node's origin.
  release(part){
    const node=this.node(part)
    this.root.updateWorldMatrix(true,true)
    this.root.parent.attach(node);this.loose.add(part)
    return {node,centre:this.centres?.[part].clone()}
  }
  // The parts of the mech that are in the air on their own, such as its drones. They still take their place from the
  // drive, but the camera must not drop them or thin them out with the body that they have left.
  fly(parts){this.flying=parts;if(parts.length)this.model.frustumCulled=false}
  // Put a part that broke off back on the mech.
  retrieve(part){
    if(!this.loose.delete(part))return
    this.root.add(this.node(part));this.hide(part,false);this.mark({char:0,flash:0,hot:0},[part]);this.dressed=null
  }
  // char darkens a part and puts out its lights, flash makes it glow, hot makes its metal glow with heat. All run from 0 to 1.
  mark({char,flash,hot},parts=this.names){
    if(!this.wear)return
    const {data}=this.wear.image
    for(const part of parts){
      const i=this.names.indexOf(part)*4
      if(char!==undefined)data[i]=char
      if(flash!==undefined)data[i+1]=flash
      if(hot!==undefined)data[i+2]=hot
    }
    this.wear.needsUpdate=true
  }
  // Undo release, hide and mark, and return to the pose the geometry was modelled in.
  restore(){
    for(const part of this.loose)this.retrieve(part)
    for(const part of this.hidden)this.hide(part,false)
    for(const n of this.nodes){n.position.set(0,0,0);n.quaternion.identity();n.scale.setScalar(1);n.visible=true}
    this.root.position.set(0,0,0);this.root.quaternion.identity()
    this.mark({char:0,flash:0,hot:0})
    this.dressed=null;this.equip()
  }
  // The pose has jumped, for one part or for all. The picture then forgets where it was before.
  cut(part){
    const {userData}=this.model
    userData.cut=part&&userData.cut!==true?[...userData.cut||[],part]:true
  }
  dispose(){
    for(const n of [...this.nodes,...this.spares??[]])n.removeFromParent()
    this.root.removeFromParent()
    this.materials.forEach(m=>m.dispose());this.wear?.dispose()
    if(!this.wear){this.model.traverse(o=>o.geometry?.dispose());return}
    this.model.skeleton.dispose()
    // The corners stay for the next mech of this kind.
    for(const body of Object.values(this.bodies))Object.assign(body,{index:null,attributes:{}}).dispose()
  }
}
