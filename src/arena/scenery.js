// The Crucible: a round proving arena sunk into the same hangar complex as the drive hall, at night.
// The floor is one surface with its slabs, paint and damage worked out in world space, so it stays sharp
// next to the camera and calm at the far edge. All steelwork comes from cover.js.
import * as T from 'three'
import {cast, EDGE, HEAD, ROWS, SCREEN, SLOT, TILT} from './cover.js'
import {peep, peepGLSL} from '../render/peep.js'

const TAU=2*Math.PI,SPAN=176                   // metres that the map of old damage covers
const HAZE=new T.Color(0x101923),NEAR=80,FAR=400,tone=HAZE.toArray().map(n=>n.toFixed(5)).join()
const GATES=[0,12,24],nearGate=i=>GATES.some(g=>Math.min((i-g+36)%36,(g-i+36)%36)<2)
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
// Four kinds of 4 m floor slab: tone, roughness and the slope of the surface.
function slabMap(){
  const n=768,e=1024,kinds=4,px=new Uint8Array(n*n*4*kinds),rand=lcg(173)
  for(let kind=0;kind<kinds;kind++){
    // Height, and tone with roughness in the green channel. Drawn on a grid of 1024.
    const h=sketch(n,n),c=sketch(n,n)
    h.scale(n/e,n/e);c.scale(n/e,n/e)
    const both=(draw,high,tone)=>{for(const [ctx,style] of [[h,high],[c,tone]]){ctx.fillStyle=ctx.strokeStyle=style;draw(ctx)}}
    const frame=(x,y,w,l,wide)=>ctx=>{ctx.lineWidth=wide;ctx.strokeRect(x,y,w,l)}
    both(ctx=>ctx.fillRect(0,0,e,e),'#8c8c8c','#808a80')
    for(let i=0;i<420;i++){
      const l=20+rand()*260
      c.fillStyle=rand()<.5?'#5c8c5c0c':'#a8649c0e';c.fillRect(rand()*e,rand()*e,rand()<.6?l:1.4,rand()<.4?l:1.4)
    }
    if(kind===3)for(let x=0;x<20;x++)for(let y=0;y<20;y++)both(ctx=>{
      // Tread plate: short raised bars that alternate in direction.
      ctx.save();ctx.translate(65+x*47,65+y*47);ctx.rotate((x+y)%2?.785:-.785);ctx.beginPath();ctx.ellipse(0,0,17,5,0,0,TAU);ctx.fill();ctx.restore()
    },'#c4c4c4','#98689830')
    if(kind===1){
      both(ctx=>ctx.fillRect(507,0,10,e),'#202020','#1c9c1c')
      both(ctx=>{ctx.fillRect(500,0,2,e);ctx.fillRect(522,0,2,e)},'#b0b0b0','#a87ca8')
      for(const y of [60,928])for(const x of [186,698]){
        both(ctx=>{ctx.beginPath();ctx.roundRect(x,y,140,36,16);ctx.fill()},'#303030','#309830')
        both(ctx=>{ctx.beginPath();ctx.roundRect(x+34,y+11,72,14,7);ctx.fill()},'#909090','#987098')
      }
    }
    if(kind===2){
      both(frame(210,210,604,604,9),'#303030','#24a024')
      both(frame(223,223,578,578,2),'#c0c0c0','#a87ca8')
      for(let i=0;i<9;i++)both(ctx=>{ctx.beginPath();ctx.roundRect(330,400+i*26,364,13,6);ctx.fill()},'#101010','#10b010')
      for(const x of [256,512,768])for(const y of [256,768])bolt(x,y)
    }
    for(const x of [66,958])for(const y of [66,958])if(kind!==1)bolt(x,y)
    // The joint around the slab, half on each side, with a worn upper edge.
    both(frame(0,0,e,e,15),'#101010','#14a814')
    both(frame(11,11,e-22,e-22,5),'#707070','#a874a8')
    c.fillStyle='#a094a0a0';c.font='bold 26px monospace';if(kind!==3)c.fillText(['C7 · 40-S','C7 · 41-L','C7 · 77-V'][kind],110,76)
    function bolt(x,y){
      const dot=(r,high,tone)=>both(ctx=>{ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()},high,tone)
      dot(21,'#303030','#289828');dot(15,'#a8a8a8','#a070a0');dot(6,'#404040','#308830')
    }
    const high=h.getImageData(0,0,n,n).data,tone=c.getImageData(0,0,n,n).data
    for(let y=0,i=kind*n*n*4,k=0;y<n;y++)for(let x=0;x<n;x++,i+=4,k+=4){
      const fuzz=(rand()+rand()-1)*15
      px[i]=tone[k]+fuzz;px[i+1]=tone[k+1]-fuzz*.7
      px[i+2]=128+((x?high[k-4]:high[k])-(x<n-1?high[k+4]:high[k]))*.5
      px[i+3]=128+((y?high[k-n*4]:high[k])-(y<n-1?high[k+n*4]:high[k]))*.5
    }
  }
  const t=new T.DataArrayTexture(px,n,n,kinds)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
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
// Shade of the cover, which never moves: the shadow of the key light (r) and the sky that the cover hides (g).
// The shadow map only reaches as far as the camera needs it. This one holds for the whole floor.
const SUN=new T.Vector3(-5.4,14.5,7.5).normalize()             // where studio.js puts the key light
function shadeMap(solids){
  const n=512,k=n/SPAN,px=new Uint8Array(n*n*2).fill(255)
  for(const s of solids){
    const [w,h,d]=s.size||[2*s.r,s.height,2*s.r],c=Math.cos(s.yaw||0),e=Math.sin(s.yaw||0),wide=Math.max(w,d)/2,reach=wide+h
    const lx=SUN.x*c-SUN.z*e,lz=SUN.x*e+SUN.z*c,far=(h+3)/SUN.y
    const gap=s.r?(x,y,z)=>Math.hypot(x,y,z)-s.r:(x,y,z)=>{
      const u=Math.abs(x)-w/2,v=Math.abs(z)-d/2,t=y-h
      return Math.hypot(Math.max(u,0),Math.max(v,0),Math.max(t,0))+Math.min(Math.max(u,v,t),0)
    }
    const span=v=>[Math.max(0,Math.floor((v-reach)*k+n/2)),Math.min(n,Math.ceil((v+reach)*k+n/2))],[i0,i1]=span(s.at[0]),[j0,j1]=span(s.at[1])
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
      const dx=(i+.5-n/2)/k-s.at[0],dz=(j+.5-n/2)/k-s.at[1],x=dx*c-dz*e,z=dx*e+dz*c,o=(j*n+i)*2,near=Math.max(0,gap(x,0,z))
      // Follow the light upwards. The closer it passes to the edge of the cover, the deeper the half shade.
      let light=1
      for(let t=.2;t<far&&light>-1;){
        const away=gap(x+lx*t,SUN.y*t,z+lz*t)
        light=Math.min(light,away/(.12+t*.045));t+=Math.max(.35,Math.abs(away)*.9)
      }
      light=T.MathUtils.smoothstep(light,-1,1)
      const sky=1-.55*(1-near/Math.hypot(near,h*.45))*wide/(wide+near)*T.MathUtils.smoothstep(reach-Math.hypot(dx,dz),0,3)
      px[o]*=light;px[o+1]*=sky
    }
  }
  const t=new T.DataTexture(px,n,n,T.RGFormat)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true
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
// One row of seats, 32 people wide and a little over a metre high.
function crowdMap(){
  const ctx=sketch(1024,64),rand=lcg(5150)
  ctx.fillStyle='#05070a';ctx.fillRect(0,0,1024,64)
  const coats=['#39424d','#2b333d','#4a4d52','#23303f','#54463a','#5b2f26','#3b4a4c','#646a6d']
  for(let i=0;i<32;i++){
    if(rand()<.09)continue
    const x=i*32+16+(rand()-.5)*7,y=15+rand()*9
    ctx.fillStyle=coats[Math.floor(rand()*coats.length)]
    ctx.beginPath();ctx.moveTo(x-14,70);ctx.lineTo(x-12,y+17);ctx.quadraticCurveTo(x,y+7,x+12,y+17);ctx.lineTo(x+14,70);ctx.fill()
    ctx.fillStyle=['#5d4c42','#3f322b','#75614f','#262a31'][Math.floor(rand()*4)]
    ctx.beginPath();ctx.ellipse(x,y+4,5.6,7.4,0,0,TAU);ctx.fill()
    ctx.fillStyle=['#14110f','#2a1d14','#1b1e23','#3a3128'][Math.floor(rand()*4)]
    ctx.beginPath();ctx.ellipse(x,y,6,5,0,Math.PI,TAU);ctx.fill()
    const dim=ctx.createLinearGradient(0,y+12,0,64);dim.addColorStop(0,'#0000');dim.addColorStop(1,'#000c')
    ctx.fillStyle=dim;ctx.fillRect(x-14,y+12,28,60)
    if(rand()<.22){ctx.fillStyle=coats[i%8];ctx.fillRect(x+(rand()<.5?-15:10),y-6,5,26)}
  }
  const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8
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
const floorHead=shared+marking+`
varying vec2 spot;
uniform sampler2D past,shade;
uniform mediump sampler2DArray slabs;
uniform float edge;
float sun=1.;
const vec3 CHALK=vec3(.42,.43,.4),OCHRE=vec3(.6,.27,.055),COAL=vec3(.012,.014,.018);
vec2 fold(vec2 p,float bearing,float count,float turn,out float k,out mat2 axes){
  float s=6.2831853/count;
  k=floor(bearing/s-turn+.5);
  float b=(k+turn)*s;
  axes=mat2(cos(b),sin(b),-sin(b),cos(b));
  return axes*p;
}
`
const floorPaint=`
  vec2 p=spot,dx=dFdx(p),dy=dFdy(p);
  float r=length(p);
  vec2 er=p/max(r,.001),et=vec2(er.y,-er.x);
  #define FOOT(a) max(abs(dot(dx,a))+abs(dot(dy,a)),.0004)
  float fr=FOOT(er),ft=FOOT(et);
  vec2 id=floor(p*.25);
  vec3 dice=fract(sin(vec3(dot(id,vec2(12.71,31.17)),dot(id,vec2(26.95,18.33)),dot(id,vec2(41.92,37.19))))*4375.85453);
  int turn=int(dice.x*4.);
  mat2 spin=turn==0?mat2(1.,0.,0.,1.):turn==1?mat2(0.,1.,-1.,0.):turn==2?mat2(-1.,0.,0.,-1.):mat2(0.,-1.,1.,0.);
  float kind=dice.y<.5?0.:dice.y<.76?1.:dice.y<.86?2.:3.;
  vec4 slab=textureGrad(slabs,vec3(spin*(fract(p*.25)-.5)+.5,kind),spin*dx*.25,spin*dy*.25);
  vec4 broad=texture2D(grit,p/43.),near=texture2D(grit,p.yx/7.3+.37),old=texture2D(past,p/${SPAN.toFixed(1)}+.5);
  float gap=old.a*2.55;vec2 cover=texture2D(shade,p/${SPAN.toFixed(1)}+.5).rg;
  float soot=clamp(old.r*1.5-(near.r-.4)*.6*old.r,0.,1.);
  float scrape=old.g*(.45+.55*slab.r+near.b);
  float oil=smoothstep(.3,.95,old.b+(near.a-.5)*.7+(near.r-.5)*.4);

  // Paint. Every mark is a line in polar coordinates, or in the frame of its own sixth of the floor.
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
  chalk=max(chalk,glyph(sector?(vec2(a.x,48.-a.y)+(near.ra-.5)*.22)/15.+.5:vec2(c.x,57.4-c.y)/3.6+.5,sector?mod(k+6.,6.):11.,sector?max(fu,fv)/15.:fp/3.6)*(sector?1.:step(.5,mod(m+.5,2.))));
  chalk=max(chalk,glyph(vec2(b.x+3.4,(first?17.2:37.)-b.y)/3.6+.5,first?9.:10.,max(gu,gv)/3.6));
  // Hazard bands at the edge of the arena and around the reactor.
  float band=line(r-edge,.95,fr),moat=line(r-9.,.7,fr);
  float slash=dash(bearing*edge+(r-edge),6.2831853*edge/200.,.5,fr+ft),slash2=dash(bearing*9.+(r-9.),2.3562,.5,fr+ft);
  ochre=max(ochre,band*slash+moat*slash2);coal=max(coal,band*(1.-slash)+moat*(1.-slash2));
  chalk=max(chalk,line(abs(r-edge)-1.12,.07,fr));
  float worn=smoothstep(.5,.72,near.r*.34+near.a*.24+slab.r*.2+old.g*.62+soot*.16);
  float keep=(1.-worn*.92)*(1.-.6*smoothstep(.2,.5,near.b))*(.62+.38*broad.a);
  vec3 paint=(CHALK*chalk+OCHRE*ochre+COAL*coal)/max(chalk+ochre+coal,.001);
  float painted=min(chalk+ochre+coal,1.)*keep;

  // Steel, then what lies on it.
  float tone=(.3+1.4*slab.r)*(1.+(dice.z-.5)*.32)*(.72+.56*broad.r)*(.9+.2*near.r);
  diffuseColor.rgb=mix(vec3(.05,.056,.064),vec3(.058,.056,.054),dice.x*.7)*tone;
  diffuseColor.rgb+=vec3(.03,.032,.034)*scrape;
  diffuseColor.rgb=mix(diffuseColor.rgb,paint*(.45+.77*slab.r),painted*.6);
  diffuseColor.rgb*=1.-.86*soot;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.009,.011),oil*.8);
  // Drain channels: a grating between two kerbs.
  float drain=line(r-68.,.42,fr)*step(r,70.)+line(r-11.2,.32,fr);
  float grate=dash(bearing*68.,.8901,.45,ft);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.05,.056)*(.12+.88*grate),clamp(drain,0.,1.));
  diffuseColor.rgb+=.03*(line(r-68.5,.05,fr)+line(r-67.5,.05,fr));
`
const floorLight=`
  // Six floodlights overlap on the floor. The light falls off towards the wall.
  vec2 spill=vec2(abs(b.x),b.y);
  float d0=length(spill-vec2(0.,37.)),d1=length(spill-vec2(32.04,18.5));
  float pool=.44+.64*(exp(-d0*d0/360.)+exp(-d1*d1/360.))+.12*exp(-r*r/200.);
  pool*=mix(1.,.36,smoothstep(74.,86.,r));
  outgoingLight*=pool*cover.g*(1.-.5*exp(-gap*2.6))*mix(.5,1.,min(sun,cover.r));
  // Lamps on the kerb, and the two stacks beside each gate.
  float third=(fract(bearing*.4774648+.5)-.5)*2.0943951;
  vec2 pier=vec2(abs(sin(third))*r-14.6,cos(third)*r-86.5);
  float kerb=mix(exp(-max(0.,85.-r)*.42)*(.45+.55*cos(bearing*108.)),exp(-dot(pier,pier)/14.),smoothstep(.66,.74,cos(bearing*3.)));
  outgoingLight+=mix(vec3(.16,.07,.018),vec3(.55,.012,.008),alarm)*kerb*(.4+slab.r);
  outgoingLight+=vec3(.2,.006,.004)*alarm*(1.-heat)*(smoothstep(66.,84.,r)*.5+band*slash*2.4);
  // What the ring has passed over keeps glowing along its joints and cracks.
  if(heat>0.){
    float past1=r-ring,burnt=smoothstep(-.3,1.2,past1)*heat;
    float flow=texture2D(grit,p/5.+vec2(time*.011,-time*.017)).r,crack=pow(1.-abs(near.a*2.-1.),9.),joint=1.-smoothstep(.12,.3,slab.r);
    float ember=.1+.9*exp(-max(0.,past1)/13.);
    outgoingLight=mix(outgoingLight,outgoingLight*vec3(.55,.26,.22),burnt);
    outgoingLight+=burnt*ember*(vec3(.15,.011,.005)*(.4+flow)+vec3(2.2,.2,.02)*flow*smoothstep(.3,.75,broad.a)*(crack*.75+joint*.9*(1.-smoothstep(.05,.6,fp))));
    float lick=.45+1.1*texture2D(grit,p/3.1+vec2(-time*.09,time*.13)).r;
    outgoingLight+=heat*(line(past1,.26,max(fr,.02))*vec3(5.6,1.7,.2)+exp(-abs(past1)*1.5)*vec3(1.9,.27,.02)*lick+exp(-max(0.,-past1)/5.5)*step(past1,0.)*vec3(.3,.055,.01)*lick);
  }
`
function floorMaterial(u){
  const m=new T.MeshStandardMaterial({roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec2 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspot=position.xz;')
    s.fragmentShader=floorHead+s.fragmentShader.replace('#include <color_fragment>',floorPaint)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(.34+.5*slab.g+(dice.y-.5)*.12+(near.r-.5)*.1-scrape*.12+soot*.2,.38,.95);
        roughnessFactor=mix(mix(roughnessFactor,.72,painted),.42,oil);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(.32,.05,max(painted,max(soot,oil)));')
      .replace('#include <normal_fragment_maps>',`
        vec2 slope=(slab.ba*2.-1.)*spin*1.7*(1.-oil*.8)+(dice.yz-.5)*.012;
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));`)
      // The key light works harder on the floor than on the steel, so that everything stands in its own shadow.
      .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','$&directLight.color*=UNROLLED_LOOP_INDEX==0?vec3(1.24,1.38,1.6)*cover.r:vec3(.45);')
        .replace('getShadow( directionalShadowMap','sun=getShadow( directionalShadowMap'))
      .replace('#include <aomap_fragment>','reflectedLight.directSpecular*=mix(.5,.16,max(painted,max(soot,oil)));reflectedLight.indirectSpecular*=1.-.7*oil;')
      .replace('#include <opaque_fragment>',floorLight+'#include <opaque_fragment>')
  }
  return m
}
// Everything from cover.js: finish and glow per vertex, weathering in the frame of the piece.
function steelMaterial(u){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u,peep)
    s.vertexShader='attribute vec4 finish;attribute vec3 glow;varying vec4 coat;varying vec3 shine,spot,local,side;varying float loose;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      loose=step(1.,length(instanceMatrix[3].xz));coat=finish;shine=glow*finish.z*8.;local=position+dot(instanceMatrix[3].xz,vec2(.713,.437));side=normal;
      spot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader=peepGLSL+shared+'varying vec4 coat;varying vec3 shine,spot,local,side;varying float loose;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      peepAt(spot);
      #include <color_fragment>
      vec3 w=abs(side);
      vec2 q=w.y>.72?local.xz:w.x>w.z?local.zy:local.xy;
      vec4 broad=texture2D(grit,q/9.7),fine=texture2D(grit,q*.83+.31);
      // Grime runs down in thin lines. A few small chips go through the paint.
      float run=texture2D(grit,vec2(q.x*.55,q.y*.02+.4)).a*(1.-smoothstep(.5,.8,w.y));
      float foot=1.-smoothstep(0.,2.6,spot.y+(broad.r-.5)*2.4);
      float chip=smoothstep(.655,.68,fine.a*.6+broad.r*.25+fine.b*.25);
      diffuseColor.rgb*=(.93+.14*broad.r)*(.95+.1*fine.r)*(.96+.08*fine.g)*(1.-.13*smoothstep(.45,.75,run))*(1.-.45*foot);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.03,.032),chip*.6);
      float bare=loose*coat.w*smoothstep(.47,.55,fine.a*.5+broad.r*.3+fine.g*.2);
      diffuseColor.rgb+=vec3(.05,.052,.054)*fine.b*(1.-chip)+vec3(.13,.137,.145)*bare;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(coat.y+(fine.r-.5)*.09+(fine.g-.5)*.1+.2*chip+.12*foot-.16*bare,.16,.95);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=coat.x;')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(viewMatrix)*(vec3(fine.g,fine.r*.4+.3,1.-fine.g)-.5)*.07);')
      .replace('#include <emissivemap_fragment>',`
      // Warm lamps turn red with the alarm. The core of the reactor flickers.
      float warm=step(shine.b*1.5,shine.r),core=step(shine.g*4.5,shine.r);
      vec3 burn=mix(shine,vec3(shine.r*1.15,shine.g*.06,shine.b*.1),alarm*warm*(1.-core));
      burn*=mix(1.,.35+1.5*texture2D(grit,q*.11+vec2(time*.013,time*.031)).r,core);
      totalEmissiveRadiance=burn;`)
      .replace('#include <opaque_fragment>',`
      float base=length(spot.xz),past1=base-ring;
      outgoingLight*=mix(.42,1.,smoothstep(-.3,1.9,spot.y));
      outgoingLight*=mix(vec3(1.),vec3(.62,.3,.26),smoothstep(0.,2.,past1)*heat*step(base,84.));
      outgoingLight+=heat*exp(-abs(past1)/3.2)*exp(-max(0.,spot.y)/6.)*vec3(.75,.13,.02)*(.3+diffuseColor.r*5.);
      // The hall loses itself in the dark above the stands.
      outgoingLight=mix(outgoingLight,vec3(${tone}),step(120.,base)*(.35+.6*smoothstep(30.,80.,spot.y)));
      #include <opaque_fragment>`)
  }
  return m
}
const veil='float veil=1.-smoothstep('+NEAR.toFixed(1)+','+FAR.toFixed(1)+',depth);\n'
// Light in the air is drawn after the solids. It must not reach the depth that ambient occlusion reads.
const air=(mesh,order=2)=>{
  mesh.renderOrder=order;mesh.frustumCulled=false
  mesh.onBeforeRender=(r,scene,camera,geometry)=>geometry.setDrawRange(0,scene.overrideMaterial?0:Infinity)
  return mesh
}
const additive=(uniforms,vertexShader,fragmentShader,more)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,...more})

