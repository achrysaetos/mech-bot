// The two materials of the arena: the floor, and everything that stands on it or around it.
// Their paint, wear and light are worked out in world space.
import * as T from 'three'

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
    Object.assign(s.uniforms,u)
    s.vertexShader='attribute vec4 finish;attribute vec3 glow;varying vec4 coat;varying vec3 shine,spot,local,side;varying float loose;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      loose=step(1.,length(instanceMatrix[3].xz));coat=finish;shine=glow*finish.z*8.;local=position+dot(instanceMatrix[3].xz,vec2(.713,.437));side=normal;
      spot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader=shared+'varying vec4 coat;varying vec3 shine,spot,local,side;varying float loose;\n'+s.fragmentShader.replace('#include <color_fragment>',`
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
export {TAU,HAZE,NEAR,FAR,tone,lcg,sketch,gritMap,slabMap,pastMap,shadeMap,stencilMap,shared,marking,floorMaterial,steelMaterial}
