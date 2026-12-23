// The drawing side of the effects: fixed pools of puffs, streaks, flares and floor marks, one draw
// call each. The CPU moves the particles and the shaders give them their shape. A particle is a row
// in one flat array, so a fight never allocates for them.
import * as T from 'three'

const {random,floor,min,max,exp,PI}=Math,{smoothstep}=T.MathUtils
export const between=(a,b)=>a+random()*(b-a)
// Turns a rate per second into a whole number for this frame that is right on average.
export const some=n=>floor(n+random())

// Tiling noise in four channels: billows, a second set of billows, ridges and fine grain.
let sky=null
function clouds(size=256){
  if(sky)return sky
  let seed=5903
  const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const px=new Uint8Array(size*size*4)
  ;[[5,5,.52],[6,5,.55],[7,4,.5],[24,3,.6]].forEach(([cells,octaves,keep],channel)=>{
    const sum=new Float32Array(size*size)
    for(let o=0,n=cells,gain=1;o<octaves;o++,n*=2,gain*=keep){
      const knots=Float32Array.from({length:n*n},rnd),ease=t=>t*t*t*(t*(t*6-15)+10)
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const x=i*n/size,y=j*n/size,a=x|0,b=y|0,u=ease(x-a),v=ease(y-b),c=(a+1)%n,d=(b+1)%n
        const near=knots[b*n+a]*(1-u)+knots[b*n+c]*u,far=knots[d*n+a]*(1-u)+knots[d*n+c]*u,h=near*(1-v)+far*v
        sum[j*size+i]+=gain*(channel===2?1-Math.abs(2*h-1):h)
      }
    }
    let lo=Infinity,hi=-Infinity
    for(const h of sum){lo=min(lo,h);hi=max(hi,h)}
    sum.forEach((h,i)=>px[i*4+channel]=255*(h-lo)/(hi-lo))
  })
  sky=new T.DataTexture(px,size,size)
  sky.wrapS=sky.wrapT=T.RepeatWrapping;sky.magFilter=T.LinearFilter;sky.minFilter=T.LinearMipmapLinearFilter
  sky.generateMipmaps=true;sky.needsUpdate=true
  return sky
}

const fogVertex='varying float haze;uniform float fogNear,fogFar,fogDensity;\n',fogAt=`
#ifdef FOG_EXP2
  haze=1.-exp(-fogDensity*fogDensity*v.z*v.z);
#elif defined(USE_FOG)
  haze=smoothstep(fogNear,fogFar,-v.z);
#else
  haze=0.;
#endif
`
// A square that is drawn `most` times. Every copy reads the named vec4s from one buffer.
// Colours are premultiplied: alpha 0 adds light, alpha 1 covers what is behind it.
class Sheet{
  constructor(most,names,{vertex,fragment,uniforms={},order}){
    const g=new T.InstancedBufferGeometry(),stride=names.length*4
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    const buffer=this.buffer=new T.InstancedInterleavedBuffer(new Float32Array(most*stride),stride)
    buffer.setUsage(T.DynamicDrawUsage)
    names.forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4)))
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,fog:true,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clouds:{value:clouds()},...uniforms},
      vertexShader:names.map(n=>'attribute vec4 '+n+';').join('\n')+'\n'+fogVertex+vertex.replace('#fog',fogAt),
      fragmentShader:'varying float haze;uniform vec3 fogColor;uniform sampler2D clouds;\n'+fragment})
    this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=order
    this.most=most;this.stride=stride;this.count=0;this.uniforms=material.uniforms
  }
  // Append one copy. The numbers follow the order of the attributes.
  put(a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p){
    if(this.count===this.most)return
    const to=this.buffer.array,at=this.count++*this.stride
    to[at]=a;to[at+1]=b;to[at+2]=c;to[at+3]=d;to[at+4]=e;to[at+5]=f;to[at+6]=g;to[at+7]=h
    to[at+8]=i;to[at+9]=j;to[at+10]=k;to[at+11]=l
    if(this.stride>12){to[at+12]=m;to[at+13]=n;to[at+14]=o;to[at+15]=p}
  }
  begin(){this.count=0}
  end(){
    const {buffer,count,stride}=this
    this.mesh.geometry.instanceCount=count
    if(!count)return
    buffer.clearUpdateRanges();buffer.addUpdateRange(0,count*stride);buffer.needsUpdate=true
  }
}

