// Goes through the scene before each picture and finds out what is in it: which pass draws an object,
// what casts a shadow, where a solid was in the last picture, and which lamps burn.
import {DataTexture, FloatType, Matrix4, NearestFilter, RGBAFormat, Skeleton, Vector3} from 'three'
import {AIR, DECAL, MIST, NEARBY, SOLID, STILL, VEIL, WARP} from './layers.js'
import {lit} from './lit.js'

const JUMP=6                                    // a part that moves further than this in one picture has jumped
const {update}=Skeleton.prototype,at=new Vector3()
const bit=n=>1<<n
export class Survey{
  constructor({glow,beam,prepass}){
    this.glow=glow;this.beam=beam;this.prepass=prepass;this.known=new WeakSet();this.still=[];this.skins=[];this.solids=[]
  }
  run(scene){
    this.still.length=this.skins.length=this.solids.length=0;this.warps=this.mists=this.veils=false
    this.visit(scene)
  }
  visit(o){
    if(!o.visible)return
    if(o.isLight)this.lamp(o)
    else if(o.isBeam)this.beam(o)
    else if(o.material)this.sort(o)
    for(const c of o.children)this.visit(c)
  }
  // three.js lights would be paid for by every pixel and recompile every shader when their number changes.
  lamp(o){
    o.layers.mask=0
    if(o.isPointLight&&o.intensity>0)this.glow(at.setFromMatrixPosition(o.matrixWorld),o.color,o.intensity/Math.PI,o.distance||40)
  }
  sort(o){
    if(!this.known.has(o))this.meet(o)
    // Smoke or heat without a single piece in it needs no pass.
    if(o.geometry.instanceCount===0)return
    const {mask}=o.layers
    if(mask===bit(WARP))this.warps=true
    if(mask===bit(MIST))this.mists=true
    if(mask===bit(VEIL))this.veils=true
    if(!(mask&bit(SOLID)))return
    // `shade`: it moves, but slowly, and whoever moves it asks for a new far shadow now and then.
    const still=!!(o.userData.still||o.userData.shade)
    o.layers.mask=mask&~(bit(NEARBY)|bit(STILL))|(o.castShadow?bit(NEARBY)|(still?bit(STILL):0):0)
    if(still&&o.castShadow)this.still.push(o)
    if(o.isSkinnedMesh)this.skins.push(o)
    if(o.isMesh)this.solids.push(o)
  }
  meet(o){
    this.known.add(o)
    const m=Array.isArray(o.material)?o.material[0]:o.material
    if(m.isMeshStandardMaterial||m.isMeshLambertMaterial)lit(m)
    if(o.layers.mask===1&&(m.transparent||o.isPoints||o.isLine||o.isSprite))o.layers.set(m.lights===true||m.isMeshStandardMaterial||m.isMeshLambertMaterial?DECAL:AIR)
    const {prepass}=this,own=o.onBeforeRender
    o.onBeforeRender=function(r,scene,camera,geometry,material,group){
      own.call(this,r,scene,camera,geometry,material,group)
      if(material===prepass.material)prepass.tell(this)
    }
    if(o.isSkinnedMesh){
      const s=o.skeleton
      if(!s.boneTexture)s.computeBoneTexture()
      const {width}=s.boneTexture.image
      s.was=new DataTexture(new Float32Array(s.boneMatrices.length),width,width,RGBAFormat,FloatType)
      s.was.magFilter=s.was.minFilter=NearestFilter
      update.call(s);s.was.image.data.set(s.boneMatrices);s.was.needsUpdate=true
      // Once for each picture, not once for each pass.
      s.update=()=>{}
      s.addEventListener?.('dispose',()=>s.was.dispose())
    }
  }
  // Before the picture: the poses of the last one move to `was`.
  pose(){
    for(const o of this.skins){
      const s=o.skeleton,was=s.was.image.data,now=s.boneMatrices
      was.set(now);update.call(s)
      const all=o.userData.cut
      for(let i=0;i<s.bones.length;i++){
        const k=i*16,x=now[k+12]-was[k+12],y=now[k+13]-was[k+13],z=now[k+14]-was[k+14]
        if(all===true||all?.includes(s.bones[i].name)||x*x+y*y+z*z>JUMP*JUMP||was[k]===0&&was[k+1]===0&&was[k+2]===0)
          for(let j=k;j<k+16;j++)was[j]=now[j]
      }
      o.userData.cut=null;s.was.needsUpdate=true
    }
  }
  // After the picture: remember where everything stood.
  leave(){
    for(const o of this.solids)if(!o.userData.still&&!o.isSkinnedMesh){
      if(o.userData.was)o.userData.was.copy(o.matrixWorld)
      else o.userData.was=new Matrix4().copy(o.matrixWorld)
    }
  }
}
