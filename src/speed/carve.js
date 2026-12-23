// The thinner bodies of a mech: the same surface with fewer triangles, for when it is far away. They lie in the same
// buffers as the full body and only have another index, so scorch marks and loose plates show on them as well.
import {BufferAttribute} from 'three'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {FAR} from '../mech/worn.js'

const {abs,ceil,imul,log2,max,min,sqrt,round}=Math
// How far the surface of each body may be off, in metres and as a share of the thickness of a piece. With more, plates
// that lie on each other change places, and thin vanes are gone.
export const STEPS=[{error:.015,share:.5},{error:.03,share:.5},{error:.06,share:.8}]
const TINY=2                                      // a piece shorter than this many times the error is left out
// The cosine between a side and a normal that may still belong to it: on flat plates, and on what is shaded round.
const FLAT=.87,ROUND=.7
const SHARP=.956                                  // cosine between two sides that make a sharp edge, as in worn.js
const NONE=65535                                  // a rim that is too far away to matter

export const ready=simplifier.ready
// Takes what compact() returns and gives {index, starts} for each step. Piece i lies from starts[i] to starts[i+1].
// New corners go to the end of the buffers.
export function carve({geometry,pieces}){
  const {position,normal,mark,glow,rim}=geometry.attributes,turned=normal.array,all=geometry.index.array,{count}=position
  const size=normal.normalized?127:1,levels=STEPS.map(()=>({parts:[],starts:[0]})),fresh=corners(count),far=new Int32Array(9)
  const fit=(i,plane,t)=>(turned[i*3]*plane[t]+turned[i*3+1]*plane[t+1]+turned[i*3+2]*plane[t+2])/size
  const special=i=>mark&&mark.array[i*4+2]||glow&&(glow.array[i*3]||glow.array[i*3+1]||glow.array[i*3+2])
  pieces.forEach(({vertices:[v0,nv],indices:[i0,ni]},id)=>{
    // Corners at the same place count as one, or no edge could ever go.
    const own=position.array.subarray(v0*3,(v0+nv)*3),spot=places(own,nv),next=new Int32Array(nv).fill(-1),last=new Int32Array(nv).fill(-1),fixed=new Uint8Array(nv),keep=[]
    // Which corners belong to one face of the full body: the edges that `rim` measures to are the same for all of them.
    const face=new Int32Array(nv),root=i=>{while(face[i]!==i)i=face[i]=face[face[i]];return i}
    for(let i=0;i<nv;i++){face[i]=i;if(!special(v0+i)){next[i]=last[spot[i]];last[spot[i]]=i}}
    // Painted signs and lamps stay as they are, and so does what touches them.
    const still=[],whole=[]
    for(let i=i0;i<i0+ni;i+=3){
      const a=all[i]-v0,b=all[i+1]-v0,c=all[i+2]-v0
      if(special(a+v0)&&special(b+v0)&&special(c+v0)){keep.push(a+v0,b+v0,c+v0);still.push(spot[a],spot[b],spot[c]);fixed[spot[a]]=fixed[spot[b]]=fixed[spot[c]]=1}
      else{whole.push(a,b,c);face[root(a)]=root(b);face[root(b)]=root(c)}
    }
    let rest=new Uint32Array(whole.length)
    for(let k=0;k<whole.length;k++)rest[k]=spot[whole[k]]
    const {thick,long}=measure(own,rest),like=new Float32Array(nv).fill(FLAT),before=planes(own,rest).plane
    for(let k=0;k<whole.length;k++)if(fit(v0+whole[k],before,k-k%3)<.99)like[whole[k]]=ROUND
    STEPS.forEach(({error,share},level)=>{
      if(long<error*TINY)rest=rest.subarray(0,0)
      if(rest.length)rest=simplifier.simplifyWithAttributes(rest,own,3,own,3,[],fixed,0,min(error,thick*share),['ErrorAbsolute','Prune','Permissive'])[0]
      const {parts,starts}=levels[level],out=new Uint32Array(rest.length+keep.length)
      if(rest.length)dress(rest,out)
      out.set(keep,rest.length);parts.push(out);starts.push(starts[id]+out.length)
    })
    // Distances to the same edge can't differ by more than the way between the two corners.
    function agree(i,j){
      if(!rim)return true
      const way=(span(own,i,j)+.002)*NONE/FAR
      for(let e=0;e<4;e++){const x=rim.array[(v0+i)*4+e],y=rim.array[(v0+j)*4+e];if(x<NONE&&y<NONE&&abs(x-y)>way)return false}
      return true
    }
    // Gives each corner of each triangle its normal and its distances to the worn edges. Where a triangle still lies
    // in one face of the full body, that has both. Elsewhere they are worked out, and the corner is a new one.
    function dress(rest,out){
      const every=still.length?joined(rest,still):rest,{plane,twice}=planes(own,every),opposite=sides(every,nv)
      for(let t=0;t<rest.length;t+=3){
        const a=rest[t],b=rest[t+1],c=rest[t+2]
        let most=0
        for(let i=last[a];i>=0;i=next[i])for(let j=last[b];j>=0;j=next[j])if(root(i)===root(j))for(let k=last[c];k>=0;k=next[k])if(root(k)===root(i)){
          const x=fit(v0+i,plane,t),y=fit(v0+j,plane,t),z=fit(v0+k,plane,t),d=min(x,y,z)
          if(d>most&&x>=like[i]&&y>=like[j]&&z>=like[k]&&agree(i,j)&&agree(j,k)&&agree(k,i)){most=d;out[t]=v0+i;out[t+1]=v0+j;out[t+2]=v0+k}
        }
        if(most)continue
        far.fill(NONE)
        if(rim)for(let k=0,line=0;k<3;k++)if(edge(t,k)){
          const p=rest[t+k],q=rest[t+(k+1)%3]
          far[k*3+line]=far[(k+1)%3*3+line]=0
          far[(k+2)%3*3+line++]=min(NONE,round(twice[t/3]/span(own,p,q)*NONE/FAR))
        }
        for(let k=0;k<3;k++){
          let best=-2,near=rest[t+k]
          for(let i=last[near];i>=0;i=next[i]){const d=fit(v0+i,plane,t);if(d>best){best=d;near=i}}
          const j=(v0+near)*3,way=best>=like[near]
          out[t+k]=fresh.find(v0+near,way?turned[j]:round(plane[t]*size),way?turned[j+1]:round(plane[t+1]*size),way?turned[j+2]:round(plane[t+2]*size),far[k*3],far[k*3+1],far[k*3+2])
        }
      }
      // Whether paint would wear off along the side from corner k: where two sides meet at an angle that sticks out.
      function edge(t,k){
        const other=opposite(rest[t+(k+1)%3],rest[t+k])
        if(other<0)return false
        const u=other-other%3,p=every[other]*3,q=rest[t+k]*3
        return plane[t]*plane[u]+plane[t+1]*plane[u+1]+plane[t+2]*plane[u+2]<SHARP&&plane[t]*(own[p]-own[q])+plane[t+1]*(own[p+1]-own[q+1])+plane[t+2]*(own[p+2]-own[q+2])<0
      }
    }
  })
  const {models,ways,rims}=fresh
  for(const [name,{array,itemSize:n,normalized}] of Object.entries(geometry.attributes)){
    const wide=new array.constructor((count+models.length)*n);wide.set(array)
    if(name==='normal')wide.set(ways,count*3)
    else if(name==='rim')wide.set(rims,count*4)
    else for(let i=0,to=count*n;i<models.length;i++)for(let k=0,from=models[i]*n;k<n;k++)wide[to++]=array[from++]
    geometry.setAttribute(name,new BufferAttribute(wide,n,normalized))
  }
  return levels.map(({parts,starts})=>{
    const index=new Uint32Array(starts.at(-1));parts.forEach((p,id)=>index.set(p,starts[id]))
    return {index:new BufferAttribute(index,1),starts}
  })
}
// The mean thickness of a piece, and its longest side.
function measure(at,index){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],{plane,twice}=planes(at,index)
  let area=0,volume=0
  for(let i=0;i<index.length;i++){
    const j=index[i]*3
    if(i%3===0){const w=twice[i/3];area+=w;volume+=w*(plane[i]*at[j]+plane[i+1]*at[j+1]+plane[i+2]*at[j+2])}
    for(let k=0;k<3;k++){const n=at[j+k];if(n<lo[k])lo[k]=n;if(n>hi[k])hi[k]=n}
  }
  return {thick:area?abs(volume)*2/3/area:0,long:max(...hi.map((h,k)=>h-lo[k]))}
}
// The normal of each triangle, and twice its area.
function planes(at,index){
  const plane=new Float32Array(index.length),twice=new Float32Array(index.length/3)
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3,ux=at[b]-at[a],uy=at[b+1]-at[a+1],uz=at[b+2]-at[a+2],vx=at[c]-at[a],vy=at[c+1]-at[a+1],vz=at[c+2]-at[a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=twice[i/3]=sqrt(x*x+y*y+z*z)
    if(l){plane[i]=x/l;plane[i+1]=y/l;plane[i+2]=z/l}
  }
  return {plane,twice}
}
const span=(at,a,b)=>{const x=at[a*3]-at[b*3],y=at[a*3+1]-at[b*3+1],z=at[a*3+2]-at[b*3+2];return sqrt(x*x+y*y+z*z)}
const joined=(a,b)=>{const out=new Uint32Array(a.length+b.length);out.set(a);out.set(b,a.length);return out}

