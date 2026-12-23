// Loose pieces of broken cover: chunks of concrete, bent bars and torn plates. They fly, tumble, bounce, and
// come to rest in heaps that mechs wade through. Rubble never stops anybody, so it stays below about a metre.
import * as T from 'three'
import {scans, scansGLSL} from '../../render/scans.js'
import {lit} from '../../render/lit.js'
import {dice, noise} from './shape.js'

const {min,max,floor,round,sqrt,hypot,random}=Math
const G=20,HIGH=1.05,WIDE=256                     // fall as fast as in the rules, height of the heaps, metres of floor
export const CHUNK=0,FLAKE=1,WIRE=2,SHEET=3
const ROOM=[420,240,90,80]

// ---- shapes, about 1 m across ----
function flat(points,faces,type){
  const position=[],normal=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),skin=[]
  for(const [i,j,k,s=0] of faces){
    a.fromArray(points[i]);b.fromArray(points[j]);c.fromArray(points[k])
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    if(n.dot(a.clone().add(b).add(c))<0){n.negate();[b.x,b.y,b.z,c.x,c.y,c.z]=[c.x,c.y,c.z,b.x,b.y,b.z]}
    for(const p of [a,b,c]){position.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);skin.push(s,type)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('skin',new T.Float32BufferAttribute(skin,2))
  return g
}
// A lump with one side that is still smooth: that was the face of the wall.
function chunk(seed,tall,cut){
  const ico=new T.IcosahedronGeometry(.5,0),{position}=ico.attributes,points=[],faces=[],find=new Map()
  for(let i=0;i<position.count;i++){
    const key=[0,1,2].map(k=>position.array[i*3+k].toFixed(3)).join()
    if(!find.has(key)){
      const p=[position.getX(i),position.getY(i),position.getZ(i)],r=1+.5*noise(p[0]*3,p[1]*3,p[2]*3,seed)
      find.set(key,points.push([p[0]*r*1.15,p[1]*r*tall,p[2]*r])-1)
    }
    if(i%3===0)faces.push([]);faces.at(-1).push(find.get(key))
  }
  // Press the points above the cut into one plane.
  for(const p of points)p[1]=min(p[1],cut+.1*p[0])
  for(const f of faces)f.push(f.every(i=>points[i][1]>cut-.075+.1*points[i][0])?1:0)
  return flat(points,faces,0)
}
function wire(){
  const points=[],faces=[],rnd=dice(12)
  for(let b=0;b<3;b++){
    let p=[(rnd()-.5)*.3,(rnd()-.5)*.2,-.5],d=[(rnd()-.5)*.5,(rnd()-.5)*.4,1]
    const path=[p]
    for(let s=0;s<4;s++){const l=hypot(...d);p=p.map((c,a)=>c+d[a]/l*.27);path.push(p);d=d.map((c,a)=>c+(rnd()-.5)*(a===2?.4:1.3))}
    path.forEach((q,i)=>{const o=points.length;for(const [x,y] of [[1,0],[-.5,.87],[-.5,-.87]])points.push([q[0]+x*.022,q[1]+y*.022,q[2]]);if(i)for(let s=0;s<3;s++){const n=(s+1)%3;faces.push([o-3+s,o-3+n,o+n],[o-3+s,o+n,o+s])}})
  }
  return flat(points,faces,1)
}
function plate(){
  const n=4,points=[],faces=[],rnd=dice(5)
  for(const s of [-1,1])for(let j=0;j<=n;j++)for(let i=0;i<=1;i++){const t=j/n-.5,x=(i-.5)*(.8+.18*(rnd()-.5));points.push([x,.34*t*t*2-.06+.06*x*t*4+s*.025,t+(rnd()-.5)*.05])}
  const at=(s,j,i)=>s*(n+1)*2+j*2+i
  for(let j=0;j<n;j++){
    faces.push([at(1,j,0),at(1,j+1,0),at(1,j+1,1)],[at(1,j,0),at(1,j+1,1),at(1,j,1)],[at(0,j,0),at(0,j+1,1),at(0,j+1,0)],[at(0,j,0),at(0,j,1),at(0,j+1,1)])
    for(const i of [0,1])faces.push([at(0,j,i),at(0,j+1,i),at(1,j+1,i)],[at(0,j,i),at(1,j+1,i),at(1,j,i)])
  }
  return flat(points,faces,2)
}

