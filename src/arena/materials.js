// The two materials of the arena: the floor, and everything that stands on it or around it.
// Their paint, wear and light are worked out in world space.
import * as T from 'three'
import {lit} from '../render/lit.js'
import {scans, scansGLSL} from '../render/scans.js'
import {peep, peepGLSL} from '../render/peep.js'
import {scars, scarGLSL} from './cover/scars.js'

const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
const sketch=(w,h)=>{
  const el=document.createElement('canvas');el.width=w;el.height=h
  return el.getContext('2d',{willReadFrequently:true})
}

// ---- textures ----
// Tiling noise: two smooth clouds (r, a), fine grain (g) and scratches (b).
function gritMap(){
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
    const a=(rand()<.7?.35:1.9)+(rand()-.5)*.5,l=10+rand()**3*170,v=40+rand()*150,c=Math.cos(a),s=Math.sin(a),flat=Math.abs(c)>Math.abs(s)
    for(let j=0;j<l;j++){
      const f=v*Math.min(1,j/6,(l-j)/6),t=flat?y%1:x%1
      nick(x|0,y|0,f*(1-t));flat?nick(x|0,(y|0)+1,f*t):nick((x|0)+1,y|0,f*t);x+=c;y+=s
    }
  }
  const t=new T.DataTexture(px,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}
