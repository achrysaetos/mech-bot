// The marks of a fight on the surface of a mech: bullet holes, gouges, burns, stripped paint and
// soot. Two small volumes in the rest pose of the mech tell the material what is near a point. One
// lists the wounds of each cell, and the material draws those sharp at any distance. The other
// holds soot and lost paint, which only ever add up. The list of wounds is plain data, so the marks
// can be saved, and taken off a part again.
import * as T from 'three'

const {min,max,abs,floor,ceil,round}=Math
export const POCK=0,CRATER=1,BURN=2,TEAR=3,GOUGE=4,DENT=5,OPEN=6,RUN=7
// The `wear` texture of a mech view. Row 0 has one texel per bone: char, flash, hot, and the part
// that the bone belongs to, and a quarter more for metal that has come loose. Row 1 has one per part: primer, lights out, and whether the part is new.
// The rows below hold the wounds that can be seen.
export const WIDE=256,ROWS=6,MOST=255
const CELL=.3,GRID=.17,SLOTS=8
// However long the fight, paint shows through the soot and stays between the bare patches.
const SOOT=125,STRIP=102
// How far each kind of mark reaches, in radii, and how much it counts when there is no room for all.
const REACH=[1.6,1.6,1.4,1.5,1.25,1.3,1.3,1.05],WORTH=[1,1.5,1.5,6,.7,1.2,99,20]

const nothing=(format,type,internal,array=new Uint8Array(4))=>{
  const t=new T.Data3DTexture(array,1,1,1)
  t.format=format;t.type=type
  if(internal)t.internalFormat=internal
  t.needsUpdate=true
  return t
}
// Uniforms for the material of one mech. They cost nothing until its first wound.
export const controls=()=>({
  scarCells:{value:nothing(T.RGBAIntegerFormat,T.UnsignedShortType,'RGBA16UI',new Uint16Array(4))},scarField:{value:nothing(T.RGBAFormat,T.UnsignedByteType)},
  scarLow:{value:new T.Vector3()},scarSpan:{value:new T.Vector3(1,1,1)},scarClock:{value:0}
})

