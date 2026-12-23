// The Crucible: a round proving arena sunk into the same hangar complex as the drive hall, at night.
// The floor is one surface with its slabs, paint and damage worked out in world space, so it stays sharp
// next to the camera and calm at the far edge. All steelwork comes from cover.js.
import * as T from 'three'
import {cast, EDGE, HEAD, ROWS, SCREEN, SLOT, TILT} from './cover.js'

import {TAU, HAZE, NEAR, FAR, tone, lcg, sketch, gritMap, pastMap, stencilMap, shared, marking, floorMaterial, steelMaterial} from './materials.js'

const GATES=[0,12,24],nearGate=i=>GATES.some(g=>Math.min((i-g+36)%36,(g-i+36)%36)<2)
// One row of seats, 32 people wide and a little over a metre high.
function crowdMap(){
  const ctx=sketch(1024,64),rand=lcg(5150)
  ctx.fillStyle='#05070a';ctx.fillRect(0,0,1024,64)
  const coats=['#39424d','#2b333d','#4a4d52','#23303f','#54463a','#5b2f26','#3b4a4c','#646a6d']
  for(let i=0;i<32;i++){
    if(rand()<.09)continue
    const x=i*32+16+(rand()-.5)*7,y=15+rand()*9
    ctx.fillStyle=coats[Math.floor(rand()*coats.length)]
    ctx.beginPath();ctx.moveTo(x-14,70);ctx.lineTo(x-12,y+17);ctx.quadraticCurveTo(x,y+7,x+12,y+17);ctx.lineTo(x+14,70);ctx.fill()
    ctx.fillStyle=['#5d4c42','#3f322b','#75614f','#262a31'][Math.floor(rand()*4)]
    ctx.beginPath();ctx.ellipse(x,y+4,5.6,7.4,0,0,TAU);ctx.fill()
    ctx.fillStyle=['#14110f','#2a1d14','#1b1e23','#3a3128'][Math.floor(rand()*4)]
    ctx.beginPath();ctx.ellipse(x,y,6,5,0,Math.PI,TAU);ctx.fill()
    const dim=ctx.createLinearGradient(0,y+12,0,64);dim.addColorStop(0,'#0000');dim.addColorStop(1,'#000c')
    ctx.fillStyle=dim;ctx.fillRect(x-14,y+12,28,60)
    if(rand()<.22){ctx.fillStyle=coats[i%8];ctx.fillRect(x+(rand()<.5?-15:10),y-6,5,26)}
  }
  const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8
  return t
}


const veil='float veil=1.-smoothstep('+NEAR.toFixed(1)+','+FAR.toFixed(1)+',depth);\n'
// Light in the air is drawn after the solids. It must not reach the depth that ambient occlusion reads.
const air=(mesh,order=2)=>{
  mesh.renderOrder=order;mesh.frustumCulled=false
  mesh.onBeforeRender=(r,scene,camera,geometry)=>geometry.setDrawRange(0,scene.overrideMaterial?0:Infinity)
  return mesh
}
const additive=(uniforms,vertexShader,fragmentShader,more)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,...more})

