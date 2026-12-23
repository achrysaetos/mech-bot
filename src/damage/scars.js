// The marks of a fight on the surface of a mech: bullet holes, gouges, burns, stripped paint and
// soot. Two small volumes in the rest pose of the mech tell the material what is near a point. One
// lists the wounds of each cell, and the material draws those sharp at any distance. The other
// holds soot and lost paint, which only ever add up. The list of wounds is plain data, so the marks
// can be saved, and taken off a part again.
import * as T from 'three'

const {min,max,floor,ceil,round}=Math
export const POCK=0,CRATER=1,BURN=2,TEAR=3,GOUGE=4,DENT=5
// The `wear` texture of a mech view. Row 0 has one texel per bone: char, flash, hot, and the part
// that the bone belongs to. Row 1 has one per part: primer, lights out. The rows below hold the wounds.
export const WIDE=256,ROWS=6,MOST=255
const CELL=.3,GRID=.17
// However long the fight, paint shows through the soot and stays between the bare patches.
const SOOT=125,STRIP=102

const nothing=(format,type,internal)=>{
  const t=new T.Data3DTexture(new Uint8Array(4),1,1,1)
  t.format=format;t.type=type
  if(internal)t.internalFormat=internal
  t.needsUpdate=true
  return t
}
// Uniforms for the material of one mech. They cost nothing until its first wound.
export const controls=()=>({
  scarCells:{value:nothing(T.RGBAIntegerFormat,T.UnsignedByteType,'RGBA8UI')},scarField:{value:nothing(T.RGBAFormat,T.UnsignedByteType)},
  scarLow:{value:new T.Vector3()},scarSpan:{value:new T.Vector3(1,1,1)},scarClock:{value:0}
})