// Rows of `width` numbers. Live rows stay packed at the front. A full pool overwrites its rows in turn.
export class Rows{
  constructor(most,width){this.most=most;this.width=width;this.data=new Float32Array(most*width);this.count=0;this.turn=0}
  next(){
    const row=this.count<this.most?this.count++:this.turn++%this.most
    return row*this.width
  }
  drop(row){
    const {width}=this,last=--this.count*width
    this.data.copyWithin(row*width,last,last+width)
  }
}

// Smoke, dust, steam and fire. A look is a plain table:
//   life [from,to] s, size [start,end] m, drag 1/s, rise m/s², color, opacity, spin,
//   heat 0 to 1 and cool, the seconds in which the heat falls to a third
//   tall for a tongue of flame that stands upright instead of a round cloud
export class Puffs{
  constructor(most,lamps){
    this.rows=new Rows(most,25);this.keys=new Uint32Array(most)
    this.sheet=new Sheet(most,['place','shade','fire','form'],{order:8,uniforms:{lampAt:{value:lamps.map(l=>l.position)},lampHue:{value:lamps.map(()=>new T.Color(0,0,0))}},
      vertex:`
uniform vec3 lampAt[3],lampHue[3];
varying vec2 st,sun;varying vec4 tone,ember,cut;varying vec3 shine;varying float above,front,tall;
void main(){
  tall=step(1.5,form.w);
  float a=form.x*(1.-tall),c=cos(a),s=sin(a),size=place.w;
  mat2 turn=mat2(c,s,-s,c);
  st=position.xy;
  vec2 corner=turn*(st*mix(vec2(1.),vec2(.85,1.5),tall)+vec2(0.,tall*1.1))*size;
  vec4 v=viewMatrix*vec4(place.xyz,1.);
  v.xy+=corner;
  // Height of this corner over the floor. Smoke thins out there instead of being cut.
  above=(place.y+dot(mat3(viewMatrix)[1].xy,corner))/(size*.24+.04);
  vec3 l=mat3(viewMatrix)*normalize(vec3(-5.4,14.5,7.5));
  sun=l.xy*turn;front=l.z;
  tone=shade;ember=fire;cut=vec4(fract(form.y*vec2(1.,7.31)),form.z,form.w-2.*tall);
  shine=vec3(0.);
  for(int i=0;i<3;i++){vec3 d=lampAt[i]-place.xyz;shine+=lampHue[i]/(dot(d,d)+size*size+3.);}
  #fog
  gl_Position=projectionMatrix*v;
  // The depth test uses a point nearer to the eye, so a puff wraps the thing it sits on.
  float z=min(v.z+size*.24,v.z*.5);
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`,
      fragment:`
varying vec2 st,sun;varying vec4 tone,ember,cut;varying vec3 shine;varying float above,front,tall;
void main(){
  float r2=dot(st,st);
  if((tall<.5&&r2>1.)||above<=0.)discard;
  vec2 uv=st*mix(vec2(.2),vec2(.27,.2),tall)+cut.xy,drift=vec2(cut.z*.03,-cut.z*mix(.05,.55,tall));
  vec4 n=texture2D(clouds,uv+drift);
  vec4 m=texture2D(clouds,uv*2.6+n.xy*.09+drift*2.2);
  float bulk=n.r*.6+m.g*.4,h=st.y*.5+.5;
  float body=(1.-r2)*1.05+(bulk-.5)*1.5-.2;
  // A flame sways, narrows upwards and is torn into tips there. It has no outline of its own.
  float side=abs(st.x+(n.g-.5)*1.5*h)/mix(.95,.6,h);
  body=mix(body,(1.-side*side)*.95+(bulk-.5)*3.1-h*1.05+.18,tall)-cut.w*.8;
  float soft=smoothstep(0.,.62,body)*mix(1.-smoothstep(.6,1.,r2),smoothstep(0.,.16,h)*(1.-smoothstep(.8,1.,abs(st.x))),tall)*smoothstep(0.,1.,above);
  if(soft<=.004)discard;
  float lee=texture2D(clouds,uv+drift+sun*.035).r*.6+m.g*.4;
  float lit=.42+.3*dot(vec3(st,sqrt(max(0.,1.-r2))),vec3(sun,front))+(bulk-lee)*3.;
  vec3 smoke=tone.rgb*(vec3(.34,.4,.5)+vec3(1.5,1.4,1.26)*clamp(lit,0.,1.4)+shine);
  // Heat runs from deep red through the colour of the fire to nearly white, and leaves the thin
  // parts of the cloud first.
  float t=ember.a*mix((.12+1.35*bulk+.45*m.b*bulk)*(1.14-.66*r2),min(1.,.3+body*.8)*(1.-.45*h),tall);
  float power=t*t*smoothstep(.12,.62,t);
  vec3 glow=pow(ember.rgb,vec3(mix(2.4,.42,clamp(t,0.,1.))))*power*5.5*soft;
  // Bright gas also covers what is behind it, or fires that overlap would add up to white.
  float a=soft*max(tone.a,min(.85,power)*step(.001,tone.a));
  gl_FragColor=vec4(mix(smoke,fogColor,haze)*a*(1.-.8*min(1.,power))+glow*(1.-haze),a);
}`})
  }
  add(x,y,z,vx,vy,vz,look,scale,tint,delay=0){
    const {rows}=this,i=rows.next(),d=rows.data,[r,g,b]=look.color,vary=between(.86,1.14)
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=vx;d[i+4]=vy;d[i+5]=vz
    d[i+6]=-delay;d[i+7]=between(...look.life);d[i+8]=look.size[0]*scale*vary;d[i+9]=look.size[1]*scale*vary
    d[i+10]=look.drag;d[i+11]=look.rise;d[i+12]=r*vary;d[i+13]=g*vary;d[i+14]=b*vary;d[i+15]=look.opacity
    d[i+16]=max(.004,tint.r);d[i+17]=max(.004,tint.g);d[i+18]=max(.004,tint.b);d[i+19]=look.heat*between(.85,1.1);d[i+20]=look.cool
    d[i+21]=random()*6.283;d[i+22]=between(-look.spin,look.spin);d[i+23]=random();d[i+24]=look.tall?2:0
  }
  step(dt){
    const {rows}=this,d=rows.data
    for(let k=rows.count-1;k>=0;k--){
      const i=k*25
      if((d[i+6]+=dt)>=d[i+7]){rows.drop(k);continue}
      if(d[i+6]<0)continue
      const slow=exp(-d[i+10]*dt),air=min(1,d[i+1]*.12)*dt
      d[i+3]=d[i+3]*slow+.9*air;d[i+4]=(d[i+4]+d[i+11]*dt)*slow;d[i+5]=d[i+5]*slow-.6*air
      d[i]+=d[i+3]*dt;d[i+1]+=d[i+4]*dt;d[i+2]+=d[i+5]*dt;d[i+21]+=d[i+22]*dt
      if(d[i+1]<.05){d[i+1]=.05;d[i+4]=max(0,d[i+4])}
    }
  }
  draw(camera){
    const {rows,keys,sheet}=this,d=rows.data,{x,y,z}=camera.position,e=camera.matrixWorld.elements
    let n=0
    // Far puffs first. The depth sits in the high bits of the key and the row in the low ones.
    for(let k=0;k<rows.count;k++){
      const i=k*25
      if(d[i+6]<0)continue
      const depth=-((d[i]-x)*e[8]+(d[i+1]-y)*e[9]+(d[i+2]-z)*e[10])
      if(depth>-d[i+9])keys[n++]=(((1-min(1,max(0,depth)/420))*1048575)<<12|k)>>>0
    }
    keys.subarray(0,n).sort()
    sheet.begin()
    for(let j=0;j<n;j++){
      const i=(keys[j]&4095)*25,t=d[i+6]/d[i+7],size=d[i+8]+(d[i+9]-d[i+8])*(1-(1-t)**3)
      // Smoke right in front of the camera would hide the fight, and costs the most to draw.
      const depth=-((d[i]-x)*e[8]+(d[i+1]-y)*e[9]+(d[i+2]-z)*e[10]),clear=smoothstep(depth,size*1.2,4+size*4)
      const cover=d[i+15]*min(1,t*14)*(1-t)**1.25*clear,heat=d[i+19]*exp(-d[i+6]/d[i+20])*min(1,(1-t)*5,depth/(1+size*.5))
      if(cover<.012&&heat<.2)continue
      sheet.put(d[i],d[i+1],d[i+2],size,d[i+12],d[i+13],d[i+14],cover,d[i+16],d[i+17],d[i+18],heat,
        d[i+21],d[i+23],d[i+6]+d[i+23]*9,t*t+d[i+24])
    }
    sheet.end()
  }
}

