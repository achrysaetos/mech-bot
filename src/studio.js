// The picture. The mechs, the drive hall and the arena hand over their scene and get it drawn. Everything
// that makes the light lies in src/render/, and frame.js puts it in order.
import * as T from 'three'
import {coating,surface} from './surface.js'
import {plain} from './mech/palette.js'
import {Frame} from './render/frame.js'
import {lit} from './render/lit.js'

// A floor matte is built from the actual model. The height bands of the silhouette
// get progressively wider penumbrae, while the rubber tread stays in contact.
function floorMatte(model){
  const size=1024, scale=size/32
  function layer(){
    const el=document.createElement('canvas')
    el.width=el.height=size
    return el.getContext('2d')
  }
  const final=layer(),levels=[[.14,.035,.87],[.56,.128,.57],[1.5,.337,.51],[5,.823,.45],[15,1.65,.49]]
  const layers=levels.map(()=>layer())
  model.traverse(node=>{
    if(!node.isMesh)return
    const {index,attributes}=node.geometry
    const p=attributes.position.array,ids=index.array
    for(let k=0;k<ids.length;k+=3){
      const i=ids[k]*3,j=ids[k+1]*3,l=ids[k+2]*3
      let h=(p[i+1]+p[j+1]+p[l+1])/3
      if(h>2&&k%9!==0)continue
      const slab=levels.findIndex(a=>h<=a[0])
      if(slab<0)continue
      const c=layers[slab]
      const x=512+scale*h*.21,y=512-scale*h*.295
      c.beginPath()
      c.moveTo(x+p[i]*scale,y+p[i+2]*scale)
      c.lineTo(x+p[j]*scale,y+p[j+2]*scale)
      c.lineTo(x+p[l]*scale,y+p[l+2]*scale)
      c.closePath();c.fill()
    }
  })
  levels.forEach(([,spread,a],i)=>{
    final.globalAlpha=a;final.filter='blur('+Math.max(.8,spread*scale)+'px)'
    final.drawImage(layers[i].canvas,0,0)
  })
  const map=new T.CanvasTexture(final.canvas)
  const plane=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshBasicMaterial({color:0x010104,map,transparent:true,opacity:.79,depthWrite:false}))
  plane.position.y=-.007;plane.rotation.x=-Math.PI/2
  return plane
}

// Light for looking at one mech: a warm key, a cool light from behind on the other side, a weak third one.
const softbox=(from,color,power)=>({at:from.map(n=>n*60),to:[0,6.5,0],color,power:power*3600*from.reduce((s,n)=>s+n*n,0),angle:1.2,shaft:false})
const STAGE={
  key:{dir:[-6.3,11.7,10],color:0xfff2e5,power:.78,size:.05},
  sky:{dome:false,zenith:[.1,.1,.105],horizon:[.09,.095,.1],ground:[.05,.045,.04],power:1,clouds:0},
  haze:{color:[0,0,0],density:0,sun:0},exposure:1.05,
  floods:[softbox([6.2,6,-8],0xc5e0ff,.84),softbox([-6,2,-9],0xf9e0d2,.3)]
}
const HALL={
  key:{dir:[-5.4,14.5,7.5],color:0xfff2e5,power:.78,size:.03},
  sky:{dome:false,zenith:[.08,.09,.105],horizon:[.09,.1,.12],ground:[.05,.05,.05],power:1,clouds:0},
  haze:{color:[.032,.05,.075],density:.0055,floor:60,sun:.12},exposure:1.1,floods:[]
}
export function studio(r,scene,seed){
  const shared={enamel:{value:coating(seed)}},frame=new Frame(r,scene,STAGE)
  const modes={
    clay:lit(new T.MeshStandardMaterial({color:0xaeaca8,roughness:.681})),
    wire:new T.MeshBasicMaterial({color:0xbed5e0,wireframe:true}),
    normal:new T.MeshNormalMaterial()
  }
  let driving=false,matte=null,eye=null
  // Give a mech view its worn surface and the light of the pipeline.
  function adopt(view){
    for(const m of view.materials)surface(m,shared,!plain(m.name))
  }
  // The inspection stage: a painted floor shadow and the light in the mech's eye.
  function stage(view){
    if(matte){scene.remove(matte);matte.material.map.dispose();matte.material.dispose();matte.geometry.dispose()}
    matte=floorMatte(view.model);scene.add(matte)
    eye=view.mech.lamp||null
  }
  function pilot(active){
    driving=active;frame.light(active?HALL:STAGE);frame.shadows.aim({x:0,z:0},active?11.5:8)
  }
  const settings={mode:'final',light:false,bloom:.32,occlusion:1,shadow:true,cutout:false}
  // `lapse` is the time that has passed in the fight since the last picture, and `pace` how fast it runs.
  function draw(camera,deck=null,{lapse,pace=1}={}){
    const {mode,light,bloom,occlusion,shadow,cutout}=settings,channel={ao:1,roughness:2,paint:3,albedo:4,emission:5}[mode]||0
    if(matte)matte.visible=!driving&&!cutout&&!channel&&!modes[mode]&&mode!=='base'
    if(eye&&!driving)frame.glow(eye.at,eye.color,eye.power/Math.PI,2.5)
    return frame.draw(camera,{
      live:driving&&!cutout,cutout:!!cutout,theme:light?1:0,channel,over:modes[mode]||null,shadow,lapse,pace,
      occlusion:mode==='base'||mode==='wire'||mode==='normal'||channel>1?0:occlusion,bloom:mode==='final'?bloom:0,
      plain:!!channel||mode==='pregrade'||mode==='normal'||mode==='wire'
    })
  }
  return {settings,draw,pilot,adopt,stage,
    quality:frame.quality,frame,
    // Fit the sharp shadows around a point on the floor.
    shadow:(centre,span)=>frame.shadows.aim(centre,span),
    // A light that dies away after `life` seconds, and one that lasts for this picture only.
    flash:(at,color,power,life)=>frame.lights.flash(at,color,power,life),
    glow:(at,color,power,radius)=>frame.glow(at,color,power,radius),
    // Take the light of a place from now on: place.light and place.weather, read again for every picture.
    light:(place,weather)=>frame.light(place||(driving?HALL:STAGE),weather),
    // Something that stood still has moved. Draws its shadow and its reflection again.
    // The far shadow again, and with stale() the photograph of the surroundings as well.
    shade(){frame.shadows.stale=true},stale:()=>frame.stale()}
}