const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export class Scars{
  // `wear` is the texture of the view, `u` its controls(), `box` the mech in its rest pose, and
  // boxes(part) the boxes around the pieces of a part.
  constructor(wear,u,box,boxes){
    Object.assign(this,{wear,u,box,boxes,list:[],ids:[],fresh:new Set(),dirty:false})
    this.low=box.min.clone().addScalar(-.6);this.span=box.getSize(new T.Vector3()).addScalar(1.2)
  }
  volumes(){
    if(this.cells)return
    const {span,u}=this,dims=size=>span.toArray().map(n=>ceil(n/size)),make=(array,d,...kind)=>{
      const t=new T.Data3DTexture(array,...d)
      Object.assign(t,{format:kind[0],type:kind[1],minFilter:kind[2],magFilter:kind[2],unpackAlignment:1})
      if(kind[3])t.internalFormat=kind[3]
      return t
    }
    this.cd=dims(CELL);this.fd=dims(GRID)
    // Whole cells, so that both volumes and the material agree on where a cell is.
    this.cs=span.toArray().map((n,i)=>n/this.cd[i]);this.fs=span.toArray().map((n,i)=>n/this.fd[i])
    const size=d=>d[0]*d[1]*d[2]*4
    this.cells=make(new Uint16Array(size(this.cd)),this.cd,T.RGBAIntegerFormat,T.UnsignedShortType,T.NearestFilter,'RGBA16UI')
    this.field=make(new Uint8Array(size(this.fd)),this.fd,T.RGBAFormat,T.UnsignedByteType,T.LinearFilter)
    // Eight wounds for each cell, one byte each. The first empty one ends the list.
    this.slots=new Uint8Array(this.cells.image.data.buffer)
    this.cells.needsUpdate=this.field.needsUpdate=true
    u.scarCells.value.dispose();u.scarField.value.dispose()
    u.scarCells.value=this.cells;u.scarField.value=this.field;u.scarLow.value.copy(this.low);u.scarSpan.value.copy(span)
  }
  // wound: {part (index), at, normal, dir, r, kind, stretch, seed, born, heat, soot, strip, wide}. An OPEN one has what
  // lies behind it as a tenth of dir[0], see hollow(). A RUN is fluid on its way down along dir: `born` is how many metres it
  // has come before this strip starts, and `heat` how many it has come so far.
  // `wide` is the radius of the soot. With `mark:false` it leaves only soot and stripped paint.
  add(w){
    this.volumes();this.list.push(w);this.splat(w)
    if(w.mark!==false)this.draw(w)
    this.dirty=true
    // Only the soot of the oldest is left by now, and that is in the volume.
    if(this.list.length>1500)this.list.splice(this.list.findIndex(o=>!o.id&&!o.renew),1)
    return w
  }
  // Every cell that a mark touches: a flat box round it, long where the mark is long.
  around(w,reach,fn){
    const {cd,cs,low}=this,n=w.normal,d=dot3(w.dir,w.dir)>.5?w.dir:abs(n[1])<.9?[n[2],0,-n[0]]:[1,0,0],long=Math.hypot(...d)||1
    const axes=[d.map(x=>x/long),null,n],half=[reach*w.r*(w.stretch||1),reach*w.r,w.r*1.1+.1];axes[1]=cross3(n,axes[0])
    const o=low.toArray(),wide=[0,1,2].map(k=>axes.reduce((sum,a,i)=>sum+abs(a[k])*half[i],0)),lo=wide.map((r,k)=>max(0,floor((w.at[k]-r-o[k])/cs[k]))),hi=wide.map((r,k)=>min(cd[k]-1,floor((w.at[k]+r-o[k])/cs[k])))
    const room=axes.map((a,i)=>half[i]+(abs(a[0])*cs[0]+abs(a[1])*cs[1]+abs(a[2])*cs[2])/2)
    for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
      const c=[o[0]+(x+.5)*cs[0]-w.at[0],o[1]+(y+.5)*cs[1]-w.at[1],o[2]+(z+.5)*cs[2]-w.at[2]]
      if(axes.every((a,i)=>abs(dot3(c,a))<=room[i]))fn((x+cd[0]*(y+cd[1]*z))*SLOTS)
    }
  }
  worth(w){return WORTH[w.kind]*w.r}
  // Show a mark. Where there are too many, the least of them goes, whole, or else this one does.
  draw(w){
    const {slots,ids}=this,mine=this.worth(w)*1.2,out=new Set(),less=list=>list.reduce((a,b)=>this.worth(b)<this.worth(a)?b:a)
    let full=false
    this.around(w,1,i=>{
      if(!slots[i+SLOTS-1]||full)return
      const here=[...slots.subarray(i,i+SLOTS)].map(id=>ids[id])
      if(here.some(o=>out.has(o)))return
      const least=less(here)
      if(this.worth(least)>mine)full=true;else out.add(least)
    })
    if(full)return
    for(const o of out)this.hide(o)
    let id=1
    while(ids[id])id++
    if(id>MOST){
      const least=less(ids.filter(Boolean))
      if(this.worth(least)>mine)return
      id=least.id;this.hide(least)
    }
    w.id=id;ids[id]=w
    this.wear.image.data.set([...w.at,w.r,...w.normal,w.kind,...w.dir,w.stretch||1,w.part,w.seed,w.born,w.heat||0],(2*WIDE+(id-1)*4)*4)
    this.around(w,REACH[w.kind],i=>{for(let k=i;k<i+SLOTS;k++)if(!slots[k]){slots[k]=id;return}})
  }
  // Let a mark glow as brightly as whoever placed it says, from 0 to 1, and not by its age.
  heat(w,heat){
    if(!w.id||w.heat===heat)return
    w.heat=heat;this.wear.image.data[(2*WIDE+(w.id-1)*4+3)*4+3]=heat;this.wear.needsUpdate=true
  }
  drop(w){if(w.id)this.hide(w);this.list=this.list.filter(o=>o!==w);this.dirty=true}
  hide(w){
    const {slots}=this
    this.around(w,REACH[w.kind],i=>{
      const k=slots.subarray(i,i+SLOTS).indexOf(w.id)
      if(k<0)return
      slots.copyWithin(i+k,i+k+1,i+SLOTS);slots[i+SLOTS-1]=0
    })
    this.ids[w.id]=undefined;w.id=0
  }
  // Soot does not know what it lies on. So the volume has it twice: for the parts that the mech came
  // with, and for the new ones, which start clean between neighbours that stay as they are.
  splat({at,wide,r,soot=0,strip=0}){
    if(!soot&&!strip)return
    const R=(wide??r*2)+GRID*.5,{data}=this.field.image,{fd,fs}=this,low=this.low.toArray(),twice=this.fresh.size>0
    const lo=low.map((n,k)=>max(0,ceil((at[k]-R-n)/fs[k]-.5))),hi=low.map((n,k)=>min(fd[k]-1,floor((at[k]+R-n)/fs[k]-.5)))
    const off=(k,i)=>(low[k]+(i+.5)*fs[k]-at[k])**2
    for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++){
      const flat=off(2,z)+off(1,y)
      if(flat>R*R)continue
      for(let x=lo[0],i=(lo[0]+fd[0]*(y+fd[1]*z))*4;x<=hi[0];x++,i+=4){
        const f=1-Math.sqrt(flat+off(0,x))/R
        if(f<=0)continue
        const g=f*f*(3-2*f)
        // Each layer covers a share of what is still clean.
        for(let k=i;k<(twice?i+4:i+2);k+=2){
          if(data[k]<SOOT)data[k]+=round((SOOT-data[k])*min(1,soot*g))
          if(data[k+1]<STRIP)data[k+1]+=round((STRIP-data[k+1])*min(1,strip*2*g))
        }
      }
    }
  }
  // These parts are new: no marks, and no soot of what was there before.
  renew(parts){
    if(!this.cells)return
    const own=new Set(parts),{data}=this.field.image,{fd,fs}=this,low=this.low.toArray()
    for(const w of this.list)if(own.has(w.part)){
      if(w.id)this.hide(w)
      w.mark=false;w.part=-1
    }
    if(this.fresh.size)for(const part of parts)for(const box of this.boxes(part)){
      const lo=box.min.toArray().map((n,k)=>max(0,floor((n-low[k])/fs[k]-1))),hi=box.max.toArray().map((n,k)=>min(fd[k]-1,ceil((n-low[k])/fs[k])))
      for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0],i=(lo[0]+fd[0]*(y+fd[1]*z))*4;x<=hi[0];x++,i+=4)data[i+2]=data[i+3]=0
    }
    for(const part of parts){this.fresh.add(part);this.wear.image.data[(WIDE+part)*4+2]=1}
    this.list.push({renew:[...parts],part:-1});this.dirty=true
  }
  load(list){
    if(this.cells){this.cells.image.data.fill(0);this.field.image.data.fill(0)}
    const {data}=this.wear.image
    data.fill(0,2*WIDE*4)
    for(const part of this.fresh)data[(WIDE+part)*4+2]=0
    this.list=[];this.ids=[];this.fresh.clear();this.dirty=true
    for(const w of list)w.renew?this.renew(w.renew):this.add({...w})
  }
  // At most one upload for each picture.
  update(clock){
    this.u.scarClock.value=clock
    if(!this.dirty)return
    this.dirty=false
    if(this.cells)this.cells.needsUpdate=this.field.needsUpdate=true
    this.wear.needsUpdate=true
  }
  dispose(){this.u.scarCells.value.dispose();this.u.scarField.value.dispose()}
}

