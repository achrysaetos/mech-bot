// The searchlights of a mech. They come on when the masts of the arena do, sweep over whatever the mech looks at, and
// go out with it. A lamp is a lens on the model: the part and joint that carry it, where it is in the rest pose, and
// its radius. All lamps of a mech light the ground as one, so that they cost one light, but each throws its own beam.
import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'
import {air} from '../render/layers.js'

const pair=(part,joint,[x,y,z],r)=>[1,-1].map(s=>({part:part&&part+(joint?'':s>0?'.L':'.R'),joint:joint||part+(s>0?'.L':'.R'),at:[s*x,y,z],r}))
const WARM=[1,.86,.66],COLD=[.84,.94,1]
export const LAMPS={
  kestrel:{color:WARM,lamps:pair('chest','chest',[.98,8.26,1.6],.16)},
  thunderhead:{color:WARM,lamps:pair('pauldron','',[3.25,8.27,1.73],.11)},
  broadside:{color:[1,.8,.55],lamps:pair('pauldron','',[3.48,9.01,1.7],.17)},
  longreach:{color:[.62,.93,1],lamps:[{part:'head',joint:'neck',at:[0,10.75,1.01],r:.11}]},
  stiletto:{color:COLD,lamps:pair('pauldron','',[2.95,8.91,1.04],.07)}
}
const ANGLE=.15,TILT=-.05,SWEEP=5                  // half the width of a beam, how far it looks down, how fast it follows
const vertexShader=`
attribute float level;
varying vec2 p;varying float bright;varying vec3 where;
uniform vec3 way;
void main(){
  p=position.xy;
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);where=w.xyz;
  // Nearly dark from the side, and hard to look into from the front.
  float into=max(dot(way,normalize(cameraPosition-w.xyz)),0.);
  bright=level*searching*(2.+14.*into*into+36.*pow(into,60.));
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const disc=new T.CircleGeometry(1,20),Z=new T.Vector3(0,0,1),d=new T.Vector3(),q=new T.Quaternion(),size=new T.Vector3(),m=new T.Matrix4()

export class Searchlights{
  constructor(mech){
    const {color,lamps}=LAMPS[mech.id]||{color:WARM,lamps:[]}
    this.lamps=lamps;this.way=new T.Vector3();this.drive=null;this.time=0
    // The renderer finds these on its way through the scene.
    const light=air_=>Object.assign(new T.Object3D(),{isBeam:true,at:new T.Vector3(),way:this.way,color,angle:ANGLE,level:0,air:air_})
    this.ground=light(false);this.beams=lamps.map(()=>light(true));this.root=new T.Group()
    if(!lamps.length)return
    const geometry=disc.clone();geometry.setAttribute('level',this.shown=new T.InstancedBufferAttribute(new Float32Array(lamps.length),1))
    this.lens=new T.InstancedMesh(geometry,new T.ShaderMaterial({name:'lens',transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{...world,way:{value:this.way},tone:{value:color}},vertexShader:'uniform float searching;'+vertexShader,
      fragmentShader:worldGLSL+'uniform vec3 tone;varying vec2 p;varying float bright;varying vec3 where;void main(){float r=dot(p,p);gl_FragColor=vec4(tone*bright*(.35+.65*exp(-r*2.5))*smoothstep(1.,.8,r)*clearness(where),1.);}'}),lamps.length)
    this.lens.frustumCulled=false
    this.root.add(this.ground,...this.beams,air(this.lens))
  }
  // `shine` says how bright each lamp burns, from 0 to 1.
  update(drive,shine){
    const {lamps,way,ground,beams}=this
    if(!lamps.length)return
    // In a break another drive holds the pose, and the beams don't sweep from the one to the other.
    const dt=drive===this.drive?Math.max(0,drive.time-this.time):9
    this.drive=drive;this.time=drive.time
    drive.heading(lamps[0].joint==='neck'?'neck':'chest',[0,TILT,1],d,true)
    way.lerp(d,1-Math.exp(-dt*SWEEP)).normalize();q.setFromUnitVectors(Z,way)
    let lit=0;ground.at.set(0,0,0)
    lamps.forEach((l,i)=>{
      const on=shine(i),beam=beams[i],{at}=beam
      drive.locate(l.joint,l.at,at);beam.level=on/lamps.length;lit+=on;ground.at.addScaledVector(at,1/lamps.length)
      this.lens.setMatrixAt(i,m.compose(d.copy(at).sub(drive.pos),q,size.setScalar(l.r)));this.shown.array[i]=on
    })
    ground.level=lit/lamps.length
    this.lens.instanceMatrix.needsUpdate=this.shown.needsUpdate=true
  }
}