// Lines of light. A spark flies and trails `stretch` seconds of its own path. A bolt stands still
// between two points. `pale` is how white its core is.
export const SPARK=0
const BOLT=1
export class Streaks{
  constructor(most){
    this.rows=new Rows(most,18)
    this.sheet=new Sheet(most+260,['head','tail','light'],{order:9,uniforms:{pixel:{value:.001},clock:{value:0}},
      vertex:`
uniform float pixel;
varying vec2 at;varying float run,pale,plain,dim;varying vec3 hue;
void main(){
  vec4 p=viewMatrix*vec4(head.xyz,1.),q=viewMatrix*vec4(tail.xyz,1.);
  if(p.z>-.6&&q.z<-.6)p=mix(q,p,(-.6-q.z)/(p.z-q.z));
  if(q.z>-.6&&p.z<-.6)q=mix(p,q,(-.6-p.z)/(q.z-p.z));
  vec4 v=position.x>0.?p:q;
  vec3 line=p.xyz-q.xyz,eye=normalize(v.xyz),along=line-eye*dot(line,eye);
  float l=length(along);
  along=l>.0005?along/l:normalize(cross(eye,vec3(0.,1.,.001)));
  // Never thinner than a pixel. What would be thinner gets dimmer instead, so it does not flicker.
  float w=max(head.w,-v.z*pixel*1.3);
  dim=head.w/w;run=l/w;
  v.xyz+=w*(along*position.x+cross(eye,along)*position.y);
  at=vec2(position.x>0.?run+1.:-1.,position.y);
  hue=light.rgb;pale=tail.w;plain=light.a;
  #fog
  gl_Position=projectionMatrix*v;
}`,
      fragment:`
uniform float clock;
varying vec2 at;varying float run,pale,plain,dim;varying vec3 hue;
void main(){
  float t=clamp(at.x/max(run,.001),0.,1.),slim=mix(mix(.22,1.,t),1.,plain);
  float d=length(vec2(max(0.,max(-at.x,at.x-run)),at.y/slim));
  if(d>1.)discard;
  float ripple=mix(1.,.62+.76*texture2D(clouds,vec2(at.x*.012-clock*2.1,at.y*.06+clock*.7)).g,plain);
  float sheath=(exp(-d*d*4.6)-.01)*ripple,core=1.-smoothstep(.1,.36,d);
  vec3 c=hue*sheath+mix(hue,vec3(max(hue.r,max(hue.g,hue.b))),.82)*core*pale;
  gl_FragColor=vec4(c*dim*mix(t*t,1.,plain)*(1.-haze),0.);
}`})
  }
  write(kind,x,y,z,vx,vy,vz,life,width,tint,power,pale,stretch,fall,drag){
    const {rows}=this,i=rows.next(),d=rows.data
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=vx;d[i+4]=vy;d[i+5]=vz;d[i+6]=0;d[i+7]=life;d[i+8]=width;d[i+9]=kind
    d[i+10]=tint.r*power;d[i+11]=tint.g*power;d[i+12]=tint.b*power;d[i+13]=pale;d[i+14]=stretch;d[i+15]=fall;d[i+16]=drag
  }
  spark(x,y,z,vx,vy,vz,life,width,tint,power=5){this.write(SPARK,x,y,z,vx,vy,vz,life,width,tint,power,.7,.045,16,1.1)}
  bolt(ax,ay,az,bx,by,bz,life,width,tint,power,pale=1,swell=0){this.write(BOLT,ax,ay,az,bx-ax,by-ay,bz-az,life,width,tint,power,pale,swell,0,0)}
  // One frame only: a shot in flight, a flame.
  now(hx,hy,hz,tx,ty,tz,width,tint,power,pale,plain=0){
    this.sheet.put(hx,hy,hz,width,tx,ty,tz,pale,tint.r*power,tint.g*power,tint.b*power,plain)
  }
  step(dt){
    const {rows}=this,d=rows.data
    this.sheet.uniforms.clock.value=(this.sheet.uniforms.clock.value+dt)%60
    for(let k=rows.count-1;k>=0;k--){
      const i=k*18
      if((d[i+6]+=dt)>=d[i+7]){rows.drop(k);continue}
      if(d[i+9]===BOLT)continue
      const slow=exp(-d[i+16]*dt)
      d[i+3]*=slow;d[i+4]=d[i+4]*slow-d[i+15]*dt;d[i+5]*=slow
      d[i]+=d[i+3]*dt;d[i+1]+=d[i+4]*dt;d[i+2]+=d[i+5]*dt
      if(d[i+1]<.05&&d[i+4]<0){d[i+1]=.05;d[i+4]*=-.38;d[i+3]*=.6;d[i+5]*=.6}
    }
  }
  begin(){
    const {rows,sheet}=this,d=rows.data
    sheet.begin()
    for(let k=0;k<rows.count;k++){
      const i=k*18,left=1-d[i+6]/d[i+7],bolt=d[i+9]===BOLT,power=bolt?left**1.7:min(1,left*2.2),s=bolt?1:-d[i+14]
      sheet.put(d[i],d[i+1],d[i+2],bolt?d[i+8]*(1+(1-left)*d[i+14]):d[i+8]*(.4+.6*left),
        d[i]+d[i+3]*s,d[i+1]+d[i+4]*s,d[i+2]+d[i+5]*s,d[i+13],
        d[i+10]*power,d[i+11]*power,d[i+12]*power,bolt?1:0)
    }
  }
  end(){this.sheet.end()}
}

