import * as T from 'three'
const TAU=2*Math.PI,D=Math.PI/180
const V=(x,y,z)=>new T.Vector3(x,y,z)

// A 16 m repeating steel slab, overlaid with world-space lane paint below.
function slab(){
  const el=document.createElement('canvas')
  el.width=el.height=1536
  const ctx=el.getContext('2d')
  let seed=173
  const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  rect(0,0,1536,1536,'#292f37')
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    ctx.save();ctx.translate(i*384,j*384)
    const val=Math.floor(76+rand()*7)
    rect(1,1,382,382,'rgb('+val+','+(val+6)+','+(val+12)+')')
    rect(2,2,380,1,'#8b9299');rect(2,2,1,380,'#80858a')
    for(const x of [12,372])for(const y of [12,372]){
      rect(x-3,y-3,6,6,'#353940');rect(x-2,y+1,4,2,'#717880')
    }
    if((i+j)%3===0){
      for(let h=0;h<2;h++){
        rect(118,13+352*h,148,7,'#3b4248')
        rect(125,15+352*h,132,2,'#262e37')
      }
      ctx.fillStyle='#899196';ctx.font='bold 8px monospace'
      ctx.fillText('K7 · D'+(i*4+j+4),24,29)
    }
    for(let n=0;n<30;n++)rect(rand()*376,rand()*361,.5+rand()*1.1,4+rand()*32,'#0b131908')
    ctx.restore()
  }
  const pixels=ctx.getImageData(0,0,1536,1536)
  for(let k=0;k<pixels.data.length;k+=4){
    const fuzz=(rand()+rand()-.97)*10
    for(let c=0;c<3;c++)pixels.data[k+c]+=fuzz
  }
  ctx.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(16,16);map.anisotropy=8
  return map
}

function paint(mark){
  const el=document.createElement('canvas');el.width=el.height=2048
  const c=el.getContext('2d')
  c.translate(1024,1024)
  const line=(a,b,w,h,m)=>{c.fillStyle=m;c.fillRect(a,b,w,h)}
  const chalk='#c4c6bf',ochre='#eda14a',faint='#abb1b1',coal='#29333a'
  for(let j=0;j<4;j++){
    for(let i=-16;i<16;i++){
      line(i*62,411,31,3,faint)
      line(i*62,422,51,1.5,faint)
      if(i%4===0)line(i*62,424,3,20,ochre)
      if(Math.abs(i)>2)line(i*62,690,42,3,ochre)
    }
    line(-987,707,1974,7,ochre)
    line(-987,718,1974,2,ochre)
    for(let i=0;i<2;i++){
      line(-978+i*1536,463,411,2.5,faint)
      line(-978+i*1536,504,411,2.5,faint)
    }
    c.save();c.rotate(Math.PI/4)
    for(let i=-9;i<9;i++){
      c.beginPath();c.arc(0,0,302+i%2*4,i*D*4.8,(i+.53)*D*4.8)
      c.lineWidth=8;c.strokeStyle=chalk;c.stroke()
    }
    c.restore()
    for(const [r,w,col] of [[282,3,ochre],[312,2,faint],[337,9,chalk],[351,2,chalk]]){
      c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.arc(0,0,r,.089,Math.PI/2-.089);c.stroke()
    }
    line(-5,275,10,92,ochre)
    line(-2,386,4,16,chalk)
    c.save();c.translate(0,597);c.rotate(Math.PI)
    c.textAlign='center';c.fillStyle=chalk;c.font='900 113px Arial';c.fillText(mark,0,23)
    c.font='bold 19px monospace';c.fillText('MOTION   TEST',0,51)
    for(let s of [-1,1]){
      line(s*102-4,-52,8,108,ochre)
      for(let i=0;i<6;i++){
        c.save();c.translate(s*(139+i*15),-45);c.transform(1,0,s*.42,1,0,0);line(-4,0,8,55,coal);c.restore()
      }
    }
    c.restore();c.rotate(Math.PI/2)
  }
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  return tex
}
function label(mark){
  const el=document.createElement('canvas');el.width=768;el.height=512
  const ctx=el.getContext('2d')
  ctx.fillStyle='#25303b';ctx.fillRect(0,0,768,512)
  ctx.textAlign='center';ctx.font='900 392px Arial';ctx.fillStyle='#8e9ba3';ctx.fillText(mark,384,381)
  ctx.fillStyle='#e39f49';ctx.fillRect(166,413,436,11)
  ctx.font='bold 32px monospace';ctx.fillStyle='#b0b5b3';ctx.fillText('D R I V E    H A L L',384,475)
  let t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace
  return t
}

