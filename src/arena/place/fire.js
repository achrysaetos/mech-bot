// The closing ring: a wall of flame that stands on the floor and shrinks. It is always in the scene, with no
// height until it is needed, so its shader is ready in time.
import * as T from 'three'
import {world, worldGLSL} from '../../render/world.js'

export function fire(u){
  const tube=new T.CylinderGeometry(1,1,1,200,12,true);tube.translate(0,.5,0)
  const m=new T.ShaderMaterial({name:'fire',uniforms:{...world,...u},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`uniform float ring,heat,time;uniform vec2 gale;varying vec2 at;varying float face,seen;varying vec3 where;
    void main(){
      at=vec2(uv.x,position.y);
      float r=ring+position.y*position.y*1.6;
      where=vec3(position.x*r+gale.x*position.y*.28,position.y*19.*heat,position.z*r+gale.y*position.y*.28);
      vec4 e=viewMatrix*vec4(where,1.);seen=-e.z;face=abs(dot(normalize(normalMatrix*normal),normalize(e.xyz)));gl_Position=projectionMatrix*e;
    }`,fragmentShader:worldGLSL+`
    uniform sampler2D grit;uniform float ring,heat,time;varying vec2 at;varying float face,seen;varying vec3 where;
    // Tongues of flame: noise that rises faster the finer it is, and pulls itself into points.
    float tongue(float n){
      vec2 p=vec2(at.x*n,at.y);
      float warp=texture2D(grit,vec2(p.x*.875+time*.02,p.y*.5-time*.34)).a-.5;
      float slow=texture2D(grit,vec2(p.x+warp*.1+.013*time,p.y*.55-time*.3)).r;
      float fast=texture2D(grit,vec2(p.x*2.-warp*.12-.02*time,p.y*1.1-time*.62)).a;
      float fine=texture2D(grit,vec2(p.x*5.+warp*.2,p.y*2.3-time*1.15)).r;
      return slow*.5+fast*.36+fine*.2;
    }
    void main(){
      float scale=log2(max(ring,1.)),n=exp2(floor(scale)),h=at.y;
      float t=mix(tongue(n),tongue(n*2.),fract(scale));
      float body=smoothstep(h*.55+.27,h*.55+.52,t),core=smoothstep(h*1.15+.3,h*1.15+.62,t);
      float fade=(1.-h)*(1.-h)*smoothstep(0.,.02,h+.01),edge=mix(.18,1.,smoothstep(0.,.4,face))*smoothstep(1.,10.,seen)*heat*soften(seen,.8);
      // As hot things glow: dark red at the tips, orange in the body, yellow and white at the root.
      float q=clamp(core*.75+body*.4-h*.35,0.,1.);
      vec3 c=mix(vec3(.9,.06,.004),mix(vec3(3.4,.62,.05),vec3(9.,3.6,.9),smoothstep(.5,1.,q)),smoothstep(.05,.6,q))*body*fade*1.5;
      c+=vec3(3.,.5,.05)*exp(-h*17.)*(.4+t);
      // Sparks go up with it, and black smoke stands over it.
      vec2 s=vec2(at.x*n*46.,h*13.-time*2.1);vec2 id=floor(s),f=fract(s)-.5;float d=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
      c+=vec3(14.,4.5,.8)*step(.93,d)*smoothstep(.12,.03,length((f-vec2(sin(time*3.+d*40.)*.25,0.))*vec2(1.,.45)))*(1.-h);
      float soot=smoothstep(.36,.62,t+.1)*smoothstep(.18,.6,h)*(1.-smoothstep(.7,1.,h))*.42;
      // From outside, the near side of the ring stands between the camera and the fight.
      if(gl_FrontFacing){c*=.5;soot*=.35;}
      float shown=throughSmoke(where),clear=clearAir(where)*shown;
      gl_FragColor=vec4((c*(1.-soot*.6)+soot*vec3(.05,.022,.012))*edge*clear,clamp(soot+body*fade*.25,0.,1.)*edge*shown);
    }`})
  const mesh=new T.Mesh(tube,m);mesh.frustumCulled=false;mesh.renderOrder=20
  return mesh
}
