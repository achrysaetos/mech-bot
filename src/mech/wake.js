import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'
import {veil, decal as mark} from '../render/layers.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
let blot=null
function shadowTexture(){
  if(blot)return blot
  const el=document.createElement('canvas');el.width=el.height=128
  const c=el.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [d,a] of [[0,.95],[.26,.79],[.53,.38],[.84,.07],[1,0]])g.addColorStop(d,'rgba(0,0,0,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
  return blot=new T.CanvasTexture(el)
}

// What a mech leaves around itself: soft contact shadows under the body and feet, and thruster
// flames. `root` stands at the mech's position with world axes.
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
    this.flames=new T.Group();this.root.add(this.flames)
    this.nozzles=mech.jets.map(j=>nozzle(j,this.flames))
    if(mech.jets.length){
      const at=mech.jets.reduce((sum,j)=>sum.add(V(...j.at)),V(0,0,0)).divideScalar(mech.jets.length)
      this.lamp=new T.PointLight(0xff963e,0,9*this.size,2);this.root.add(this.lamp)
      this.lampAt=at.addScaledVector(V(...mech.jets[0].dir),1.4*this.size).toArray();this.lampJoint=mech.jets[0].joint
    }
  }
  update(drive,{world=true}={}){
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
    this.flames.visible=drive.jet>.012&&!!this.nozzles.length
    // It stays in the scene when it is dark. A new number of lights makes three.js compile every material again.
    if(this.lamp)this.lamp.intensity=this.flames.visible?28*drive.jet*size*size:0
    if(!this.flames.visible)return
    this.lamp.position.copy(this.local(drive,this.lampJoint,this.lampAt))
    const q=new T.Quaternion(),heading=new T.Quaternion().setFromAxisAngle(V(0,1,0),drive.yaw)
    this.nozzles.forEach((n,i)=>{
      n.group.position.copy(this.local(drive,n.joint,n.at))
      n.group.quaternion.copy(q.copy(heading).multiply(drive.joints[n.joint].q)).multiply(n.rest)
      n.mat.uniforms.heat.value=drive.jet
      n.mat.uniforms.beat.value=drive.time+i
      n.jet.scale.y=.06+drive.jet*(.89+.091*Math.sin(drive.time*53+i*17))
    })
  }
  local(drive,joint,at){return drive.locate(joint,at).sub(drive.pos)}
  dispose(){
    this.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    this.root.removeFromParent()
  }
}

function nozzle({joint,at,dir,radius,length},parent){
  const group=new T.Group(),axis=V(...dir)
  const core=new T.CylinderGeometry(.018,radius,length,28,1,true).translate(0,length/2,0)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{...world,heat:{value:0},beat:{value:0}},
    vertexShader:`varying vec2 st;varying float edge;varying vec3 where;
    void main(){st=uv;where=(modelMatrix*vec4(position,1.)).xyz;vec4 p=modelViewMatrix*vec4(position,1.);
    edge=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
    gl_Position=projectionMatrix*p;}`,
    fragmentShader:worldGLSL+`varying vec2 st;varying float edge;varying vec3 where;uniform float heat,beat;
    void main(){
      float y=clamp(st.y,0.,1.);
      float phase=6.283185*st.x;
      float gas=.45*sin(phase*6.+y*13.-beat*18.)+.33*sin(phase*11.-y*21.+beat*12.)+.22*sin(phase*17.+y*34.-beat*26.);
      y=clamp(y+smoothstep(.03,.78,y)*gas*.135,0.,1.);
      float tooth=.74+.26*sin(30.*y-beat*16.+gas);
      vec3 hot=mix(vec3(4.91,1.09,.14),vec3(.28,.52,1.28),smoothstep(.12,.86,y));
      hot+=vec3(1.65,1.72,1.93)*pow(clamp(edge,0.,1.),5.)*(1.-y);
      gl_FragColor=vec4(hot,heat*(.26+.74*edge)*pow(1.-y,1.7)*tooth*clearness(where));
    }`})
  const jet=new T.Mesh(core,mat)
  jet.renderOrder=4;group.add(veil(jet));parent.add(group)
  return {joint,group,jet,mat,at:V(...at).addScaledVector(axis,radius*.73).toArray(),rest:new T.Quaternion().setFromUnitVectors(V(0,1,0),axis)}
}