// For now the stands, the floor and the lamps of the first Crucible, drawn S times as large. The cover has its real size.
export function scenery(real,{software=false}={}){
  const S=real.radius/79,ground={radius:79,solids:real.solids.map(s=>({...s,at:s.at.map(n=>n/S),size:s.size?.map(n=>n/S),r:s.r/S,height:s.height/S}))}
  const top=new T.Group(),root=new T.Group(),{radius,solids}=ground
  root.scale.setScalar(S);top.add(root)
  const u={ring:{value:radius},heat:{value:0},alarm:{value:0},time:{value:0},edge:{value:radius},height:{value:720},
    grit:{value:gritMap()},stencil:{value:stencilMap()},past:{value:pastMap(solids)},span:{value:176*S},unit:{value:S},crowd:{value:crowdMap()}}
  const frame=new T.Object3D(),steel=steelMaterial({...u,ring:{get value(){return u.ring.value*S}}})
  function put(geometry,material,places,{shadow=false,into=root}={}){
    const mesh=new T.InstancedMesh(geometry,material,places.length)
    places.forEach(([at,yaw,size=[1,1,1]],i)=>{
      frame.position.set(...at);frame.rotation.set(0,yaw,0);frame.scale.set(...size);frame.updateMatrix();mesh.setMatrixAt(i,frame.matrix)
    })
    frame.scale.setScalar(1);mesh.castShadow=shadow;mesh.receiveShadow=shadow;into.add(mesh)
    return mesh
  }
  const disc=new T.CircleGeometry(95,128);disc.rotateX(-Math.PI/2)
  const floor=new T.Mesh(disc,floorMaterial({...u,ring:{get value(){return u.ring.value*S}}}));floor.receiveShadow=true;floor.renderOrder=1;root.add(floor)     // after everything that stands on it, so little of it is drawn twice

  // Kinds without a drawing of their own yet borrow another one, stretched.
  const LIKE={silo:['pylon',[1.35,25/15,2.1]],rampart:['bulwark',[20/11,9.4/6.4,5/4]],dome:['dome',[9/7,8.4/7,9/7]]}
  for(const kind of new Set(real.solids.map(s=>s.kind)))put(cast(LIKE[kind]?.[0]??kind),steel,real.solids.filter(s=>s.kind===kind).map(s=>[[s.at[0],0,s.at[1]],s.yaw||0,LIKE[kind]?.[1]]),{shadow:true,into:top})
  const slots=Array.from({length:36},(_,i)=>i),O=[0,0,0],turned=list=>list.map(i=>[O,i*SLOT])
  const seats=slots.filter(i=>!nearGate(i)),towers=slots.filter(i=>i%6===3)
  put(cast('wall'),steel,turned(seats));put(cast('stand'),steel,turned(seats));put(cast('hall'),steel,turned(slots))
  put(cast('tower'),steel,turned(towers));put(cast('gate'),steel,turned(GATES))

  markings();audience();lights()
  wall()
  const screen=board()
  const glow=new T.PointLight(0xffa055,1500,31,2);glow.position.set(0,9.4,0);root.add(glow)

  // Stencilled numbers on the cover and letters on the gates.
  function markings(){
    const list=[],count={}
    for(const s of real.solids){
      const n=count[s.kind]=(count[s.kind]??-1)+1
      if(s.kind==='pylon')for(const f of [-1,1])list.push({s,f,cell:n,at:[0,3.98,2.475],size:2.5,crop:.23})
      if(s.kind==='bulwark')for(const f of [-1,1])for(const x of [-3.4,3.4])list.push({s,f,cell:n+12,at:[x,2.36,1.9],size:1.5,crop:.23})
    }
    GATES.forEach((slot,i)=>list.push({s:{at:[0,0],yaw:slot*SLOT},f:-1,cell:6+i,at:[0,7.4*S,-92.6*S],size:9*S,crop:0}))
    const plane=new T.PlaneGeometry(),mesh=new T.InstancedMesh(plane,new T.MeshStandardMaterial({color:0xb9bcb4,roughness:.7,metalness:.05,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),list.length)
    plane.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(d=>[d.cell,d.crop])),2))
    const local=new T.Matrix4()
    list.forEach(({s,f,at,size,crop},i)=>{
      frame.position.set(s.at[0],0,s.at[1]);frame.rotation.set(0,s.yaw,0);frame.updateMatrix()
      local.makeRotationY(f<0?Math.PI:0).multiply(new T.Matrix4().makeTranslation(...at)).multiply(new T.Matrix4().makeScale(size,size*(1-crop),1))
      mesh.setMatrixAt(i,local.premultiply(frame.matrix))
    })
    mesh.material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,u)
      s.vertexShader='attribute vec2 cell;varying vec3 where;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwhere=vec3(uv.x,mix(cell.y,1.,uv.y),cell.x);')
      s.fragmentShader=shared+marking+'varying vec3 where;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        vec4 wear=texture2D(grit,where.xy*.31+where.z*.17);
        diffuseColor.a=glyph(where.xy,where.z,max(fwidth(where.x),fwidth(where.y)))*(1.-.85*smoothstep(.55,.7,wear.r*.5+wear.a*.5+wear.b*.2))*.8;`)
    }
    mesh.receiveShadow=true;top.add(air(mesh,1))
  }

  function audience(){
    const rand=lcg(777),position=[],uv=[],index=[]
    for(const [r,y] of ROWS){
      const z=r+.55,w=z*Math.tan(SLOT/2),o=position.length/3,shift=rand()
      position.push(w,y,z,-w,y,z,-w,y+1.25,z,w,y+1.25,z);uv.push(shift,0,shift+w/10,0,shift+w/10,1,shift,1)
      index.push(o,o+1,o+2,o,o+2,o+3)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
    put(g,new T.ShaderMaterial({uniforms:u,vertexShader:`
      varying vec2 at;varying float depth,row;
      void main(){
        at=vec2(uv.x+instanceMatrix[0].x*7.31,uv.y);row=position.y;
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);depth=-v.z;gl_Position=projectionMatrix*v;
      }`,fragmentShader:shared+`
      varying vec2 at;varying float depth,row;uniform sampler2D crowd;
      void main(){
        float who=floor(at.x*32.),hash=fract(sin(who*12.9898+floor(row)*4.1)*43758.5);
        vec3 c=texture2D(crowd,vec2(at.x,at.y-.05*abs(sin(time*(1.6+hash)+hash*9.))*step(.5,hash))).rgb;
        c*=mix(.62,.2,smoothstep(6.,30.,row));
        c=mix(c,c*vec3(1.5,.35,.3),alarm*.7);
        ${veil}
        gl_FragColor=vec4(mix(vec3(${tone}),c,veil),1.);
      }`}),turned(seats))
    // Hand lamps and screens in the seats. They keep a minimum size on screen and trade it for brightness.
    const at=[],tint=[],look=[],colours=[[1,.72,.42],[.62,.85,1],[.95,.95,1],[1,.42,.16]]
    for(const i of seats)for(let n=0;n<(software?50:120);n++){
      const [r,y]=ROWS[Math.floor(rand()*ROWS.length)],z=r+.4,x=(rand()-.5)*2*z*Math.tan(SLOT/2),a=i*SLOT
      at.push(x*Math.cos(a)+z*Math.sin(a),y+.75+rand()*.6,z*Math.cos(a)-x*Math.sin(a))
      tint.push(...colours[Math.floor(rand()**1.6*4)]);look.push(.13+rand()**4*.22,rand()*TAU)
    }
    const p=new T.BufferGeometry()
    p.setAttribute('position',new T.Float32BufferAttribute(at,3));p.setAttribute('tint',new T.Float32BufferAttribute(tint,3));p.setAttribute('look',new T.Float32BufferAttribute(look,2))
    const points=air(new T.Points(p,additive(u,`
      attribute vec3 tint;attribute vec2 look;uniform float height,time,alarm;varying vec3 c;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
        float depth=-v.z,size=look.x*projectionMatrix[1][1]*height*.5/max(depth,1.),seen=max(size,2.2);
        ${veil}
        float blink=.55+.45*sin(time*(.4+look.y*.3)+look.y*17.);
        gl_PointSize=seen;c=mix(tint,vec3(1.,.13,.06),alarm*.6)*blink*veil*max(.22,min(1.,size*size/(seen*seen)))*1.5;
      }`,`
      varying vec3 c;
      void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(c*(1.-smoothstep(.02,.25,dot(q,q))),1.);}`)))
    const clear=points.onBeforeRender
    points.onBeforeRender=(r,...rest)=>{u.height.value=r.domElement.height;clear(r,...rest)}
    root.add(points)
  }

  // The beams of the floodlights, and a halo around every bright lamp.
  function lights(){
    const [y,r]=HEAD,long=70,cone=new T.CylinderGeometry(1,1,1,40,1,true)
    cone.translate(0,.5,0);cone.rotateX(Math.PI/2)
    const shafts=new T.InstancedMesh(cone,additive(u,`
      varying vec3 n,v,spot;varying float along;
      void main(){
        along=position.z;
        vec4 w=instanceMatrix*vec4(position.xy*mix(3.6,13.,along),along*${long.toFixed(1)},1.);spot=w.xyz;
        vec4 e=modelViewMatrix*w;n=normalMatrix*mat3(instanceMatrix)*vec3(normal.xy,-.13);v=-e.xyz;gl_Position=projectionMatrix*e;
      }`,shared+`
      varying vec3 n,v,spot;varying float along;
      void main(){
        float depth=length(v),face=abs(dot(normalize(n),v/depth));
        ${veil}
        float dust=.75+.5*texture2D(grit,vec2(along*1.3-time*.004,face*.35+time*.006)).r;
        float a=pow(face,1.8)*pow(1.-along,1.3)*smoothstep(3.,17.,spot.y)*smoothstep(6.,34.,depth)*veil*dust;
        // Seen from above a beam would only grey out the fight below it.
        a*=smoothstep(-.25,.05,(spot.y-cameraPosition.y)/depth);
        gl_FragColor=vec4(mix(vec3(1.15,1.6,2.2),vec3(1.35,.17,.05),alarm*.85)*a,1.);
      }`),towers.length)
    const lamps=[]
    towers.forEach((slot,i)=>{
      const a=slot*SLOT
      frame.position.set(Math.sin(a)*(r-1),y-.4,Math.cos(a)*(r-1));frame.rotation.set(TILT,a+Math.PI,0,'YXZ');frame.updateMatrix()
      shafts.setMatrixAt(i,frame.matrix)
      for(let k=0;k<4;k++)for(const h of [-1.6,1.6])lamps.push([new T.Vector3((k-1.5)*2.5,h,.4).applyMatrix4(frame.matrix),7,[.8,1.2,1.8],0])
      lamps.push([new T.Vector3(0,0,1).applyMatrix4(frame.matrix),34,[.13,.21,.34],0])
    })
    frame.rotation.order='XYZ'
    for(const i of seats)for(const x of [-1,0,1]){
      const a=i*SLOT+x*SLOT/3
      lamps.push([new T.Vector3(Math.sin(a)*(EDGE-.7),1.25,Math.cos(a)*(EDGE-.7)),2.7,[.8,.34,.08],1])
    }
    const quad=new T.PlaneGeometry(2,2),halos=new T.InstancedMesh(quad,additive(u,`
      attribute vec4 tint;varying vec2 q;varying vec3 c;uniform float alarm;
      void main(){
        q=position.xy;
        vec4 e=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float depth=-e.z,size=length(instanceMatrix[0].xyz)*(1.+alarm*tint.a*.6);
        ${veil}
        vec3 toward=normalize(cameraPosition-instanceMatrix[3].xyz),inward=-normalize(vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z));
        c=mix(tint.rgb,vec3(1.5,.05,.03),alarm*tint.a)*veil*smoothstep(-.1,.45,dot(toward,inward))*smoothstep(2.,14.,depth);
        e.xy+=position.xy*size;e.z+=.8;gl_Position=projectionMatrix*e;
      }`,`
      varying vec2 q;varying vec3 c;
      void main(){float d=length(q);gl_FragColor=vec4(c*pow(max(0.,1.-d),3.2),1.);}`),lamps.length)
    quad.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(lamps.flatMap(([,,c,edge])=>[...c,edge])),4))
    lamps.forEach(([at,size],i)=>{frame.position.copy(at);frame.rotation.set(0,0,0);frame.scale.setScalar(size/2);frame.updateMatrix();halos.setMatrixAt(i,frame.matrix)})
    frame.scale.setScalar(1)
    root.add(air(shafts,4),air(halos,5))
  }

  // Three big screens with the live standings. They share one canvas.
  function board(){
    // Not a `sketch`: that one stays in ordinary memory, and copying it to the card takes 20 ms each second.
    const W=1280,H=640,ctx=Object.assign(document.createElement('canvas'),{width:W,height:H}).getContext('2d'),map=new T.CanvasTexture(ctx.canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const [w,h]=SCREEN.size,g=new T.PlaneGeometry(w,h)
    g.rotateX(SCREEN.tilt);g.rotateY(Math.PI);g.translate(...SCREEN.at)
    put(g,new T.MeshBasicMaterial({map,color:0xd4dbe2}),turned(GATES))
    const text=(s,x,y,font,colour,align='left',max)=>{ctx.font=font;ctx.fillStyle=colour;ctx.textAlign=align;ctx.fillText(s,x,y,max)}
    const face='"Bahnschrift","Segoe UI",system-ui,sans-serif'
    const slanted=(x,y,w,h,colour)=>{ctx.fillStyle=colour;ctx.beginPath();ctx.moveTo(x+h*.25,y);ctx.lineTo(x+w+h*.25,y);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.fill()}
    let shown='',wait=0
    return (dt,match)=>{
      if((wait-=dt)>0)return
      wait=.5
      const {phase,battle:{fighters}}=match,endless=match.clock===Infinity,left=endless?0:Math.max(0,Math.ceil(match.clock)),state=[phase,phase==='over'?0:left,...match.standings.map(id=>id+':'+Math.ceil(fighters[id].health*50))].join()
      if(state===shown)return
      shown=state
      const hot=phase==='overtime'||(phase==='fight'&&left<=10&&!endless),red='#ff5a3c',ink='#f5f3eb',win=phase==='over'
      ctx.fillStyle='#060b11';ctx.fillRect(0,0,W,H)
      ctx.fillStyle=hot?'#3a0f0b':'#101b26';ctx.fillRect(0,0,W,112)
      ctx.fillStyle=hot?red:'#eda14a';ctx.fillRect(0,112,W,5)
      text('THE CRUCIBLE','36','78','italic 900 58px Arial',ink)
      const label={ready:'STAND BY',fight:match.rounds>1?'ROUND '+match.round:'FIGHT',bell:'END OF ROUND '+match.round,break:'ROUND '+match.round+' IN',overtime:'RING CLOSING',over:'RESULT'}[phase]
      text(label,win?W-36:W-250,76,'700 44px '+face,hot?'#ffb09a':'#adb9bf','right')
      if(!win&&!endless)text(phase==='ready'?left:Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),W-36,86,'700 82px '+face,hot?red:ink,'right')
      const sides=[...new Set(fighters.map(f=>f.team))],order=match.standings,cols=order.length>4?2:1,rows=Math.ceil(order.length/cols),step=Math.min(210,500/rows),wide=(W-36*(cols+1))/cols
      const top=134+(500-step*rows)/2
      order.forEach((id,i)=>{
        const f=fighters[id],x=36+Math.floor(i/rows)*(wide+36),y=top+i%rows*step,h=step-10,first=win&&f.team===match.winner
        const own=['#9ee8e2','#ff8964'][sides.indexOf(f.team)]??'#c9d1d6',colour=match.mode!=='brawl'?own:f.health<.3?red:f.health<.6?'#eda14a':'#9ee8e2'
        ctx.fillStyle=first?'#24402f':f.alive?'#111c26':'#0a1016';ctx.fillRect(x,y,wide,h)
        ctx.fillStyle=match.mode==='brawl'?'#2b3a47':own;ctx.fillRect(x,y,8,h)
        text(i+1,x+62,y+h*.55,'italic 700 '+Math.min(60,h*.5)+'px '+face,f.alive?'#8796a2':'#3f4953','right')
        text(f.name.toUpperCase(),x+82,y+h*.55,'700 '+h*.47+'px '+face,f.alive?ink:'#5b6670','left',wide-210)
        text(f.alive?Math.ceil(f.health*100):'DOWN',x+wide-20,y+h*.58,'700 '+h*(f.alive?.56:.34)+'px '+face,f.alive?ink:red,'right')
        slanted(x+82,y+h*.7,wide-110,h*.16,'#1d2a36')
        if(f.alive)slanted(x+82,y+h*.7,(wide-110)*Math.max(.01,f.health),h*.16,colour)
      })
      map.needsUpdate=true
    }
  }

  // The closing ring. Flames are sampled twice, at whole numbers of tiles around the ring, and blended as it
  // shrinks. It is always in the scene, with no height until it is needed, so its shader is ready in time.
  function wall(){
    const tube=new T.CylinderGeometry(1,1,1,160,10,true);tube.translate(0,.5,0)
    const mesh=new T.Mesh(tube,additive(u,`
      uniform float ring,heat;varying vec2 at;varying float depth,face;
      void main(){
        at=vec2(uv.x,position.y);
        vec4 e=modelViewMatrix*vec4(position.x*ring,position.y*14.*heat,position.z*ring,1.);
        depth=length(e.xyz);face=abs(dot(normalize(normalMatrix*normal),e.xyz/depth));gl_Position=projectionMatrix*e;
      }`,shared+`
      varying vec2 at;varying float depth,face;
      float tongue(float n){
        float slow=texture2D(grit,vec2(at.x*n+.013*time,at.y*.75-time*.21)).r;
        float fast=texture2D(grit,vec2(at.x*n*2.-.02*time,at.y*1.3-time*.46)).a;
        return slow*.62+fast*.46;
      }
      void main(){
        float scale=log2(max(ring,1.)),n=exp2(floor(scale)),h=at.y;
        float t=mix(tongue(n),tongue(n*2.),fract(scale));
        float body=smoothstep(h*.62+.2,h*.62+.62,t),tip=smoothstep(h*.8+.34,h*.8+.56,t);
        float fade=pow(1.-h,1.5);
        vec3 c=vec3(.6,.07,.01)*(.22+body)*fade+vec3(1.25,.28,.03)*tip*fade+vec3(2.2,.5,.05)*exp(-h*22.)*(.5+t);
        ${veil}
        // From outside, the near side of the ring stands between the camera and the fight.
        if(gl_FrontFacing)c*=.55;
        gl_FragColor=vec4(c*heat*mix(.12,1.,smoothstep(0.,.4,face))*smoothstep(.5,9.,depth)*veil,1.);
      }`,{side:T.DoubleSide}))
    root.add(air(mesh,3))
  }

  let seen=null
  function update(dt,match){
    const {phase,clock}=match,closing=phase==='overtime',last=phase==='fight'&&clock<10
    if(match!==seen){seen=match;u.heat.value=u.alarm.value=0}
    u.time.value=(u.time.value+dt)%3600;u.ring.value=match.ring/S
    // The wall of heat rises in a second and dies down when the fight is decided.
    u.heat.value=T.MathUtils.clamp(u.heat.value+(closing?dt/1.1:-dt/2),0,1)
    const beat=closing?.86+.14*Math.sin(u.time.value*4):last?.85+.15*Math.cos(clock*TAU):0
    u.alarm.value+=(beat-u.alarm.value)*Math.min(1,dt*(last?14:4))
    screen(dt,match)
  }
  function dispose(){
    root.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
    for(const {value} of Object.values(u))value.dispose?.()
    top.removeFromParent()
  }
  return {root:top,fog:new T.Fog(HAZE.getHex(),NEAR*S,FAR*S),background:HAZE.clone(),update,dispose}
}
