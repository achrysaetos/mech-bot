import {Scene, WebGLRenderer, PerspectiveCamera, DirectionalLight, HemisphereLight, Color, Fog, Mesh, PlaneGeometry, MeshLambertMaterial, CanvasTexture, RepeatWrapping, Vector3, PCFShadowMap, SRGBColorSpace} from 'three'
import {Drive, TIMESTEP} from '../../src/mech/drive.js'
import {MechView} from '../../src/mech/view.js'
import mech from 'mech'
import play from 'play'

const [width,height]=SIZE,canvas=document.querySelector('canvas')
const renderer=new WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(width,height,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap
const scene=new Scene(),haze=new Color(0x9aa3ab)
scene.background=haze;scene.fog=new Fog(haze,45,150)
scene.add(new HemisphereLight(0xdfe8f2,0x4c4640,1.5))
const sun=new DirectionalLight(0xfff0dc,3.4)
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.002
Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:70})
scene.add(sun,sun.target)
// Paving of 2 m, with a stronger joint every 10 m, so that a sliding foot shows.
const paint=document.createElement('canvas');paint.width=paint.height=1000
const g=paint.getContext('2d')
g.fillStyle='#7d7c78';g.fillRect(0,0,1000,1000)
for(let i=0;i<25;i++){const n=(i*7919)%31;g.fillStyle=`rgba(${n%2?255:0},${n%2?255:0},${n%2?255:0},${.02+n*.0016})`;g.fillRect(i%5*200,Math.floor(i/5)*200,200,200)}
g.strokeStyle='#5c5b58';g.lineWidth=5;for(let i=0;i<=5;i++)for(const [a,b,c,d] of [[i*200,0,i*200,1000],[0,i*200,1000,i*200]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}
g.strokeStyle='#d8d2c0';g.lineWidth=10;g.strokeRect(0,0,1000,1000)
const paving=new CanvasTexture(paint);paving.colorSpace=SRGBColorSpace;paving.wrapS=paving.wrapT=RepeatWrapping;paving.repeat.set(40,40);paving.anisotropy=8
const floor=new Mesh(new PlaneGeometry(400,400),new MeshLambertMaterial({map:paving}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
scene.add(floor)

const view=new MechView(mech);scene.add(view.root)
// The fight material reads finishes that only the game's renderer knows. Colours are enough here.
const plain=new MeshLambertMaterial({vertexColors:true});view.model.material=plain
const drive=new Drive(mech,play.options),camera=new PerspectiveCamera(30,width/height,.5,400)
let t=0,ticks=0
play.start?.(drive);drive.pose()
const eye=new Vector3(),look=new Vector3()
const SIDES={side:[-1,.05],front:[.0,1],back:[0,-1],quarter:[-.72,.72],high:[-.6,.6],left:[1,.05]}
function shoot(to,side,zoom=1){
  while(ticks<Math.round(to/TIMESTEP)){
    play.step?.(t,drive);drive.step(play.input?.(t,drive)||{});drive.pose()
    ticks++;t=ticks*TIMESTEP
  }
  view.apply(drive)
  const [x,z]=SIDES[side]||SIDES.quarter,h=mech.height,far=h*2.75/zoom,turn=play.fixed||side==='front'||side==='back'?0:0
  look.set(drive.pos.x,h*.46+.6*drive.altitude,drive.pos.z)
  const n=Math.hypot(x,z);eye.set(look.x+x/n*far,side==='high'?h*1.5:h*.3,look.z+z/n*far)
  camera.position.copy(eye);camera.lookAt(look)
  sun.target.position.copy(look);sun.position.copy(look).add(new Vector3(-14,30,16))
  renderer.render(scene,camera)
  return canvas.toDataURL('image/jpeg',.9)
}
window.shoot=shoot
