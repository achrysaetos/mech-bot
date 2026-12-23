// What shots leave on steel and glass that never breaks: the outer wall, the reactor and the silos.
// The rules know those as plain cylinders, the drawing has posts, plates and ribs. So a mark is a box around the
// place that was hit, and whatever the depth pass saw inside that box gets the picture projected onto it.
// Glass writes no depth: stars lie on the pane itself. The oldest mark goes when there are too many.
import * as T from 'three'
import {lit} from '../../render/lit.js'
import {decal} from '../../render/layers.js'
import {scans, scansGLSL} from '../../render/scans.js'

const MOST=140,STARS=48,DEEP=1.45,FRONT=.45          // marks on steel, on glass, metres behind the hit, and in front of it where a mech can stand
export const DENT=0,BURN=1,STAR=2
const GONE=new T.Matrix4().makeScale(0,0,0)
const paint=`
  // seed.x: which sort. y: how strong. z: a number of its own.
  float sort=seed.x,k=seed.y;vec2 st=flat2;vec3 on=normalize(vNormal);
  felt=vViewAt;
  if(sort<1.5){
    vec2 uv=gl_FragCoord.xy*pixel;float d=solidDepth(uv);vec3 back=vec3((uv*2.-1.)*lens*d,-d)-middle;
    on=solidNormal(uv);
    st=vec2(dot(back,along)/dot(along,along),dot(back,upward)/dot(upward,upward));
    vec3 out1=normalize(cross(along,upward));float off=dot(back,out1);
    if(off<-DEEP||off>seed.w||dot(on,out1)<.25)discard;
    felt=-(back+middle);
  }
  float far=length(st),angle=atan(st.y,st.x);
  vec2 q=st*3.+seed.z*23.;
  float rough=fbm(q),tilt=0.,see=0.,bare=0.,metal=0.;vec2 way=st/max(far,1e-3);
  float edge=max(fwidth(flat2.x),fwidth(flat2.y));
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
    float ragged=fbm(vec2(angle*1.7,seed.z*31.))-.5,soot=smoothstep(.45+.65*fbm(vec2(angle*2.6+seed.z*7.,far*1.1)),.0,far);
    if(sort>.5){
      // An explosion outside: soot in rays, and the paint blown off in chips.
      vec4 worn=texture(scanMap,vec3(st*1.1+seed.z*7.,WEAR));
      bare=scanChips(worn.r,.5*smoothstep(.7,.05,far)*(.6+.7*rough))*k;
      diffuseColor.rgb=mix(vec3(.012,.0105,.009),vec3(.03,.026,.023)*(.4+1.2*worn.g),bare);
      see=clamp(max(bare*.85,soot*(.62+.6*rough)*k),0.,.95);
      tilt=-.9*smoothstep(.55,.2,far)*far*2.2*k;
      rough=mix(.93,.62,bare);metal=1.-bare;
    }else{
      // A shot that went into the plate: a black hole, metal pushed out around it, bright nicks.
      float hole=.24+.12*ragged,in1=smoothstep(hole,hole*.62,far);
      float lip=smoothstep(hole*.86,hole*1.02,far)*smoothstep(hole*1.3,hole*1.06,far)*smoothstep(.2,.65,n2(vec2(angle*3.1,seed.z*50.)));
      float nick=step(.86,n2(vec2(angle*13.+seed.z*3.,far*11.)))*smoothstep(.62,.28,far)*step(hole,far);
      bare=max(lip*.75,nick*.6)*k;
      diffuseColor.rgb=mix(vec3(.006,.005,.0045),vec3(.46,.44,.41)*(.45+.8*n2(q*7.)),bare);
      see=clamp(max(max(in1*.95,bare*.95),soot*(.5+.7*rough)*k),0.,.95);
      tilt=(lip*1.1-smoothstep(hole*.35,hole*.8,far)*smoothstep(hole*1.05,hole*.8,far)*1.8+.35*smoothstep(hole*2.4,hole*1.1,far)*step(hole,far))*k;
      rough=mix(.9,.38,bare);metal=1.;
    }
  }
  diffuseColor.a*=see*(1.-smoothstep(.85,1.,far));
  if(diffuseColor.a<.01)discard;
`
export class Dents{
  constructor(root){
    const look={roughness:1,metalness:1,transparent:true,depthWrite:false},m=new T.MeshStandardMaterial({...look,side:T.BackSide,depthFunc:T.GreaterDepth}),pane=new T.MeshStandardMaterial({...look,side:T.DoubleSide})
    pane.onBeforeCompile=m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,scans)
      s.vertexShader='attribute vec4 mark;varying vec2 flat2;varying vec4 seed;varying vec3 along,upward,middle,vViewAt;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        flat2=position.xy*2.;seed=mark;vViewAt=-mvPosition.xyz;
        mat4 stands=modelViewMatrix*instanceMatrix;along=stands[0].xyz*.5;upward=stands[1].xyz*.5;middle=stands[3].xyz;`)
      s.fragmentShader=`varying vec2 flat2;varying vec4 seed;varying vec3 along,upward,middle,vViewAt;vec3 felt;
        const float DEEP=${DEEP.toFixed(2)};
        float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
        float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
        float fbm(vec2 p){return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15;}\n${scansGLSL}`+
        s.fragmentShader.replace('void main() {','#define vViewPosition felt\nvoid main() {').replace('#include <color_fragment>',paint)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
        .replace('#include <normal_fragment_maps>','normal=normalize(on+(normalize(along)*way.x+normalize(upward)*way.y)*tilt);')
    }
    this.boxes=this.sheet(root,new T.BoxGeometry(1,1,1),m,MOST);this.panes=this.sheet(root,new T.PlaneGeometry(1,1),pane,STARS)
  }
  sheet(root,shape,m,most){
    const marks=new T.InstancedBufferAttribute(new Float32Array(most*4),4),mesh=decal(new T.InstancedMesh(shape,lit(m),most))
    shape.setAttribute('mark',marks);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;root.add(mesh)
    return {mesh,marks,most,next:0,on:[]}
  }
  clear(){for(const s of [this.boxes,this.panes])s.mesh.count=s.next=0}
  // Only the marks on these solids stay.
  keep(ids){
    const {mesh,on}=this.boxes
    for(let i=0;i<mesh.count;i++)if(!ids.has(on[i])){mesh.setMatrixAt(i,GONE);mesh.instanceMatrix.needsUpdate=true}
  }
  // `on` is the id of the solid. Mechs walk up to all of them but the wall, whose posts stand far out.
  add(sort,at,normal,size,power=1,on='wall'){
    const sheet=sort===STAR?this.panes:this.boxes,{mesh,marks,most}=sheet,i=sheet.next++%most,n=new T.Vector3(...normal),up=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(up,n)
    if(x.lengthSq()<1e-4)x.set(1,0,0)
    x.normalize();up.crossVectors(n,x)
    const turn=Math.random()*6.283,c=Math.cos(turn),s=Math.sin(turn),u=x.clone().multiplyScalar(c).addScaledVector(up,s),v=up.clone().multiplyScalar(c).addScaledVector(x,-s)
    mesh.setMatrixAt(i,new T.Matrix4().makeBasis(u.multiplyScalar(size*2),v.multiplyScalar(size*2),n.multiplyScalar(sort===STAR?1:DEEP*2)).setPosition(...at))
    marks.setXYZW(i,sort,power,Math.random(),on==='wall'?DEEP:FRONT);sheet.on[i]=on
    mesh.count=Math.min(most,sheet.next);mesh.instanceMatrix.needsUpdate=marks.needsUpdate=true
  }
}
