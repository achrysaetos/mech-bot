// A pass that fills a whole target, and the noise that all passes share.
import {BufferGeometry, Float32BufferAttribute, GLSL3, Mesh, NoBlending, OrthographicCamera, RawShaderMaterial} from 'three'

const sheet=new BufferGeometry().setAttribute('position',new Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
const flat=new OrthographicCamera(-1,1,1,-1,0,1)
export const header=`
precision highp float;precision highp sampler2D;precision highp int;
#define texture2D texture
#define varying in
in vec2 st;
`
export const noiseGLSL=`
// Grain without a pattern, from -1 to 1, most often near 0.
float speck(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);
  vec2 h=fract((q.xx+q.yz)*q.zy);return h.x+h.y-1.;
}
float dither(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 vogel(int i,int n,float turn){
  float r=sqrt((float(i)+.5)/float(n)),a=float(i)*2.3999632+turn;
  return r*vec2(cos(a),sin(a));
}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`
export class Pass{
  constructor(name,uniforms,fragment,options={}){
    this.uniforms=uniforms
    this.mesh=new Mesh(sheet,new RawShaderMaterial({name,uniforms,glslVersion:GLSL3,depthTest:false,depthWrite:false,blending:NoBlending,
      vertexShader:'in vec3 position;out vec2 st;void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:header+noiseGLSL+fragment,...options}))
    this.mesh.name=name;this.mesh.frustumCulled=false
    // Blending adds to what the target holds. Everything else overwrites it.
    this.keeps=options.blending!==undefined
  }
  run(r,target){
    const clear=r.autoClear
    r.autoClear=!this.keeps
    r.setRenderTarget(target);r.render(this.mesh,flat)
    r.autoClear=clear
  }
}