// Stencils, blurred on purpose: the shaders cut them at half height, which keeps the edge sharp at any size.
const STENCILS=['01','02','03','04','05','06','A','B','C','20','40','60','07','08','09'],CELL=512
function stencilMap(){
  const ctx=sketch(CELL*4,CELL*4),flat=sketch(CELL*4,CELL*4)
  flat.fillStyle='#000';flat.fillRect(0,0,CELL*4,CELL*4);flat.textAlign='center'
  STENCILS.forEach((text,i)=>{
    flat.save();flat.translate(i%4*CELL,Math.floor(i/4)*CELL)
    const letter=text.length===1,size=letter?470:390,base=letter?420:360
    flat.font='900 '+size+'px Arial';flat.fillStyle='#fff'
    const wide=letter?0:flat.measureText('0').width+6;[...text].forEach((c,j)=>{
      const x=256+(j-(text.length-1)/2)*wide
      flat.fillStyle='#fff';flat.fillText(c,x,base)
      if(c!=='1'){flat.fillStyle='#000';flat.fillRect(x-9,0,18,430)}
    })
    flat.fillStyle='#fff'
    if(!letter){
      flat.fillRect(36,404,440,14)
      flat.font='bold 52px Arial';flat.fillText(i<6?'S E C T O R':'M E T R E S',256,474)
    }
    flat.restore()
  })
  ctx.filter='blur(4px)';ctx.drawImage(flat.canvas,0,0)
  const t=new T.CanvasTexture(ctx.canvas);t.anisotropy=8
  return t
}
// ---- shaders ----
const shared=`
uniform sampler2D grit;
uniform float ring,heat,alarm,furnace,time;
`
// Line and dash coverage, averaged over the footprint f of a pixel. Thin paint fades instead of shimmering.
const marking=`
uniform sampler2D stencil;
float line(float d,float w,float f){return clamp((min(d+f*.5,w)-max(d-f*.5,-w))/f,0.,1.);}
float dash(float x,float period,float duty,float f){
  return mix(line(mod(x+.5*period,period)-.5*period,period*duty*.5,f),duty,smoothstep(.4,.9,f/period));
}
float glyph(vec2 p,float n,float f){
  vec2 c=clamp(p,.004,.996);n=floor(n+.5);
  float v=texture2D(stencil,vec2(mod(n,4.)+c.x,3.-floor(n/4.)+c.y)*.25).r;
  return clamp((v-.5)/clamp(f*50.,.02,1.)+.5,0.,1.)*step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5);
}
`
// ---- floor ----
// A place hands over its own marks: vec4 marks(vec2 p,...) gives a colour, and how much of the ground it hides.
// Steps along the mirrored ray until it passes behind a solid, then takes the colour from the last picture.
export const mirror=`
uniform sampler2D mirrored;uniform mat4 wasView;
vec2 seenAt(vec3 v){return .5+.5*(v.xy/(-v.z*lens)-aside);}
vec4 mirrorAt(vec3 at,vec3 d,float blur){
  vec3 v=(viewMatrix*vec4(at,1.)).xyz,u=(viewMatrix*vec4(d,0.)).xyz;
  float t=.5+.5*dither(gl_FragCoord.xy+turnBy),before=0.;
  for(int i=0;i<18;i++){
    vec3 q=v+u*t;
    if(q.z>-.2)break;
    vec2 st=seenAt(q);
    if(st.x<0.||st.x>1.||st.y<0.||st.y>1.)break;
    float behind=-q.z-solidDepth(st);
    if(behind>0.&&behind<1.2+(t-before)*1.6){
      float a=before,b=t;
      for(int k=0;k<5;k++){float m=(a+b)*.5;q=v+u*m;st=seenAt(q);if(-q.z>solidDepth(st))b=m;else a=m;}
      vec4 c=wasView*vec4(at+d*b,1.);vec2 was=c.xy/c.w*.5+.5,e=min(was,1.-was);
      if(c.w<=0.)break;
      float edge=clamp(min(e.x,e.y)*9.,0.,1.);
      return vec4(min(textureLod(mirrored,was,blur).rgb,vec3(24.)),edge);
    }
    before=t;t*=1.42;t+=.35;
  }
  return vec4(0.);
}
`
// Drops that hit standing water. Each cell has a drop of its own that lands again and again.
const rain=`
vec2 drops(vec2 p){
  vec2 sum=vec2(0.);
  for(int k=0;k<2;k++){
    vec2 q=p*(1.9+.9*float(k))+vec2(17.3,5.1)*float(k),id=floor(q),f=fract(q)-.5;
    vec3 h=fract(id.xyx*vec3(.1031,.1030,.0973)+float(k)*.37);h+=dot(h,h.yzx+33.33);h=fract((h.xxy+h.yzz)*h.zyx);
    float age=fract(clock*(1.1+h.z*.6)+h.x*7.);vec2 d=f-(h.xy-.5)*.5;
    float l=length(d),w=l-age*.42;
    sum+=d/max(l,.01)*sin(w*58.)*exp(-w*w*620.)*(1.-age)*step(h.z,raining*1.1);
  }
  return sum;
}
`
const floorGround=`
  vec2 p=spot,dx=dFdx(p)*finer,dy=dFdy(p)*finer;
  float broad=max(length(dx),length(dy)),r=length(p);
  vec4 past1=texture2D(past,p/span+.5);
  vec4 stain=scan(WEAR,p/23.),fine=scan(WEAR,p.yx/5.7+.31);
  // Concrete is cast in bays of 6 m, steel lies in plates of 3 m. Each one is turned another way and has its own past.
  float plate=PLATE,bayed=plate>.5?4.5:6.;
  vec2 cell=floor(p/bayed),inside=abs(p/bayed-cell-.5)*bayed;
  vec3 dice=fract(sin(vec3(dot(cell,vec2(12.71,31.17)),dot(cell,vec2(26.95,18.33)),dot(cell,vec2(41.92,37.19)))+plate)*4375.85453);
  int turn=int(dice.x*4.);
  mat2 spin=turn==0?mat2(1.,0.,0.,1.):turn==1?mat2(0.,1.,-1.,0.):turn==2?mat2(-1.,0.,0.,-1.):mat2(0.,-1.,1.,0.);
  float layer=plate>.5?(dice.y<.42?TREAD:STEEL):(dice.y<.3?CRACKS:CONCRETE),metres=plate>.5?(dice.y<.42?1.5:1.6):(dice.y<.3?6.:4.);
  vec3 at=vec3(spin*p/metres+dice.yz*7.,layer);
  vec4 near=textureGrad(scanMap,at,spin*dx/metres,spin*dy/metres),hue=textureGrad(scanTint,at,spin*dx/metres,spin*dy/metres);
  float joint=bayed*.5-max(inside.x,inside.y)+(fine.b-.5)*.03,gap=clamp(1.-joint/max(.022,broad),0.,1.)*min(1.,.05/broad),lip=clamp(1.-joint/max(.14,broad),0.,1.)*min(1.,.3/broad);
  float grime=clamp(.5+(stain.b-.5)*1.5+(fine.b-.5)*.7,0.,1.);
  float soot=clamp(past1.r*1.3*(.6+.8*fine.b),0.,1.),scrape=past1.g*(.4+fine.g*2.),oil=smoothstep(.35,.9,past1.b+(fine.b-.5)*.7);
  vec3 ground=hue.rgb*near.r*2.*mix(.5,.74,dice.z);
  ground*=mix(vec3(.5,.46,.42),vec3(.98,.96,.94),1.-grime*.85);
  // Rust creeps out of the joints between the plates, and dark water out of those in the concrete.
  float creep=lip*smoothstep(.5,.85,fine.b*.7+stain.b*.6);
  ground=mix(ground,plate>.5?vec3(.06,.03,.016)*near.r*2.:ground*vec3(.42,.4,.38),creep*.8);
  float roughs=plate>.5?.4+(near.g-.5)*.36+creep*.4:.82+(near.g-.5)*.28;
  float metals=plate*(1.-creep);
  // Paint, worn off where feet and skates have been.
  vec4 mark=MARKS;
  float kept=mark.a*(1.-scanChips(fine.r,.26+.5*past1.g+.4*lip+.35*smoothstep(.5,.8,stain.b)))*(.72+.28*near.r*2.);
  ground=mix(ground,mark.rgb*(.62+.38*near.r*2.)*mix(1.,.6,grime),kept);
  roughs=mix(roughs,.62,kept);metals*=1.-kept;
  ground=mix(ground,ground*.13+.004,soot);roughs=mix(roughs,.93,soot);metals*=1.-soot*.8;
  ground+=vec3(.05,.049,.047)*clamp(scrape,0.,1.)*(plate>.5?1.6:.7);
  ground=mix(ground,vec3(.009,.0085,.008),oil*.85);roughs=mix(roughs,.3,oil);metals*=1.-oil;
  ground*=1.-gap*.9;roughs=mix(roughs,1.,gap);
  vec2 slope=(.5-near.ba)*2.*(plate>.5?(dice.y<.42?1.:.2):.55)*spin*(1.-.7*oil);
  slope+=(dice.yz-.5)*.012;
  // What this fight has done to it: holes with broken concrete in them, dents in steel, scrapes, dust and soot.
  float pit=0.;
  vec4 hit=scar(p);
  if(max(max(hit.r,hit.g),max(hit.b,hit.a))>.004){
    float grain=near.r,lip1=0.;vec2 fall=vec2(0.);
    // Only a few places are broken open, and only those are worth a closer look.
    if(hit.r>.04){
      vec2 e1=p;bool close=broad<.13;
      if(plate<.5&&close){
        // What lies deeper is seen further along the line of sight, so a hole has a near wall that hides its floor.
        vec2 past3=p-eyeAt.xz;past3*=min(1./max(eyeAt.y,.5),2.6/max(length(past3),.01))*.5;
        for(int i=0;i<4;i++){e1=p+past3*smoothstep(.1,.75,hit.r);hit=scar(e1);}
      }
      vec4 raw=textureGrad(scanMap,vec3(e1/1.9,RUBBLE),dx/1.9,dy/1.9),lump=textureGrad(scanTint,vec3(e1/1.9,RUBBLE),dx/1.9,dy/1.9);
      float deep=hit.r+((lump.a-.5)*.42+(fine.r-.5)*.16)*smoothstep(.02,.14,hit.r);
      pit=smoothstep(.17,.17+max(.045,broad*.5),deep)*(1.-plate);
      lip1=smoothstep(.07,.16,deep)*(1.-pit)*(1.-plate);
      // The low sun leaves the wall on its own side in the dark.
      vec2 sun=keyDir.xz/max(length(keyDir.xz),.01);float climb=2.*keyDir.y/max(length(keyDir.xz),.01),dark=0.;
      if(pit>0.&&close)for(int i=1;i<4;i++){float t=.16*float(i*i);dark=max(dark,hit.r-scar(e1+sun*t).r-t*climb*.8);}
      dark=smoothstep(.02,.22,dark);
      ground=mix(ground,ground*1.5+.035,lip1*(.4+.6*near.r));
      ground=mix(ground,lump.rgb*vec3(.62,.59,.55)*mix(.22,1.2,smoothstep(.15,.7,lump.a))*(1.-.7*smoothstep(.3,.85,hit.r)),pit);
      ground*=1.-.8*dark*pit;
      ground=mix(ground,vec3(.17,.165,.16)*near.r*2.,plate*smoothstep(.2,.5,hit.r)*.7);
      grain=mix(near.r,raw.r,pit);fall=scarBump(e1).xz;
      slope=mix(slope,(.5-raw.ba)*5.+fall*1.5,pit);
    }
    ground+=vec3(.09,.088,.085)*hit.a*(.4+near.r);
    float lies=clamp(hit.b*(.35+1.1*fine.b)*(1.-.75*wetness),0.,.85);
    ground=mix(ground,vec3(.215,.205,.19)*(.7+.6*grain),lies);
    float burnt1=clamp(hit.g*(.55+.5*fine.b+.35*near.r),0.,.93);
    ground=mix(ground,ground*.12+.003,burnt1);
    roughs=mix(roughs,.94,max(max(pit,lies),burnt1));metals*=1.-max(max(pit,lies),burnt1);
    slope+=fall*(plate>.5?1.4:lip1*1.2)*(1.-pit);
  }
  // Water gathers in the low places first: worn hollows, and along the joints.
  // The shape of a puddle comes from a blurred picture. The sharp one has steps that show along the edge.
  float pool1=0.,damp=0.;
  if(wetness>0.){
    float hollow=.8*texture(scanMap,vec3(p/23.,WEAR),2.5).b+.05*(1.-hue.a)+.15*texture(scanMap,vec3(p.yx/5.7+.31,WEAR),2.).b-.06*lip+.3*pit+WATER;
    float rise=hollow-mix(.98,.5,wetness*wetness);
    pool1=smoothstep(0.,.045,rise+(near.r-.5)*.02);damp=smoothstep(-.24,.01,rise);
    ground*=mix(1.,plate>.5?.75:mix(.5,.3,damp),wetness*.95);
    roughs=mix(roughs,plate>.5?.33:mix(.4,.16,damp)+(near.g-.5)*.2,wetness*.9);slope*=1.-.6*damp*wetness;
    ground=mix(ground,ground*.55+vec3(.004,.0042,.004),pool1);
    roughs=mix(roughs,.045,pool1);metals*=1.-pool1;slope*=1.-pool1*.97;
    if(raining>0.&&broad<.25)slope+=drops(p)*(.12+.88*pool1)*.2*(1.-smoothstep(.06,.25,broad))*smoothstep(0.,.3,raining);
  }
  diffuseColor.rgb=max(ground,vec3(.002));
`
const floorGlow=`
  // The light of the closed reactor in the middle. Bare steel scatters little of it, and water nothing.
  if(furnace>0.&&r<44.){
    float flow=texture2D(grit,p/9.+vec2(time*.02,-time*.03)).r;
    totalEmissiveRadiance+=furnace*diffuseColor.rgb*(1.-pool1)*(1.-.88*metalnessFactor)*FURNACE*smoothstep(44.,12.,r)*smoothstep(4.,12.,r)/(1.+r*r*.007)*(.65+.7*flow)*(.93+.07*sin(time*2.1));
  }
  // What the closing ring has passed over keeps glowing along its joints and cracks.
  if(heat>0.){
    float past2=r-ring,burnt=smoothstep(-.3,1.8,past2)*heat;
    float flow=texture2D(grit,p/7.+vec2(time*.011,-time*.017)).r,crack=smoothstep(.25,.05,near.r)+gap*1.2;
    float ember=.12+.88*exp(-max(0.,past2)/16.);
    totalEmissiveRadiance+=burnt*ember*(vec3(.16,.014,.002)*(.3+flow)+vec3(7.,1.1,.09)*flow*flow*crack);
    float lick=.45+1.1*texture2D(grit,p/4.5+vec2(-time*.09,time*.13)).r,line1=clamp(1.-abs(past2)/max(.35,broad),0.,1.)*min(1.,.7/broad);
    totalEmissiveRadiance+=heat*(line1*vec3(16.,5.,.7)+(exp(-abs(past2)*.9)*vec3(5.,1.1,.12)+exp(-max(0.,-past2)/9.)*step(past2,0.)*vec3(1.1,.26,.035))*lick*diffuseColor.rgb*6.);
  }
`
// u: ring, heat, alarm, furnace (the light of the closed reactor), time, grit, past, and what the marks need.
export function floorMaterial(u,{marks,call,plate,water='0.'}){
  const m=new T.MeshStandardMaterial({roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u,scans,scars)
    s.vertexShader='varying vec2 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=(modelMatrix*vec4(position,1.)).xz;')
    // Water mirrors little from above, so there only what stands in puddles is worth following.
    s.fragmentShader=shared+'#define FURNACE vec3(9.,2.6,.35)\nuniform sampler2D past;uniform float span;varying vec2 spot;\n#define LIT_WET\n#define LIT_MIRROR float dull=mix(.36,.15,smoothstep(.35,.7,normalize(eyeAt-spotAt).y));vec4 seen=vec4(0.);if(material.roughness<dull)seen=mirrorAt(spotAt,bounce,0.);seen.a*=1.-smoothstep(dull*.5,dull,material.roughness);radiance=mix(radiance,seen.rgb,seen.a);\n'+scansGLSL+scarGLSL+marks+mirror+rain+
      s.fragmentShader.replace('#include <color_fragment>',floorGround.replace('MARKS',call).replace('PLATE',plate).replace('WATER',water))
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughs,.04,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(metals,0.,1.);')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));')
      .replace('#include <emissivemap_fragment>',floorGlow)
  }
  return lit(m)
}

