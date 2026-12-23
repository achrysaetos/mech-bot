// The sky: a gradient, clouds in two layers that the sun lights from its side, and the glow around it.
// It is drawn behind everything, and once into the picture that the reflections come from.
import {BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial, UnsignedByteType} from 'three'
import {world, worldGLSL} from './world.js'
import {far} from './layers.js'

// Tiling clouds in four channels of different grain.
function billows(size=256){
  let seed=90211
  const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296,px=new Uint8Array(size*size*4)
  ;[[4,6,.55],[7,5,.55],[13,4,.55],[31,3,.6]].forEach(([cells,octaves,keep],channel)=>{
    const sum=new Float32Array(size*size)
    for(let o=0,n=cells,gain=1;o<octaves;o++,n*=2,gain*=keep){
      const knots=Float32Array.from({length:n*n},rnd),ease=t=>t*t*t*(t*(t*6-15)+10)
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const x=i*n/size,y=j*n/size,a=x|0,b=y|0,u=ease(x-a),v=ease(y-b),c=(a+1)%n,d=(b+1)%n
        sum[j*size+i]+=gain*((knots[b*n+a]*(1-u)+knots[b*n+c]*u)*(1-v)+(knots[d*n+a]*(1-u)+knots[d*n+c]*u)*v)
      }
    }
    let lo=Infinity,hi=-Infinity
    for(const h of sum){lo=Math.min(lo,h);hi=Math.max(hi,h)}
    sum.forEach((h,i)=>px[i*4+channel]=255*(h-lo)/(hi-lo))
  })
  const t=new DataTexture(px,size,size,RGBAFormat,UnsignedByteType)
  t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true
  return t
}
export function sky(){
  const uniforms={...world,billows:{value:billows()},zenith:{value:null},horizon:{value:null},ground:{value:null},clouds:{value:.5},disc:{value:1},storm:{value:0}}
  const mesh=new Mesh(new BufferGeometry().setAttribute('position',new Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)),new ShaderMaterial({name:'sky',uniforms,side:DoubleSide,depthWrite:false,
    // One triangle over the whole picture. A box around the eye has sides that pass through the plane of the eye,
    // where rounding pulled the sky in front of the scenery at some angles.
    vertexShader:'varying vec3 dir;void main(){mat4 p=projectionMatrix;dir=vec3((position.x+p[2][0])/p[0][0],(position.y+p[2][1])/p[1][1],-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:worldGLSL+`
varying vec3 dir;uniform sampler2D billows;uniform vec3 zenith,horizon,ground;uniform float clouds,disc,storm;
float bank(vec2 p,float cover){
  vec4 a=texture2D(billows,p),b=texture2D(billows,p*2.7+a.rg*.05+.3);
  return smoothstep(1.-cover,1.-cover+.45,a.r*.62+b.g*.26+b.b*.12);
}
void main(){
  vec3 d=normalize(dir);
  float up=d.y,c=dot(d,keyDir),sunUp=smoothstep(-.08,.12,keyDir.y);
  vec3 sky=mix(horizon,zenith,pow(clamp(up,0.,1.),.42));
  // The air near the horizon holds the light of the sun, and more of it towards the sun.
  vec3 sun=keyAt.w==0.?keyColor*sunUp:vec3(0.);
  float low=exp(-max(up,0.)*5.5);
  sky+=sun*(.16*pow(max(c,0.),6.)*low+.1*pow(max(c,0.),40.)+.22*pow(max(c,0.),400.))*(1.-.55*clouds);
  if(up>.004&&clouds>0.){
    vec2 p=d.xz/(up+.075)*.16+clock*.0004,q=d.xz/(up+.05)*.05-clock*.0002+.4;
    float thick=bank(p,clouds*.92),above=bank(q,clouds*.75);
    // A look a little way towards the sun tells the lit side of a cloud from the dark one.
    vec2 to=normalize(keyDir.xz+1e-4)*.022;
    float behind=bank(p+to,clouds*.92),side=clamp(.5+(thick-behind)*1.4,0.,1.);
    vec3 dark=mix(zenith,horizon,.45)*mix(1.05,.5,thick*clouds),bright=mix(horizon,zenith,.2)*1.15+sun*(.2+.5*pow(max(c,0.),4.));
    vec3 body=mix(dark,bright,side*(1.-.6*thick*clouds)+.12);
    body+=sun*pow(max(c,0.),24.)*(1.-thick)*.7+vec3(.75,.88,1.1)*storm*(.35+thick);
    float fade=smoothstep(.0,.16,up);
    sky=mix(sky,mix(horizon,zenith,.3)*1.1+sun*.1*pow(max(c,0.),3.),above*.5*fade);
    sky=mix(sky,body,thick*fade*.94);
    // Under a closed sky no thin spot shows the disc.
    sky+=sun*disc*smoothstep(.99994,.99997,c)*60.*(1.-thick)*(1.-smoothstep(.7,.95,clouds));
  }
  sky=mix(sky,ground,smoothstep(0.,-.06,up));
  sky=mix(sky,hazeLight(d),(1.-exp(-hazeShape.x*hazeShape.y/max(up,.012)*exp(-max(up,0.)*340./hazeShape.y)-hazeShape.z*700.))*smoothstep(-1.,0.,up)*step(0.,hazeShape.x-1e-7));
  gl_FragColor=vec4(sky,1.);
}`}))
  mesh.name='sky';mesh.frustumCulled=false;mesh.renderOrder=1e4
  return far(mesh)
}
