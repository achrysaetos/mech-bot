// A photograph of the place in all directions, in the light it has now. The reflections and the light
// from the surroundings come from it. It is taken one side at a time, so that no picture has to wait for it.
import {CubeCamera, HalfFloatType, LinearMipmapLinearFilter, PMREMGenerator, WebGLCubeRenderTarget} from 'three'
import {DECAL, FAR, SOLID} from './layers.js'

export class Probe{
  constructor(r,size=128){
    this.r=r;this.maker=new PMREMGenerator(r)
    this.cube=new WebGLCubeRenderTarget(size,{type:HalfFloatType,generateMipmaps:true,minFilter:LinearMipmapLinearFilter})
    this.eye=new CubeCamera(.5,4000,this.cube)
    this.eye.layers.set(SOLID);this.eye.layers.enable(FAR);this.eye.layers.enable(DECAL)
    this.side=-1;this.result=null
  }
  get texture(){return this.result?.texture??null}
  begin(){if(this.side<0)this.side=0;else this.again=true}
  // Takes `sides` of the six. True when a new result is ready.
  step(scene,at,sides,ready){
    if(this.side<0)return false
    const {r,eye,cube}=this
    if(eye.coordinateSystem!==r.coordinateSystem){eye.coordinateSystem=r.coordinateSystem;eye.updateCoordinateSystem()}
    eye.position.copy(at);eye.updateMatrixWorld(true)
    ready(true)
    const mips=cube.texture.generateMipmaps
    while(sides-->0&&this.side<6){
      cube.texture.generateMipmaps=this.side===5&&mips
      r.setRenderTarget(cube,this.side);r.clear();r.render(scene,eye.children[this.side]);this.side++
    }
    cube.texture.generateMipmaps=mips
    ready(false)
    if(this.side<6)return false
    this.result=this.result?this.maker.fromCubemap(cube.texture,this.result):this.maker.fromCubemap(cube.texture)
    this.side=this.again?0:-1;this.again=false
    return true
  }
}