// Flashes that face the camera: a round glow, a torn star of burning gas, or an expanding shell.
export const GLOW=0,STAR=1,SHELL=2
export class Flares{
  constructor(most){
    this.rows=new Rows(most,14)
    this.sheet=new Sheet(most+260,['place','light','form'],{order:10,
      vertex:`
varying vec2 st;varying vec3 hue;varying float kind,seed,above;
void main(){
  st=position.xy;hue=light.rgb;kind=light.a;seed=form.x;
  float c=cos(seed*6.283),s=sin(seed*6.283);
  vec4 v=viewMatrix*vec4(place.xyz,1.);
  vec2 corner=mat2(c,s,-s,c)*st*place.w;
  v.xy+=corner;
  above=(place.y+dot(mat3(viewMatrix)[1].xy,corner))/(place.w*.5);
  hue*=smoothstep(.3,3.,-v.z);
  #fog
  gl_Position=projectionMatrix*v;
  float z=min(v.z+place.w*.4,v.z*.5);
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`,
      fragment:`
varying vec2 st;varying vec3 hue;varying float kind,seed,above;
void main(){
  float r=length(st);
  if(r>1.||above<=0.)discard;
  float g;
  if(kind<.5){float k=1.-r;g=k*k*(.35+2.4*k*k*k);}
  else if(kind<1.5){
    vec2 q=st/max(r,.001);
    float spike=texture2D(clouds,q*.31+seed).b*.65+texture2D(clouds,q*.9+seed*3.).a*.35;
    float edge=.16+1.05*spike*spike;
    g=(1.-smoothstep(edge*.18,edge,r))*1.5+.5*pow(1.-r,4.);
  }else{
    float torn=smoothstep(.45,.8,texture2D(clouds,st*.5+seed).g);
    g=smoothstep(.55,.97,r)*(1.-smoothstep(.94,1.,r))*torn;
  }
  g*=smoothstep(0.,1.,above);
  float hot=clamp(g-.55,0.,1.)*step(kind,1.5);
  gl_FragColor=vec4(mix(hue,vec3(max(hue.r,max(hue.g,hue.b))),hot*.75)*g*(1.-haze),0.);
}`})
  }
  add(x,y,z,size,life,tint,power,kind=GLOW,grow=.25){
    const {rows}=this,i=rows.next(),d=rows.data
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=size;d[i+4]=0;d[i+5]=life;d[i+6]=tint.r*power;d[i+7]=tint.g*power;d[i+8]=tint.b*power
    d[i+9]=kind;d[i+10]=grow;d[i+11]=random()
  }
  now(x,y,z,size,tint,power){this.sheet.put(x,y,z,size,tint.r*power,tint.g*power,tint.b*power,GLOW,0,0,0,0)}
  step(dt){
    const {rows}=this,d=rows.data
    for(let k=rows.count-1;k>=0;k--)if((d[k*14+4]+=dt)>=d[k*14+5])rows.drop(k)
  }
  begin(){
    const {rows,sheet}=this,d=rows.data
    sheet.begin()
    for(let k=0;k<rows.count;k++){
      const i=k*14,t=d[i+4]/d[i+5],power=(1-t)**1.6,open=1-(1-t)**2.4
      sheet.put(d[i],d[i+1],d[i+2],d[i+3]*(1-d[i+10]+d[i+10]*open),d[i+6]*power,d[i+7]*power,d[i+8]*power,d[i+9],d[i+11],0,0,0)
    }
  }
  end(){this.sheet.end()}
}