// Vertex shader: declarations, and the lines for main(). The material declares `wear`.
export const vertexGLSL=`
varying vec4 vScar;
`
export const fillGLSL=`
  vec4 scarBone=texelFetch(wear,ivec2(int(skinIndex.x),0),0),scarPart=texelFetch(wear,ivec2(int(scarBone.w+.5),1),0);
  vScar=vec4(scarBone.w,scarPart.x+2.*scarPart.z,scarBone.x,scarPart.y);
`
// Fragment shader. Call scars() after the paint and its everyday wear, before the lights. `light` is what
// the surface gives off itself: marks put lamps out and hot metal adds to it. `gaze` is the way that the eye looks here.
export const scarsGLSL=`
vec3 ember(float hot);
varying vec4 vScar;
uniform highp sampler2D wear;
uniform highp usampler3D scarCells;
uniform sampler3D scarField;
uniform vec3 scarLow,scarSpan;
uniform float scarClock;
vec4 scarGrain(sampler2D e,vec3 p,vec3 n){
  vec3 w=pow(abs(n),vec3(5.));w/=dot(w,vec3(1.))+1e-4;
  // A little blurred: paint comes off in flakes and not in dust.
  return texture2D(e,p.zy,1.6)*w.x+texture2D(e,p.xz,1.6)*w.y+texture2D(e,p.xy,1.6)*w.z;
}
// The light of hot steel, from yellow over a dull red to nothing. ember() is in surface.js.
vec3 hotSteel(float h){return h<.02?vec3(0.):ember(mix(.52,.86,min(1.,h)))*smoothstep(.02,.2,h);}
// What the eye meets behind a torn hole. q is the place on the surface, e the way that the eye looks, both in radii from
// the middle of the hole with z out of the body. what is 0 for a reactor, 1 for a radiator, 2 for a joint or a breech.
// Returns the light, and leaves the colour of the metal in steel.
vec3 hollow(vec3 q,vec3 e,float what,float heat,float seed,out vec3 steel){
  e.z=min(e.z,-.12);e=normalize(e);steel=vec3(.012);
  vec3 fire=hotSteel(heat),glow;
  if(what>.5&&what<1.5){
    // Fins with the heat between them.
    vec3 w=q+e*max(0.,(-.1-q.z)/e.z);
    float fin=abs(fract(w.y*4.5+seed)-.5);
    if(fin<.17){steel=vec3(.1)*(.4+3.*fin);return fire*.12*heat;}
    w=q+e*max(0.,(-.55-q.z)/e.z);
    return fire*heat*(.35+.65*smoothstep(.1,.25,abs(fract(w.x*2.2)-.5)))*1.4;
  }
  // The hollow is a drum. Its ribs show how deep it is.
  float a=dot(e.xy,e.xy),b=dot(q.xy,e.xy),t=min((-1.15-q.z)/e.z,(sqrt(max(0.,b*b-a*(dot(q.xy,q.xy)-1.)))-b)/max(a,1e-4));
  vec3 w=q+e*max(t,0.),c=vec3(0.,0.,-.68);
  float rib=smoothstep(.12,.2,abs(fract(w.z*3.4)-.5))*smoothstep(.06,.12,abs(fract(atan(w.y,w.x)*1.59)-.5));
  // In the middle stands the vessel of the reactor, or lies the shaft of the joint.
  bool vessel=what<.5;
  vec3 o=vessel?q-c:(q-c).yxz,f=vessel?e:e.yxz;
  float R=vessel?.4:.3,k=dot(f.xz,f.xz),h=dot(o.xz,f.xz),root=h*h-k*(dot(o.xz,o.xz)-R*R);
  if(root>0.&&(-h-sqrt(root))/k<t){
    vec3 at=o+f*(-h-sqrt(root))/k;
    float face=abs(dot(at.xz,f.xz))/(R*sqrt(k)),hoop=vessel?smoothstep(.1,.17,abs(fract(at.y*3.1+seed)-.5)):exp(-at.y*at.y*7.);
    steel=vessel?vec3(.03)*(.3+face):vec3(.2,.195,.19)*face*face*(.7+.3*step(.3,fract(at.y*7.)))+.3*pow(face,30.);
    glow=fire*heat*hoop*(.25+.75*face)*(vessel?2.6:1.5);
  }else{
    float near=dot(w-c,w-c);
    steel=vec3(.03)*(.4+.6*rib)*exp(w.z);glow=fire*heat*heat*rib*.3/(.25+near*2.4);
  }
  // Broken pipes in front of it are dark against the light.
  for(int i=0;i<3;i++){
    float s=float(i)-1.,lean=sin(seed*9.+s*2.1)*.45;
    vec3 pipe=normalize(vec3(lean,1.,.12*s)),from=vec3(s*.42+.1*sin(seed*17.+s),0.,-.2-.07*s),side=cross(e,pipe),off=q-from;
    float gap=abs(dot(off,side))/length(side),up=dot(off+e*(-.2-.07*s-q.z)/e.z,pipe),stub=.15+.5*fract(seed*7.3+s*.37);
    if(gap<.055&&(up>stub||up<stub-.3)){steel=vec3(.05,.045,.042)*(1.2-gap*12.);glow*=.03;}
  }
  return glow;
}
void scars(inout vec3 albedo,inout float roughness,inout float metalness,inout vec3 lip,inout vec3 light,vec3 p,vec3 n,float cavity,vec3 gaze,sampler2D enamel){
  // Metal that has come loose has no power and no machinery behind it.
  bool loose=fract(vScar.x+.01)>.125;
  light*=loose?0.:1.-vScar.w;
  vec4 both=texture(scarField,(p-scarLow)/scarSpan);
  bool renewed=vScar.y>1.5;
  vec2 field=renewed?both.ba:both.rg;
  float coat=renewed?vScar.y-2.:vScar.y;
  uvec4 near=texelFetch(scarCells,ivec3((p-scarLow)/scarSpan*vec3(textureSize(scarCells,0))),0);
  if(field.r+field.g+coat+vScar.z<.004&&near.x==0u)return;
  vec4 broad=scarGrain(enamel,p*.31,n),small=scarGrain(enamel,p*1.37+.37,n);
  float big=(broad.r-.5)*2.2,fine=(small.r-.5)*2.2;
  // How far a point is into the bare steel, the primer, a hole and the soot.
  float peel=field.g*1.5-.62-big*.75-fine*.42;
  float bare=smoothstep(0.,.06,peel),primer=smoothstep(-.085,-.035,peel),hole=0.,burnt=0.,wet=0.,soot=field.r*max(.2,1.05+big*1.1+fine*.7),fresh=0.;
  vec3 glow=vec3(0.),behind=vec3(.004);
  lip+=(small.yzw-vec3(.5,.5,0.))*.3*bare;
  for(int i=0;i<${SLOTS};i++){
    int id=int((near[i>>1]>>uint(8*(i&1)))&255u);
    if(id==0)break;
    ivec2 at=ivec2(((id-1)*4)%${WIDE},2+(id-1)*4/${WIDE});
    vec4 more=texelFetch(wear,at+ivec2(3,0),0);
    if(abs(more.x-vScar.x)>.5)continue;
    vec4 spot=texelFetch(wear,at,0),face=texelFetch(wear,at+ivec2(1,0),0),line=texelFetch(wear,at+ivec2(2,0),0);
    vec3 d=p-spot.xyz;
    float deep=dot(d,face.xyz),r=spot.w;
    if(abs(deep)>r*1.1+.1)continue;
    vec3 flat_=d-face.xyz*deep;
    float along=dot(flat_,line.xyz);
    vec3 bent=flat_-line.xyz*along*(1.-1./line.w);
    float raw=length(bent)/r;
    vec3 way=bent/max(length(bent),1e-4);
    if(face.w>6.5){
      // Tongues of uneven length, each one a rounded bead.
      vec3 over=cross(face.xyz,line.xyz);
      float a=dot(flat_,over)/r,s=more.y*31.,gone=more.z+along+r*line.w,wide=1.-a*a,way=.55*sin(a*5.+s)+.3*sin(a*11.-s*2.)+.15*sin(a*23.+s*3.);
      float film=smoothstep(0.,.12,more.w*(.62+.38*way)*sqrt(max(0.,wide))-gone+fine*.12)*step(.05,dot(n,face.xyz))*step(abs(along),r*line.w)*step(.05,more.w);
      wet=max(wet,film);lip+=over*film*(.5*cos(a*11.-s*2.)+.35*cos(a*23.+s*3.));
      continue;
    }
    // Rays of a ragged star, different for each wound.
    vec3 side=normalize(abs(face.y)<.9?cross(vec3(0.,1.,0.),face.xyz):vec3(1.,0.,0.)),up=cross(face.xyz,side);
    float turn=atan(dot(way,up),dot(way,side)),seed=more.y*6.2832;
    float star=sin(turn*5.+seed)*.09+sin(turn*9.-seed*3.)*.07+sin(turn*17.+seed*7.)*.05;
    float l=raw*(1.+star+big*.22+fine*.3),kind=face.w;
    if(loose&&kind>5.5)continue;
    float age=max(0.,scarClock-more.z),heat=more.w*exp(-age*(1.9-more.w));
    if(kind<1.5){
      // A shot that bit into the plate: a dark hole, a bright lip round it, and paint blown off.
      float bite=min(kind<.5?.34:.4,.17/r);
      hole=max(hole,1.-smoothstep(bite-.07,bite+.03,l));
      float rim=smoothstep(bite-.1,bite,l)*(1.-smoothstep(bite+.08,bite+.26,l));
      fresh=max(fresh,rim*(.75+.5*fine));
      bare=max(bare,1.-smoothstep(.6,.66,l+big*.16));primer=max(primer,1.-smoothstep(.78,.85,l+big*.12));
      // Splinters have scored the paint around, on some sides and not on others.
      float scratch=smoothstep(.5,.8,sin(turn*7.+seed*11.+fine*5.)*.55+sin(turn*19.+seed*5.)*.3+big*.8)*(1.-smoothstep(.75,1.2,raw))*step(.3,raw);
      bare=max(bare,scratch*.7);
      lip+=way*(-1.5*(1.-smoothstep(bite-.12,bite+.04,l))*smoothstep(.02,.14,l)+1.05*rim);
      soot=max(soot,(kind<.5?.45:.75)*exp(-raw*raw*1.7)*(.8+fine));
      // The edge is thin and holds the heat of the shot. The hole behind it is dark.
      glow+=hotSteel(heat*(.8+.7*fine+.3*big)*smoothstep(bite-.1,bite,l)*(1.-smoothstep(bite+.02,bite+.13,l)));
    }else if(kind<2.5){
      // A beam: slag in the middle, a swollen rim, and paint boiled away to a brown edge.
      float slag=1.-smoothstep(.34,.46,l),rim=smoothstep(.3,.42,l)*(1.-smoothstep(.5,.66,l));
      burnt=max(burnt,1.-smoothstep(.5,.78,l));
      hole=max(hole,.75*(1.-smoothstep(.16,.24,l)));
      bare=max(bare,rim);primer=max(primer,1.-smoothstep(.86,.98,l));
      lip+=way*(1.3*rim-1.1*slag*smoothstep(.02,.2,l))+(small.yzw-vec3(.5,.5,0.))*slag*.7;
      soot=max(soot,.85*exp(-raw*raw*1.1));
      glow+=1.8*hotSteel(heat*(1.05-smoothstep(.05,.62,l+fine*.12)));
    }else if(kind<3.5){
      // Round a hole that is really there: torn, twisted steel.
      bare=max(bare,1.-smoothstep(.86,.95,l));primer=max(primer,1.-smoothstep(1.02,1.12,l));
      fresh=max(fresh,(1.-smoothstep(.5,.8,l))*.8);
      burnt=max(burnt,.55*(1.-smoothstep(.3,.75,l)));
      lip+=(small.yzw-vec3(.5,.5,0.))*.9*(1.-smoothstep(.7,1.,l));
      soot=max(soot,.8*exp(-raw*raw*.8)*(.75+fine*.8));
      glow+=hotSteel(heat*(.8+.8*fine)*(smoothstep(.26,.44,l)-smoothstep(.44,.64,l+fine*.3+big*.2)));
    }else if(kind<4.5){
      // A graze: a long bright scratch that is deepest where it starts.
      float cut=1.-smoothstep(.2,.32,l+.12*sin(along*40./r)*fine);
      fresh=max(fresh,cut);bare=max(bare,1.-smoothstep(.42,.52,l));primer=max(primer,1.-smoothstep(.62,.72,l));
      lip+=way*.8*(smoothstep(.22,.34,l)*(1.-smoothstep(.4,.6,l))-(1.-smoothstep(.1,.25,l)));
      soot=max(soot,.3*exp(-raw*raw*2.));
      glow+=hotSteel(heat*cut);
    }else if(kind<5.5){
      // A dent: the paint has cracked along the folds.
      float fold=smoothstep(.1,.04,abs(l-.92))+smoothstep(.08,.03,abs(l-.55));
      bare=max(bare,fold*step(.0,fine+.12));primer=max(primer,fold);
      soot=max(soot,.3*exp(-raw*raw));
    }else{
      // The machinery lies open behind torn metal.
      float mouth=1.-smoothstep(.6,.65,l);
      if(mouth>0.)glow+=mouth*hollow(vec3(dot(d,side),dot(d,up),deep)/r,vec3(dot(gaze,side),dot(gaze,up),dot(gaze,face.xyz)),line.x*10.,more.w,more.y,behind);
      bare=max(bare,1.-smoothstep(.76,.84,l));fresh=max(fresh,(1.-smoothstep(.68,.8,l))*(.5+.5*fine));
      lip+=way*.9*(1.-smoothstep(.66,.84,l))*(1.-mouth);
      hole=max(hole,mouth);
      soot=max(soot,.95*exp(-raw*raw*.75)*(.8+fine*.5));
      glow+=hotSteel(more.w*.45*(1.-mouth)*(1.-smoothstep(.64,.74,l)));
    }
  }
  light=light*(1.-max(hole,max(bare,.9*burnt)))+glow;
  // Paint, then primer, then steel, then what the fire did to all of them.
  if(coat>0.){
    // Sprayed on in a hurry: only on what was painted before, thin in places. Bare metal and seals stay.
    float seam=clamp(coat+big*.35+fine*.2,0.,1.)*(1.-step(.55,metalness))*smoothstep(.012,.05,dot(albedo,vec3(.3,.5,.2)));
    albedo=mix(albedo,vec3(.118,.138,.058)*(1.+.3*fine+.35*big),seam);
    roughness=mix(roughness,.8,seam);
  }
  float painted=1.-step(.55,metalness);
  albedo=mix(albedo,vec3(.115,.062,.042)*(.9+.4*fine),primer*(1.-bare)*painted);
  roughness=mix(roughness,.8,primer*painted);
  vec3 steel=mix(vec3(.27,.255,.24),vec3(.43,.415,.395),fresh)*(.86+.34*fine+.2*big);
  albedo=mix(albedo,steel,bare);metalness=mix(metalness,1.,bare);roughness=mix(roughness,mix(.47,.36,fresh)-small.w*.12,bare);
  albedo=mix(albedo,vec3(.045,.038,.034)*(1.+.5*fine),burnt);roughness=mix(roughness,.72,burnt);metalness*=1.-.45*burnt;
  soot=clamp(max(soot,vScar.z*(.95+big*.7+fine*.25)),0.,1.);
  soot*=1.-.45*fresh;
  // Smoke darkens what is under it, and dulls its shine. Thin soot is brown.
  albedo*=exp(-soot*vec3(2.35,2.55,2.75));roughness=mix(roughness,.9,soot);metalness*=1.-.55*soot;
  // Oil lies on all of that: nearly black, and it mirrors the sky.
  albedo=mix(albedo,vec3(.012,.0075,.004),wet*.94);roughness=mix(roughness,.14,wet);metalness*=1.-wet;
  albedo=mix(albedo,behind,hole);roughness=mix(roughness,1.,hole);metalness*=1.-hole;
}
`
