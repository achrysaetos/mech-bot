// What the hangar is made of. One material for everything that kit.js casts, and one for the floor.
import * as T from 'three'

const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
// Tiling noise: two smooth clouds (r, a), fine grain (g) and scratches (b).
let noise=null
export function grit(){
  if(noise)return noise
  const size=512,px=new Uint8Array(size*size*4),rand=lcg(4411)
  const layer=(octaves,channel)=>{
    const sum=new Float32Array(size*size)
    let gain=1
    for(const n of octaves){
      const knots=Float32Array.from({length:n*n},()=>rand()-.5),k=n/size
      for(let y=0;y<size;y++){
        const v=y*k|0,t=y*k-v,s=t*t*(3-2*t),a=v*n,b=(v+1)%n*n
        for(let x=0;x<size;x++){
          const u=x*k|0,f=x*k-u,m=f*f*(3-2*f),w=(u+1)%n
          sum[y*size+x]+=gain*((knots[a+u]*(1-m)+knots[a+w]*m)*(1-s)+(knots[b+u]*(1-m)+knots[b+w]*m)*s)
        }
      }
      gain*=.56
    }
    for(let i=0;i<sum.length;i++)px[i*4+channel]=T.MathUtils.clamp(128+sum[i]*190,0,255)
  }
  layer([5,11,23,47,95],0);layer([7,15,31,63],3);layer([128,256],1)
  const nick=(x,y,v)=>{const i=((y&511)*512+(x&511))*4+2;px[i]=Math.max(px[i],v)}
  for(let i=0;i<520;i++){
    let x=rand()*size,y=rand()*size
    const a=(rand()<.7?.35:1.9)+(rand()-.5)*.5,l=10+rand()**3*170,v=40+rand()*150,c=Math.cos(a),s=Math.sin(a)
    for(let j=0;j<l;j++){nick(x|0,y|0,v*Math.min(1,j/6,(l-j)/6));x+=c;y+=s}
  }
  const t=noise=new T.DataTexture(px,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}

// Finish and light per vertex, and dirt that follows the world: grime runs down, dust lies near the floor.
let steel=null
export function steelwork(){
  if(steel)return steel
  steel=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  steel.onBeforeCompile=s=>{
    s.uniforms.grit={value:grit()}
    s.vertexShader='attribute vec4 finish;attribute vec3 glow;attribute float lit;varying vec4 coat;varying vec3 shine,spot,local,side;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coat=finish;shine=glow*finish.z*8.*lit;side=normal;local=position+dot(instanceMatrix[3].xz,vec2(.713,.437));
      spot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader='uniform sampler2D grit;varying vec4 coat;varying vec3 shine,spot,local,side;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 w=abs(side);
      vec2 q=w.y>.72?local.xz:w.x>w.z?local.zy:local.xy;
      vec4 broad=texture2D(grit,q/9.7),fine=texture2D(grit,q*.83+.31);
      float run=texture2D(grit,vec2(q.x*.55,q.y*.02+.4)).a*(1.-smoothstep(.5,.8,w.y)),foot=1.-smoothstep(0.,1.6,spot.y+(broad.r-.5)*1.6);
      float chip=smoothstep(.655,.68,fine.a*.6+broad.r*.25+fine.b*.25);
      diffuseColor.rgb*=(.9+.2*broad.r)*(.93+.14*fine.r)*(1.-.22*smoothstep(.45,.75,run))*(1.-.35*foot);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.028,.026),chip*.6);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(coat.y+(fine.r-.5)*.12+(fine.g-.5)*.12+.2*chip+.12*foot,.16,.98);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=coat.x;')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(viewMatrix)*(vec3(fine.g,fine.r*.4+.3,1.-fine.g)-.5)*.07);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=shine;')
  }
  return steel
}