// Marks that lie on the floor: scorch, burning pools, the light of a fire, and running shock rings.
export const SCORCH=0,POOL=1,SHEEN=2,RING=3
export class Marks{
  constructor(scorches,rest){
    this.old=new Rows(scorches,12);this.rows=new Rows(rest,12)
    this.sheet=new Sheet(scorches+rest+48,['spot','form','light'],{order:5,uniforms:{clock:{value:0}},
      vertex:`
varying vec2 st,ground;varying vec4 mark;varying vec3 hue;
void main(){
  float c=cos(spot.w),s=sin(spot.w);
  st=position.xy;
  ground=spot.xy+mat2(c,s,-s,c)*st*spot.z;
  mark=form;hue=light.rgb;
  vec4 v=viewMatrix*vec4(ground.x,.02,ground.y,1.);
  #fog
  gl_Position=projectionMatrix*v;
  float z=v.z+.06-v.z*.0012;
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`,
      fragment:`
uniform float clock;
varying vec2 st,ground;varying vec4 mark;varying vec3 hue;
void main(){
  float r=length(st),kind=mark.x,t=mark.y,a=mark.z,seed=mark.w;
  if(r>1.)discard;
  vec4 c=vec4(0.);
  vec4 n=texture2D(clouds,st*.27+seed);
  if(kind<.5){
    // Soot in rays from the middle, with heat left in the cracks for a moment.
    vec2 q=st/max(r,.001);
    float ray=texture2D(clouds,q*.22+seed*2.).b,grain=texture2D(clouds,ground*.21).a;
    float soot=1.-smoothstep(.12,1.,r+(n.r-.5)*.7-(ray-.5)*.55*r);
    c=vec4(vec3(.006,.006,.007),1.)*soot*(.68+.32*grain)*a;
    c.rgb+=hue*soot*soot*pow(texture2D(clouds,st*.8+seed).b,9.)*(1.-r)*5.;
  }else if(kind<1.5){
    // A boiling pool: bright cells that drift apart, darker skin between them, a ragged edge.
    vec2 q=ground*.075+seed;
    float slow=clock*.045;
    vec4 u=texture2D(clouds,q+vec2(slow,-slow*.6)),w=texture2D(clouds,q*2.3+u.rg*.22-vec2(slow*.8,slow*1.7));
    // The square is wider than the pool, for the light that it throws on the floor around it.
    float at=r*1.6,rim=at+(n.r-.5)*.42;
    float body=1.-smoothstep(.72,.98,rim),skin=smoothstep(.45,.88,u.r*.5+w.b*.5+.12*sin(clock*2.4+u.g*17.));
    float bubble=smoothstep(.8,.97,texture2D(clouds,ground*.24+vec2(w.r*.1,clock*.11)).a);
    float heat=mix(.1,1.,skin)*(1.15-.55*rim)+bubble*.6;
    vec3 lava=pow(max(hue,.004),vec3(mix(2.5,.8,clamp(heat,0.,1.))))*heat*3.;
    float halo=pow(1.-r,2.)*.9*(.85+.15*sin(clock*7.+seed*9.));
    c=vec4(vec3(.012,.008,.007)+lava,.94)*body*a;
    c.rgb+=hue*halo*(1.-body)*a;
  }else if(kind<2.5){
    float k=1.-r;
    c=vec4(hue*k*k*(.5+k)*a,0.);
  }else{
    // Dust and light pushed outwards along the floor.
    float torn=n.r*.6+texture2D(clouds,st*.8+seed).g*.4;
    float band=smoothstep(.55,.93,r)*(1.-smoothstep(.93,1.,r));
    c=vec4(vec3(.34,.33,.32)*.55,.55)*band*smoothstep(.25,.75,torn)*a;
    c.rgb+=hue*smoothstep(.9,.97,r)*(1.-smoothstep(.97,1.,r))*torn*a;
  }
  gl_FragColor=vec4(mix(c.rgb,fogColor*c.a,haze),c.a);
}`})
  }
  // `heat` is the glow that a scorch keeps for a moment, or the light of the other kinds.
  add(kind,x,z,size,life,alpha,tint,heat){
    const rows=kind===SCORCH?this.old:this.rows,i=rows.next(),d=rows.data
    d[i]=x;d[i+1]=z;d[i+2]=size;d[i+3]=random()*6.283;d[i+4]=0;d[i+5]=life;d[i+6]=kind;d[i+7]=alpha
    d[i+8]=tint.r*heat;d[i+9]=tint.g*heat;d[i+10]=tint.b*heat;d[i+11]=random()
  }
  // One frame of a pool that the battle owns.
  pool(x,z,size,alpha,tint,seed){this.sheet.put(x,z,size*1.6,0,POOL,0,alpha,seed,tint.r,tint.g,tint.b,0)}
  step(dt){
    this.sheet.uniforms.clock.value=(this.sheet.uniforms.clock.value+dt)%600
    for(const rows of [this.old,this.rows])for(let k=rows.count-1;k>=0;k--)if((rows.data[k*12+4]+=dt)>=rows.data[k*12+5])rows.drop(k)
  }
  layer(kind){
    const rows=kind===SCORCH?this.old:this.rows,d=rows.data
    for(let k=0;k<rows.count;k++){
      const i=k*12
      if(d[i+6]!==kind)continue
      const t=d[i+4]/d[i+5]
      let size=d[i+2],alpha=d[i+7],heat=1
      if(kind===SCORCH){alpha*=min(1,(1-t)*2.5);heat=exp(-d[i+4]*1.5)}
      else if(kind===RING){size*=.18+.82*(1-(1-t)**2.2);alpha*=(1-t)**1.4;heat=1-t}
      else alpha*=Math.sin(PI*t)
      this.sheet.put(d[i],d[i+1],size,d[i+3],kind,t,alpha,d[i+11],d[i+8]*heat,d[i+9]*heat,d[i+10]*heat,0)
    }
  }
  begin(){this.sheet.begin();this.layer(SCORCH)}
  end(){this.layer(SHEEN);this.layer(RING);this.sheet.end()}
}
