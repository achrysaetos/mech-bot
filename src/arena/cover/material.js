// One material for all cover: concrete skin, broken concrete, painted and bare steel, reinforcement and lamps.
// Each triangle carries what it is made of. What a block has left comes from a small 3D picture, so cracks grow
// without new triangles, and the marks of shots come from the sheet in scars.js.
import * as T from 'three'
import {scans, scansGLSL} from '../../render/scans.js'
import {lit} from '../../render/lit.js'
import {peep, peepGLSL} from '../../render/peep.js'

export const SLOTS=64,CUBE=[16,16,8]             // pieces that can be drawn at once, and the most blocks of one, with a rim
// Numbers and letters, blurred on purpose: the shader cuts them at half height, which keeps the edge sharp.
function signs(){
  const el=document.createElement('canvas'),flat=document.createElement('canvas');el.width=flat.width=2560;el.height=flat.height=320
  const c=flat.getContext('2d'),out=el.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,2560,320);c.textAlign='center'
  for(let i=0;i<10;i++){
    c.fillStyle='#fff';c.font='900 330px Arial';c.fillText(i,i*256+128,280,216)
    if(i!==1){c.fillStyle='#000';c.fillRect(i*256+118,0,20,320)}
  }
  out.filter='blur(3px)';out.drawImage(flat,0,0)
  const t=new T.CanvasTexture(el);t.anisotropy=8;return t
}
export function coverMaterial(marks){
  const [a,b,c]=CUBE,data=new Uint8Array(a*b*c*SLOTS).fill(255),blocks=new T.Data3DTexture(data,a,b,c*SLOTS)
  Object.assign(blocks,{format:T.RedFormat,type:T.UnsignedByteType,magFilter:T.LinearFilter,minFilter:T.LinearFilter,unpackAlignment:1,needsUpdate:true})
  const uniforms={...scans,blocks:{value:blocks},signs:{value:signs()},marks,power:{value:1},beat:{value:0}}
  const m=new T.MeshStandardMaterial({roughness:1,metalness:1});m.userData.peeps=true
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms,peep)
    s.vertexShader='attribute vec3 home;attribute vec4 cell,kind;attribute vec2 mark;varying vec3 vHome,vSide,vCell,vWorld;varying vec4 vKind;varying vec2 vMark;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHome=home;vSide=normal;vCell=cell.xyz;vKind=kind;vMark=mark;vWorld=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='#define PEEP_TURN turnBy\n'+peepGLSL+scansGLSL+HEAD+s.fragmentShader.replace('#include <color_fragment>',PAINT)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.12,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+normalMatrix*bend);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=shine;')
      .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open*open;reflectedLight.directDiffuse*=mix(.55,1.,open);reflectedLight.directSpecular*=open;')
    // The frame of the piece turns with it, so the tilt has to as well.
    s.fragmentShader='uniform mat3 normalMatrix;\n'+s.fragmentShader
  }
  return Object.assign(lit(m),{blocks,uniforms})
}
const HEAD=`
uniform mediump sampler3D blocks;
uniform sampler2D signs,marks;
uniform float power,beat;
varying vec3 vHome,vSide,vCell,vWorld;varying vec4 vKind;varying vec2 vMark;
float digit(vec2 p,float n){
  if(abs(p.x)>.5||abs(p.y)>.5)return 0.;
  float w=max(fwidth(p.x),fwidth(p.y));
  return clamp((textureGrad(signs,vec2((n+p.x*.84+.5)*.1,p.y+.5),dFdx(p)*vec2(.084,1.),dFdy(p)*vec2(.084,1.)).r-.5)/clamp(w*24.,.03,1.)+.5,0.,1.);
}
float stripes(float x,float period){float w=fwidth(x)/period+.001,f=abs(fract(x/period)-.5)*2.;return smoothstep(.5-w,.5+w,f);}
`
const PAINT=`
  peepAt(vWorld);
  vec3 N=normalize(vSide),W=abs(N),bend=vec3(0.),bump,shine=vec3(0.),hue=vec3(.3);
  float type=floor(vKind.x+.5),tint=floor(vKind.y+.5),tone=vKind.z/255.,deep=vKind.w/255.;
  float rough=.8,metal=0.,open=1.,hurt=1.-texture(blocks,vCell).r;
  // Along the side that this pixel is on, and up.
  vec3 U=W.z>=W.x&&W.z>=W.y?vec3(sign(N.z),0.,0.):W.x>W.y?vec3(0.,0.,-sign(N.x)):vec3(1.,0.,0.),V=W.y>W.x&&W.y>W.z?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec2 q=vec2(dot(vHome,U),dot(vHome,V));
  vec4 wear=scan(WEAR,q/3.7+tone),large=scan(WEAR,q/13.+.3);
  // What shots have left here: r how deep, g soot.
  vec4 hit=vMark.y<0.?vec4(0.):texture2D(marks,vMark);
  vec2 dent=vec2(0.);
  if(vMark.y>=0.){vec2 e=1./vec2(textureSize(marks,0));dent=vec2(texture2D(marks,vMark+vec2(e.x,0.)).r-texture2D(marks,vMark-vec2(e.x,0.)).r,texture2D(marks,vMark+vec2(0.,e.y)).r-texture2D(marks,vMark-vec2(0.,e.y)).r);}
  // What lies flat holds rain and dust. Clean, it would shine like snow under a low sun, and the high camera looks down on it.
  float foot=1.-smoothstep(0.,1.7,vHome.y+(large.b-.5)*2.),lying=smoothstep(.6,.9,N.y),mud=lying*smoothstep(.25,.7,large.b*.7+wear.b*.5);
  if(type<1.5){
    vec4 rubble=scanBox(RUBBLE,vHome/2.,N,bump),raw=vec4(scanColor(RUBBLE,q/2.).rgb*rubble.r*2.,1.);
    raw.rgb=mix(vec3(dot(raw.rgb,vec3(.33))),raw.rgb,.55)*vec3(.98,1.,1.03);
    if(type<.5){
      bool formed=tint==0.||tint==3.;
      vec4 face=formed?scan(WALL,q/4.2+tone*7.):scan(CONCRETE,q/4.+tone*7.);
      vec3 base=formed?scanColor(WALL,q/4.2+tone*7.).rgb:scanColor(CONCRETE,q/4.+tone*7.).rgb;
      hue=base*face.r*2.;hue=mix(vec3(dot(hue,vec3(.33))),hue,.6)*vec3(.86,.9,.96);
      rough=.82+(face.g-.5)*.28;bend=scanBump(face,U,V)*(formed?.55:.35);
      // Holes of the formwork ties, and rain that ran down from the top.
      vec2 tie=(fract(q/vec2(1.32,1.24)+.5)-.5)*vec2(1.32,1.24);
      float plug=1.-smoothstep(.035,.06,length(tie));
      if(formed&&W.y<.5)hue*=1.-.72*plug;
      float run=smoothstep(.42,.8,scan(WEAR,vec2(q.x/2.6,q.y/15.)).a)*(1.-W.y);
      hue*=1.-.42*run;hue*=.8+.4*large.b;hue*=1.-.5*foot*(.6+.8*wear.b);hue*=mix(vec3(1.),vec3(.52,.49,.45),mud);
      // Paint on the concrete.
      vec3 coat=vec3(0.);float laid=0.;
      if(tint==2.&&W.y<.5){
        float band=smoothstep(1.55,1.58,vHome.y)*(1.-smoothstep(4.02,4.05,vHome.y))*step(W.x,.7);
        coat=mix(vec3(.018,.019,.021),vec3(.62,.29,.035),stripes(q.x+vHome.y*(q.x>0.?-.9:.9),2.3));laid=band;
      }else if(tint==0.&&W.z>.6){
        float n=floor(vKind.z+.5);vec2 g=(vec2(q.x,vHome.y)-vec2(N.z>0.?-3.:-1.,5.3))/vec2(2.7,3.7);
        laid=max(digit(g,floor(n/10.)),digit(g-vec2(4./2.7,0.),mod(n,10.)));coat=vec3(.62,.63,.6);
      }else if(tint==3.&&W.z>.6){
        float n=floor(vKind.z+.5);vec2 g=(vec2(q.x,vHome.y)-vec2(0.,4.1))/vec2(2.2,3.);
        laid=digit(g,mod(n,10.));coat=vec3(.62,.63,.6);
      }
      laid*=1.-scanChips(wear.r,.16+.7*smoothstep(.1,.8,hurt)+.3*foot);
      hue=mix(hue,coat*(.75+.5*face.r)*(1.-.35*run),laid*.9);rough=mix(rough,.62,laid);
      // Cracks run out from where the block was hurt. They open and shed dust as it gets worse.
      float ran=smoothstep(.06,.75,hurt*1.35-.42*large.b+.1);
      vec2 cq=mat2(.8,.6,-.6,.8)*q/5.2+tone*3.;
      vec4 crack=scan(CRACKS,cq);float h=scanColor(CRACKS,cq).a;
      float gap=smoothstep(.02,.4,ran)*(1.-smoothstep(mix(.12,.42,ran)-.07,mix(.12,.42,ran)+.05,h));
      hue*=1.+.35*ran*(1.-gap);hue=mix(hue,hue*.1,gap);bend+=scanBump(crack,U,V)*.9*ran;
      // Pocks and craters show fresh concrete.
      float pock=smoothstep(.12,.32,hit.r+(rubble.r-.5)*.2*step(.02,hit.r));
      hue=mix(hue,raw.rgb*1.05*(1.-.45*smoothstep(.5,1.,hit.r)),pock);bend=mix(bend,bump*1.1,pock);rough=mix(rough,.95,pock);
      bend+=(U*dent.x+V*dent.y)*3.4;
    }else{
      // Broken faces: clean and pale at the rim, dark and dusty inside.
      hue=raw.rgb*mix(1.08,.6,deep)*(.78+.44*tone)*(.75+.5*large.b);rough=.95;bend=bump*1.25;open=mix(1.,.42,deep);
    }
  }else if(type<3.5){
    vec4 metalScan=scanBox(STEEL,vHome/1.6+tone*5.,N,bump),rust=vec4(scanColor(RUST,q/2.+tone).rgb*scan(RUST,q/2.+tone).r*2.,1.);
    float edge=tint==5.?0.:smoothstep(.985,.94,max(W.x,max(W.y,W.z))),lost=0.;
    vec3 bare=scanColor(STEEL,q/1.6).rgb*metalScan.r*2.*vec3(.4,.41,.43);
    rough=.4+(metalScan.g-.5)*.34;metal=1.;hue=bare;bend=bump*.18;
    if(type<2.5){
      vec4 lay=scanBox(PAINT,vHome/1.4+tone*3.,N,bump);
      vec3 coat=tint==1.?vec3(.56,.245,.028):tint==2.?vec3(.05,.062,.075):tint==3.?vec3(.25,.275,.285):tint==4.?vec3(.26,.055,.03):vec3(.33,.34,.325);
      if(tint==5.&&W.z>.35){vec2 g=(vec2(vHome.x*sign(N.z),vHome.y)-vec2(0.,14.6))/vec2(4.6,6.2);coat=mix(coat,vec3(.03,.034,.04),max(digit(g+vec2(.5,0.),0.),digit(g-vec2(.5,0.),1.+step(0.,vWorld.x))));}
      lost=scanChips(wear.r+edge*.16,.02+.5*edge+.4*smoothstep(.2,.9,hurt)+.7*smoothstep(.1,.5,hit.r)+.1*foot);
      float run=smoothstep(.5,.85,scan(WEAR,vec2(q.x/1.9+tone,q.y/9.)).a)*(1.-W.y);
      coat*=(.82+.36*tone)*(.55+.9*lay.r)*(1.-.34*run)*(.86+.28*large.b)*(1.-.4*foot);
      coat=mix(coat,coat*vec3(1.1,.72,.5),.5*run*wear.b);
      // Chips are bright at first and rust in the older ones.
      float old=smoothstep(.42,.6,large.b+.15*edge);
      hue=mix(coat,mix(bare,rust.rgb*.8,old),lost);metal=mix(.0,1.-old,lost);
      rough=mix(.5+(lay.g-.5)*.36+.12*foot,mix(rough,.85,old),lost);bend=mix(bump*.08,bend,lost);
      hue=mix(hue,vec3(.32,.33,.34),wear.g*.5*(1.-lost));
    }else{float eaten=max(smoothstep(.45,.7,wear.b)*.7,lying*(.55+.4*smoothstep(.35,.6,large.b)));hue=mix(hue,rust.rgb*.7,eaten);metal=mix(1.,.2,eaten);}
    hue=mix(hue,vec3(.07,.062,.054)*(.45+1.1*wear.r),.75*mud);hue*=mix(1.,.5+large.r,lying);
    if(tint>99.&&lying>.5){
      // One number for each side that you can come from.
      float side=sign(vHome.x),n=tint-100.;vec2 g=vec2((vHome.x-side*4.6)*side,-vHome.z*side)/vec2(1.9,2.5);
      float laid=max(digit(g+vec2(.52,0.),floor(n/10.)),digit(g-vec2(.52,0.),mod(n,10.)))*(1.-scanChips(wear.r,.16));
      hue=mix(hue,vec3(.5,.49,.45)*(1.-.5*mud),laid*.85);
    }
    metal*=1.-.8*mud;rough=mix(rough,.92,.8*lying);bend*=1.-.6*lying;
    bend+=(U*dent.x+V*dent.y)*2.6;
  }else if(type<4.5){
    // Reinforcement: ribbed, rusty, scraped bright where it tore.
    float rib=.5+.5*sin((vHome.x+vHome.y*1.3+vHome.z)*150.);
    hue=mix(vec3(.1,.05,.03),vec3(.19,.098,.052),wear.b)*(.9+.2*rib);rough=.78;metal=.35;
  }else{
    float on=power*step(hurt,.42+.3*tone)*(1.-step(.02,hurt)*.6*step(.55,fract(sin(floor(beat*14.+tone*40.)*12.98)*4375.5)));
    float lens=.65+.35*scan(STEEL,q).r;
    hue=vec3(.09,.1,.11);rough=.25;metal=0.;
    shine=(type<5.5?vec3(4.6,2.1,.55):vec3(.9,2.5,4.2))*on*lens;
  }
  hue*=1.-.9*smoothstep(.02,.9,hit.g+(wear.b-.5)*.4*step(.02,hit.g));rough=mix(rough,.92,.7*hit.g);metal*=1.-.7*hit.g;
  open*=mix(.55,1.,smoothstep(-.2,1.4,vHome.y));
  diffuseColor.rgb=max(hue,vec3(.002));
`
// From triangles to a geometry. `slot` is the piece's place in the pictures, `tile` its rectangle on the sheet of marks.
// A geometry with room for `most` corners. It is filled again and again, so that no buffer is made in a fight.
const PARTS={position:[Float32Array,3],home:[Float32Array,3],cell:[Float32Array,3],mark:[Float32Array,2],kind:[Uint8Array,4],normal:[Int8Array,4]}
export function room(most){
  const g=new T.BufferGeometry();g.most=most
  // Four bytes for a normal, because graphics cards want steps of four.
  for(const name in PARTS){const [List,n]=PARTS[name];g.setAttribute(name,new T.BufferAttribute(new List(most*n),n,name==='normal').setUsage(T.DynamicDrawUsage))}
  g.setDrawRange(0,0)
  return g
}
export function pour(g,{count:n,position,home,normal,kind,mark,near,far},{size,grid},slot,tile){
  const {attributes:to}=g,cell=to.cell.array,at=to.mark.array,turn=to.normal.array,[a,b,c]=CUBE,[W,H,D]=size
  for(let i=0,o=0;i<n;i++,o+=3){
    cell[o]=((home[o]+W/2)/W*grid[0]+1)/a
    cell[o+1]=(home[o+1]/H*grid[1]+1)/b
    cell[o+2]=((home[o+2]+D/2)/D*grid[2]+1+slot*c)/(c*SLOTS)
    turn[i*4]=normal[o]*127;turn[i*4+1]=normal[o+1]*127;turn[i*4+2]=normal[o+2]*127
    if(mark[i*2+1]<0||!tile){at[i*2]=0;at[i*2+1]=-1}
    else{at[i*2]=(tile.x+mark[i*2]*tile.k)/2048;at[i*2+1]=(tile.y+mark[i*2+1]*tile.k)/2048}
  }
  to.position.array.set(position.subarray(0,n*3));to.home.array.set(home.subarray(0,n*3));to.kind.array.set(kind.subarray(0,n*4))
  for(const name in PARTS){const part=to[name];part.clearUpdateRanges();part.addUpdateRange(0,n*part.itemSize);part.needsUpdate=true}
  g.near=near;g.far=far;g.setDrawRange(...near)
  return g
}
// Shadow maps and pictures from afar get the plain version of the piece. In the lens of the game, its cut edges and bolts are
// smaller than a pixel from there.
const {PI,tan}=Math,LENS=tan(PI/7.2),eye=new T.Vector3(),middle=new T.Vector3()
export const sight={plain:46}                     // metres, where the plain version begins
export function twofold(mesh){
  mesh.onBeforeRender=(r,scene,camera,g)=>{
    if(!g.near)return
    const {center,radius}=g.boundingSphere||(g.computeBoundingSphere(),g.boundingSphere)
    const far=camera.isOrthographicCamera||(eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(middle.copy(center).applyMatrix4(mesh.matrixWorld))-radius)*tan(camera.fov*PI/360)>sight.plain*LENS
    g.setDrawRange(...(far?g.far:g.near))
  }
  return mesh
}
export const toGeometry=(soup,...rest)=>pour(room(soup.count),soup,...rest)
// Write what is left of each block, with a rim, so that the picture can blend at the edges.
export function writeBlocks(texture,slot,{grid},left){
  const [a,b,c]=CUBE,{data}=texture.image,near=(n,most)=>Math.max(0,Math.min(most-1,n-1))
  for(let k=0;k<c;k++)for(let j=0;j<b;j++)for(let i=0;i<a;i++)
    data[i+a*(j+b*(k+c*slot))]=255*left(near(i,grid[0])+grid[0]*(near(j,grid[1])+grid[1]*near(k,grid[2])))
  texture.needsUpdate=true
}
