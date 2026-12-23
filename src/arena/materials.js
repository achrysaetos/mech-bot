// The two materials of the arena: the floor, and everything that stands on it or around it.
// Their paint, wear and light are worked out in world space.
import * as T from 'three'
import {lit} from '../render/lit.js'
import {scans, scansGLSL} from '../render/scans.js'
import {peep, peepGLSL} from '../render/peep.js'
import {scars, scarGLSL} from './cover/scars.js'

const TAU=2*Math.PI,SPAN=176                   // metres that the map of old damage covers
const HAZE=new T.Color(0x101923),NEAR=80,FAR=400,tone=HAZE.toArray().map(n=>n.toFixed(5)).join()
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
// Everything that happened here before: soot (r), scraped lanes (g), oil (b), and in the alpha channel
// the distance to the nearest cover, 2.55 m at most.
function pastMap(solids){
  const n=1536,k=n/SPAN,ctx=sketch(n,n),rand=lcg(90125),at=(r,a)=>[n/2+Math.sin(a)*r*k,n/2+Math.cos(a)*r*k]
  ctx.fillStyle='#000';ctx.fillRect(0,0,n,n);ctx.globalCompositeOperation='lighter';ctx.lineCap='round'
  const blot=(x,y,r,rgb,a)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    for(const [s,m] of [[0,1],[.35,.72],[.7,.22],[1,0]])g.addColorStop(s,'rgba('+rgb+','+a*m+')')
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  for(let i=0;i<54;i++){
    const [x,y]=at(12+64*Math.sqrt(rand()),rand()*TAU),r=(1.4+rand()**2*5.4)*k,a=.35+rand()*.4
    blot(x,y,r,'255,0,0',a);blot(x,y,r*.45,'255,0,0',a*.7)
    for(let j=0;j<r*.5;j++){
      const t=rand()*TAU,l=r*(.6+rand()*.9)
      ctx.strokeStyle='rgba(255,0,0,'+a*.13+')';ctx.lineWidth=1+rand()*4
      ctx.beginPath();ctx.moveTo(x+Math.cos(t)*r*.25,y+Math.sin(t)*r*.25);ctx.lineTo(x+Math.cos(t)*l,y+Math.sin(t)*l);ctx.stroke()
    }
  }
  // Feet, skates and tracks keep to the same rounds between the rows of cover.
  for(let i=0;i<520;i++){
    const lane=[19,42,43,66,67][i%5]+(rand()+rand()-1)*6.5,a=rand()*TAU,l=.08+rand()**2*1.1,x=n/2+(rand()-.5)*34,y=n/2+(rand()-.5)*34
    ctx.strokeStyle='rgba(0,255,0,'+(.05+rand()*.17)+')';ctx.lineWidth=1+rand()**3*9
    ctx.beginPath();ctx.arc(x,y,lane*k,a,a+l);ctx.stroke()
  }
  for(let i=0;i<46;i++){
    const a=rand()*TAU,from=at(12+rand()*30,a),to=at(48+rand()*28,a+(rand()-.5)*1.4),mid=at(40,a+(rand()-.5)),gap=(1.6+rand()*1.6)*k,side=a+Math.PI/2
    ctx.lineWidth=.7*k;ctx.strokeStyle='rgba('+(i%2?'120,150,0,':'0,255,0,')+(.09+rand()*.13)+')'
    for(const s of [-1,1]){
      const u=Math.sin(side)*gap*s,v=Math.cos(side)*gap*s
      ctx.beginPath();ctx.moveTo(from[0]+u,from[1]+v);ctx.quadraticCurveTo(mid[0]+u,mid[1]+v,to[0]+u,to[1]+v);ctx.stroke()
    }
  }
  for(let i=0;i<30;i++){
    const s=solids[i%solids.length],[x,y]=i%3?at(14+62*Math.sqrt(rand()),rand()*TAU):[n/2+(s.at[0]+(rand()-.5)*16)*k,n/2+(s.at[1]+(rand()-.5)*16)*k]
    for(let j=0;j<7;j++)blot(x+(rand()-.5)*2.6*k,y+(rand()-.5)*2.6*k,(.35+rand()**2*1.7)*k,'0,0,255',.8)
  }
  const px=new Uint8Array(ctx.getImageData(0,0,n,n).data.buffer)
  for(const s of solids){
    const [w,,d]=s.size||[0,0,0],c=Math.cos(s.yaw||0),e=Math.sin(s.yaw||0),r=s.r||0,reach=Math.ceil((Math.hypot(w,d)/2+r+2.6)*k)
    const cx=Math.round(n/2+s.at[0]*k),cy=Math.round(n/2+s.at[1]*k)
    for(let j=cy-reach;j<cy+reach;j++)for(let i=cx-reach;i<cx+reach;i++){
      const x=(i+.5-n/2)/k-s.at[0],z=(j+.5-n/2)/k-s.at[1],u=Math.abs(x*c-z*e)-w/2,v=Math.abs(x*e+z*c)-d/2
      const gap=Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0)-r,o=(j*n+i)*4+3
      px[o]=Math.min(px[o],Math.max(0,gap*100))
    }
  }
  const t=new T.DataTexture(px,n,n)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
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
uniform float ring,heat,alarm,time;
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
// The marks of the first Crucible, in its own metres. A place with other marks hands its own function over:
// vec4 marks(vec2 p,float near): colour, and how much of the ground it hides. near is a noise from 0 to 1.
const oldMarks=marking+`
uniform float edge;
const vec3 CHALK=vec3(.36,.36,.33),OCHRE=vec3(.42,.17,.03),COAL=vec3(.012,.013,.015);
vec2 fold(vec2 p,float bearing,float count,float turn,out float k,out mat2 axes){
  float s=6.2831853/count;
  k=floor(bearing/s-turn+.5);
  float b=(k+turn)*s;
  axes=mat2(cos(b),sin(b),-sin(b),cos(b));
  return axes*p;
}
vec4 marks(vec2 p,float gap,float ragged){
  vec2 dx=dFdx(p),dy=dFdy(p);
  float r=length(p);
  vec2 er=p/max(r,.001),et=vec2(er.y,-er.x);
  #define FOOT(a) max(abs(dot(dx,a))+abs(dot(dy,a)),.0004)
  float fr=FOOT(er),ft=FOOT(et);
  // Every mark is a line in polar coordinates, or in the frame of its own sixth of the floor.
  float bearing=atan(p.x,p.y),k,j,m;mat2 ax,bx,cx;
  vec2 a=fold(p,bearing,6.,0.,k,ax),b=fold(p,bearing,6.,.5,j,bx),c=fold(p,bearing,12.,.5,m,cx);
  float fu=FOOT(vec2(ax[0][0],ax[1][0])),fv=FOOT(vec2(ax[0][1],ax[1][1])),gu=FOOT(vec2(bx[0][0],bx[1][0])),gv=FOOT(vec2(bx[0][1],bx[1][1]));
  float chalk=0.,ochre=0.,coal=0.;
  chalk=max(chalk,line(r-20.,.2,fr));
  chalk=max(chalk,line(r-21.,.12,fr)*dash(bearing*21.,1.3195,.5,ft));
  ochre=max(ochre,line(r-39.4,.16,fr)*step(8.4,abs(a.x)));
  chalk=max(chalk,line(r-40.,.06,fr)*step(8.4,abs(a.x)));
  chalk=max(chalk,line(r-60.,.13,fr));
  chalk=max(chalk,line(r-60.75,.4,fr)*dash(bearing*60.,2.0944,.06,ft));
  chalk=max(chalk,line(r-61.4,1.1,fr)*dash(bearing*60.,10.472,.022,ft));
  ochre=max(ochre,line(r-76.8,.09,fr));
  // Lanes to the gates, start pads and the box around each piece of cover.
  chalk=max(chalk,line(abs(a.x)-8.2,.1,fu)*line(a.y-48.5,14.5,fv)*dash(a.y,4.,.7,fv));
  ochre=max(ochre,line(abs(a.x)-7.7,.17,fu)*line(abs(a.y-48.5)-13.4,1.1,fv));
  ochre=max(ochre,line(abs(a.x)-6.7,1.1,fu)*line(abs(a.y-48.5)-14.4,.17,fv));
  ochre=max(ochre,line(b.x,.16,gu)*line(b.y-33.,11.,gv)*dash(b.y,3.,.6,gv));
  ochre=max(ochre,line(b.x,1.6,gu)*line(b.y-22.,.2,gv));
  float pad=length(c-vec2(0.,64.)),fp=max(fr,ft);
  chalk=max(chalk,line(pad-4.3,.07,fp));
  chalk=max(chalk,line(pad-3.8,.2,fp)*step(abs(abs(c.x)-abs(c.y-64.)),1.6));
  ochre=max(ochre,line(gap-1.25,.1,fp)*step(.12,gap)*step(gap,2.4));
  // Sector numbers read upright from the stands behind them. The labels of the 20, 40 and 60 m rings lie elsewhere.
  bool sector=abs(a.x)<8.,first=b.y<27.;
  chalk=max(chalk,glyph(sector?(vec2(a.x,48.-a.y)+(ragged-.5)*.22)/15.+.5:vec2(c.x,57.4-c.y)/3.6+.5,sector?mod(k+6.,6.):11.,sector?max(fu,fv)/15.:fp/3.6)*(sector?1.:step(.5,mod(m+.5,2.))));
  chalk=max(chalk,glyph(vec2(b.x+3.4,(first?17.2:37.)-b.y)/3.6+.5,first?9.:10.,max(gu,gv)/3.6));
  // Hazard bands at the edge of the arena and around the reactor.
  float band=line(r-edge,.95,fr),moat=line(r-9.,.7,fr);
  float slash=dash(bearing*edge+(r-edge),6.2831853*edge/200.,.5,fr+ft),slash2=dash(bearing*9.+(r-9.),2.3562,.5,fr+ft);
  ochre=max(ochre,band*slash+moat*slash2);coal=max(coal,band*(1.-slash)+moat*(1.-slash2));
  chalk=max(chalk,line(abs(r-edge)-1.12,.07,fr));
  return vec4((CHALK*chalk+OCHRE*ochre+COAL*coal)/max(chalk+ochre+coal,.001),min(chalk+ochre+coal,1.));
}
`
// Steps along the mirrored ray until it passes behind a solid, then takes the colour from the last picture.
const mirror=`
uniform sampler2D mirrored;uniform mat4 wasView;
vec2 seenAt(vec3 v){return .5+.5*v.xy/(-v.z*lens);}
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
  for(int k=0;k<3;k++){
    vec2 q=p*(1.6+.7*float(k))+vec2(17.3,5.1)*float(k),id=floor(q),f=fract(q)-.5;
    vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9)))+float(k))*43758.5453);
    float age=fract(clock*(1.1+h.z*.6)+h.x*7.);vec2 d=f-(h.xy-.5)*.5;
    float l=length(d),w=l-age*.42;
    sum+=d/max(l,.01)*sin(w*58.)*exp(-w*w*620.)*(1.-age)*step(h.z,raining*1.1);
  }
  return sum;
}
`
const floorGround=`
  vec2 p=spot,dx=dFdx(p),dy=dFdy(p);
  float broad=max(length(dx),length(dy)),r=length(p);
  vec4 past1=texture2D(past,p/span+.5);
  vec4 stain=texture(scanMap,vec3(p/23.,WEAR)),fine=texture(scanMap,vec3(p.yx/5.7+.31,WEAR));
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
    // What lies deeper is seen further along the line of sight, so a hole has a near wall that hides its floor.
    vec2 past3=p-eyeAt.xz,e1=p;past3*=min(1./max(eyeAt.y,.5),2.6/max(length(past3),.01))*.5*(1.-plate);
    for(int i=0;i<4;i++){e1=p+past3*smoothstep(.1,.75,hit.r);hit=scar(e1);}
    vec4 raw=textureGrad(scanMap,vec3(e1/1.9,RUBBLE),dx/1.9,dy/1.9),lump=textureGrad(scanTint,vec3(e1/1.9,RUBBLE),dx/1.9,dy/1.9);
    float deep=hit.r+((lump.a-.5)*.42+(fine.r-.5)*.16)*smoothstep(.02,.14,hit.r);
    pit=smoothstep(.17,.17+max(.045,broad*.5),deep)*(1.-plate);
    float lip1=smoothstep(.07,.16,deep)*(1.-pit)*(1.-plate);
    // The low sun leaves the wall on its own side in the dark.
    vec2 sun=keyDir.xz/max(length(keyDir.xz),.01);float climb=2.*keyDir.y/max(length(keyDir.xz),.01),dark=0.;
    if(pit>0.)for(int i=1;i<4;i++){float t=.16*float(i*i);dark=max(dark,hit.r-scar(e1+sun*t).r-t*climb*.8);}
    dark=smoothstep(.02,.22,dark);
    ground=mix(ground,ground*1.5+.035,lip1*(.4+.6*near.r));
    ground=mix(ground,lump.rgb*vec3(.62,.59,.55)*mix(.22,1.2,smoothstep(.15,.7,lump.a))*(1.-.7*smoothstep(.3,.85,hit.r)),pit);
    ground*=1.-.8*dark*pit;
    ground=mix(ground,vec3(.17,.165,.16)*near.r*2.,plate*smoothstep(.2,.5,hit.r)*.7);
    ground+=vec3(.09,.088,.085)*hit.a*(.4+near.r);
    float lies=clamp(hit.b*(.35+1.1*fine.b)*(1.-.75*wetness),0.,.85);
    ground=mix(ground,vec3(.215,.205,.19)*(.7+.6*raw.r),lies);
    float burnt1=clamp(hit.g*(.55+.5*fine.b+.35*near.r),0.,.93);
    ground=mix(ground,ground*.12+.003,burnt1);
    roughs=mix(roughs,.94,max(max(pit,lies),burnt1));metals*=1.-max(max(pit,lies),burnt1);
    vec2 fall=scarBump(e1).xz;
    slope=mix(slope,(.5-raw.ba)*5.+fall*1.5,pit)+fall*(plate>.5?1.4:lip1*1.2)*(1.-pit);
  }
  // Water gathers in the low places first: worn hollows, and along the joints.
  // The shape of a puddle comes from a blurred picture. The sharp one has steps that show along the edge.
  float hollow=.8*texture(scanMap,vec3(p/23.,WEAR),2.5).b+.05*(1.-hue.a)+.15*texture(scanMap,vec3(p.yx/5.7+.31,WEAR),2.).b-.06*lip+.3*pit+WATER,pool1=0.,damp=0.;
  if(wetness>0.){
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
// u: ring, heat, alarm, time, grit, past, and what the marks need. unit is how many metres one unit of the marks is.
export function floorMaterial(u,{marks=oldMarks,call='marks(p/unit,past1.a*2.55,fine.b)',plate='step(r,23.*unit)',water='0.'}={}){
  const m=new T.MeshStandardMaterial({roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u,scans,scars)
    s.vertexShader='varying vec2 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=(modelMatrix*vec4(position,1.)).xz;')
    s.fragmentShader=shared+'uniform sampler2D past;uniform float span,unit;varying vec2 spot;\n#define LIT_WET\n#define LIT_MIRROR vec4 seen=vec4(0.);if(material.roughness<.42)seen=mirrorAt(spotAt,bounce,0.);seen.a*=1.-smoothstep(.2,.42,material.roughness);radiance=mix(radiance,seen.rgb,seen.a);\n'+scansGLSL+scarGLSL+marks+mirror+rain+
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
  float layer=concrete>.5?WALL:metalled>.5?(coat.y>.5?CAST:STEEL):PAINT;
  vec3 bump;
  vec4 near=scanBox(layer,q/(concrete>.5?4.:metalled>.5?1.6:1.4),side,bump);
  // Upright faces keep v along y, so streaks run down.
  vec3 wide=abs(side);vec2 flat1=wide.y>.7?q.xz:wide.x>wide.z?q.zy:q.xy;
  vec4 worn=texture(scanMap,vec3(flat1/3.1,WEAR)),far1=texture(scanMap,vec3(flat1/13.+.37,WEAR));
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
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1});m.userData.peep=true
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
export {TAU,HAZE,NEAR,FAR,tone,lcg,sketch,gritMap,pastMap,stencilMap,shared,marking,oldMarks}