// ---- everything that stands on the floor or around it ----
// Vertex colour, and in finish: metal, roughness, glow, and how much of the paint is chipped. A roughness of .85 or
// more without metal is concrete. Weather and wear are worked out from the shape and the place of the piece.
const steelGround=`
  vec3 side=normalize(face),q=local;
  float metalled=step(.5,coat.x),concrete=(1.-metalled)*step(.845,coat.y),painted=(1.-metalled)*(1.-concrete);
  // Slabs that lie flat were poured or rolled, not cast between boards.
  float layer=concrete>.5?(world1.y>.8?(coat.y>.93?ASPHALT:CONCRETE):WALL):metalled>.5?(coat.y>.5?CAST:STEEL):PAINT;
  vec3 bump;
  vec4 near=scanBox(layer,q/(concrete>.5?4.:metalled>.5?1.6:1.4),side,bump);
  // Upright faces keep v along y, so streaks run down.
  vec3 wide=abs(side);vec2 flat1=wide.y>.7?q.xz:wide.x>wide.z?q.zy:q.xy;
  vec4 worn=scan(WEAR,flat1/3.1),far1=scan(WEAR,flat1/13.+.37);
  float up=clamp(world1.y,0.,1.),upright=1.-smoothstep(.4,.75,abs(world1.y));
  float foot=exp(-max(spot.y,0.)/2.2),run=smoothstep(.5,.85,worn.a*.6+far1.a*.55)*upright;
  float grime=clamp((worn.b-.45)*.9+(far1.b-.45)*1.1+.35*foot+.16*up,0.,1.);
  float chip=scanChips(worn.r,painted*(.015+.16*coat.w+.05*foot+.05*smoothstep(.6,.9,far1.b)));
  float rust=max(chip*smoothstep(.35,.6,far1.b+worn.b*.3),metalled*coat.w*smoothstep(.55,.8,worn.b*.6+far1.b*.6));
  vec3 base=diffuseColor.rgb;
  base*=mix(1.,near.r*2.,concrete>.5?.9:metalled>.5?.8:.35)*mix(.88,1.08,far1.r*.3+.7*worn.b);
  base=mix(base,vec3(.2,.19,.18)*near.r*2.,chip);
  base=mix(base,vec3(.115,.047,.02)*(.5+near.r),rust*.85);
  base=mix(base,base*vec3(.4,.36,.32),grime*(concrete>.5?.75:.6));
  base=mix(base,base*(painted+metalled>.5?vec3(.46,.34,.25):vec3(.42,.4,.38)),run*.7);
  // Dust settles on what faces up, unless it rains.
  base=mix(base,vec3(.13,.108,.085),smoothstep(.6,1.,up)*.3*(1.-wetness)*(1.-chip));
  float roughs=mix(coat.y,.5,chip*(1.-rust))+(near.g-.5)*.32+rust*.35+grime*.16-run*.05;
  float metals=mix(coat.x,.9,chip)*(1.-rust)*(1.-grime*.5);
  diffuseColor.rgb=max(base,vec3(.002));
`
export function steelMaterial(u){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1});m.userData.peeps=true
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u,scans,peep)
    s.vertexShader='attribute vec4 finish;attribute vec3 glow;varying mat3 turned;varying vec4 coat;varying vec3 shine,spot,local,face,world1;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 stands=modelMatrix;
      #ifdef USE_INSTANCING
        stands=stands*instanceMatrix;
      #endif
      vec3 grown=vec3(length(stands[0].xyz),length(stands[1].xyz),length(stands[2].xyz));
      turned=mat3(viewMatrix)*mat3(stands[0].xyz/grown.x,stands[1].xyz/grown.y,stands[2].xyz/grown.z);
      coat=finish;shine=glow*finish.z*8.;face=normal/grown;world1=normalize(mat3(stands)*(normal/(grown*grown)));
      local=position*grown+fract(stands[3].xzx*vec3(.0713,.0437,.0291))*vec3(11.,0.,11.);
      spot=(stands*vec4(position,1.)).xyz;`)
    s.fragmentShader=shared+'varying mat3 turned;varying vec4 coat;varying vec3 shine,spot,local,face,world1;\n#define PEEP_TURN turnBy\n'+peepGLSL+scansGLSL+s.fragmentShader.replace('#include <color_fragment>','peepAt(spot);\n#include <color_fragment>\n'+steelGround)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughs,.16,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(metals,0.,1.);')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+turned*(normalize(side+bump*(concrete>.5?.7:metalled>.5?.3:.12))-side));')
      .replace('#include <emissivemap_fragment>',`
        // Warm lamps turn red with the alarm. The core of the reactor flickers.
        float warm=step(shine.b*1.5,shine.r),core=step(shine.g*4.5,shine.r);
        vec3 burn=mix(shine,vec3(shine.r*1.15,shine.g*.06,shine.b*.1),alarm*warm*(1.-core));
        burn*=mix(1.,.35+1.5*texture2D(grit,flat1*.11+vec2(time*.013,time*.031)).r,core);
        totalEmissiveRadiance=burn*(1.-.5*grime);
        float past1=length(spot.xz)-ring;
        totalEmissiveRadiance+=heat*exp(-abs(past1)/4.5)*exp(-max(0.,spot.y)/8.)*vec3(2.4,.55,.07)*diffuseColor.rgb;`)
  }
  return lit(m)
}
export {lcg,sketch,gritMap,stencilMap,shared,marking}
