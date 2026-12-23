// The floor of the Crucible: what each spot is made of, and what is painted on it. Both are plain data for
// the material that draws it. Positions are metres in the world, p=(x,z).
import * as T from 'three'
import {lcg, sketch} from '../materials.js'
import {build} from './kit.js'
import {Pass} from '../../render/screen.js'

const TAU=Math.PI*2
export const EDGE=126,SPAN=252                                     // where the floor ends, and what the map covers
export const LIFT=5.5                                              // half the width of the lift plate in each corner
export const RAILS=3.2                                             // rails run this far on both sides of the way in

export function floorShape(ground){
  const shape=new T.Shape().absarc(0,0,EDGE,0,TAU)
  for(const {at:[x,z]} of ground.corners){
    const s=LIFT+.06,hole=new T.Path();hole.moveTo(x-s,-z-s).lineTo(x-s,-z+s).lineTo(x+s,-z+s).lineTo(x+s,-z-s).closePath();shape.holes.push(hole)
  }
  return new T.ShapeGeometry(shape,96).rotateX(-Math.PI/2)
}
// Distance from a spot to the outline of a piece of cover, negative inside.
export function outline(piece){
  const [w,,d]=piece.size||[0,0,0],c=Math.cos(piece.yaw||0),e=Math.sin(piece.yaw||0),r=piece.r||0
  return (x,z)=>{
    x-=piece.at[0];z-=piece.at[1]
    const u=Math.abs(x*c-z*e)-w/2,v=Math.abs(x*e+z*c)-d/2
    return Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0)-r
  }
}
// Two pictures of the whole floor.
//   past  R old soot, G lanes that feet and skates have scraped, B oil, A distance to the nearest hatch that
//         cover rises from: 0 is 1 m inside it, 1 is 4 m away
//   lay   R steel plate (1) or concrete (0), G how low the ground lies: water stands where it is high, B whether
//         anything is painted or let in here. Most of the floor is bare, and needs no look at the marks
// The card itself fills in B, with the same shader that draws the marks later: call develop(renderer).
export function floorMaps(ground,{stencil,home},n=1536){
  const k=n/SPAN,rand=lcg(90125),spot=v=>n/2+v*k,at=(r,a)=>[spot(Math.sin(a)*r),spot(Math.cos(a)*r)]
  const kind=sketch(n,n),wet=sketch(n,n),old=sketch(n,n)
  // Material. Steel lies where things stand, roll or rise, concrete everywhere else.
  kind.fillStyle='#000';kind.fillRect(0,0,n,n)
  const steel='#fff',band=(r,w,c)=>{kind.strokeStyle=c;kind.lineWidth=w*k;kind.beginPath();kind.arc(n/2,n/2,r*k,0,TAU);kind.stroke()}
  band(118.5,9,steel);kind.fillStyle=steel;kind.beginPath();kind.arc(n/2,n/2,20*k,0,TAU);kind.fill()
  for(const {at:[x,z]} of ground.corners){
    kind.beginPath();kind.arc(spot(x),spot(z),14.4*k,0,TAU);kind.fill()
    kind.fillRect(spot(Math.min(x,Math.sign(x)*122)),spot(z-4.6),(122-Math.abs(x))*k,9.2*k)
  }
  kind.globalCompositeOperation='lighten';kind.fillStyle='#595959'
  for(const {at:[x,z]} of ground.pads){kind.beginPath();kind.arc(spot(x),spot(z),9.6*k,0,TAU);kind.fill()}
  for(const p of ground.pieces){
    kind.save();kind.translate(spot(p.at[0]),spot(p.at[1]));kind.rotate(-(p.yaw||0))
    if(p.size){const [w,,d]=p.size;kind.fillRect(-(w/2+1.3)*k,-(d/2+1.3)*k,(w+2.6)*k,(d+2.6)*k)}else{kind.beginPath();kind.arc(0,0,(p.r+1.3)*k,0,TAU);kind.fill()}
    kind.restore()
  }
  // Water gathers along the drains and in dents, in long soft shapes.
  wet.fillStyle='#000';wet.fillRect(0,0,n,n);wet.globalCompositeOperation='lighter'
  const blot=(ctx,x,y,r,rgb,a,flat=1,turn=0)=>{
    ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.scale(1,flat)
    const g=ctx.createRadialGradient(0,0,0,0,0,r);for(const [s,m] of [[0,1],[.4,.8],[.7,.35],[1,0]])g.addColorStop(s,`rgba(${rgb},${a*m})`)
    ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
  }
  for(let i=0;i<340;i++){
    const drain=i%3===0,a=rand()*TAU,r=drain?[104,72][i%2]+(rand()-.5)*7:112*Math.sqrt(rand()),[x,y]=at(r,a),size=(1.4+rand()**2*8)*k
    for(let j=0;j<3;j++)blot(wet,x+(rand()-.5)*size,y+(rand()-.5)*size,size*(.5+rand()*.6),'255,255,255',.3+rand()*.4,.4+rand()*.5,drain?-a:rand()*3)
  }
  // Old fights: soot, rubber, and lanes that feet and skates have scraped.
  old.fillStyle='#000';old.fillRect(0,0,n,n);old.globalCompositeOperation='lighter';old.lineCap='round'
  for(let i=0;i<120;i++){
    const [x,y]=at(8+104*Math.sqrt(rand()),rand()*TAU),r=(1.2+rand()**2*6.5)*k,a=.3+rand()*.45
    blot(old,x,y,r,'255,0,0',a);blot(old,x,y,r*.4,'255,0,0',a*.6)
    for(let j=0;j<r*.7;j++){
      const t=rand()*TAU,l=r*(.6+rand()*1.1);old.strokeStyle=`rgba(255,0,0,${a*.14})`;old.lineWidth=1+rand()*3
      old.beginPath();old.moveTo(x+Math.cos(t)*r*.25,y+Math.sin(t)*r*.25);old.lineTo(x+Math.cos(t)*l,y+Math.sin(t)*l);old.stroke()
    }
  }
  for(let i=0;i<150;i++){
    const a=rand()*TAU,from=at(14+rand()*50,a),to=at(50+rand()*58,a+(rand()-.5)*1.5),mid=at(60,a+(rand()-.5)),gap=(1.5+rand()*1.6)*k,side=a+Math.PI/2
    old.lineWidth=(.3+rand()*.7)*k;old.strokeStyle=`rgba(${i%3?'90,0,0':'0,255,0'},${.08+rand()*.16})`
    for(const s of [-1,1]){const u=Math.sin(side)*gap*s,v=Math.cos(side)*gap*s;old.beginPath();old.moveTo(from[0]+u,from[1]+v);old.quadraticCurveTo(mid[0]+u,mid[1]+v,to[0]+u,to[1]+v);old.stroke()}
  }
  // Feet keep to the same ways around the cover.
  for(let i=0;i<620;i++){
    const lane=[22,24,47,49,80,82,109][i%7]+(rand()+rand()-1)*6,a=rand()*TAU,l=.05+rand()**2*.8,x=n/2+(rand()-.5)*40,y=n/2+(rand()-.5)*40
    old.strokeStyle=`rgba(0,255,0,${.05+rand()*.2})`;old.lineWidth=1+rand()**3*8;old.beginPath();old.arc(x,y,lane*k,a,a+l);old.stroke()
  }
  for(let i=0;i<70;i++){
    const p=ground.pieces[i%ground.pieces.length],[x,y]=i%3?at(8+106*Math.sqrt(rand()),rand()*TAU):[spot(p.at[0]+(rand()-.5)*20),spot(p.at[1]+(rand()-.5)*20)]
    for(let j=0;j<6;j++)blot(old,x+(rand()-.5)*2.6*k,y+(rand()-.5)*2.6*k,(.35+rand()**2*1.7)*k,'0,0,255',.8)
  }
  const data=[kind,wet,old].map(c=>c.getImageData(0,0,n,n).data),px=new Uint8Array(n*n*4),two=new Uint8Array(n*n*2)
  for(let i=0,j=0;i<px.length;i+=4,j+=2){px[i]=data[2][i];px[i+1]=data[2][i+1];px[i+2]=data[2][i+2];px[i+3]=255;two[j]=data[0][i];two[j+1]=data[1][i]}
  for(const p of ground.pieces){
    const away=outline(p),reach=Math.ceil(((p.size?Math.hypot(p.size[0],p.size[2])/2:p.r)+4.2)*k),cx=Math.round(spot(p.at[0])),cy=Math.round(spot(p.at[1]))
    for(let j=cy-reach;j<cy+reach;j++)for(let i=cx-reach;i<cx+reach;i++){
      const o=(j*n+i)*4+3;px[o]=Math.min(px[o],Math.max(0,away((i+.5-n/2)/k,(j+.5-n/2)/k)+1)*51)
    }
  }
  const picture=(data,format)=>{const t=new T.DataTexture(data,n,n,format);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
  const past=picture(px,T.RGBAFormat),bare=picture(two,T.RGFormat)
  const target=new T.WebGLRenderTarget(n,n,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:4})
  const trace=new Pass('floor marks',{past:{value:past},bare:{value:bare},stencil,home},`
#define finer 1.5
uniform sampler2D past,bare;uniform float home;out vec4 o;
${marksGLSL}
void main(){
  vec2 p=(st-.5)*${SPAN.toFixed(1)};
  Marks m=marks(p,texture(past,st).a*5.-1.,dFdx(p)*finer,dFdy(p)*finer);
  o=vec4(texture(bare,st).rg,step(.002,max(max(m.cover,m.metal),max(m.gap,m.drain))),1.);
}`)
  return {past,lay:target.texture,develop(r){trace.run(r,target);r.setRenderTarget(null)},dispose(){target.dispose();bare.dispose();trace.mesh.material.dispose()}}
}
// Stencils, blurred on purpose: the shader cuts them at half height, which keeps the edge sharp at any size.
const STENCILS=['01','02','03','04','05','06','A','B','E','W','N','30','60','90','C7','KEEP CLEAR'],CELL=512
export function stencilMap(){
  const ctx=sketch(CELL*4,CELL*4),flat=sketch(CELL*4,CELL*4)
  flat.fillStyle='#000';flat.fillRect(0,0,CELL*4,CELL*4);flat.textAlign='center'
  STENCILS.forEach((text,i)=>{
    flat.save();flat.translate(i%4*CELL,Math.floor(i/4)*CELL);flat.fillStyle='#fff'
    if(text.length>2){flat.font='900 150px "Arial Narrow",Arial';text.split(' ').forEach((w,j)=>flat.fillText(w,256,230+j*160,450))}
    else{
      const letter=text.length===1,size=letter?470:390,base=letter?420:360;flat.font='900 '+size+'px Arial'
      const wide=letter?0:flat.measureText('0').width+6;[...text].forEach((c,j)=>{
        const x=256+(j-(text.length-1)/2)*wide
        flat.fillStyle='#fff';flat.fillText(c,x,base);if(c!=='1'){flat.fillStyle='#000';flat.fillRect(x-9,0,18,430)}
      })
      if(!letter&&i<14){flat.fillStyle='#fff';flat.fillRect(36,404,440,14);flat.font='bold 52px Arial';flat.fillText(i<6?'S E C T O R':'M E T R E S',256,474)}
    }
    flat.restore()
  })
  ctx.filter='blur(4px)';ctx.drawImage(flat.canvas,0,0)
  const t=new T.CanvasTexture(ctx.canvas);t.anisotropy=8
  return t
}
// What is painted on the floor, and the metal let into it. Every mark is a distance, so it is sharp at any size.
//   Marks m=marks(p,gap,dx,dy)   p metres, gap metres to the nearest hatch of a piece of cover (negative inside),
//                                dx and dy how p changes from pixel to pixel
//   m.paint  its colour, m.cover how much of the spot it covers, before wear
//   m.metal  bare steel of a rail,  m.gap  a dark joint or groove
//   m.drain  a grating over a drain,  m.bars  its bars, the rest is a hole
export const marksGLSL=`
#ifndef MARKS
#define MARKS
uniform sampler2D stencil;
struct Marks{vec3 paint;float cover,metal,gap,drain,bars;};
float line(float d,float w,float f){return clamp((min(d+f*.5,w)-max(d-f*.5,-w))/f,0.,1.);}
float dash(float x,float period,float duty,float f){
  return mix(line(mod(x+.5*period,period)-.5*period,period*duty*.5,f),duty,smoothstep(.4,.9,f/period));
}
float glyph(vec2 p,float n,float f){
  vec2 c=clamp(p,.004,.996);
  float v=textureLod(stencil,vec2(mod(n,4.)+c.x,3.-floor(n/4.)+c.y)*.25,clamp(log2(f*512.),0.,8.)).r;
  return clamp((v-.5)/clamp(f*50.,.02,1.)+.5,0.,1.)*step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5);
}
Marks marks(vec2 p,float gap,vec2 dx,vec2 dy){
  const vec3 CHALK=vec3(.5,.51,.48),OCHRE=vec3(.6,.28,.045),COAL=vec3(.012,.014,.018),EAST=vec3(.05,.36,.36),WEST=vec3(.55,.12,.03);
  float r=length(p),bearing=atan(p.x,p.y);
  vec2 er=p/max(r,.001),et=vec2(er.y,-er.x);
  #define FOOT(a) max(abs(dot(dx,a))+abs(dot(dy,a)),.0004)
  float fr=FOOT(er),ft=FOOT(et),fx=FOOT(vec2(1.,0.)),fz=FOOT(vec2(0.,1.)),fp=max(fx,fz);
  float chalk=0.,ochre=0.,coal=0.,side=0.,metal=0.,groove=0.;
  vec2 a=abs(p);
  // Rings with their distances, and the line between the two halves.
  float open=step(9.5,a.x);
  chalk=max(chalk,line(r-30.,.14,fr)*step(1.6,a.x)*step(12.,abs(a.y-34.)+a.x*.0));
  chalk=max(chalk,line(r-60.,.18,fr)*step(1.6,a.x));chalk=max(chalk,line(r-90.,.18,fr)*step(1.6,a.x)*step(15.5,length(vec2(a.x-88.,a.y))));
  chalk=max(chalk,line(r-60.9,.5,fr)*dash(bearing*60.,3.14159,.05,ft));chalk=max(chalk,line(r-91.,.6,fr)*dash(bearing*90.,3.14159,.035,ft)*step(16.,length(vec2(a.x-88.,a.y))));
  chalk=max(chalk,line(a.x-.42,.1,fx)*line(a.y-79.,31.,fz)*step(9.,abs(a.y-76.)));
  float mine=p.y<0.?-1.:1.;
  chalk=max(chalk,glyph(vec2(mine*p.x-4.8,(r<76.?63.4:93.8)-a.y)/3.6+.5,r<76.?12.:13.,fp/3.6)*step(5.,a.y-50.));
  chalk=max(chalk,glyph(vec2(p.x<0.?p.y-4.8:-p.y-4.8,33.2-a.x)/3.6+.5,11.,fp/3.6));
  // Six sectors, numbered to be read from the seats behind them.
  float six=floor(bearing/1.0471976+.5),b=six*1.0471976;vec2 s=mat2(cos(b),sin(b),-sin(b),cos(b))*p;
  chalk=max(chalk,glyph(vec2(s.x,76.-s.y)/15.+.5,mod(six+6.,6.),max(fr,ft)/15.));
  // The corners: a ring in the colour of the side, eight hatches for the crews, and four rails.
  vec2 c=vec2(a.x-88.,p.y);float rc=length(c),bc=atan(c.y,c.x),sq=max(abs(c.x),abs(c.y));
  float away=step(5.9,sq);
  side=max(side,line(rc-13.4,.34,fp));chalk=max(chalk,line(rc-14.1,.09,fp));
  float hc=(fract(bc*1.2732395+.5)-.5)*.7853982*rc;
  float hatch=max(abs(hc)-1.7,abs(rc-10.4)-1.9);
  groove=max(groove,line(hatch,.045,fp)*away);ochre=max(ochre,line(hatch+.3,.09,fp)*away);groove=max(groove,line(hc,.03,fp)*step(hatch,0.)*away);
  ochre=max(ochre,line(sq-6.3,.42,fp)*dash(c.x+c.y,1.5,.5,fp));coal=max(coal,line(sq-6.3,.42,fp)*(1.-dash(c.x+c.y,1.5,.5,fp)));
  float rail=line(a.y-${RAILS.toFixed(1)},.09,fz)*step(5.6,abs(c.x))*step(74.,a.x)+line(abs(c.x)-${RAILS.toFixed(1)},.09,fx)*step(5.6,a.y)*step(rc,13.);
  float slot=line(a.y-${(RAILS-.17).toFixed(2)},.07,fz)*step(5.6,abs(c.x))*step(74.,a.x)+line(abs(c.x)-${(RAILS-.17).toFixed(2)},.07,fx)*step(5.6,a.y)*step(rc,13.);
  metal=max(metal,min(rail,1.));groove=max(groove,min(slot,1.));
  // The way in from the gates.
  chalk=max(chalk,line(a.y-7.6,.13,fz)*line(a.x-112.,9.,fx)*dash(a.x,3.,.66,fx));
  float arrow=a.y*.55+a.x-114.;ochre=max(ochre,line(arrow,.55,fx+fz)*step(a.y,2.4));
  // Where the cranes set the racks down.
  vec2 q=vec2(p.x,a.y-34.);float pad=length(q);
  chalk=max(chalk,line(pad-6.8,.16,fp));chalk=max(chalk,line(pad-4.4,.1,fp)*step(.9,min(abs(q.x),abs(q.y))));
  chalk=max(chalk,(line(q.x,.1,fx)*line(a.y-34.,2.,fz)+line(q.y,.1,fz)*line(q.x,2.,fx)));
  float haz=line(pad-8.2,.6,fp),hs=dash(atan(q.y,q.x)*8.2+(pad-8.2),2.5761,.5,fp);
  ochre=max(ochre,haz*hs);coal=max(coal,haz*(1.-hs));
  chalk=max(chalk,glyph(vec2(mine*p.x-12.4,34.-a.y)/5.+.5,p.y>0.?6.:7.,fp/5.));
  // Hatches that cover rises from: a joint, and a worn yellow frame around it.
  groove=max(groove,line(gap,.06,fp)*step(-.9,gap));ochre=max(ochre,line(gap-.62,.13,fp));
  // The middle closes like an iris when the reactor has sunk away.
  float leaf=bearing*1.9098593+r*.09;
  groove=max(groove,line((fract(leaf)-.5)*r*.5236,.05,fp)*step(r,9.)*step(1.2,r));groove=max(groove,line(r-9.1,.07,fr)+line(r-1.2,.05,fr));
  // Edges of the steel, and the drains.
  groove=max(groove,line(r-20.,.06,fr)+line(r-114.,.05,fr)*step(15.,rc)*step(5.,a.y)+line(rc-14.45,.06,fp)*step(5.,min(a.y,99.)));
  float drain=line(r-104.,.4,fr)+line(r-72.,.4,fr)+line(r-11.6,.34,fr);
  float bars=max(dash(r,.16,.42,fr),dash(bearing*r,.62,.1,ft));groove=max(groove,line(r-104.,.46,fr)+line(r-72.,.46,fr)+line(r-11.6,.4,fr)-drain);
  // Hazard bands around the reactor and at the edge of the arena.
  float band=line(r-115.,1.05,fr),moat=line(r-13.1,.75,fr);
  float s1=dash(bearing*115.+(r-115.),3.4413,.5,fr+ft),s2=dash(bearing*13.1+(r-13.1),2.0577,.5,fr+ft);
  ochre=max(ochre,band*s1+moat*s2);coal=max(coal,band*(1.-s1)+moat*(1.-s2));chalk=max(chalk,line(abs(r-115.)-1.3,.08,fr));
  float sum=chalk+ochre+coal+side;
  return Marks((CHALK*chalk+OCHRE*ochre+COAL*coal+(p.x*home>0.?EAST:WEST)*side)/max(sum,.001),min(sum,1.),metal,min(groove,1.),min(drain,1.),bars);
}
#endif
`

