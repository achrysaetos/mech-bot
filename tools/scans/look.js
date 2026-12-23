// The page behind tools/scans/look.mjs: one sheet per surface, close up, on a shape, and far away on the floor.
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {scans,scansGLSL,scansTime} from '../../src/render/scans.js'
import {loaded} from '../../src/render/scans/sheets.js'
import {SURFACES} from '../../src/render/surfaces.js'

const W=1500,H=1000
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);document.body.append(r.domElement)
r.toneMapping=T.ACESFilmicToneMapping;r.shadowMap.enabled=true
// A low warm sun, a cool overcast sky and a dark ground, as in the arena at dusk.
function sky(){
  const s=new T.Scene(),m=new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;void main(){vec3 n=normalize(d);float up=n.y;
      vec3 c=mix(vec3(.52,.48,.45),vec3(.24,.28,.34),smoothstep(0.,.55,up));c=mix(vec3(.05,.047,.045),c,smoothstep(-.03,.03,up));
      c*=.75+.5*smoothstep(.3,.7,sin(n.x*7.+sin(n.z*9.)*1.3+up*11.)*.5+.5);
      c+=vec3(18.,11.,6.)*pow(max(dot(n,normalize(vec3(-.75,.36,.55))),0.),260.);
      gl_FragColor=vec4(c,1.);}`})
  s.add(new T.Mesh(new T.SphereGeometry(50,48,32),m));return s
}
const pm=new T.PMREMGenerator(r),env=pm.fromScene(sky(),0,.1,100).texture
export function material(name){
  const f=SURFACES[name],m=new T.MeshStandardMaterial({roughness:1,metalness:f.metal})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,scans)
    s.vertexShader='varying vec3 at,out3;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=(modelMatrix*vec4(position,1.)).xyz;out3=mat3(modelMatrix)*normal;')
    s.fragmentShader='varying vec3 at,out3;\n'+scansGLSL+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 tilt;vec3 face=normalize(out3);vec3 q=at/${f.metres.toFixed(3)};
      vec4 s=scanBox(${name},q,face,tilt);
      if(face.y>.9&&at.y<.01&&${['TREAD','GRATE','CLAD','HOSE'].includes(name)?'false':'true'}){s=scanGround(${name},q.xz);tilt=scanBump(s,vec3(1.,0.,0.),vec3(0.,0.,1.));vec4 far=scanGround(${name},q.zx/7.3);s.rg=mix(s.rg,far.rg,.45);}
      vec3 w=abs(face);vec2 uv=w.x>w.y&&w.x>w.z?q.zy:w.y>w.z?q.xz:q.xy;
      vec4 c=scanColor(${name},uv);
      diffuseColor.rgb=${f.colour?`vec3(${f.colour.map(v=>v.toFixed(4))})`:`c.rgb*${(f.bright??1).toFixed(3)}`}*mix(1.,s.r*2.,${f.tone.toFixed(2)});`)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(${f.rough[0].toFixed(3)}+(s.g-.5)*${(f.rough[1]*2).toFixed(3)},.05,1.);`)
      .replace('#include <normal_fragment_maps>',`normal=normalize(normal+mat3(viewMatrix)*tilt*${f.relief.toFixed(2)});`)
  }
  m.customProgramCacheKey=()=>name
  return m
}
const label=document.createElement('canvas')
window.look=async name=>{
  await loaded;window.time=scansTime
  const scene=new T.Scene();scene.background=new T.Color(.3,.31,.33);scene.environment=env;scene.environmentIntensity=1
  const sun=new T.DirectionalLight(0xffe2c4,3.6);sun.position.set(-7.5,3.9,5.5).multiplyScalar(4);sun.castShadow=true
  sun.shadow.mapSize.setScalar(2048);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:90});sun.shadow.normalBias=.03;scene.add(sun)
  const m=material(name),add=(g,x,y,z,turn=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=turn;o.castShadow=o.receiveShadow=true;scene.add(o);return o}
  const floor=new T.Mesh(new T.PlaneGeometry(600,600),m);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
  add(new T.SphereGeometry(1.5,96,64),-2.1,1.5,0);add(new T.BoxGeometry(2.6,3,2.6),2,1.5,-.4,.5);add(new T.CylinderGeometry(.5,.5,3,64),5,1.5,-1)
  scene.fog=new T.FogExp2(0x8a8986,.006)
  const camera=new T.PerspectiveCamera(32,1,.05,500),view=(x,y,w,h,at,to)=>{camera.aspect=w/h;camera.updateProjectionMatrix();camera.position.set(...at);camera.lookAt(...to);r.setViewport(x,y,w,h);r.setScissor(x,y,w,h);r.setScissorTest(true);r.render(scene,camera)}
  r.setScissorTest(false);r.clear()
  view(0,300,900,700,[.6,3,13.5],[1,1.3,0])          // on shapes
  view(902,300,598,700,[-.6,1.7,3.2],[1.6,1.35,.4])         // close
  view(0,0,1500,298,[0,7,40],[0,3,-60])                    // the floor from a mech's shoulder, to the horizon
  return r.domElement.toDataURL('image/png')
}
// The raw channels of a layer, 2 x 2 repeats, to look for seams.
window.names=Object.keys(SURFACES)
window.look.ready=true
