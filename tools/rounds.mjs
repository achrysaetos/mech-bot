// Studio pictures and checks of the models of rounds in flight.
//   node tools/rounds.mjs [name ...] [--zoom=2]     into checks/rounds/, everything without a name
// The upper half of a picture is the model from the front, the lower half the same one from behind.
// `--zoom` moves in on the nose above and on the tail below, and saves as <name>-close.jpg.
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {launch} from './browser.mjs'

const BUDGET={petal:[250,450],cap:[200,550],cannon:[400,900],dart:[500,3200],siege:[500,4500]},ROOM=[500,2400]
const page=`
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {MODELS, forge, material} from './src/flight/models.js'
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),paint=material(),V=(...a)=>new T.Vector3(...a)
document.body.append(r.domElement)
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.96;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
const pmrem=new T.PMREMGenerator(r);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.42
scene.background=new T.Color(0x3d444b)
const key=new T.DirectionalLight(0xfff1df,3.6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.radius=1.5
scene.add(new T.HemisphereLight(0x9db4cc,0x2a2622,.55),key,key.target)
const cam=new T.PerspectiveCamera(16,1,.05,200),made={}
const model=name=>made[name]??=forge(name)
// Drawn as an InstancedMesh, so that a picture also proves that the material works on one.
function stand(name,places){
  const m=new T.InstancedMesh(model(name),paint,places.length);m.castShadow=m.receiveShadow=true;m.frustumCulled=false
  places.forEach((p,i)=>m.setMatrixAt(i,p));scene.add(m);return m
}
function light(size,dir=[.55,1,.38]){
  key.position.set(...dir).normalize().multiplyScalar(size*3)
  Object.assign(key.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:size,far:size*5});key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=size*.006;key.shadow.bias=-.0002
}
// Move back along dir until the points fill the frame.
function frame(points,dir,aspect,fill){
  const to=new T.Box3().setFromPoints(points).getCenter(V());let d=8
  cam.aspect=aspect;cam.updateProjectionMatrix()
  for(let i=0;i<12;i++){
    cam.position.copy(to).addScaledVector(dir,d);cam.lookAt(to);cam.updateMatrixWorld()
    const b=new T.Box3().setFromPoints(points.map(p=>p.clone().project(cam)))
    d*=Math.max(b.max.x-b.min.x,b.max.y-b.min.y)/2/fill
    const mid=b.getCenter(V());mid.z=.5;to.add(mid.unproject(cam).sub(cam.position).normalize().multiplyScalar(d).add(cam.position).sub(to).projectOnPlane(dir))
  }
  cam.position.copy(to).addScaledVector(dir,d);cam.lookAt(to);cam.near=d*.05;cam.far=d*4;cam.updateProjectionMatrix()
}
const cloud=name=>{const a=model(name).attributes.position;return Array.from({length:a.count},(_,i)=>V().fromBufferAttribute(a,i))}
window.shoot=(name,zoom)=>{
  const slim=MODELS[name].length/MODELS[name].radius,flat=name==='petal'||name==='cap',H=slim>12?460:slim>7?720:1000,W=1000
  r.setPixelRatio(2);r.setSize(W,H);r.setScissorTest(true)
  const m=stand(name,[new T.Matrix4()]),points=cloud(name),half=MODELS[name].length/2
  const views=name==='petal'?[V(.75,.8,.6),V(.75,-.7,-.5)]:flat?[V(.5,.55,1),V(.55,.45,-1)]:[V(1,.42,.72),V(1,.34,-.8)]
  views.forEach((dir,i)=>{
    // The light comes from the side that is seen, or a base would always be black.
    light(Math.max(half,MODELS[name].radius)*1.15,flat?[.5,i?.6:1,i?-.7:.7]:[.55,1,i?-.6:.38])
    const near=zoom?points.filter(p=>i?p.z<-half+2*half/zoom:p.z>half-2*half/zoom):points
    frame(near,dir.normalize(),W/(H/2),.94)
    r.setViewport(0,i?0:H/2,W,H/2);r.setScissor(0,i?0:H/2,W,H/2);r.render(scene,cam)
  })
  scene.remove(m);m.dispose();r.setScissorTest(false)
  return [W,H]
}
window.group=()=>{
  const W=1600,H=1000;r.setPixelRatio(2);r.setSize(W,H);r.setViewport(0,0,W,H)
  const rows=[['siege'],['dart','missile','cap'],['rocket','he','cannon'],['ap','micro','petal','bomb']],stood=[]
  // The flat ones turn to the camera.
  rows.forEach((row,i)=>{let z=-2.3;for(const name of row){
    const {length:l}=MODELS[name],m=new T.Matrix4();if(name==='cap')m.makeRotationY(1.1);if(name==='petal')m.makeRotationZ(-.9)
    z+=l/2+(name==='cap'?.12:0);stood.push(stand(name,[m.setPosition(0,[2.35,1.42,.88,.42][i],z)]));z+=l/2+.22}})
  const grey=new T.MeshStandardMaterial({color:0x6d6f73,roughness:.8}),body=new T.Group(),limb=(a,b,rad,s=1)=>{
    const A=V(...a),B=V(...b),m=new T.Mesh(new T.CapsuleGeometry(rad,A.distanceTo(B),6,16),grey);m.position.copy(A).lerp(B,.5);m.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize());m.scale.x=s;m.castShadow=m.receiveShadow=true;body.add(m)}
  limb([0,1.67,0],[0,1.7,0],.1);limb([0,1.5,0],[0,1.56,0],.06);limb([0,1.02,0],[0,1.34,0],.15,.75)
  for(const k of [-1,1]){limb([0,.92,k*.09],[0,.5,k*.11],.075);limb([0,.5,k*.11],[0,.07,k*.12],.055);limb([0,.05,k*.12],[.14,.04,k*.13],.045);limb([0,1.38,k*.2],[0,1.1,k*.27],.05);limb([0,1.1,k*.27],[.05,.84,k*.27],.04)}
  body.position.set(0,.25,-2.95);scene.add(body);light(3.2)
  frame([V(0,0,-3.3),V(0,2.95,2.7),V(0,0,2.7),V(0,2.95,-3.3)],V(1,.12,.28).normalize(),W/H,.97)
  r.render(scene,cam);for(const m of stood){scene.remove(m);m.dispose()}scene.remove(body)
  return [W,H]
}
const sides=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=gl_FrontFacing?vec4(0.,1.,0.,1.):vec4(1.,0.,0.,1.);}'})
window.check=name=>{
  const g=model(name),{position:p,normal:n,color:c,finish:f}=g.attributes,index=g.index,faults=[],want=MODELS[name]
  for(const [k,a] of Object.entries({position:p,normal:n,color:c,finish:f}))if(a.array.some(v=>!Number.isFinite(v)))faults.push('NaN in '+k)
  if(n.array.length!==p.array.length||c.count!==p.count||f.itemSize!==4)faults.push('an attribute has the wrong size')
  let long=0,turned=0
  for(let i=0;i<n.count;i++)if(Math.abs(V().fromBufferAttribute(n,i).length()-1)>1e-3)long++
  const count=index.count/3,at=i=>V().fromBufferAttribute(p,index.getX(i))
  for(let i=0;i<count;i++){
    const up=at(3*i+1).sub(at(3*i)).cross(at(3*i+2).sub(at(3*i))).normalize()
    if([0,1,2].some(k=>up.dot(V().fromBufferAttribute(n,index.getX(3*i+k)))<.2))turned++
  }
  if(long)faults.push(long+' normals without length 1');if(turned)faults.push(turned+' triangles whose normals point away from them')
  if(c.array.some(v=>v<0||v>1)||f.array.some((v,i)=>v<0||v>1&&i%4<3))faults.push('a colour or finish outside 0 to 1')
  g.computeBoundingBox();const {min,max}=g.boundingBox,length=max.z-min.z,radius=Math.max(max.x,max.y,-min.x,-min.y)
  if(Math.abs(length/want.length-1)>.02||Math.abs(radius/want.radius-1)>.02)faults.push('is '+length.toFixed(3)+' long and '+radius.toFixed(3)+' in radius')
  if(Math.abs(max.z+min.z)>.02*want.length)faults.push('is off centre by '+((max.z+min.z)/2).toFixed(3))
  // The back of a face can only be seen through a hole.
  const S=384,target=new T.WebGLRenderTarget(S,S),px=new Uint8Array(S*S*4),mesh=new T.Mesh(g,sides),bare=new T.Scene();bare.add(mesh)
  const rad=g.boundingSphere?.radius??(g.computeBoundingSphere(),g.boundingSphere.radius),flat=new T.OrthographicCamera(-rad,rad,rad,-rad,0,rad*4);let worst=0,view=null
  const clear=r.getClearColor(new T.Color());r.setClearColor(0,0);r.setRenderTarget(target)
  for(let i=0;i<40;i++){
    const y=1-(i+.5)/20,q=Math.sqrt(1-y*y),a=i*2.39996
    // Long things are also seen in pieces, from near by.
    const close=i%2?Math.min(1,want.radius*2.2/rad):1,shift=i%2?((i*7%20)/20-.5)*want.length*.9:0
    flat.zoom=1/close;flat.updateProjectionMatrix();flat.position.set(q*Math.cos(a),q*Math.sin(a),y).multiplyScalar(rad*2);flat.position.z+=shift;flat.lookAt(0,0,shift)
    r.clear();r.render(bare,flat);r.readRenderTargetPixels(target,0,0,S,S,px)
    // A line one pixel wide on the outline is rounding, so only count squares of four.
    let red=0;for(let k=0;k<px.length-S*4-4;k+=4)if([k,k+4,k+S*4,k+S*4+4].every(j=>px[j]>200))red++
    if(red>worst){worst=red;view=px.slice()}
  }
  r.setRenderTarget(null);r.setClearColor(clear);target.dispose()
  let hole=null
  if(worst>0){
    faults.push('shows '+worst+' spots of the back of its faces, red in the -holes picture')
    const c=document.createElement('canvas');c.width=c.height=S;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(view),S,S),0,0);hole=c.toDataURL('image/png').split(',')[1]
  }
  return {triangles:count,vertices:p.count,length,radius,faults,hole}
}
window.names=Object.keys(MODELS);window.ready=true`