// The marks in the shape that floorMaterial() asks for: colour and cover, how much steel, how low.
export const floorLook={
  marks:`uniform sampler2D lay;uniform float home;vec3 lies;
${marksGLSL}
vec4 floorMarks(vec2 p,float gap,vec2 dx,vec2 dy){
  Marks m=marks(p,gap,dx,dy);
  vec3 c=mix(m.paint,vec3(.27,.28,.29),m.metal);float a=max(m.cover,m.metal);
  c=mix(c,vec3(.02)+.07*m.bars,m.drain);a=max(a,m.drain);
  return vec4(mix(c,vec3(.004),m.gap),max(a,m.gap));
}`,
  // The concrete of a working deck is dark, darkest where most of the fighting is.
  // Hatches lie at .35: concrete, but painted over darker still.
  call:'lies.b>.002?floorMarks(p,past1.a*5.-1.,dx,dy):vec4(0.);ground*=mix(.8,1.18,smoothstep(.25,.75,texture2D(grit,p/83.).r*.7+texture2D(grit,p/29.+.4).a*.3))*mix(.72,1.,smoothstep(20.,112.,r))*(lies.r>.2?.55:1.)',plate:'step(.45,(lies=texture2D(lay,p/span+.5).rgb).r)',water:'(lies.g-.3)*.55'
}
export function lift(k){
  // The plate, flush with the floor, on four legs. Its centre is the origin.
  const s=LIFT
  k.box('steel',[0,-.35,0],[s*2,.7,s*2],{bevel:.03,skip:'y-'})
  for(const [x,z,w,d] of [[0,1,2,.5],[0,-1,2,.5],[1,0,.5,2],[-1,0,.5,2]])for(let i=0;i<8;i++){const t=(-1+(i+.5)/4)*(s-.3);if(i%2)k.box('yellow',[x?x*(s-.45):t,.004,z?z*(s-.45):t],[x?.6:s/4-.1,.01,z?.6:s/4-.1],{skip:'y-'})}
  for(const x of [-1,0,1])for(const z of [-1,0,1])if(x||z)k.box('gap',[x*2.6,.003,z*2.6],[x?.04:2.6*2,.008,x?2.6*2:.04],{skip:'y-'})
  for(const x of [-1,1])for(const z of [-1,1]){k.tube('galvan',[x*3.6,-15,z*3.6],[x*3.6,-.7,z*3.6],.42,10);k.box('girder',[x*3.6,-1.1,z*3.6],[1.4,.8,1.4],{bevel:.08,skip:'y+'})}
  for(const x of [-1,1])k.box('girder',[x*3.6,-1.2,0],[.7,1,s*2-.4],{skip:'y+'})
  for(const z of [-1,1])k.box('girder',[0,-1.2,z*3.6],[s*2-.4,1,.7],{skip:'y+'})
}
export function pit(k){
  const s=LIFT+.06,h=15.4
  for(let i=0;i<4;i++){
    const w=k.at([0,0,0],[0,i*Math.PI/2,0])
    w.face('concrete',[[s,-h,s],[-s,-h,s],[-s,-.5,s],[s,-.5,s]]);w.face('iron',[[s,-.5,s],[-s,-.5,s],[-s,0,s],[s,0,s]])
    for(const x of [-1,1])w.box('girder',[x*2.4,-h/2,s-.12],[.5,h,.24],{skip:'z+ y- y+'})
    for(const y of [-2.2,-6.4,-10.6]){w.box('lamp',[0,y,s-.08],[1.5,.16,.12],{skip:'z+'});w.box('iron',[0,y+.2,s-.12],[1.8,.12,.24],{skip:'z+'})}
    for(let j=0;j<6;j++)w.box(j%2?'iron':'yellow',[(j-2.5)*1.83,-.95,s-.05],[1.8,.7,.08],{skip:'z+'})
  }
  k.face('damp',[[-s,-h,s],[s,-h,s],[s,-h,-s],[-s,-h,-s]])
}
export const parts={lift,pit}
export const piece=(name,fine)=>build(parts[name],name,fine)