export class Scars{
  // `wear` is the texture of the view, `u` its controls(), `box` the mech in its rest pose.
  constructor(wear,u,box){
    Object.assign(this,{wear,u,box,list:[],free:null,ids:null,next:1,dirty:false})
    this.low=box.min.clone().addScalar(-.6);this.span=box.getSize(new T.Vector3()).addScalar(1.2)
  }
  volumes(){
    if(this.cells)return
    const {span,u}=this,dims=size=>span.toArray().map(n=>ceil(n/size)),make=(d,...kind)=>{
      const t=new T.Data3DTexture(new Uint8Array(d[0]*d[1]*d[2]*4),...d)
      Object.assign(t,{format:kind[0],type:T.UnsignedByteType,minFilter:kind[1],magFilter:kind[1],unpackAlignment:1})
      if(kind[2])t.internalFormat=kind[2]
      return t
    }
    this.cd=dims(CELL);this.fd=dims(GRID)
    // Whole cells, so that both volumes and the material agree on where a cell is.
    this.cs=span.toArray().map((n,i)=>n/this.cd[i]);this.fs=span.toArray().map((n,i)=>n/this.fd[i])
    this.cells=make(this.cd,T.RGBAIntegerFormat,T.NearestFilter,'RGBA8UI');this.field=make(this.fd,T.RGBAFormat,T.LinearFilter)
    this.cells.needsUpdate=this.field.needsUpdate=true
    u.scarCells.value.dispose();u.scarField.value.dispose()
    u.scarCells.value=this.cells;u.scarField.value=this.field;u.scarLow.value.copy(this.low);u.scarSpan.value.copy(span)
  }
  // wound: {part (index), at, normal, dir, r, kind, stretch, seed, born, heat, soot, strip, wide}
  // `wide` is the radius of the soot. With `mark:false` it leaves only soot and stripped paint.
  add(w){
    this.volumes();this.list.push(w);this.draw(w);this.dirty=true
    return w
  }
  draw(w){
    this.splat(w)
    if(w.mark===false)return
    const {data}=this.wear.image,id=w.id=this.next
    this.next=this.next%MOST+1
    const old=this.ids?.[id]
    if(old)this.unlist(old)
    ;(this.ids??=[])[id]=w
    data.set([...w.at,w.r,...w.normal,w.kind,...w.dir,w.stretch||1,w.part,w.seed,w.born,w.heat||0],(2*WIDE+(id-1)*4)*4)
    this.around(w.at,w.r*1.7,this.cd,this.cs,(i,cell)=>{
      const d=this.cells.image.data
      for(let k=0;k<4;k++)if(!d[i+k]){d[i+k]=id;return}
      // Full: the smallest wound here gives way, if it is smaller than this one or older.
      let least=0
      for(let k=1;k<4;k++)if((this.ids[d[i+k]]?.r??0)<(this.ids[d[i+least]]?.r??0))least=k
      if((this.ids[d[i+least]]?.r??0)<=w.r*1.2)d[i+least]=id
    })
  }
  unlist(w){this.around(w.at,w.r*1.7,this.cd,this.cs,i=>{const d=this.cells.image.data;for(let k=0;k<4;k++)if(d[i+k]===w.id)d[i+k]=0})}
  around(at,r,dims,size,fn){
    const lo=[0,1,2].map(k=>max(0,floor((at[k]-r-this.low.getComponent(k))/size[k]))),hi=[0,1,2].map(k=>min(dims[k]-1,floor((at[k]+r-this.low.getComponent(k))/size[k])))
    for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++)fn((x+dims[0]*(y+dims[1]*z))*4,[x,y,z])
  }
  splat({at,wide,r,soot=0,strip=0}){
    if(!soot&&!strip)return
    const R=(wide??r*2)+GRID*.5,{data}=this.field.image,{fd,fs}=this,low=this.low.toArray()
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
        if(data[i]<SOOT)data[i]+=round((SOOT-data[i])*min(1,soot*g))
        if(data[i+1]<STRIP)data[i+1]+=round((STRIP-data[i+1])*min(1,strip*2*g))
      }
    }
  }
  // Take the marks off some parts and draw the others again.
  clear(parts){
    const gone=new Set(parts),kept=this.list.filter(w=>!gone.has(w.part))
    if(kept.length===this.list.length)return
    this.load(kept)
  }
  load(list){
    if(this.cells){this.cells.image.data.fill(0);this.field.image.data.fill(0)}
    this.wear.image.data.fill(0,2*WIDE*4)
    this.list=[];this.ids=[];this.next=1;this.dirty=true
    for(const w of list)this.add(w)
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
  vScar.x=texelFetch(wear,ivec2(int(skinIndex.x),0),0).w;
  vScar.y=texelFetch(wear,ivec2(int(vScar.x+.5),1),0).x;
  vScar.z=texelFetch(wear,ivec2(int(skinIndex.x),0),0).x;
  vScar.w=texelFetch(wear,ivec2(int(vScar.x+.5),1),0).y;
`
// Fragment shader. Call scars() after the paint and its everyday wear, before the lights. `ember` is the
// light that the surface gives off itself: marks put lamps out and hot metal adds to it.
export const scarsGLSL=`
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
// The light of hot steel, from yellow over red to nothing.
vec3 hotSteel(float h){h=max(0.,h*1.3-.3);return vec3(3.4*h*h,1.15*h*h*h*h,.35*h*h*h*h*h);}
void scars(inout vec3 albedo,inout float roughness,inout float metalness,inout vec3 lip,inout vec3 ember,vec3 p,vec3 n,float cavity,sampler2D enamel){
  ember*=1.-vScar.w;
  vec4 field=texture(scarField,(p-scarLow)/scarSpan);
  uvec4 near=texelFetch(scarCells,ivec3((p-scarLow)/scarSpan*vec3(textureSize(scarCells,0))),0);
  if(field.r+field.g+vScar.y+vScar.z<.004&&near==uvec4(0u))return;
  vec4 broad=scarGrain(enamel,p*.31,n),small=scarGrain(enamel,p*1.37+.37,n);
  float big=(broad.r-.5)*2.2,fine=(small.r-.5)*2.2;
  // How far a point is into the bare steel, the primer, a hole and the soot.
  float peel=field.g*1.5-.62-big*.75-fine*.42;
  float bare=smoothstep(0.,.06,peel),primer=smoothstep(-.085,-.035,peel),hole=0.,burnt=0.,soot=field.r*max(.2,1.05+big*1.1+fine*.7),fresh=0.;
  vec3 glow=vec3(0.);
  lip+=(small.yzw-vec3(.5,.5,0.))*.3*bare;
  for(int i=0;i<4;i++){
    int id=int(near[i]);
    if(id==0)continue;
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
    // Rays of a ragged star, different for each wound.
    vec3 side=normalize(abs(face.y)<.9?cross(vec3(0.,1.,0.),face.xyz):vec3(1.,0.,0.)),up=cross(face.xyz,side);
    float turn=atan(dot(way,up),dot(way,side)),seed=more.y*6.2832;
    float star=sin(turn*5.+seed)*.09+sin(turn*9.-seed*3.)*.07+sin(turn*17.+seed*7.)*.05;
    float l=raw*(1.+star+big*.22+fine*.3),kind=face.w;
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
      glow+=hotSteel(heat*(1.-smoothstep(bite-.14,bite+.1,l)));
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
      glow+=hotSteel(heat*(.72+.9*fine)*(smoothstep(.2,.45,l)-smoothstep(.45,.8,l+fine*.3)));
    }else if(kind<4.5){
      // A graze: a long bright scratch that is deepest where it starts.
      float cut=1.-smoothstep(.2,.32,l+.12*sin(along*40./r)*fine);
      fresh=max(fresh,cut);bare=max(bare,1.-smoothstep(.42,.52,l));primer=max(primer,1.-smoothstep(.62,.72,l));
      lip+=way*.8*(smoothstep(.22,.34,l)*(1.-smoothstep(.4,.6,l))-(1.-smoothstep(.1,.25,l)));
      soot=max(soot,.3*exp(-raw*raw*2.));
      glow+=hotSteel(heat*cut);
    }else{
      // A dent: the paint has cracked along the folds.
      float fold=smoothstep(.1,.04,abs(l-.92))+smoothstep(.08,.03,abs(l-.55));
      bare=max(bare,fold*step(.0,fine+.12));primer=max(primer,fold);
      soot=max(soot,.3*exp(-raw*raw));
    }
  }
  ember=ember*(1.-max(hole,max(bare,.9*burnt)))+glow;
  // Paint, then primer, then steel, then what the fire did to all of them.
  if(vScar.y>0.){
    // Sprayed on in a hurry: only on what was painted before, thin in places. Bare metal and seals stay.
    float seam=clamp(vScar.y+big*.35+fine*.2,0.,1.)*(1.-step(.55,metalness))*smoothstep(.012,.05,dot(albedo,vec3(.3,.5,.2)));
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
  albedo=mix(albedo,vec3(.004),hole);roughness=mix(roughness,1.,hole);metalness*=1.-hole;
}
`
