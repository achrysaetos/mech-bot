// The page behind tools/cover-look.mjs: single pieces of cover in the light of the arena, without the arena.
import * as T from 'three'
import '../src/render/scans/sheets.js'
import {scansReady} from '../src/render/scans.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {Piece} from '../src/combat/cover.js'
import {build} from '../src/arena/cover/shape.js'
import {coverMaterial, toGeometry, writeBlocks} from '../src/arena/cover/material.js'
import {COVER} from '../src/arena/grounds.js'

const [W,H]=[1600,900],r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);document.body.append(r.domElement)
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene();scene.background=new T.Color(0x141c25);scene.fog=new T.Fog(0x141c25,40,160)
const pm=new T.PMREMGenerator(r);scene.environment=pm.fromScene(new RoomEnvironment(),.06).texture;scene.environmentIntensity=.3
const key=new T.DirectionalLight(0xfff0de,3);key.position.set(-18,34,26);key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:90});key.shadow.normalBias=.04;key.shadow.bias=-.0004;scene.add(key)
const rim=new T.DirectionalLight(0x9cc4ff,1.4);rim.position.set(24,18,-20);scene.add(rim)
const floor=new T.Mesh(new T.PlaneGeometry(400,400).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x23272b,roughness:.8}));floor.receiveShadow=true;scene.add(floor)
const blank=new T.DataTexture(new Uint8Array(4),1,1);blank.needsUpdate=true
const material=coverMaterial({value:blank}),camera=new T.PerspectiveCamera(40,W/H,.1,300)
let slot=0,shown=[]
// list: [{kind,at,yaw,hurt:[[i,j,k,left]..]}]. In hurt, null stands for every block along that axis.
window.look=async(list,eye,at,fov=40)=>{
  await scansReady()
  for(const m of shown){scene.remove(m);m.geometry.dispose()}
  shown=[];slot=0
  for(const {kind,at=[0,0],yaw=0,hurt=[]} of list){
    const piece=new Piece({id:kind+slot,kind,at,yaw,size:COVER[kind].size});piece.number=slot*7+12
    const left=new Float32Array(piece.hp.length).fill(1)
    for(const [i,j,k,v] of hurt)left.forEach((_,n)=>{const c=piece.cell(n);if([i,j,k].every((w,a)=>w===null||w===c[a]))left[n]=v})
    const {soup}=build(piece,n=>left[n]),mesh=new T.Mesh(toGeometry(soup,piece,slot,null),material)
    writeBlocks(material.blocks,slot,piece,n=>left[n]);slot++
    mesh.position.set(at[0],0,at[1]);mesh.rotation.y=yaw;mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);shown.push(mesh)
  }
  camera.position.set(...eye);camera.fov=fov;camera.lookAt(...at);camera.updateProjectionMatrix()
  r.render(scene,camera)
  return r.domElement.toDataURL('image/png')
}