function material(){
  const m=new T.MeshStandardMaterial({roughness:1,metalness:1,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,scans)
    s.vertexShader='attribute vec2 skin;varying vec3 vAt,vOut;varying vec4 vLook;varying float vLow;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float big=length(instanceMatrix[0].xyz);
      vAt=position*big;vOut=normal;vLow=(instanceMatrix*vec4(position,1.)).y;
      vLook=vec4(skin,fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.73),fract(float(gl_InstanceID)*.618));`)
    s.fragmentShader='uniform mat3 normalMatrix;varying vec3 vAt,vOut;varying vec4 vLook;varying float vLow;\n'+scansGLSL+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 N=normalize(vOut),bump,p=vAt+vLook.w*7.;float rough=.95,metal=0.;vec3 hue;
      if(vLook.y<.5){
        vec4 a=scanBox(RUBBLE,p/1.7,N,bump);
        hue=vec3(.205,.205,.2)*a.r*2.*(.72+.6*vLook.w);
        if(vLook.x>.5){a=scanBox(CONCRETE,p/3.,N,bump);hue=vec3(.17,.175,.18)*a.r*2.*(.8+.4*vLook.w);bump*=.4;rough=.85;
          // Some of it wears the paint of the wall it was.
          if(vLook.w>.82)hue=mix(hue,vec3(.5,.22,.03),.8*(1.-scanChips(scan(WEAR,p.xz/2.).r,.3)));}
        else bump*=1.2;
      }else if(vLook.y<1.5){bump=vec3(0.);hue=vec3(.15,.075,.042);rough=.8;metal=.35;}
      else{
        vec4 a=scanBox(STEEL,p/1.6,N,bump);float bare=scanChips(scan(WEAR,p.xz/2.3).r,.4);bump*=.2;
        hue=mix((vLook.w>.6?vec3(.5,.22,.03):vLook.w>.3?vec3(.24,.27,.28):vec3(.05,.062,.075))*a.r*2.,vec3(.2,.13,.09)*a.r*2.,bare);rough=.6;metal=.6*bare;
      }
      // Dust settles on top, and it is dark under the heap.
      hue*=mix(.5,1.,smoothstep(-.1,.5,vLow));
      diffuseColor.rgb=hue;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+normalMatrix*bump*.9*(gl_FrontFacing?1.:-1.));')
  }
  return lit(m)
}

export class Rubble{
  constructor(root){
    const shapes=[chunk(3,.82,.24),chunk(8,.42,.12),wire(),plate()],look=material()
    this.sorts=shapes.map((g,sort)=>{
      const most=ROOM[sort],mesh=new T.InstancedMesh(g,look,most)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.count=0;root.add(mesh)
      // place 3, speed 3, turn 4, spin 3, size, sleep (1 at rest), sink
      return {mesh,most,count:0,next:0,at:new Float32Array(most*3),v:new Float32Array(most*3),q:new Float32Array(most*4),w:new Float32Array(most*3),r:new Float32Array(most),awake:new Uint8Array(most),floor:new Float32Array(most),moved:false}
    })
    this.heap=new Float32Array(WIDE*WIDE);this.live=0
  }
  inside(){return -1}
  get count(){return this.sorts.reduce((n,s)=>n+s.count,0)}
  clear(){for(const s of this.sorts){s.count=s.next=0;s.mesh.count=0}this.heap.fill(0);this.live=0}
  // How high the rubble lies at a point.
  high(x,z){const i=floor(x+WIDE/2),j=floor(z+WIDE/2);return i<0||j<0||i>=WIDE||j>=WIDE?0:this.heap[i+WIDE*j]}
  pile(x,z,r,half){
    const n=max(1,round(r)),share=min(1,.8*r*r/(n*n)),x0=floor(x+WIDE/2-(n-1)/2),z0=floor(z+WIDE/2-(n-1)/2)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=x0+i+WIDE*(z0+j);if(o>=0&&o<this.heap.length)this.heap[o]=min(HIGH-.45,this.heap[o]+half*1.1*share)}
  }
  // Throw one piece. When a pool is full the oldest one goes.
  add(sort,x,y,z,vx,vy,vz,r,spin=6,base=0){
    const s=this.sorts[sort],i=s.count<s.most?s.count++:s.next++%s.most,q=new T.Quaternion(random()-.5,random()-.5,random()-.5,random()-.5).normalize()
    s.at.set([x,y,z],i*3);s.v.set([vx,vy,vz],i*3);q.toArray(s.q,i*4);s.w.set([(random()-.5)*spin,(random()-.5)*spin,(random()-.5)*spin],i*3)
    s.r[i]=r;s.awake[i]=1;s.floor[i]=base;s.moved=true
  }
  update(dt){
    this.live=0
    if(dt<=0)return
    for(const [sort,s] of this.sorts.entries()){
      const {at,v,q,w,r,awake,mesh}=s,m=mesh.instanceMatrix.array,flat=[.42,.24,.12,.1][sort]
      let any=s.moved
      for(let i=0;i<s.count;i++){
        if(!awake[i])continue
        any=true;this.live++
        const a=i*3,b=i*4
        const half=r[i]*flat
        v[a+1]-=G*dt;at[a]+=v[a]*dt;at[a+1]+=v[a+1]*dt;at[a+2]+=v[a+2]*dt
        // What still stands stops it: it lands on top, or bounces off the side.
        const top=this.inside(at[a],at[a+1]-half*.5,at[a+2])
        if(top<0){if(at[a+1]-half<s.floor[i]-.3)s.floor[i]=0}
        else if(at[a+1]-v[a+1]*dt-half*.5>=top-.5)s.floor[i]=top
        else{at[a]-=v[a]*dt*1.5;at[a+2]-=v[a+2]*dt*1.5;v[a]*=-.35;v[a+2]*=-.35}
        const low=max(s.floor[i],this.high(at[a],at[a+2]))+half
        if(at[a+1]<low&&v[a+1]<=0){
          const hit=-v[a+1]
          at[a+1]=low
          v[a+1]=hit>1.6?hit*(.16+.16*random()):0
          const drag=hit>1.6?.62:max(0,1-7*dt)
          v[a]*=drag;v[a+2]*=drag
          // It rolls the way it goes.
          const k=.75/max(.15,r[i]*.5);w[a]=w[a]*.35+v[a+2]*k*.65;w[a+2]=w[a+2]*.35-v[a]*k*.65;w[a+1]*=.6
          if(hypot(v[a],v[a+2])<.55&&v[a+1]===0){
            awake[i]=0
            // Lumps raise the ground for those that come later, up to the height that a mech wades through.
            if(sort<2&&s.floor[i]<.1)this.pile(at[a],at[a+2],r[i],half)
            // Flat ones lie flat.
            if(sort===1||sort===3)level(q,b,.82)
          }
        }
        spin(q,b,w[a],w[a+1],w[a+2],dt)
        matrix(m,i*16,at,a,q,b,r[i])
      }
      s.moved=false;mesh.count=s.count;mesh.userData.quick=any
      if(any)mesh.instanceMatrix.needsUpdate=true
    }
  }
  // A foot comes down, or a mech pushes through: what lies there is pressed down and kicked aside.
  kick(x,z,reach,power,vx=0,vz=0){
    for(const s of this.sorts)for(let i=0;i<s.count;i++){
      const a=i*3,dx=s.at[a]-x,dz=s.at[a+2]-z,d=hypot(dx,dz)
      if(d>reach||s.awake[i]||s.at[a+1]>2.2)continue
      const k=power*(1-.6*d/reach)/max(.45,s.r[i]),n=max(d,.2)
      s.v[a]=dx/n*k+vx*.45*random();s.v[a+1]=k*(.35+.5*random());s.v[a+2]=dz/n*k+vz*.45*random()
      s.w[a]=(random()-.5)*k*3;s.w[a+2]=(random()-.5)*k*3;s.awake[i]=1
    }
    for(let j=floor(z-reach);j<=z+reach;j++)for(let i=floor(x-reach);i<=x+reach;i++){const o=i+WIDE/2+WIDE*(j+WIDE/2);if(o>=0&&o<this.heap.length)this.heap[o]*=.82}
  }
  // The floor under some pieces is gone: they fall on.
  loosen(inside){for(const s of this.sorts)for(let i=0;i<s.count;i++)if(s.floor[i]>0&&inside(s.at[i*3],s.at[i*3+1],s.at[i*3+2])){s.floor[i]=0;s.awake[i]=1}}
}
function spin(q,b,x,y,z,dt){
  const [i,j,k,r]=[q[b],q[b+1],q[b+2],q[b+3]],h=dt/2
  q[b]=i+h*(x*r+y*k-z*j);q[b+1]=j+h*(y*r+z*i-x*k);q[b+2]=k+h*(z*r+x*j-y*i);q[b+3]=r-h*(x*i+y*j+z*k)
  const l=1/sqrt(q[b]**2+q[b+1]**2+q[b+2]**2+q[b+3]**2);q[b]*=l;q[b+1]*=l;q[b+2]*=l;q[b+3]*=l
}
const turn=new T.Quaternion(),up=new T.Vector3(),fix=new T.Quaternion(),Y=new T.Vector3(0,1,0)
function level(q,b,share){
  turn.fromArray(q,b);up.set(0,1,0).applyQuaternion(turn)
  const side=up.y<0?-1:1;up.multiplyScalar(side)
  fix.setFromUnitVectors(up,Y);turn.slerp(fix.multiply(turn.clone()),share).normalize().toArray(q,b)
}
function matrix(m,o,at,a,q,b,s){
  const x=q[b],y=q[b+1],z=q[b+2],w=q[b+3]
  m[o]=(1-2*(y*y+z*z))*s;m[o+1]=2*(x*y+z*w)*s;m[o+2]=2*(x*z-y*w)*s;m[o+3]=0
  m[o+4]=2*(x*y-z*w)*s;m[o+5]=(1-2*(x*x+z*z))*s;m[o+6]=2*(y*z+x*w)*s;m[o+7]=0
  m[o+8]=2*(x*z+y*w)*s;m[o+9]=2*(y*z-x*w)*s;m[o+10]=(1-2*(x*x+y*y))*s;m[o+11]=0
  m[o+12]=at[a];m[o+13]=at[a+1];m[o+14]=at[a+2];m[o+15]=1
}