// `mark` is painted on the floor and the walls.
export function deck(scene,mark='07'){
  const root=new T.Group(),hangar=new T.Group()
  const floor=(size,height,material,parent=hangar)=>{
    const p=new T.Mesh(new T.PlaneGeometry(size,size),material)
    p.rotation.x=-Math.PI/2;p.position.y=height
    parent.add(p);return p
  }
  const ground=floor(256,-.015,new T.MeshStandardMaterial({map:slab(),roughness:.67,metalness:.34,color:0xa3aab5}))
  ground.receiveShadow=true
  const marks=floor(70,-.007,new T.MeshStandardMaterial({map:paint(mark),transparent:true,opacity:.52,depthWrite:false,roughness:.74,metalness:.12}))
  marks.receiveShadow=true;marks.renderOrder=1
  // Recessed bays and perimeter access catwalks. One instanced batch per finish.
  const flat=c=>new T.MeshLambertMaterial({color:c})
  const finish={hull:flat(0x333e4b),pier:flat(0x47505c),pit:flat(0x121c29),rail:flat(0x677381),
    black:flat(0x202937),yellow:flat(0xbc7536),lamp:new T.MeshBasicMaterial({color:new T.Color(1.95,2.78,3.4)}),
    diode:new T.MeshBasicMaterial({color:new T.Color(3.8,1.15,.18)}),
    sign:new T.MeshBasicMaterial({map:label(mark)})}
  const batches={}
  const frame=new T.Object3D()
  for(let k=0;k<32;k++){
    const theta=k*TAU/32
    const box=(mat,x,y,z,w,h,d,rx=0)=>{
      frame.rotation.set(rx,theta,0,'YXZ')
      frame.position.set(x,y,z-114).applyAxisAngle(V(0,1,0),theta)
      frame.scale.set(w,h,d)
      frame.updateMatrix()
      ;(batches[mat]??=[]).push(frame.matrix.clone())
    }
    box('hull',0,23,0,22.9,50,3)
    box('pit',0,9,1.68,19.4,17.9,1.22)
    box('black',0,8,2.44,16.8,15.3,.7)
    if(k%4===0)box('sign',0,9,2.921,14.2,9.46,.13)
    else for(let i=0;i<11;i++)box('hull',0,1.3+1.23*i,2.91,15.74,1.12,.18)
    for(let i=0;i<3;i++){
      box('pit',0,5.4+12.2*i,2.2,22.64,.83,2)
      box('rail',0,5.61+12.2*i,3.1,22.64,.11,1.33)
      box('rail',0,6.34+12.2*i,3.5,22.64,.088,.087)
      for(let j=-4;j<=4;j++)box('rail',2.27*j,5.94+12.2*i,3.49,.058,.81,.057)
    }
    box('pier',-10.8,19,3.26,2.02,39.6,4.14)
    box('black',-10.8,5.7,5.84,2.15,12.42,2.45,-.331)
    box('rail',-10.8,10.4,5.32,.64,17.23,.48)
    box('yellow',-10.8,11.54,5.73,1.372,1.68,.231)
    box('lamp',-10.8,16.67,5.62,.245,7.67,.14)
    box('diode',-10.8,2.55,8.38,.9,.26,.26)
    for(let i=0;i<5;i++){
      box('lamp',-6.5+i*3.25,15.79,3,2.71,.211,.13)
      box('lamp',-6.5+i*3.25,24.63,2.16,2.49,2.75,.12)
      box('hull',-6.5+i*3.25,24.378,2.3,2.99,.103,.27)
    }
    if(k%2===0)box('diode',0,5.14,3.45,6.5,.123,.14)
    for(let i=0;i<4;i++){
      const u=(k+i*.25)*TAU/32
      function edge(mat,y,w,h,d,r){
        frame.rotation.set(0,u,0)
        frame.position.set(0,y,-r).applyAxisAngle(V(0,1,0),u)
        frame.scale.set(w,h,d);frame.updateMatrix()
        ;(batches[mat]??=[]).push(frame.matrix.clone())
      }
      edge('black',.49,4.36,1,.9,87)
      edge('rail',1,4.35,.12,1.03,87)
      edge('yellow',.52,1.14,.811,.934,87)
      edge('diode',1.19,.34,.24,.27,87)
      edge('yellow',0,3.8,.012,.35,79)
      edge('rail',0,3.78,.009,.1,78.45)
    }
  }
  const cube=new T.BoxGeometry()
  for(const [name,list] of Object.entries(batches)){
    const m=new T.InstancedMesh(cube,finish[name],list.length)
    list.forEach((v,i)=>m.setMatrixAt(i,v));hangar.add(m)
  }
  root.add(hangar)
  scene.add(root)
  const fog=new T.Fog(0x394857,45,204)
  // The hall slides past a mech that stays at the origin, which keeps the shadow map sharp.
  const update=({pos})=>hangar.position.set(-pos.x,0,-pos.z)
  return {root,update,fog}
}
