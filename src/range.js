import * as T from 'three'

const V=(...v)=>new T.Vector3(...v)
const TAU=Math.PI*2, cooldown=.46, flightTime=.28, respawn=2.5
const flat=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
const mint=flat(new T.Color(.16,2.63,2.42)),ivory=flat(0xdeeee8)
const casework=new T.MeshStandardMaterial({color:0x273441,metalness:.54,roughness:.42})
const core=flat(new T.Color(.19,1.64,1.41))
const disc=(group,geometry,mat)=>{
  const mesh=new T.Mesh(geometry,mat)
  group.add(mesh)
  return mesh
}
const ring=(radius,width,angle=TAU)=>new T.RingGeometry(radius-width,radius,48,1,0,angle)

function beacon(){
  const body=new T.Group(),arms=new T.Group(),signal=new T.Group()
  body.add(arms,signal)
  disc(signal,new T.OctahedronGeometry(.59),core)
  disc(signal,new T.OctahedronGeometry(.625),new T.MeshBasicMaterial({color:0xeaffff,wireframe:true}))
  disc(body,new T.TorusGeometry(.859,.109,8,36),casework)
  disc(body,ring(.788,.046),mint)
  for(let i=0;i<3;i++){
    const sector=new T.Group()
    sector.rotation.z=TAU*i/3+.32
    arms.add(sector)
    disc(sector,new T.TorusGeometry(1.017,.175,6,10,1.39),casework)
    disc(sector,ring(1.134,.133,1.29),ivory).position.z=.155
    disc(sector,ring(1.156,.095,.338),mint).position.z=.179
  }
  // All drones share geometry and materials, including the fine ring segments.
  return body
}
function additive(color){
  return new T.MeshBasicMaterial({color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false})
}
function burst(parent){
  const group=new T.Group()
  parent.add(group)
  const wave=disc(group,ring(1,.036),additive(new T.Color(.217,2.7,2.12)))
  const spark=new T.InstancedMesh(new T.OctahedronGeometry(1),additive(new T.Color(3.2,1.88,.72)),28)
  group.add(spark)
  const tmp=new T.Object3D(),up=V(0,1,0)
  const rays=Array.from({length:spark.count},(_,i)=>{
    const y=1-2*(i+.5)/spark.count,r=Math.sqrt(1-y*y)
    return V(Math.cos(i*2.4)*r,y,Math.sin(i*2.4)*r)
  })
  spark.frustumCulled=false
  return (pos,t,camera)=>{
    group.visible=t>=0&&t<1
    if(!group.visible)return
    group.position.copy(pos)
    wave.quaternion.copy(camera.quaternion)
    wave.scale.setScalar(1+(1-(1-t)**3)*2.2)
    wave.material.opacity=(1-t)**2
    spark.material.opacity=1-t*t
    for(let i=0;i<rays.length;i++){
      const ray=rays[i]
      tmp.quaternion.setFromUnitVectors(up,ray)
      tmp.position.copy(ray).multiplyScalar(.48+(1-(1-t)**2)*(1.56+(i*7%11)*.215))
      tmp.position.y-=t*t*.68
      tmp.scale.set(.053,.35,.053).multiplyScalar(1-t*.84)
      tmp.updateMatrix();spark.setMatrixAt(i,tmp.matrix)
    }
    spark.instanceMatrix.needsUpdate=true
  }
}

