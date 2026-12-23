// The flame of a thruster: burning gas in a real volume. For each pixel the shader follows the view ray through it
// and adds up what glows there, so it has no edge, and looks right from the side and from behind. Behind it the hot
// air shakes what one sees through it.
import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'
import {air, warp} from '../render/layers.js'
import {gas} from '../flight/gas.js'

const WIDE=1.7,HOT=2.2                             // how far flame and hot air reach to the side, in radii of the nozzle
const head=`
uniform float radius,run,beat;
varying vec3 at,eye;varying float deep;
// Along the ray, from this side of the space around the flame to the other, or to the solid in between.
float through(vec3 d,float wide,float low,float high){
  float a=dot(d.xz,d.xz),b=dot(at.xz,d.xz),c=dot(at.xz,at.xz)-wide*wide,t=a>1e-5?(-b+sqrt(max(b*b-a*c,0.)))/a:1e3;
  if(abs(d.y)>1e-4)t=min(t,((d.y>0.?high:low)-at.y)/d.y);
  if(seeing>0.)t=min(t,(solidDepth(gl_FragCoord.xy*pixel)-deep)*length(at-eye)/deep);
  return t;
}
`
const vertexShader=`
uniform float radius,run,wide,longer;
varying vec3 at,eye;varying float deep;
void main(){
  at=position*vec3(radius*wide,run*longer,radius*wide);
  eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  vec4 p=modelViewMatrix*vec4(at,1.);deep=-p.z;
  gl_Position=projectionMatrix*p;
}`
const flame=worldGLSL+head+`
uniform highp sampler3D gas;uniform float heat;
void main(){
  vec3 d=normalize(at-eye);
  const int STEPS=14;
  float far=through(d,radius*${WIDE.toFixed(1)},0.,run*1.1),each=far/float(STEPS);
  if(each<=0.)discard;
  vec3 sum=vec3(0.);
  float flow=clock*44.+beat*7.;
  for(int i=0;i<STEPS;i++){
    vec3 p=at+d*(float(i)+.5)*each;
    float u=p.y/run,far1=p.y/radius;
    // Torn by the air around, the more the further it is from the nozzle.
    vec4 n=textureLod(gas,vec3(p.xz/radius*.17,(p.y-flow)*.045+beat*.37),0.),m=textureLod(gas,vec3(p.xz/radius*.42+n.gb*.12,(p.y-flow*1.15)*.11),0.);
    float loose=smoothstep(.05,.9,u),r=length(p.xz+(vec2(n.r+m.b,n.g+m.g)-1.)*radius*1.15*loose);
    float q=r/(radius*mix(.86,1.12,smoothstep(0.,.12,u))*(1.-.5*u*u));
    float gone=u+(n.b-.5)*.55*loose,body=smoothstep(1.,.15,q)*smoothstep(1.,.35,gone);
    // Where the gas leaves faster than sound, it bunches up into a row of bright cones.
    float cell=fract(far1/2.3-.08)-.5,cone=smoothstep(.62,.1,abs(cell)*1.5+q*.72)*exp(-far1*.16)*smoothstep(1.,.5,u)*smoothstep(.1,.8,far1);
    float core=exp(-q*q*6.)*smoothstep(.75,.05,gone);
    vec3 light=mix(vec3(.3,.32,.8),vec3(1.7,.42,.05),smoothstep(.02,.3,u+.12*(1.-q)))*body*(.2+1.1*m.r);
    light+=vec3(3.4,1.3,.26)*core*(.5+.8*m.b)*smoothstep(-.4,.9,far1)+vec3(7.,3.9,1.7)*cone+vec3(1.6,.8,.35)*exp(-far1*1.4)*smoothstep(1.,.4,q);
    sum+=light;
  }
  gl_FragColor=vec4(sum*each/radius*heat*(.86+.14*sin(clock*61.+beat*17.))*clearness((modelMatrix*vec4(at,1.)).xyz),0.);
}`.replace('uniform highp sampler3D gas;','uniform highp sampler3D gas;uniform mat4 modelMatrix;')
const shimmer=worldGLSL+head+`
uniform highp sampler3D gas;uniform float heat;
void main(){
  vec3 d=normalize(at-eye);
  float wide=radius*${HOT.toFixed(1)},far=through(d,wide,0.,run*1.9);
  if(far<=0.)discard;
  vec3 p=at+d*far*.5;
  float u=p.y/(run*1.9),body=min(far/(wide*2.),1.)*smoothstep(1.,.5,length(p.xz)/wide+.4*u)*smoothstep(1.,.35,u)*smoothstep(0.,.12,u);
  vec2 push=texture(gas,vec3(p.xz*.9,p.y*.6-clock*6.)).rg+texture(gas,vec3(p.xz*2.1,p.y*1.3-clock*13.)).gr*.6-.8;
  gl_FragColor=vec4(push*body*heat*.0016*min(1.,30./deep),0.,0.);
}`
const tube=new T.CylinderGeometry(1,1,1,20,1).translate(0,.5,0)

export class Jet{
  constructor(radius,length,beat){
    this.length=length
    this.uniforms={radius:{value:radius},run:{value:length},heat:{value:0},beat:{value:beat}}
    const make=(fragmentShader,wide,longer)=>new T.Mesh(tube,new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,uniforms:{...world,...this.uniforms,gas:{value:gas()},wide:{value:wide},longer:{value:longer}}}))
    this.group=new T.Group().add(air(make(flame,WIDE,1.1)),warp(make(shimmer,HOT,1.9)))
    for(const o of this.group.children){o.renderOrder=4;o.frustumCulled=false}
  }
  // How hard it pushes, from 0 to 1.
  burn(push,time){
    this.uniforms.heat.value=Math.min(1,push*1.25)
    this.uniforms.run.value=this.length*(.12+push*(.95+.05*Math.sin(time*53)))
  }
}
