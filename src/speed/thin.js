// Mechs with fewer triangles while they are far away. From the raised camera the fight model has several triangles
// for each pixel. The thinner bodies leave out what is smaller than a part of a pixel. They lie in the same
// buffers as the full body and only have another index, so scorch marks and loose plates show on them as well.
import {BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3} from 'three'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {FAR} from '../mech/worn.js'

const {abs,hypot,max,min,sqrt,round}=Math
// How far the surface of each body may be off, in metres and as a share of the thickness of a piece. With more, plates
// that lie on each other change places, and thin vanes are gone.
const STEPS=[{error:.03,share:.5},{error:.06,share:.8}]
const MOST=1,HOLD=1.08                            // pixels that an error may be wide on the screen
const TINY=2                                      // a piece shorter than this many times the error is left out
// The cosine between a side and a normal that may still belong to it: on flat plates, and on what is shaded round.
const FLAT=.87,ROUND=.7
const SHARP=.956                                  // cosine between two sides that make a sharp edge, as in worn.js
const NONE=65535                                  // a rim that is too far away to matter
const bodies=new WeakMap(),at=new Vector3()

// The mean thickness of a piece, and its longest side.
function measure(at,index){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  let area=0,volume=0
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3,[x,y,z]=cross(at,a,b,c)
    area+=sqrt(x*x+y*y+z*z);volume+=x*at[a]+y*at[a+1]+z*at[a+2]
    for(let k=0;k<3;k++){lo[k]=min(lo[k],at[a+k],at[b+k],at[c+k]);hi[k]=max(hi[k],at[a+k],at[b+k],at[c+k])}
  }
  return {thick:area?abs(volume)*2/3/area:0,long:max(...hi.map((h,k)=>h-lo[k]))}
}
// For each corner the first one at the same place.
let table=new Int32Array(1024)
function places(at,count){
  const bits=new Uint32Array(at.buffer,at.byteOffset,count*3),out=new Uint32Array(count)
  if(table.length<count*2)table=new Int32Array(2**Math.ceil(Math.log2(count*2)))
  const mask=table.length-1;table.fill(0)
  for(let i=0;i<count;i++){
    const a=bits[i*3],b=bits[i*3+1],c=bits[i*3+2],h=Math.imul(Math.imul(Math.imul(a,0x9E3779B1)^b,0x85EBCA77)^c,0xC2B2AE3D)
    for(let slot=(h^h>>>15)&mask;;slot=slot+1&mask){
      const j=table[slot]-1
      if(j<0){table[slot]=i+1;out[i]=i;break}
      if(bits[j*3]===a&&bits[j*3+1]===b&&bits[j*3+2]===c){out[i]=j;break}
    }
  }
  return out
}
// Fills in the thinner bodies of `base`, which is what compact() returns. New corners go to the end of its buffers.
function carve({geometry,pieces}){
  const {position,normal,mark,glow,rim}=geometry.attributes,turned=normal.array,all=geometry.index.array,{count}=position
  const size=normal.normalized?127:1,levels=STEPS.map(()=>({parts:[],starts:[0]})),fresh=corners(count)
  const fit=(i,plane,t)=>(turned[i*3]*plane[t]+turned[i*3+1]*plane[t+1]+turned[i*3+2]*plane[t+2])/size
  const special=i=>mark&&mark.array[i*4+2]||glow&&(glow.array[i*3]||glow.array[i*3+1]||glow.array[i*3+2])
  pieces.forEach(({vertices:[v0,nv],indices:[i0,ni]},id)=>{
    // Corners at the same place count as one, or no edge could ever go.
    const own=position.array.subarray(v0*3,(v0+nv)*3),spot=places(own,nv),next=new Int32Array(nv).fill(-1),last=new Int32Array(nv).fill(-1),fixed=new Uint8Array(nv),keep=[]
    // Which corners belong to one face of the full body: the edges that `rim` measures to are the same for all of them.
    const face=Int32Array.from({length:nv},(_,i)=>i),root=i=>{while(face[i]!==i)i=face[i]=face[face[i]];return i}
    for(let i=0;i<nv;i++)if(!special(v0+i)){next[i]=last[spot[i]];last[spot[i]]=i}
    // Painted signs and lamps stay as they are, and so does what touches them.
    let rest=[]
    const still=[],whole=[]
    for(let i=i0;i<i0+ni;i+=3){
      const a=all[i]-v0,b=all[i+1]-v0,c=all[i+2]-v0,put=[spot[a],spot[b],spot[c]]
      if(special(a+v0)&&special(b+v0)&&special(c+v0)){keep.push(a+v0,b+v0,c+v0);still.push(...put);for(const s of put)fixed[s]=1}
      else{rest.push(...put);whole.push(a,b,c);face[root(a)]=root(b);face[root(b)]=root(c)}
    }
    rest=Uint32Array.from(rest)
    const {thick,long}=measure(own,rest),like=new Float32Array(nv).fill(FLAT),before=planes(own,rest)
    whole.forEach((i,k)=>{if(fit(v0+i,before,k-k%3)<.99)like[i]=ROUND})
    STEPS.forEach(({error,share},level)=>{
      if(long<error*TINY)rest=rest.subarray(0,0)
      if(rest.length)rest=simplifier.simplifyWithAttributes(rest,own,3,own,3,[],fixed,0,min(error,thick*share),['ErrorAbsolute','Prune','Permissive'])[0]
      const {parts,starts}=levels[level],out=new Uint32Array(rest.length+keep.length)
      if(rest.length)dress(rest,out)
      out.set(keep,rest.length);parts.push(out);starts.push(starts[id]+out.length)
    })
    // Gives each corner of each triangle its normal and its distances to the worn edges. Where a triangle still lies
    // in one face of the full body, that has both. Elsewhere they are worked out, and the corner is a new one.
    function dress(rest,out){
      const every=still.length?Uint32Array.from([...rest,...still]):rest,plane=planes(own,every),across=new Map()
      for(let i=0;i<every.length;i+=3)for(let k=0;k<3;k++)across.set(every[i+k]*nv+every[i+(k+1)%3],i+(k+2)%3)
      for(let t=0;t<rest.length;t+=3){
        const a=rest[t],b=rest[t+1],c=rest[t+2]
        let most=0
        for(let i=last[a];i>=0;i=next[i])for(let j=last[b];j>=0;j=next[j])if(root(i)===root(j))for(let k=last[c];k>=0;k=next[k])if(root(k)===root(i)){
          const x=fit(v0+i,plane,t),y=fit(v0+j,plane,t),z=fit(v0+k,plane,t),d=min(x,y,z)
          if(d>most&&x>=like[i]&&y>=like[j]&&z>=like[k]){most=d;out[t]=v0+i;out[t+1]=v0+j;out[t+2]=v0+k}
        }
        if(most)continue
        const far=[[NONE,NONE,NONE],[NONE,NONE,NONE],[NONE,NONE,NONE]]
        if(rim)for(let k=0,line=0;k<3;k++)if(edge(t,k)){
          far[k][line]=far[(k+1)%3][line]=0
          far[(k+2)%3][line++]=min(NONE,round(height(own,rest[t+k],rest[t+(k+1)%3],rest[t+(k+2)%3])*NONE/FAR))
        }
        for(let k=0;k<3;k++){
          let best=-2,near=rest[t+k]
          for(let i=last[near];i>=0;i=next[i]){const d=fit(v0+i,plane,t);if(d>best){best=d;near=i}}
          const j=(v0+near)*3,way=best>=like[near]?[turned[j],turned[j+1],turned[j+2]]:[round(plane[t]*size),round(plane[t+1]*size),round(plane[t+2]*size)]
          out[t+k]=fresh.find(v0+near,way,far[k])
        }
      }
      // Whether paint would wear off along the side from corner k: where two sides meet at an angle that sticks out.
      function edge(t,k){
        const other=across.get(rest[t+(k+1)%3]*nv+rest[t+k])
        if(other===undefined)return false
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
// The corners that the thinner bodies add. Each is a copy of one of the full body, `like`, but for its normal and its rim.
function corners(count){
  const models=[],ways=[],rims=[],newest=new Int32Array(count).fill(-1),older=[]
  return {models,ways,rims,find(like,[x,y,z],[a,b,c]){
    for(let i=newest[like];i>=0;i=older[i])if(ways[i*3]===x&&ways[i*3+1]===y&&ways[i*3+2]===z&&rims[i*4]===a&&rims[i*4+1]===b&&rims[i*4+2]===c)return count+i
    const i=models.length
    models.push(like);ways.push(x,y,z);rims.push(a,b,c,NONE);older.push(newest[like]);newest[like]=i
    return count+i
  }}
}
// The normal of each triangle.
function planes(at,index){
  const out=new Float32Array(index.length)
  for(let i=0;i<index.length;i+=3){
    const [x,y,z]=cross(at,index[i]*3,index[i+1]*3,index[i+2]*3),l=sqrt(x*x+y*y+z*z)||1
    out[i]=x/l;out[i+1]=y/l;out[i+2]=z/l
  }
  return out
}
function cross(at,a,b,c){
  const ux=at[b]-at[a],uy=at[b+1]-at[a+1],uz=at[b+2]-at[a+2],vx=at[c]-at[a],vy=at[c+1]-at[a+1],vz=at[c+2]-at[a+2]
  return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
}
// How far c is from the line through a and b.
const height=(at,a,b,c)=>hypot(...cross(at,a*3,b*3,c*3))/hypot(at[b*3]-at[a*3],at[b*3+1]-at[a*3+1],at[b*3+2]-at[a*3+2])

export function thinner(){
  let views=[]
  return {
    ready:simplifier.ready,
    // Make the thinner bodies of a mech, before anything copies its geometry. Does nothing the second time.
    prepare({base}){if(!bodies.has(base.geometry))bodies.set(base.geometry,carve(base))},
    // cast: {view, skin()}. skin gives the Shell of a mech that is hurt, or nothing.
    reset(cast){for(const v of views)v.dispose();views=cast.map(({view,skin})=>new Thin(view,skin,bodies.get(view.base.geometry)))},
    // Every mech takes the body for its distance while `draw` runs. `rows` is how many lines of pixels the solids get.
    during(camera,rows,draw){
      const pixel=2/(camera.projectionMatrix.elements[5]*rows)
      for(const v of views)v.wear(camera,pixel)
      try{return draw()}finally{for(const v of views)v.back()}
    }
  }
}
class Thin{
  constructor(view,skin,levels){Object.assign(this,{view,skin,levels,level:-1,full:null,hurt:[],worn:STEPS.map(()=>new BufferGeometry())})}
  wear(camera,pixel){
    const {view,levels}=this,{model,mech}=view
    this.full=model.geometry
    const away=max(.1,at.setFromMatrixPosition(view.root.matrixWorld).setY(at.y+mech.height*.5).distanceTo(camera.position)-mech.height*.5)
    const room=MOST*pixel*away
    this.level=STEPS.findLastIndex(({error},k)=>error*(k>this.level?HOLD:1)<=room)
    if(this.level<0)return
    const g=this.worn[this.level],skin=this.skin(),{index,starts}=skin?this.patched(this.level,skin):levels[this.level]
    const from=starts[this.first()]
    g.attributes=this.full.attributes;g.boundingSphere=this.full.boundingSphere;g.index=index
    g.setDrawRange(from,starts.at(-1)-from)
    model.geometry=g
  }
  back(){this.view.model.geometry=this.full}
  // The body of a mech that is hurt: its own triangles wherever a piece has changed, and the thin pieces of its kind.
  patched(level,skin){
    const {version}=skin.geometry.index,h=this.hurt[level]??={version:-1,starts:[0],index:null}
    if(h.version===version)return h
    h.version=version
    const {index:{array:thin},starts}=this.levels[level],{owned,index:own}=skin,size=owned.reduce((n,{changed,indices},id)=>n+(changed?indices.reduce((sum,[,count])=>sum+count,0):starts[id+1]-starts[id]),0)
    if(!(h.index?.count>=size))h.index=new BufferAttribute(new Uint32Array(Math.ceil(size*1.3)),1).setUsage(DynamicDrawUsage)
    const {array}=h.index
    let used=0
    owned.forEach(({changed,gone,indices},id)=>{
      if(!changed){array.set(thin.subarray(starts[id],starts[id+1]),used);used+=starts[id+1]-starts[id]}
      else if(!gone)for(const [from,count] of indices)for(let i=from;i<from+count;i+=3)if(own[i]!==own[i+1]){array[used++]=own[i];array[used++]=own[i+1];array[used++]=own[i+2]}
      h.starts[id+1]=used
    })
    h.index.clearUpdateRanges();h.index.addUpdateRange(0,used);h.index.needsUpdate=true
    return h
  }
  // The first piece that is not one of the hidden guns, which lie at the start of the index.
  first(){
    const {start}=this.full.drawRange
    if(this.start!==start){this.start=start;this.piece=max(0,this.view.base.pieces.findIndex(p=>p.indices[0]>=start))}
    return this.piece
  }
  // The corners belong to the view, and the pieces of an unhurt mech to its kind.
  dispose(){this.worn.forEach((g,k)=>Object.assign(g,{index:this.hurt[k]?.index??null,attributes:{}}).dispose())}
}