// Keep the arc in deck coordinates while the mech and camera move independently.
function pulse(parent){
  const group=new T.Group()
  parent.add(group)
  const flash=new T.PointLight(0xff6234,0,8,2)
  const orb=disc(group,new T.IcosahedronGeometry(.255,1),flat(new T.Color(9,3,.81)))
  group.add(flash)
  const uniforms={tip:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying float along;
      void main(){along=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float along;uniform float tip;
      void main(){
        float age=tip-along;
        float trail=step(0.,age)*(1.-smoothstep(0.,.57,age));
        gl_FragColor=vec4(mix(vec3(1.,.035,.001),vec3(5.,.76,.09),trail),trail);
      }`
  })
  const trails=[.076,.187].map(()=>disc(group,new T.BufferGeometry(),mat))
  group.visible=false
  let arc
  return {
    start(a,b,outward){
      arc=new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.47).add(outward),b)
      trails.forEach((trail,i)=>{
        trail.geometry.dispose()
        trail.geometry=new T.TubeGeometry(arc,42,i?.138:.044,7,false)
        trail.renderOrder=7+i
      })
      group.visible=true
    },
    draw(t){
      group.visible=!!arc&&t>=0&&t<1.56
      if(!group.visible)return
      uniforms.tip.value=t
      orb.visible=t<=1.14
      orb.position.copy(arc.getPointAt(Math.min(1,t)))
      orb.scale.setScalar(t>1?Math.max(.1,4.5*(1-(t-1)/.14)):1.04)
      flash.position.copy(orb.position);flash.intensity=t>1?60*(1.56-t)/.56:16
    }
  }
}

export function practiceRange(root){
  const field=new T.Group()
  root.add(field)
  const prototype=beacon(),slots=[
    [-14,8.3,-7.54],[3.67,7.16,-5.34],[-13,8.5,24],[15,6,28],
    [-31,5.4,-29],[1,10.8,-41],[33,9.2,-28],[41,6.9,3],
    [-43,9,6],[-32,6.6,34],[4,6.5,49],[36,11,32]
  ]
  for(let i=0;i<14;i++){
    const theta=i*TAU/14+.14
    slots.push([71*Math.cos(theta),6.2+Math.cos(i*2)*2,71*Math.sin(theta)])
  }
  const drones=slots.map((p,i)=>{
    const mesh=prototype.clone()
    field.add(mesh)
    return {i,mesh,p:V(...p),active:true,available:-1,pixel:new T.Vector3()}
  })
  const projectile=pulse(field),pop=burst(field)
  const lock=document.getElementById('lock'),score=document.getElementById('hits')
  const charge=document.getElementById('charge')
  let lastHit=null,fired=-10,hits=0,shots=0,hitTime=-10,time=0,marked=null,selected=null,end=V()
  function reset(){
    for(const d of drones)d.available=-1
    fired=hitTime=-10;hits=shots=0
    selected=marked=lastHit=null
    lock.hidden=true
    projectile.draw(-1);pop(end,-1)
    charge.style.strokeDashoffset=0
    score.textContent='00'
  }
  function closest(x,y){
    let best=null,range=Infinity
    for(const d of drones){
      if(!d.active||!d.visible)continue
      const dist=Math.hypot(x-d.pixel.x,y-d.pixel.y)
      if(dist<Math.max(26,d.width*.69)&&dist<range){best=d;range=dist}
    }
    return best
  }
  function project(p,camera,offset,out){
    out.copy(p).sub(offset).project(camera)
    out.set((out.x*.5+.5)*innerWidth,(.5-out.y*.5)*innerHeight,out.z)
    return out
  }
  const point=V(),delta=V(),temp=V()
  function update(drive,camera,action){
    time=drive.time
    field.position.copy(drive.pos).negate()
    camera.updateMatrixWorld()
    const cam=point.copy(camera.position).add(drive.pos)
    const focal=.5*innerHeight*camera.projectionMatrix.elements[5]
    if(selected&&time>=fired+flightTime){
      selected.available=time+respawn;lastHit=selected.i;hits++;hitTime=fired+flightTime;selected=null
      score.textContent=String(hits).padStart(2,'0')
    }
    let best=Infinity
    marked=null
    for(const d of drones){
      const {mesh,p,pixel,i}=d
      mesh.position.copy(p)
      mesh.position.y+=Math.sin(time*Math.PI*.5+i*1.43)*.364
      if(selected===d)mesh.position.copy(end)
      const distance=mesh.position.distanceTo(cam)
      const fromMech=delta.copy(mesh.position).sub(drive.pos).setY(0).length()
      project(mesh.position,camera,drive.pos,pixel)
      d.width=2.55*focal/distance
      const dx=Math.abs(pixel.x-innerWidth*.5)/innerWidth,dy=Math.abs(pixel.y-innerHeight*.5)/innerHeight
      const blocked=distance<camera.position.length()+5&&dx*innerWidth<Math.min(innerHeight*.206,innerWidth*.227)
      const shown=time>=d.available&&fromMech<40&&fromMech>5&&distance>10&&!blocked
      d.visible=shown&&pixel.z<1&&pixel.z>0&&dx<.48&&dy<.36
      d.active=shown&&time>=d.available+.045
      mesh.visible=shown
      if(!shown)continue
      const factor=Math.min(1,Math.max(0,(time-d.available)*5.5),(40-fromMech)*.25,(fromMech-5)*.66,(distance-10)*.25)
      mesh.scale.setScalar(factor)
      mesh.quaternion.copy(camera.quaternion)
      mesh.children[0].rotation.z=i+.64*time
      mesh.children[1].rotation.y=.45*i+time*1.55
      if(d.visible&&d.active&&factor>.4&&dx*innerWidth>Math.min(innerHeight*.15,innerWidth*.15)){
        const rank=fromMech+Math.abs(dy)*11
        if(rank<best){best=rank;marked=d}
      }
    }
    if(action&&time-fired>=cooldown){
      const hit=action===true?null:closest(action.x,action.y)
      selected=hit||marked
      fired=time;shots++
      const local=selected?selected.mesh.position.clone().sub(drive.pos).applyAxisAngle(V(0,1,0),-drive.yaw):V(0,0,20)
      const s=local.x>0?1:-1
      const yaw=new T.Quaternion().setFromAxisAngle(V(0,1,0),drive.yaw)
      const start=drive.transform(V(s*3.24,8.52,.64)).applyQuaternion(yaw).add(drive.pos)
      end=selected?selected.mesh.position.clone():V(0,6.8,28).applyQuaternion(yaw).add(drive.pos)
      projectile.start(start,end,V(3.68*s,4.5,.26).applyQuaternion(yaw))
    }
    const age=time-fired
    projectile.draw(age/flightTime)
    pop(end,(time-hitTime)/.44,camera)
    const hit=time-hitTime<.245
    const aim=selected||marked
    const pos=hit?project(end,camera,drive.pos,temp):aim?.pixel
    lock.hidden=!pos||pos.z>1
    if(pos){
      const size=hit?47:Math.max(36,Math.min(117,aim.width+18))
      lock.style.width=lock.style.height=size+'px'
      lock.style.transform='translate3d('+Math.round(pos.x-size/2)+'px,'+Math.round(pos.y-size/2)+'px,0)'
      lock.classList.toggle('hit',hit)
    }
    charge.style.strokeDashoffset=String(Math.max(0,1-age/cooldown)*100)
  }
  function state(){return {hits,shots,lastHit,marked:marked?.i??null,targets:drones.filter(d=>d.visible&&d.active).map(d=>[d.i,d.pixel.x,d.pixel.y])}}
  return {update,reset,state}
}
