import * as T from 'three'
import {decal as mark} from '../render/layers.js'
import {Jet} from './jet.js'
import {Searchlights} from './search.js'

const V=(x,y,z)=>new T.Vector3(x,y,z),SOUND={push:1,foul:0}
let blot=null
function shadowTexture(){
  if(blot)return blot
  const el=document.createElement('canvas');el.width=el.height=128
  const c=el.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [d,a] of [[0,.95],[.26,.79],[.53,.38],[.84,.07],[1,0]])g.addColorStop(d,'rgba(0,0,0,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
  return blot=new T.CanvasTexture(el)
}

// What a mech leaves around itself: soft contact shadows under the body and feet, thruster
// flames and the beams of its searchlights. `root` stands at the mech's position with world axes.
export class Wake{
  constructor(mech){
    this.mech=mech;this.size=mech.scale
    this.root=new T.Group()
    const decal=(y,order)=>{
      const o=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x08090a,transparent:true,depthWrite:false,map:shadowTexture()}))
      o.rotation.x=-Math.PI/2;o.position.y=y;o.renderOrder=order
      this.root.add(mark(o));return o
    }
    this.ambient=decal(.001,2)
    this.feet=mech.chassis.legs.map(()=>decal(.005,3))
    this.flames=new T.Group();this.search=new Searchlights(mech);this.root.add(this.flames,this.search.root)
    this.nozzles=mech.jets.map(({joint,at,dir,radius,length},i)=>{
      const axis=V(...dir),jet=new Jet(radius,length,i);this.flames.add(jet.group)
      return {joint,jet,group:jet.group,at:V(...at).addScaledVector(axis,radius*.73).toArray(),rest:new T.Quaternion().setFromUnitVectors(V(0,1,0),axis)}
    })
    if(mech.jets.length){
      const at=mech.jets.reduce((sum,j)=>sum.add(V(...j.at)),V(0,0,0)).divideScalar(mech.jets.length)
      this.lamp=new T.PointLight(0xff8432,0,15*this.size,2);this.root.add(this.lamp)
      this.lampAt=at.addScaledVector(V(...mech.jets[0].dir),1.4*this.size).toArray();this.lampJoint=mech.jets[0].joint
    }
  }
  // `shine` says how bright each searchlight is, and `burn` how a nozzle burns: {push,foul}, 1 and 0 for a sound one.
  update(drive,{world=true,shine=()=>1,burn=()=>SOUND}={}){
    const {size,mech}=this
    if(world)this.root.position.copy(drive.pos)
    const height=drive.altitude+drive.boost*mech.chassis.hover
    this.ambient.scale.set(3.793*mech.chassis.radius+height,3.379*mech.chassis.radius+height,1)
    this.ambient.material.opacity=.64/(1+height*.41)
    drive.legs.forEach((l,i)=>{
      const p=this.feet[i],v=l.contact.clone().applyAxisAngle(V(0,1,0),drive.yaw)
      p.position.set(v.x,.008,v.z+.22*size)
      p.rotation.set(-Math.PI/2,drive.yaw+l.turn+l.s*.244,0,'YXZ')
      const gap=Math.max(0,v.y)
      p.scale.set(2.95*size+gap,5.7*size+gap,1)
      p.material.opacity=.97*Math.exp(-gap*2.47)
    })
    this.search.update(drive,shine)
    this.flames.visible=drive.jet>.012&&!!this.nozzles.length
    // It stays in the scene when it is dark. A new number of lights makes three.js compile every material again.
    if(this.lamp)this.lamp.intensity=this.flames.visible?70*drive.jet*size*size:0
    if(!this.flames.visible)return
    this.lamp.position.copy(this.local(drive,this.lampJoint,this.lampAt))
    const q=new T.Quaternion(),heading=new T.Quaternion().setFromAxisAngle(V(0,1,0),drive.yaw)
    this.nozzles.forEach((n,i)=>{
      n.group.position.copy(this.local(drive,n.joint,n.at))
      n.group.quaternion.copy(q.copy(heading).multiply(drive.joints[n.joint].q)).multiply(n.rest)
      const {push,foul}=burn(i)
      n.group.visible=push>.02;n.jet.burn(drive.jet*push,drive.time+i*.32,foul)
    })
  }
  local(drive,joint,at){return drive.locate(joint,at).sub(drive.pos)}
  dispose(){
    this.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    this.root.removeFromParent()
  }
}