// ---- tables ----
// Both share their room, so that a piece makes no garbage.
let keys=new Int32Array(1024),values=new Int32Array(1024)
function room(count){
  const size=2**ceil(log2(count*2+2))
  if(keys.length<size){keys=new Int32Array(size);values=new Int32Array(size)}
  values.fill(-1,0,size)
  return size-1
}
const mix=n=>{n=imul(n^n>>>15,0x85EBCA77);return n^n>>>13}
// For each corner the first one at the same place.
function places(at,count){
  const bits=new Uint32Array(at.buffer,at.byteOffset,count*3),out=new Uint32Array(count),mask=room(count)
  for(let i=0;i<count;i++){
    const a=bits[i*3],b=bits[i*3+1],c=bits[i*3+2]
    for(let slot=mix(mix(mix(a)^b)^c)&mask;;slot=slot+1&mask){
      const j=values[slot]
      if(j<0){values[slot]=out[i]=i;break}
      if(bits[j*3]===a&&bits[j*3+1]===b&&bits[j*3+2]===c){out[i]=j;break}
    }
  }
  return out
}
// A function that gives the place in `index` of the corner across the side from a to b, or -1.
function sides(index,count){
  const mask=room(index.length)
  for(let i=0;i<index.length;i++){
    const key=index[i]*count+index[i-i%3+(i+1)%3]
    let slot=mix(key)&mask
    while(values[slot]>=0&&keys[slot]!==key)slot=slot+1&mask
    keys[slot]=key;values[slot]=i-i%3+(i+2)%3
  }
  return (a,b)=>{
    const key=a*count+b
    let slot=mix(key)&mask
    while(values[slot]>=0&&keys[slot]!==key)slot=slot+1&mask
    return values[slot]
  }
}
// The corners that the thinner bodies add. Each is a copy of one of the full body, `like`, but for its normal and its rim.
function corners(count){
  const models=[],ways=[],rims=[],newest=new Int32Array(count).fill(-1),older=[]
  return {models,ways,rims,find(like,x,y,z,a,b,c){
    for(let i=newest[like];i>=0;i=older[i])if(ways[i*3]===x&&ways[i*3+1]===y&&ways[i*3+2]===z&&rims[i*4]===a&&rims[i*4+1]===b&&rims[i*4+2]===c)return count+i
    const i=models.length
    models.push(like);ways.push(x,y,z);rims.push(a,b,c,NONE);older.push(newest[like]);newest[like]=i
    return count+i
  }}
}