const began=Date.now(),args=process.argv.slice(2),zoom=+(args.find(a=>a.startsWith('--zoom='))?.slice(7)??0),only=args.filter(a=>!a.startsWith('--'))
const code=(await build({stdin:{contents:page,resolveDir:process.cwd(),loader:'js'},bundle:true,write:false,format:'iife',target:'es2022'})).outputFiles[0].text
mkdirSync('checks/rounds',{recursive:true})
const browser=await launch()
try{
  const p=await browser.newPage({viewport:{width:1600,height:1000}}),fail=text=>{console.error(text.slice(0,2000));process.exitCode=1}
  p.on('pageerror',e=>fail(e.stack));p.on('console',m=>{if(m.type()==='error'||/shader|program/i.test(m.text()))fail(m.text())})
  await p.setContent('<style>body{margin:0}canvas{display:block}</style><body>');await p.addScriptTag({content:code})
  await p.waitForFunction(()=>window.ready)
  const save=async(file,[width,height])=>writeFileSync('checks/rounds/'+file+'.jpg',await p.screenshot({type:'jpeg',quality:92,clip:{x:0,y:0,width,height}}))
  for(const name of only.length?only:await p.evaluate(()=>names)){
    const got=await p.evaluate(n=>check(n),name),[least,most]=BUDGET[name]??ROOM
    if(got.triangles<least||got.triangles>most)got.faults.push(`has ${got.triangles} triangles, not ${least} to ${most}`)
    await save(name+(zoom?'-close':''),await p.evaluate(([n,z])=>shoot(n,z),[name,zoom]))
    console.log(name.padEnd(8),String(got.triangles).padStart(5),'triangles',String(got.vertices).padStart(5),'vertices ',got.length.toFixed(3),'m long, radius',got.radius.toFixed(3),got.faults.length?'FAULT '+got.faults.join('; '):'ok')
    const holes='checks/rounds/'+name+'-holes.png';got.hole?writeFileSync(holes,Buffer.from(got.hole,'base64')):rmSync(holes,{force:true})
    if(got.faults.length)process.exitCode=1
  }
  if(!only.length)await save('all',await p.evaluate(()=>group()))
  console.log(((Date.now()-began)/1000).toFixed(1)+' s')
}finally{await browser.close()}
