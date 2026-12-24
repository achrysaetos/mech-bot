// The small things: sparks, drops, glows and marks on the floor, in fixed pools with one draw call each.
// The CPU moves the particles and the shaders give them their shape. A particle is a row in one flat
// array, so a fight never allocates for them. Fire, smoke and dust are in gas.js.
import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'

const {random,floor,min,max,exp,PI}=Math
export const between=(a,b)=>a+random()*(b-a)
// Turns a rate per second into a whole number for this frame that is right on average.
export const some=n=>floor(n+random())

// Tiling noise in four channels: billows, a second set of billows, ridges and fine grain.
let sky=null
export function clouds(size=256){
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

// A square that is drawn `most` times. Every copy reads the named vec4s from one buffer.
// Colours are premultiplied: alpha 0 adds light, alpha 1 covers what is behind it.
export class Sheet{
  constructor(most,names,{vertex,fragment,uniforms={},order}){
    const g=new T.InstancedBufferGeometry(),stride=names.length*4
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    const buffer=this.buffer=new T.InstancedInterleavedBuffer(new Float32Array(most*stride),stride)
    buffer.setUsage(T.DynamicDrawUsage)
    names.forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4)))
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      uniforms:{...world,clouds:{value:clouds()},...uniforms},
      vertexShader:names.map(n=>'attribute vec4 '+n+';').join('\n')+'\nvarying vec3 where;\n'+vertex,
      fragmentShader:worldGLSL+'varying vec3 where;uniform sampler2D clouds;\n'+fragment})
    this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=order
    this.most=most;this.stride=stride;this.count=0;this.uniforms=material.uniforms
  }
  // Append one copy. The numbers follow the order of the attributes.
  put(a,b,c,d,e,f,g,h,i,j,k,l){
    if(this.count===this.most)return
    const to=this.buffer.array,at=this.count++*this.stride
    to[at]=a;to[at+1]=b;to[at+2]=c;to[at+3]=d;to[at+4]=e;to[at+5]=f;to[at+6]=g;to[at+7]=h
    if(this.stride>8){to[at+8]=i;to[at+9]=j;to[at+10]=k;to[at+11]=l}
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

// Lines of light. A spark is a drop of burning metal: it leaves white hot, flies its own path, bounces, breaks
// up on the floor and cools through orange to red. What you see of it is the path of one exposure.
// A bolt stands still between two points. `pale` is how white its core is.
// A drop is fluid: it gives off no light, covers what is behind it, and tells `wet` where it falls on the floor.
const SPARK=0,BOLT=1,DROP=2
export class Streaks{
  constructor(most){
    this.rows=new Rows(most,18);this.wet=null
    this.sheet=new Sheet(most+260,['head','tail','light'],{order:9,uniforms:{thin:{value:.001}},
      vertex:`
uniform float thin;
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
  float w=max(head.w,-v.z*thin*1.3);
  dim=head.w/w;run=l/w;
  v.xyz+=w*(along*position.x+cross(eye,along)*position.y);
  at=vec2(position.x>0.?run+1.:-1.,position.y);
  hue=light.rgb;pale=tail.w;plain=light.a;
  where=mix(tail.xyz,head.xyz,step(0.,position.x));
  gl_Position=projectionMatrix*v;
}`,
      fragment:`
varying vec2 at;varying float run,pale,plain,dim;varying vec3 hue;
void main(){
  float t=clamp(at.x/max(run,.001),0.,1.),slim=plain>1.5?mix(.12,1.,t):mix(mix(.35,1.,t),1.,plain);
  float d=length(vec2(max(0.,max(-at.x,at.x-run)),at.y/slim));
  if(d>1.)discard;
  if(plain>1.5){
    // Lit from all sides, and brighter along the middle where it mirrors the sky.
    float cover=(1.-smoothstep(.45,1.,d))*dim*pale;
    gl_FragColor=vec4(hazed(hue*(keyColor*.14+skyColor*.35)+skyColor*.04*(1.-smoothstep(.1,.5,d)),where),1.)*cover*throughSmoke(where);
    return;
  }
  float ripple=mix(1.,.62+.76*texture2D(clouds,vec2(at.x*.012-clock*2.1,at.y*.06+clock*.7)).g,plain);
  float sheath=(exp(-d*d*4.6)-.01)*ripple,core=1.-smoothstep(.1,.4,d);
  vec3 c=hue*sheath+mix(hue,vec3(max(hue.r,max(hue.g,hue.b))),.6)*core*pale;
  gl_FragColor=vec4(c*dim*mix(.35+.65*t,1.,plain)*clearness(where),0.);
}`})
  }
  write(kind,x,y,z,vx,vy,vz,life,width,tint,power,pale,stretch,fall,drag){
    const {rows}=this,i=rows.next(),d=rows.data
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=vx;d[i+4]=vy;d[i+5]=vz;d[i+6]=0;d[i+7]=life;d[i+8]=width;d[i+9]=kind
    d[i+10]=tint.r*power;d[i+11]=tint.g*power;d[i+12]=tint.b*power;d[i+13]=pale;d[i+14]=stretch;d[i+15]=fall;d[i+16]=drag
  }
  // `heat` is 1 for a spark that starts white, .5 for one that starts orange.
  spark(x,y,z,vx,vy,vz,life,width,heat=1,fall=14,drag=.9){this.write(SPARK,x,y,z,vx,vy,vz,life,width,WHITE,heat,.5,1,fall,drag)}
  bolt(ax,ay,az,bx,by,bz,life,width,tint,power,pale=1,swell=0){this.write(BOLT,ax,ay,az,bx-ax,by-ay,bz-az,life,width,tint,power,pale,swell,0,0)}
  drop(x,y,z,vx,vy,vz,life,width,tint){this.write(DROP,x,y,z,vx,vy,vz,life,width,tint,1,1,1,14,.5)}
  // One frame only: a shot in flight, a flame.
  now(hx,hy,hz,tx,ty,tz,width,tint,power,pale,plain=0){
    this.sheet.put(hx,hy,hz,width,tx,ty,tz,pale,tint.r*power,tint.g*power,tint.b*power,plain)
  }
  step(dt){
    const {rows}=this,d=rows.data
    for(let k=rows.count-1;k>=0;k--){
      const i=k*18
      if((d[i+6]+=dt)>=d[i+7]){rows.drop(k);continue}
      if(d[i+9]===BOLT)continue
      const slow=exp(-d[i+16]*dt)
      d[i+3]*=slow;d[i+4]=d[i+4]*slow-d[i+15]*dt;d[i+5]*=slow
      d[i]+=d[i+3]*dt;d[i+1]+=d[i+4]*dt;d[i+2]+=d[i+5]*dt
      if(d[i+1]<.04&&d[i+4]<0){
        if(d[i+9]===DROP){this.wet?.(d[i],d[i+2],d[i+8],d[i+10],d[i+11],d[i+12]);rows.drop(k);continue}
        const hard=-d[i+4],left=d[i+7]-d[i+6]
        d[i+1]=.04;d[i+4]*=-between(.2,.5);d[i+3]*=.7;d[i+5]*=.7
        if(hard>5&&left>.15&&rows.count<rows.most)for(let n=0;n<2;n++)
          this.spark(d[i],.05,d[i+2],d[i+3]*.7+between(-2.5,2.5),hard*between(.12,.4),d[i+5]*.7+between(-2.5,2.5),left*between(.4,.8),d[i+8]*.6,d[i+10]*(1-d[i+6]/d[i+7]))
      }
    }
  }
  begin(){
    const {rows,sheet}=this,d=rows.data,open=max(1/90,world.shutter.value)
    sheet.begin()
    for(let k=0;k<rows.count;k++){
      const i=k*18,left=1-d[i+6]/d[i+7]
      if(d[i+9]===BOLT){
        const power=left**1.7
        sheet.put(d[i],d[i+1],d[i+2],d[i+8]*(1+(1-left)*d[i+14]),d[i]+d[i+3],d[i+1]+d[i+4],d[i+2]+d[i+5],d[i+13],d[i+10]*power,d[i+11]*power,d[i+12]*power,1)
        continue
      }
      // Fluid under pressure flies in strings and not in balls.
      if(d[i+9]===DROP){const long=open*2.5;sheet.put(d[i],d[i+1],d[i+2],d[i+8]*(1.15-.4*left),d[i]-d[i+3]*long,d[i+1]-d[i+4]*long,d[i+2]-d[i+5]*long,min(1,left*4),d[i+10],d[i+11],d[i+12],2);continue}
      const h=d[i+10]*left**.7,power=26*h*h*h*min(1,left*5)
      sheet.put(d[i],d[i+1],d[i+2],d[i+8]*(.55+.45*left),d[i]-d[i+3]*open,d[i+1]-d[i+4]*open,d[i+2]-d[i+5]*open,.5,power,power*(.1+.58*h*h),power*.42*h**4,0)
    }
  }
  end(){this.sheet.end()}
}
const WHITE=new T.Color(1,1,1)

// A soft glow that faces the camera.
export class Flares{
  constructor(most){
    this.rows=new Rows(most,9)
    this.sheet=new Sheet(most+260,['place','light'],{order:10,
      vertex:`
varying vec2 st;varying vec3 hue;varying float above,ahead;
void main(){
  st=position.xy;hue=light.rgb;
  vec4 v=viewMatrix*vec4(place.xyz,1.);
  vec2 corner=st*place.w;
  v.xy+=corner;
  above=(place.y+dot(mat3(viewMatrix)[1].xy,corner))/(place.w*.5);
  hue*=smoothstep(.3,3.,-v.z);
  where=place.xyz;
  gl_Position=projectionMatrix*v;
  float z=min(v.z+place.w*.4,v.z*.5);ahead=-z;
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`,
      fragment:`
varying vec2 st;varying vec3 hue;varying float above,ahead;
void main(){
  float r=length(st);
  if(r>1.||above<=0.)discard;
  float k=1.-r,g=k*k*(.3+2.6*k*k*k)*smoothstep(0.,1.,above)*soften(ahead,.6);
  gl_FragColor=vec4(hue*g*clearness(where),0.);
}`})
  }
  add(x,y,z,size,life,tint,power){
    const {rows}=this,i=rows.next(),d=rows.data
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=size;d[i+4]=0;d[i+5]=life;d[i+6]=tint.r*power;d[i+7]=tint.g*power;d[i+8]=tint.b*power
  }
  now(x,y,z,size,tint,power){this.sheet.put(x,y,z,size,tint.r*power,tint.g*power,tint.b*power,0)}
  step(dt){
    const {rows}=this,d=rows.data
    for(let k=rows.count-1;k>=0;k--)if((d[k*9+4]+=dt)>=d[k*9+5])rows.drop(k)
  }
  begin(){
    const {rows,sheet}=this,d=rows.data
    sheet.begin()
    for(let k=0;k<rows.count;k++){
      const i=k*9,power=(1-d[i+4]/d[i+5])**1.6
      sheet.put(d[i],d[i+1],d[i+2],d[i+3],d[i+6]*power,d[i+7]*power,d[i+8]*power,0)
    }
  }
  end(){this.sheet.end()}
}

// Marks that lie on the floor: scorch, the light of a fire, and what a hurt machine has spilled. They are drawn with the
// solids, so smoke and haze come over them.
export const SCORCH=0,SHEEN=1,SPILL=2
export class Marks{
  constructor(scorches,rest,spills){
    this.old=new Rows(scorches,12);this.rows=new Rows(rest,12);this.wet=new Rows(spills,12);this.all=[this.wet,this.old,this.rows]
    this.sheet=new Sheet(scorches+rest+spills,['spot','form','light'],{order:5,
      vertex:`
varying vec2 st,ground;varying vec4 mark;varying vec3 hue;
void main(){
  float c=cos(spot.w),s=sin(spot.w);
  st=position.xy;
  ground=spot.xy+mat2(c,s,-s,c)*st*spot.z;
  mark=form;hue=light.rgb;
  where=vec3(ground.x,.02,ground.y);
  vec4 v=viewMatrix*vec4(where,1.);
  gl_Position=projectionMatrix*v;
  float z=v.z+.06-v.z*.0012;
  gl_Position.z=(projectionMatrix[2][2]*z+projectionMatrix[3][2])/-z*gl_Position.w;
}`,
      fragment:`
varying vec2 st,ground;varying vec4 mark;varying vec3 hue;
void main(){
  float r=length(st),a=mark.z,seed=mark.w;
  if(r>1.)discard;
  if(mark.x>1.5){
    // A film of fluid with a lobed edge. It darkens the floor and mirrors the sky.
    vec4 n=texture2D(clouds,st*.16+seed);
    float edge=r+(n.r-.5)*.75+(texture2D(clouds,ground*.3).g-.5)*.3,film=(1.-smoothstep(.5,.62,edge))*a*throughSmoke(where);
    gl_FragColor=vec4(hue*(keyColor*.14+skyColor*.35)+skyColor*.06*smoothstep(.55,.3,edge),1.)*film*vec4(vec3(1.),.9);
    return;
  }
  if(mark.x>.5){
    float k=1.-r;
    gl_FragColor=vec4(hue*k*k*(.5+k)*a*throughSmoke(where),0.);
    return;
  }
  // Soot in rays from the middle, with heat left in the cracks for a moment.
  vec4 n=texture2D(clouds,st*.27+seed);
  vec2 q=st/max(r,.001);
  float ray=texture2D(clouds,q*.22+seed*2.).b,grain=texture2D(clouds,ground*.21).a;
  float soot=(1.-smoothstep(.12,1.,r+(n.r-.5)*.7-(ray-.5)*.55*r))*(.68+.32*grain)*a;
  vec3 c=vec3(.03,.028,.026)*(keyColor*.14+skyColor*.35)+hue*soot*pow(texture2D(clouds,st*.8+seed).b,9.)*(1.-r)*5.;
  soot*=throughSmoke(where);
  gl_FragColor=vec4(c*soot,soot);
}`})
  }
  // `heat` is the glow that a scorch keeps for a moment, or the light of a fire.
  add(kind,x,z,size,life,alpha,tint,heat){
    const rows=kind===SCORCH?this.old:this.rows,i=rows.next(),d=rows.data
    d[i]=x;d[i+1]=z;d[i+2]=size;d[i+3]=random()*6.283;d[i+4]=0;d[i+5]=life;d[i+6]=kind;d[i+7]=alpha
    d[i+8]=tint.r*heat;d[i+9]=tint.g*heat;d[i+10]=tint.b*heat;d[i+11]=random()
  }
  // Fluid that lands in a puddle makes it larger. Elsewhere it starts a new one.
  spill(x,z,size,r,g,b){
    const {wet}=this,d=wet.data
    for(let k=wet.count-1;k>=0;k--){
      const i=k*12
      if(d[i+8]!==Math.fround(r)||(d[i]-x)**2+(d[i+1]-z)**2>(d[i+2]*.55+.1)**2)continue
      const share=min(1,(size/d[i+2])**2)
      d[i]+=(x-d[i])*share;d[i+1]+=(z-d[i+1])*share;d[i+2]=min(2.4,Math.hypot(d[i+2],size*.6));d[i+4]=min(d[i+4],2)
      return
    }
    // The fuller the pool, the fewer new ones: each has to lie there until it has dried.
    if(random()>(1-wet.count/wet.most)**2)return
    const i=wet.next()
    d[i]=x;d[i+1]=z;d[i+2]=size;d[i+3]=random()*6.283;d[i+4]=0;d[i+5]=between(50,70);d[i+6]=SPILL;d[i+7]=.92;d[i+8]=r;d[i+9]=g;d[i+10]=b;d[i+11]=random()
  }
  step(dt){for(const rows of this.all)for(let k=rows.count-1;k>=0;k--)if((rows.data[k*12+4]+=dt)>=rows.data[k*12+5])rows.drop(k)}
  draw(){
    this.sheet.begin()
    for(const rows of this.all){
      const d=rows.data
      for(let k=0;k<rows.count;k++){
        const i=k*12,t=d[i+4]/d[i+5],old=d[i+6]!==SHEEN,heat=d[i+6]===SCORCH?exp(-d[i+4]*1.5):1
        this.sheet.put(d[i],d[i+1],d[i+2],d[i+3],d[i+6],t,d[i+7]*(old?min(1,(1-t)*2.5):Math.sin(PI*t)),d[i+11],d[i+8]*heat,d[i+9]*heat,d[i+10]*heat,0)
      }
    }
    this.sheet.end()
  }
}
