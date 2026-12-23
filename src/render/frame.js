// One picture, from the scene to the screen.
import {DepthTexture, HalfFloatType, LinearFilter, Matrix3, Matrix4, NearestFilter, NoToneMapping, PCFShadowMap, PMREMGenerator, RGBAFormat, UnsignedIntType, Vector3, WebGLRenderTarget} from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {AIR, DECAL, FAR, MIST, SOLID, VEIL, WARP} from './layers.js'
import {Haze} from './haze.js'
import {Lens, NEUTRAL} from './lens.js'
import {Lights} from './lights.js'
import {rig} from './lit.js'
import {scans} from './scans.js'
import {Mist} from './mist.js'
import {Occlusion} from './occlusion.js'
import {Prepass} from './prepass.js'
import {Probe} from './probe.js'
import {Resolve} from './resolve.js'
import {Shadows} from './shadows.js'
import {sky} from './sky.js'
import {Survey} from './survey.js'
import {world, blank} from './world.js'

// How long the shutter is open: for lights that streak, and for solids, which stay nearly sharp.
const SHUTTER=1/80,SMEAR=1/400
const {ceil,min,max}=Math
export class Frame{
  constructor(r,scene,place){
    this.r=r;this.scene=scene;this.place=place
    // pixels: the most that the smoothed picture gets. The last step enlarges it to the canvas. scale: share of its width
    // that solids are drawn at. detail: 0 leaves out what only close views show.
    this.quality={pixels:2.2e6,scale:.67,taa:true,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.4,shadowSize:2048,shadeTaps:10,motionBlur:true,bloomLevels:6,smoke:14,detail:1}
    this.lights=new Lights();this.shadows=new Shadows(r,scene);this.prepass=new Prepass();this.occlusion=new Occlusion()
    this.haze=new Haze();this.mist=new Mist();this.resolve=new Resolve();this.probe=new Probe(r);this.sky=sky();this.sky.visible=false;scene.add(this.sky)
    this.toView=new Matrix3();this.eyeTurn=new Matrix3()
    this.lens=new Lens()
    this.resolve.uniforms.wasView.value=this.prepass.was;this.resolve.uniforms.eyeTurn.value=this.eyeTurn
    this.survey=new Survey({glow:(at,color,power,reach)=>this.lights.glow(at,color,power,reach),beam:b=>this.lights.beams.push(b),prepass:this.prepass})
    const room=new RoomEnvironment(),maker=new PMREMGenerator(r)
    this.room=maker.fromScene(room,.057).texture;room.dispose();maker.dispose()
    scene.environment=this.room
    r.shadowMap.enabled=false;r.shadowMap.type=PCFShadowMap;r.toneMapping=NoToneMapping
    this.at=new Vector3();this.look=new Vector3();this.view=new Matrix4();this.time=0;this.last=0;this.weather=null
    this.probeAt=new Vector3(0,10,0)
  }
  glow(at,color,power,reach){this.lights.glow(at,color,power,reach)}
  light(place,weather=null){
    if(place===this.place&&weather===this.weather)return
    this.place=place;this.weather=weather
    this.lights.clear();this.resolve.fresh=this.lens.fresh=true;this.photo=0;this.stale()
  }
  stale(){this.shadows.stale=true;this.retake=true}
  // Everything that depends on where the eye is.
  face(camera,w,h){
    const {elements:p}=camera.projectionMatrix
    world.pixel.value.set(1/w,1/h);world.lens.value.set(1/p[0],1/p[5]);world.aside.value.set(p[8],p[9])
    world.eyeAt.value.setFromMatrixPosition(camera.matrixWorld)
    this.eyeTurn.setFromMatrix4(camera.matrixWorld);this.toView.setFromMatrix4(camera.matrixWorldInverse)
  }
  target(w,h,live){
    const samples=live?0:min(4,this.r.capabilities.maxSamples),t=this.hdr
    if(t?.width===w&&t.height===h&&t.samples===samples)return t
    t?.dispose()
    return this.hdr=new WebGLRenderTarget(w,h,{type:HalfFloatType,format:RGBAFormat,samples,magFilter:live?NearestFilter:LinearFilter,minFilter:live?NearestFilter:LinearFilter,...live&&{depthTexture:this.prepass.depth}})
  }
  draw(camera,{live,cutout,theme,channel,over,shadow,occlusion,bloom,plain,lapse,pace=1}){
    const {r,scene,quality:q,lights,place,prepass,resolve,lens}=this,{autoClear}=r,was={auto:scene.matrixWorldAutoUpdate,over:scene.overrideMaterial,back:scene.background,fog:scene.fog,mask:camera.layers.mask}
    const full=live&&q.taa,{width,height}=r.domElement,fit=full?min(1,Math.sqrt(q.pixels/(width*height))):1,W=ceil(width*fit),H=ceil(height*fit),scale=full?q.scale:1,w=ceil(W*scale),h=ceil(H*scale)
    const now=performance.now()/1000,gone=min(.1,max(0,now-this.last)),dt=lapse??gone;this.last=now;this.time+=gone
    scene.updateMatrixWorld();if(!camera.parent)camera.updateMatrixWorld();scene.matrixWorldAutoUpdate=false
    scene.fog=null;scene.overrideMaterial=null
    try{
      world.clock.value=this.time;world.turnBy.value=live&&q.taa?(resolve.turn%64)*5.588238:0
      world.shutter.value=SHUTTER*pace
      this.survey.run(scene);this.survey.pose();lights.place=place;lights.weather=this.weather;lights.update(camera,dt)
      const outdoors=place.sky.dome!==false;this.dome(place,outdoors)
      scans.finer.value=scale;rig.channel.value=channel;rig.shadeTaps.value=live?q.shadeTaps:24
      this.shadows.update(shadow&&!channel?q.shadowSize:0,this.survey.still)
      this.photograph(outdoors)
      // Where the eye is now, and where it was. A jump of the camera starts the picture afresh.
      this.face(camera,w,h)
      const {projectionMatrix:P,projectionMatrixInverse:back}=camera,straight=P.clone(),ahead=this.look.set(0,0,-1).transformDirection(camera.matrixWorld)
      const jumped=this.at.distanceToSquared(world.eyeAt.value)>64||ahead.dot(this.ahead||ahead)<.88
      this.at.copy(world.eyeAt.value);(this.ahead||=new Vector3()).copy(ahead)
      prepass.now.multiplyMatrices(P,camera.matrixWorldInverse)
      if(jumped||resolve.fresh||!live){prepass.was.copy(prepass.now);resolve.fresh=true}
      if(live&&q.taa){const j=resolve.next(scale);P.elements[8]-=2*j.x/w;P.elements[9]-=2*j.y/h;back.copy(P).invert()}
      if(over)scene.overrideMaterial=over
      world.seeing.value=live||occlusion>0?1:0
      if(world.seeing.value){prepass.size(w,h);prepass.run(r,scene,camera)}
      rig.corners.value=blank.white;rig.cornerSize.value.set(0,0)
      if(occlusion>0&&q.ao){
        const s=live?q.aoScale:1,cw=ceil(w*s),ch=ceil(h*s)
        this.occlusion.uniforms.shift.value=[P.elements[8],P.elements[9]]
        rig.corners.value=this.occlusion.run(r,cw,ch,this.toView,!live);rig.cornerSize.value.set(cw,ch)
      }
      const hdr=this.target(w,h,live),layers=camera.layers
      layers.set(SOLID);layers.enable(DECAL);layers.enable(FAR)
      if(!live){layers.enable(VEIL);layers.enable(MIST);layers.enable(AIR)}
      rig.mirrored.value=live&&q.reflections&&this.final&&!resolve.fresh?this.final.texture:blank.black;rig.wasView.value=prepass.was
      if(live)r.autoClearDepth=false
      if(outdoors)scene.background=null
      r.setRenderTarget(hdr);r.render(scene,camera);r.autoClearDepth=true
      const seen={...r.info.render}
      scene.overrideMaterial=null;scene.background=null
      if(live){
        this.haze.run(r,ceil(w*q.shaftScale),ceil(h*q.shaftScale),hdr,this.eyeTurn,q.shafts)
        const lay=layer=>{layers.set(layer);r.autoClear=false;r.setRenderTarget(hdr);r.render(scene,camera);r.autoClear=autoClear}
        if(this.survey.mists)this.mist.run(r,scene,camera,hdr)
        if(this.survey.veils)lay(VEIL)
        if(q.taa)resolve.remember(r,hdr,prepass.before)
        lay(AIR)
      }
      P.copy(straight);back.copy(P).invert()
      let result=hdr
      if(live&&q.taa)result=resolve.run(r,hdr,W,H)
      if(live){
        const warps=this.warps(camera,w,h)
        if(q.taa||q.motionBlur||warps)result=lens.blur(r,result,W,H,q.motionBlur&&gone>0?SMEAR/max(gone,1/120):0,warps,q.taa?resolve:null)
        this.final=result
      }
      if(bloom>0)lens.bloom(r,result,W,H,live?q.bloomLevels:5)
      const u=lens.film.uniforms
      if(live&&lens.levels.length)u.meter.value=lens.expose(r,lens.levels[lens.levels.length-1],gone).texture
      u.now.value=result.texture;u.bloom.value=bloom*(live?.17:.12);u.adapt.value=live?place.adapt??.35:0;u.exposure.value=place.exposure??1
      const grade=live&&place.grade||NEUTRAL;for(const k in NEUTRAL)u[k].value=grade[k]??NEUTRAL[k]
      u.vignette.value=live?.42:0;u.plain.value=plain?1:0;u.cutout.value=cutout?1:0
      u.backdrop.value=live?0:1;u.theme.value=theme;u.aspect.value=W/H
      if(full)lens.finish(r,W,H);else lens.film.run(r,null)
      prepass.was.copy(prepass.now);this.survey.leave()
      return seen
    }finally{
      camera.layers.mask=was.mask;scene.matrixWorldAutoUpdate=was.auto;scene.overrideMaterial=was.over;scene.background=was.back;scene.fog=was.fog
      r.autoClear=autoClear;r.autoClearDepth=true;r.setRenderTarget(null)
    }
  }
  dome(place,outdoors){
    const {sky,weather}=this,u=sky.material.uniforms,s=place.sky
    sky.visible=outdoors
    if(!outdoors)return
    const linear=(c,k)=>Array.isArray(c)?c.map(n=>n*k):[c.r*k,c.g*k,c.b*k],p=s.power??1
    u.zenith.value=linear(s.zenith,p);u.horizon.value=linear(s.horizon,p);u.ground.value=linear(s.ground,p);u.clouds.value=s.clouds??.5;u.storm.value=weather?.flash||0
  }
  // The reflections. All six sides at once when a place is new, later one side for each picture.
  photograph(outdoors){
    const {probe,scene}=this
    if(!outdoors){scene.environment=this.room;scene.environmentIntensity=.42;rig.room.value=0;return}
    const key=world.keyColor.value.r+world.skyColor.value.b*3,first=!this.photo
    if(this.retake||first||Math.abs(key-this.photo)>.06*this.photo){this.retake=false;this.photo=key;probe.begin()}
    const {pixel,eyeAt}=world,old={pixel:pixel.value.clone(),eye:eyeAt.value.clone(),near:world.poolCount.value,intensity:scene.environmentIntensity}
    const done=probe.step(scene,this.probeAt,first?6:1,on=>{
      rig.cornerSize.value.set(0,0);world.solids.value=blank.away
      this.sky.material.uniforms.disc.value=on?0:1;world.poolCount.value=on?0:old.near
      if(on){eyeAt.value.copy(this.probeAt);scene.environment=probe.texture||this.room;scene.environmentIntensity=probe.texture?.7:.1;this.hide(true)}
      else{eyeAt.value.copy(old.eye);this.hide(false)}
    })
    if(done||probe.texture)scene.environment=probe.texture
    scene.environmentIntensity=1;rig.room.value=this.place.room??0;rig.probeAt.value.copy(this.probeAt)
  }
  // What moves is not in the photograph.
  hide(on){
    if(on){this.away=this.survey.solids.filter(o=>o.isSkinnedMesh&&o.visible);for(const o of this.away)o.visible=false}
    else for(const o of this.away)o.visible=true
  }
  warps(camera,w,h){
    const {scene,r}=this
    if(!this.survey.warps)return null
    const W=ceil(w/2),H=ceil(h/2)
    if(this.warped?.width!==W||this.warped.height!==H){
      this.warped?.dispose();this.warped=new WebGLRenderTarget(W,H,{type:HalfFloatType,format:RGBAFormat,depthBuffer:false})
    }
    world.pixel.value.set(1/W,1/H);camera.layers.set(WARP);r.setRenderTarget(this.warped);r.render(scene,camera);world.pixel.value.set(1/w,1/h)
    return this.warped
  }
}
