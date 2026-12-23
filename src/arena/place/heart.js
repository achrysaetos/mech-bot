// What is left of the reactor in the last round: it has sunk away, the iris over it has closed, and its heat
// shines through every joint. A column of glowing haze stands over it.
import * as T from 'three'
import {world, worldGLSL} from '../../render/world.js'
import {decal} from '../../render/layers.js'

export function heart({grit,time}){
  const u={...world,grit,time,glow:{value:0}},root=new T.Group()
  const lid=new T.Mesh(new T.CircleGeometry(13,64).rotateX(-Math.PI/2),new T.ShaderMaterial({name:'heart',uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D grit;uniform float time,glow;varying vec2 p;
    float line(float d,float w,float f){return clamp((w-abs(d))/f+.5,0.,1.)*min(1.,2.*w/f+.15);}
    void main(){
      float r=length(p),bearing=atan(p.x,p.y),f=max(fwidth(r),.002);
      // The same six leaves as the marks of the floor have.
      float leaf=(fract(bearing*1.9098593+r*.09)-.5)*r*.5236,near=min(abs(leaf)+step(9.,r)*9.,abs(r-9.1));
      float joint=line(leaf,.07,f)*step(r,9.)*step(1.2,r)+line(r-9.1,.1,f)+line(r-1.2,.09,f);
      float hc=(fract(bearing*5.0929582)-.5)/5.0929582*r,slot=max(abs(hc)-.13,abs(r-10.4)-.62),vent=clamp(-slot/f+.5,0.,1.);
      float flow=texture2D(grit,p/9.+vec2(time*.02,-time*.03)).r,beat=.78+.22*sin(time*2.1+flow*5.);
      vec3 hot=mix(vec3(5.,.75,.06),vec3(16.,5.6,1.1),flow*flow*1.6);
      vec3 c=hot*(joint+vent*.9)*beat+vec3(1.1,.16,.012)*(exp(-near*3.2)*.6+exp(-max(slot,0.)*4.)*.5)*(.4+flow);
      gl_FragColor=vec4(c*smoothstep(13.,11.,r)*glow,1.);
    }`}))
  lid.position.y=.02;lid.renderOrder=2;root.add(decal(lid))
  // Its light on the floor around it, because the lamp below the lid only reaches what stands there. It brightens
  // what is there already, so that dark steel stays dark and concrete does not end in a hard edge.
  const shine=new T.Mesh(new T.RingGeometry(4,44,64,1).rotateX(-Math.PI/2),new T.ShaderMaterial({name:'heartlight',uniforms:u,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D grit;uniform float time,glow;varying vec2 p;
    void main(){
      float r=length(p),flow=texture2D(grit,p/9.+vec2(time*.02,-time*.03)).r;
      gl_FragColor=vec4(vec3(5.2,1.5,.2)*smoothstep(44.,12.,r)*smoothstep(4.,12.,r)/(1.+r*r*.007)*(.65+.7*flow)*(.93+.07*sin(time*2.1))*glow,1.);
    }`}))
  shine.position.y=.02;shine.renderOrder=1;root.add(decal(shine))
  const tube=new T.CylinderGeometry(1,1,1,40,6,true);tube.translate(0,.5,0)
  const haze=new T.Mesh(tube,new T.ShaderMaterial({name:'plume',uniforms:u,transparent:true,depthWrite:false,side:T.BackSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:'varying vec2 at;varying float face,seen;varying vec3 where;void main(){at=vec2(uv.x,position.y);float r=9.6+position.y*4.5;where=vec3(position.x*r,position.y*26.,position.z*r);vec4 e=viewMatrix*vec4(where,1.);seen=-e.z;face=abs(dot(normalize(normalMatrix*normal),normalize(e.xyz)));gl_Position=projectionMatrix*e;}',
    fragmentShader:worldGLSL+`
    uniform sampler2D grit;uniform float time,glow;varying vec2 at;varying float face,seen;varying vec3 where;
    void main(){
      float h=at.y,a=texture2D(grit,vec2(at.x*2.,h*.7-time*.055)).r,b=texture2D(grit,vec2(at.x*5.+a*.2,h*1.5-time*.13)).a;
      float body=smoothstep(.38,.8,a*.6+b*.45)*pow(1.-h,1.6)*smoothstep(.05,.7,face)*glow*soften(seen,2.);
      vec3 c=mix(vec3(1.3,.24,.03),vec3(.05,.04,.036),smoothstep(0.,.5,h))+.12*airLight(where);
      // Sparks climb in it and swing from side to side.
      vec2 s=vec2(at.x*44.,h*20.-time*1.7),id=floor(s),f=fract(s)-.5;float d=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
      vec3 spark=vec3(13.,4.2,.7)*step(.955,d)*smoothstep(.09,.02,length((f-vec2(sin(time*2.6+d*40.)*.3,0.))*vec2(1.,.6)))*(1.-h)*glow;
      gl_FragColor=vec4((c*body*.5+spark)*clearness(where),body*.4);
    }`}))
  haze.frustumCulled=false;haze.renderOrder=12;root.add(haze)
  return {root,set(glow){u.glow.value=glow;root.visible=glow>.004}}
}