// For now the stands, the floor and the lamps of the first Crucible, drawn S times as large. The cover has its real size.
export function scenery(real,{software=false}={}){
  const S=real.radius/79,ground={radius:79,solids:real.solids.map(s=>({...s,at:s.at.map(n=>n/S),size:s.size?.map(n=>n/S),r:s.r/S,height:s.height/S}))}
  const top=new T.Group(),root=new T.Group(),{radius,solids}=ground
  root.scale.setScalar(S);top.add(root)
  const u={ring:{value:radius},heat:{value:0},alarm:{value:0},time:{value:0},edge:{value:radius},height:{value:720},
    grit:{value:gritMap()},stencil:{value:stencilMap()},past:{value:pastMap(solids)},shade:{value:shadeMap(solids)},slabs:{value:slabMap()},crowd:{value:crowdMap()}}
  const frame=new T.Object3D(),steel=steelMaterial({...u,ring:{get value(){return u.ring.value*S}}})
  function put(geometry,material,places,{shadow=false,into=root}={}){
    const mesh=new T.InstancedMesh(geometry,material,places.length)
    places.forEach(([at,yaw,size=[1,1,1]],i)=>{
      frame.position.set(...at);frame.rotation.set(0,yaw,0);frame.scale.set(...size);frame.updateMatrix();mesh.setMatrixAt(i,frame.matrix)
    })
    frame.scale.setScalar(1);mesh.castShadow=shadow;mesh.receiveShadow=shadow;into.add(mesh)
    return mesh
  }
  const disc=new T.CircleGeometry(95,128);disc.rotateX(-Math.PI/2)
  const floor=new T.Mesh(disc,floorMaterial(u));floor.receiveShadow=true;floor.renderOrder=1;root.add(floor)     // after everything that stands on it, so little of it is drawn twice

  // Kinds without a drawing of their own yet borrow another one, stretched.
  const LIKE={silo:['pylon',[1.35,25/15,2.1]],rampart:['bulwark',[20/11,9.4/6.4,5/4]],dome:['dome',[9/7,8.4/7,9/7]]}
  for(const kind of new Set(real.solids.map(s=>s.kind)))put(cast(LIKE[kind]?.[0]??kind),steel,real.solids.filter(s=>s.kind===kind).map(s=>[[s.at[0],0,s.at[1]],s.yaw||0,LIKE[kind]?.[1]]),{shadow:true,into:top})
  const slots=Array.from({length:36},(_,i)=>i),O=[0,0,0],turned=list=>list.map(i=>[O,i*SLOT])
  const seats=slots.filter(i=>!nearGate(i)),towers=slots.filter(i=>i%6===3)
  put(cast('wall'),steel,turned(seats));put(cast('stand'),steel,turned(seats));put(cast('hall'),steel,turned(slots))
  put(cast('tower'),steel,turned(towers));put(cast('gate'),steel,turned(GATES))

  markings();audience();lights()
  wall()
  const screen=board()
  const glow=new T.PointLight(0xffa055,1500,31,2);glow.position.set(0,9.4,0);root.add(glow)

  // Stencilled numbers on the cover and letters on the gates.
  function markings(){
    const list=[],count={}
    for(const s of real.solids){
      const n=count[s.kind]=(count[s.kind]??-1)+1
      if(s.kind==='pylon')for(const f of [-1,1])list.push({s,f,cell:n,at:[0,3.98,2.475],size:2.5,crop:.23})
      if(s.kind==='bulwark')for(const f of [-1,1])for(const x of [-3.4,3.4])list.push({s,f,cell:n+12,at:[x,2.36,1.9],size:1.5,crop:.23})
    }
    GATES.forEach((slot,i)=>list.push({s:{at:[0,0],yaw:slot*SLOT},f:-1,cell:6+i,at:[0,7.4*S,-92.6*S],size:9*S,crop:0}))
    const plane=new T.PlaneGeometry(),mesh=new T.InstancedMesh(plane,new T.MeshStandardMaterial({color:0xb9bcb4,roughness:.7,metalness:.05,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),list.length)
    plane.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(d=>[d.cell,d.crop])),2))
    const local=new T.Matrix4()
    list.forEach(({s,f,at,size,crop},i)=>{
      frame.position.set(s.at[0],0,s.at[1]);frame.rotation.set(0,s.yaw,0);frame.updateMatrix()
      local.makeRotationY(f<0?Math.PI:0).multiply(new T.Matrix4().makeTranslation(...at)).multiply(new T.Matrix4().makeScale(size,size*(1-crop),1))
      mesh.setMatrixAt(i,local.premultiply(frame.matrix))
    })
    mesh.material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,u)
      s.vertexShader='attribute vec2 cell;varying vec3 where;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwhere=vec3(uv.x,mix(cell.y,1.,uv.y),cell.x);')
      s.fragmentShader=shared+marking+'varying vec3 where;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        vec4 wear=texture2D(grit,where.xy*.31+where.z*.17);
        diffuseColor.a=glyph(where.xy,where.z,max(fwidth(where.x),fwidth(where.y)))*(1.-.85*smoothstep(.55,.7,wear.r*.5+wear.a*.5+wear.b*.2))*.8;`)
    }
    mesh.receiveShadow=true;top.add(air(mesh,1))
  }

  function audience(){
    const rand=lcg(777),position=[],uv=[],index=[]
    for(const [r,y] of ROWS){
      const z=r+.55,w=z*Math.tan(SLOT/2),o=position.length/3,shift=rand()
      position.push(w,y,z,-w,y,z,-w,y+1.25,z,w,y+1.25,z);uv.push(shift,0,shift+w/10,0,shift+w/10,1,shift,1)
      index.push(o,o+1,o+2,o,o+2,o+3)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
    put(g,new T.ShaderMaterial({uniforms:u,vertexShader:`
      varying vec2 at;varying float depth,row;
      void main(){
        at=vec2(uv.x+instanceMatrix[0].x*7.31,uv.y);row=position.y;
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);depth=-v.z;gl_Position=projectionMatrix*v;
      }`,fragmentShader:shared+`
      varying vec2 at;varying float depth,row;uniform sampler2D crowd;
      void main(){
        float who=floor(at.x*32.),hash=fract(sin(who*12.9898+floor(row)*4.1)*43758.5);
        vec3 c=texture2D(crowd,vec2(at.x,at.y-.05*abs(sin(time*(1.6+hash)+hash*9.))*step(.5,hash))).rgb;
        c*=mix(.62,.2,smoothstep(6.,30.,row));
        c=mix(c,c*vec3(1.5,.35,.3),alarm*.7);
        ${veil}
        gl_FragColor=vec4(mix(vec3(${tone}),c,veil),1.);
      }`}),turned(seats))
    // Hand lamps and screens in the seats. They keep a minimum size on screen and trade it for brightness.
    const at=[],tint=[],look=[],colours=[[1,.72,.42],[.62,.85,1],[.95,.95,1],[1,.42,.16]]
    for(const i of seats)for(let n=0;n<(software?50:120);n++){
      const [r,y]=ROWS[Math.floor(rand()*ROWS.length)],z=r+.4,x=(rand()-.5)*2*z*Math.tan(SLOT/2),a=i*SLOT
      at.push(x*Math.cos(a)+z*Math.sin(a),y+.75+rand()*.6,z*Math.cos(a)-x*Math.sin(a))
      tint.push(...colours[Math.floor(rand()**1.6*4)]);look.push(.13+rand()**4*.22,rand()*TAU)
    }
    const p=new T.BufferGeometry()
    p.setAttribute('position',new T.Float32BufferAttribute(at,3));p.setAttribute('tint',new T.Float32BufferAttribute(tint,3));p.setAttribute('look',new T.Float32BufferAttribute(look,2))
    const points=air(new T.Points(p,additive(u,`
      attribute vec3 tint;attribute vec2 look;uniform float height,time,alarm;varying vec3 c;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
        float depth=-v.z,size=look.x*projectionMatrix[1][1]*height*.5/max(depth,1.),seen=max(size,2.2);
        ${veil}
        float blink=.55+.45*sin(time*(.4+look.y*.3)+look.y*17.);
        gl_PointSize=seen;c=mix(tint,vec3(1.,.13,.06),alarm*.6)*blink*veil*max(.22,min(1.,size*size/(seen*seen)))*1.5;
      }`,`
      varying vec3 c;
      void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(c*(1.-smoothstep(.02,.25,dot(q,q))),1.);}`)))
    const clear=points.onBeforeRender
    points.onBeforeRender=(r,...rest)=>{u.height.value=r.domElement.height;clear(r,...rest)}
    root.add(points)
  }

  // The beams of the floodlights, and a halo around every bright lamp.
  function lights(){
    const [y,r]=HEAD,long=70,cone=new T.CylinderGeometry(1,1,1,40,1,true)
    cone.translate(0,.5,0);cone.rotateX(Math.PI/2)
    const shafts=new T.InstancedMesh(cone,additive(u,`
      varying vec3 n,v,spot;varying float along;
      void main(){
        along=position.z;
        vec4 w=instanceMatrix*vec4(position.xy*mix(3.6,13.,along),along*${long.toFixed(1)},1.);spot=w.xyz;
        vec4 e=modelViewMatrix*w;n=normalMatrix*mat3(instanceMatrix)*vec3(normal.xy,-.13);v=-e.xyz;gl_Position=projectionMatrix*e;
      }`,shared+`
      varying vec3 n,v,spot;varying float along;
      void main(){
        float depth=length(v),face=abs(dot(normalize(n),v/depth));
        ${veil}
        float dust=.75+.5*texture2D(grit,vec2(along*1.3-time*.004,face*.35+time*.006)).r;
        float a=pow(face,1.8)*pow(1.-along,1.3)*smoothstep(3.,17.,spot.y)*smoothstep(6.,34.,depth)*veil*dust;
        // Seen from above a beam would only grey out the fight below it.
        a*=smoothstep(-.25,.05,(spot.y-cameraPosition.y)/depth);
        gl_FragColor=vec4(mix(vec3(1.15,1.6,2.2),vec3(1.35,.17,.05),alarm*.85)*a,1.);
      }`),towers.length)
    const lamps=[]
    towers.forEach((slot,i)=>{
      const a=slot*SLOT
      frame.position.set(Math.sin(a)*(r-1),y-.4,Math.cos(a)*(r-1));frame.rotation.set(TILT,a+Math.PI,0,'YXZ');frame.updateMatrix()
      shafts.setMatrixAt(i,frame.matrix)
      for(let k=0;k<4;k++)for(const h of [-1.6,1.6])lamps.push([new T.Vector3((k-1.5)*2.5,h,.4).applyMatrix4(frame.matrix),7,[.8,1.2,1.8],0])
      lamps.push([new T.Vector3(0,0,1).applyMatrix4(frame.matrix),34,[.13,.21,.34],0])
    })
    frame.rotation.order='XYZ'
    for(const i of seats)for(const x of [-1,0,1]){
      const a=i*SLOT+x*SLOT/3
      lamps.push([new T.Vector3(Math.sin(a)*(EDGE-.7),1.25,Math.cos(a)*(EDGE-.7)),2.7,[.8,.34,.08],1])
    }
    const quad=new T.PlaneGeometry(2,2),halos=new T.InstancedMesh(quad,additive(u,`
      attribute vec4 tint;varying vec2 q;varying vec3 c;uniform float alarm;
      void main(){
        q=position.xy;
        vec4 e=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float depth=-e.z,size=length(instanceMatrix[0].xyz)*(1.+alarm*tint.a*.6);
        ${veil}
        vec3 toward=normalize(cameraPosition-instanceMatrix[3].xyz),inward=-normalize(vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z));
        c=mix(tint.rgb,vec3(1.5,.05,.03),alarm*tint.a)*veil*smoothstep(-.1,.45,dot(toward,inward))*smoothstep(2.,14.,depth);
        e.xy+=position.xy*size;e.z+=.8;gl_Position=projectionMatrix*e;
      }`,`
      varying vec2 q;varying vec3 c;
      void main(){float d=length(q);gl_FragColor=vec4(c*pow(max(0.,1.-d),3.2),1.);}`),lamps.length)
    quad.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(lamps.flatMap(([,,c,edge])=>[...c,edge])),4))
    lamps.forEach(([at,size],i)=>{frame.position.copy(at);frame.rotation.set(0,0,0);frame.scale.setScalar(size/2);frame.updateMatrix();halos.setMatrixAt(i,frame.matrix)})
    frame.scale.setScalar(1)
    root.add(air(shafts,4),air(halos,5))
  }

  // Three big screens with the live standings. They share one canvas.
  function board(){
    // Not a `sketch`: that one stays in ordinary memory, and copying it to the card takes 20 ms each second.
    const W=1280,H=640,ctx=Object.assign(document.createElement('canvas'),{width:W,height:H}).getContext('2d'),map=new T.CanvasTexture(ctx.canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const [w,h]=SCREEN.size,g=new T.PlaneGeometry(w,h)
    g.rotateX(SCREEN.tilt);g.rotateY(Math.PI);g.translate(...SCREEN.at)
    put(g,new T.MeshBasicMaterial({map,color:0xd4dbe2}),turned(GATES))
    const text=(s,x,y,font,colour,align='left',max)=>{ctx.font=font;ctx.fillStyle=colour;ctx.textAlign=align;ctx.fillText(s,x,y,max)}
    const face='"Bahnschrift","Segoe UI",system-ui,sans-serif'
    const slanted=(x,y,w,h,colour)=>{ctx.fillStyle=colour;ctx.beginPath();ctx.moveTo(x+h*.25,y);ctx.lineTo(x+w+h*.25,y);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.fill()}
    let shown='',wait=0
    return (dt,match)=>{
      if((wait-=dt)>0)return
      wait=.5
      const {phase,battle:{fighters}}=match,endless=match.clock===Infinity,left=endless?0:Math.max(0,Math.ceil(match.clock)),state=[phase,phase==='over'?0:left,...match.standings.map(id=>id+':'+Math.ceil(fighters[id].health*50))].join()
      if(state===shown)return
      shown=state
      const hot=phase==='overtime'||(phase==='fight'&&left<=10&&!endless),red='#ff5a3c',ink='#f5f3eb',win=phase==='over'
      ctx.fillStyle='#060b11';ctx.fillRect(0,0,W,H)
      ctx.fillStyle=hot?'#3a0f0b':'#101b26';ctx.fillRect(0,0,W,112)
      ctx.fillStyle=hot?red:'#eda14a';ctx.fillRect(0,112,W,5)
      text('THE CRUCIBLE','36','78','italic 900 58px Arial',ink)
      const label={ready:'STAND BY',fight:match.rounds>1?'ROUND '+match.round:'FIGHT',bell:'END OF ROUND '+match.round,break:'ROUND '+match.round+' IN',overtime:'RING CLOSING',over:'RESULT'}[phase]
      text(label,win?W-36:W-250,76,'700 44px '+face,hot?'#ffb09a':'#adb9bf','right')
      if(!win&&!endless)text(phase==='ready'?left:Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),W-36,86,'700 82px '+face,hot?red:ink,'right')
      const sides=[...new Set(fighters.map(f=>f.team))],order=match.standings,cols=order.length>4?2:1,rows=Math.ceil(order.length/cols),step=Math.min(210,500/rows),wide=(W-36*(cols+1))/cols
      const top=134+(500-step*rows)/2
      order.forEach((id,i)=>{
        const f=fighters[id],x=36+Math.floor(i/rows)*(wide+36),y=top+i%rows*step,h=step-10,first=win&&f.team===match.winner
        const own=['#9ee8e2','#ff8964'][sides.indexOf(f.team)]??'#c9d1d6',colour=match.mode!=='brawl'?own:f.health<.3?red:f.health<.6?'#eda14a':'#9ee8e2'
        ctx.fillStyle=first?'#24402f':f.alive?'#111c26':'#0a1016';ctx.fillRect(x,y,wide,h)
        ctx.fillStyle=match.mode==='brawl'?'#2b3a47':own;ctx.fillRect(x,y,8,h)
        text(i+1,x+62,y+h*.55,'italic 700 '+Math.min(60,h*.5)+'px '+face,f.alive?'#8796a2':'#3f4953','right')
        text(f.name.toUpperCase(),x+82,y+h*.55,'700 '+h*.47+'px '+face,f.alive?ink:'#5b6670','left',wide-210)
        text(f.alive?Math.ceil(f.health*100):'DOWN',x+wide-20,y+h*.58,'700 '+h*(f.alive?.56:.34)+'px '+face,f.alive?ink:red,'right')
        slanted(x+82,y+h*.7,wide-110,h*.16,'#1d2a36')
        if(f.alive)slanted(x+82,y+h*.7,(wide-110)*Math.max(.01,f.health),h*.16,colour)
      })
      map.needsUpdate=true
    }
  }

  // The closing ring. Flames are sampled twice, at whole numbers of tiles around the ring, and blended as it
  // shrinks. It is always in the scene, with no height until it is needed, so its shader is ready in time.
  function wall(){
    const tube=new T.CylinderGeometry(1,1,1,160,10,true);tube.translate(0,.5,0)
    const mesh=new T.Mesh(tube,additive(u,`
      uniform float ring,heat;varying vec2 at;varying float depth,face;
      void main(){
        at=vec2(uv.x,position.y);
        vec4 e=modelViewMatrix*vec4(position.x*ring,position.y*14.*heat,position.z*ring,1.);
        depth=length(e.xyz);face=abs(dot(normalize(normalMatrix*normal),e.xyz/depth));gl_Position=projectionMatrix*e;
      }`,shared+`
      varying vec2 at;varying float depth,face;
      float tongue(float n){
        float slow=texture2D(grit,vec2(at.x*n+.013*time,at.y*.75-time*.21)).r;
        float fast=texture2D(grit,vec2(at.x*n*2.-.02*time,at.y*1.3-time*.46)).a;
        return slow*.62+fast*.46;
      }
      void main(){
        float scale=log2(max(ring,1.)),n=exp2(floor(scale)),h=at.y;
        float t=mix(tongue(n),tongue(n*2.),fract(scale));
        float body=smoothstep(h*.62+.2,h*.62+.62,t),tip=smoothstep(h*.8+.34,h*.8+.56,t);
        float fade=pow(1.-h,1.5);
        vec3 c=vec3(.6,.07,.01)*(.22+body)*fade+vec3(1.25,.28,.03)*tip*fade+vec3(2.2,.5,.05)*exp(-h*22.)*(.5+t);
        ${veil}
        // From outside, the near side of the ring stands between the camera and the fight.
        if(gl_FrontFacing)c*=.55;
        gl_FragColor=vec4(c*heat*mix(.12,1.,smoothstep(0.,.4,face))*smoothstep(.5,9.,depth)*veil,1.);
      }`,{side:T.DoubleSide}))
    root.add(air(mesh,3))
  }

  let seen=null
  function update(dt,match){
    const {phase,clock}=match,closing=phase==='overtime',last=phase==='fight'&&clock<10
    if(match!==seen){seen=match;u.heat.value=u.alarm.value=0}
    u.time.value=(u.time.value+dt)%3600;u.ring.value=match.ring/S
    // The wall of heat rises in a second and dies down when the fight is decided.
    u.heat.value=T.MathUtils.clamp(u.heat.value+(closing?dt/1.1:-dt/2),0,1)
    const beat=closing?.86+.14*Math.sin(u.time.value*4):last?.85+.15*Math.cos(clock*TAU):0
    u.alarm.value+=(beat-u.alarm.value)*Math.min(1,dt*(last?14:4))
    screen(dt,match)
  }
  function dispose(){
    root.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
    for(const {value} of Object.values(u))value.dispose?.()
    top.removeFromParent()
  }
  return {root:top,fog:new T.Fog(HAZE.getHex(),NEAR*S,FAR*S),background:HAZE.clone(),update,dispose}
}
