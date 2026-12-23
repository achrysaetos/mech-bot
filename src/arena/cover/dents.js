// What shots leave on steel and glass that never breaks: the outer wall, the reactor and the silos.
// Each mark is a small lit picture that lies on the surface. The oldest goes when there are too many.
import * as T from 'three'
import {lit} from '../../render/lit.js'
import {decal} from '../../render/layers.js'

const MOST=180
export const DENT=0,BURN=1,STAR=2
const paint=`
  // seed.x: which sort. y: how strong. z: a number of its own.
  float sort=seed.x,k=seed.y,far=length(st),angle=atan(st.y,st.x);
  vec2 q=st*3.+seed.z*23.;
  float rough=fbm(q),lie=0.,tilt=0.,see=0.,bare=0.;vec2 way=st/max(far,1e-3);
  float edge=fwidth(far);
  if(far>1.)discard;
  if(sort>1.5){
    // Armoured glass: a white star of cracks round a crushed heart.
    float rays=0.,web=0.;
    for(int i=0;i<17;i++){
      float n=h2(vec2(float(i),seed.z*40.)),a=(float(i)+n)*.3696,l=.16+.84*pow(h2(vec2(float(i)+9.,seed.z*17.)),2.2),turn=angle-a+.16*(n2(vec2(far*6.,n*30.))-.5)*smoothstep(0.,.4,far);
      float d=abs(sin(turn))*far;
      rays=max(rays,(1.-smoothstep(.0,.0025+edge,d))*smoothstep(l,l*.55,far)*step(0.,cos(turn))*min(1.,.004/edge+.25));
    }
    for(int i=1;i<5;i++){float at=float(i*i)*.028+.05+.09*(n2(vec2(angle*2.2,seed.z*9.+float(i)*3.))-.5);web=max(web,(1.-smoothstep(0.,.004+edge*1.2,abs(far-at)))*step(.52,n2(vec2(angle*1.6,float(i)*7.+seed.z*5.))));}
    float heart=smoothstep(.12,.01,far+.09*(rough-.5));
    see=clamp(max(max(rays,web*.7)*.6,heart*.85)+.16*smoothstep(.34,.0,far)*rough,0.,.9);diffuseColor.rgb=vec3(.5,.56,.6);rough=.4;
  }else{
    float ragged=fbm(vec2(angle*1.7,seed.z*31.))-.5,hole=(sort>.5?.2:.24)+.12*ragged;
    float soot=smoothstep(.45+.65*fbm(vec2(angle*2.6+seed.z*7.,far*1.1)),.0,far);
    float in1=smoothstep(hole,hole*.5,far),lip=smoothstep(hole*.82,hole,far)*smoothstep(hole*1.22,hole*1.03,far)*smoothstep(.25,.6,n2(vec2(angle*4.,seed.z*50.)));
    float nick=step(.86,n2(vec2(angle*13.+seed.z*3.,far*11.)))*smoothstep(.62,.28,far)*step(hole,far);
    bare=max(lip*.8,nick*.6)*k;
    vec3 steel=vec3(.23,.22,.21)*(.45+.8*n2(q*7.));
    diffuseColor.rgb=mix(vec3(.01,.009,.008),steel,bare);
    see=clamp(max(max(in1*.93,bare*.95),soot*(.5+.7*rough)*k),0.,.95);
    tilt=(lip*1.1-smoothstep(hole*.35,hole*.8,far)*smoothstep(hole*1.05,hole*.8,far)*1.8+.35*smoothstep(hole*2.4,hole*1.1,far)*step(hole,far))*k;
    rough=mix(.9,.38,bare);
  }
  diffuseColor.a*=see*(1.-smoothstep(.85,1.,far));
  if(diffuseColor.a<.01)discard;
`
export class Dents{
  constructor(root){
    const m=new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,metalness:1,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
    m.onBeforeCompile=s=>{
      s.vertexShader='attribute vec4 mark;varying vec2 st;varying vec4 seed;varying vec3 along,upward;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nst=position.xy*2.;seed=mark;along=normalize(normalMatrix*instanceMatrix[0].xyz);upward=normalize(normalMatrix*instanceMatrix[1].xyz);')
      s.fragmentShader=`varying vec2 st;varying vec4 seed;varying vec3 along,upward;
        float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
        float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
        float fbm(vec2 p){return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15;}\n`+
        s.fragmentShader.replace('#include <color_fragment>',paint)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=bare*.8;')
        .replace('#include <normal_fragment_maps>','normal=normalize(normal+(along*way.x+upward*way.y)*tilt);')
    }
    const quad=new T.PlaneGeometry(1,1)
    this.looks=new T.InstancedBufferAttribute(new Float32Array(MOST*4),4);quad.setAttribute('mark',this.looks)
    this.mesh=decal(new T.InstancedMesh(quad,lit(m),MOST));this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;this.mesh.count=0;this.next=0;root.add(this.mesh)
  }
  clear(){this.mesh.count=this.next=0}
  add(sort,at,normal,size,power=1){
    const i=this.next++%MOST,n=new T.Vector3(...normal),up=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(up,n)
    if(x.lengthSq()<1e-4)x.set(1,0,0)
    x.normalize();up.crossVectors(n,x)
    const turn=sort===STAR?Math.random()*6.283:0,c=Math.cos(turn),s=Math.sin(turn),u=x.clone().multiplyScalar(c).addScaledVector(up,s),v=up.clone().multiplyScalar(c).addScaledVector(x,-s)
    this.mesh.setMatrixAt(i,new T.Matrix4().makeBasis(u.multiplyScalar(size*2),v.multiplyScalar(size*2),n).setPosition(at[0]+normal[0]*.05,at[1]+normal[1]*.05,at[2]+normal[2]*.05))
    this.looks.setXYZW(i,sort,power,Math.random(),0)
    this.mesh.count=Math.min(MOST,this.next);this.mesh.instanceMatrix.needsUpdate=this.looks.needsUpdate=true
  }
}
