// The skin of one mech in a fight, as geometry that can be hurt. It starts as a copy of the shared
// fight model and is then dented, holed, cut and taken apart piece by piece. Every change is made to
// the real triangles, so shadows, depth and outlines follow by themselves, and every change can be
// undone for a set of pieces.
import {Vector3, Triangle, BufferGeometry, BufferAttribute, DynamicDrawUsage} from 'three'

const {min,max,hypot,cos,sin,atan2,PI,abs,floor,sqrt}=Math
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const a=V(),b=V(),c=V(),e1=V(),e2=V(),p=V(),q=V(),s=V(),side=new Triangle()

// Free stretches of a buffer, first fit.
class Room{
  constructor(from,size){this.free=[[from,size]]}
  take(size){
    const i=this.free.findIndex(f=>f[1]>=size)
    if(i<0)return -1
    const f=this.free[i],at=f[0]
    f[0]+=size;f[1]-=size
    if(!f[1])this.free.splice(i,1)
    return at
  }
  give(from,size){
    if(!size)return
    const {free}=this
    let i=free.findIndex(f=>f[0]>from)
    if(i<0)i=free.length
    free.splice(i,0,[from,size])
    if(free[i+1]&&free[i][0]+free[i][1]===free[i+1][0]){free[i][1]+=free[i+1][1];free.splice(i+1,1)}
    if(i&&free[i-1][0]+free[i-1][1]===free[i][0]){free[i-1][1]+=free[i][1];free.splice(i,1)}
  }
  // All of it, in one piece or not.
  get left(){return this.free.reduce((sum,f)=>sum+f[1],0)}
}

// A cut polygon is a list of corners. A corner holds every number of its vertex, position first, and at
// the end its place in the frame of the cut that is being made: x, y and height. The last number is 1 on
// the rim of a dent, where the old direction of the surface stays.
const mixed=(u,v,t)=>{const out=new Float32Array(u.length);for(let i=0;i<out.length;i++)out[i]=u[i]+(v[i]-u[i])*t;return out}
// Split a convex polygon by the sign of `side` at its corners: [where it is below zero, the rest].
const d=new Float64Array(64)
function split(poly,side){
  let low=0,high=0
  for(let i=0;i<poly.length;i++){const n=d[i]=side(poly[i]);if(n<-1e-5)low++;else if(n>1e-5)high++}
  if(!low)return [null,poly]
  if(!high)return [poly,null]
  const under=[],over=[]
  for(let i=0;i<poly.length;i++){
    const j=(i+1)%poly.length,u=poly[i],v=poly[j]
    if(d[i]<=1e-5)under.push(u)
    if(d[i]>=-1e-5)over.push(u)
    if(d[i]<-1e-5&&d[j]>1e-5||d[i]>1e-5&&d[j]<-1e-5){const m=mixed(u,v,d[i]/(d[i]-d[j]));under.push(m);over.push(m)}
  }
  return [under.length>2?under:null,over.length>2?over:null]
}

export class Shell{
  // `base` is what compact() returns, `facts` comes from survey(). `room` is the share of the model
  // that is kept free for new triangles.
  constructor(view,base,facts,room=.6){
    const {geometry}=base,count=geometry.attributes.position.count,size=geometry.index.count
    const moreV=Math.ceil(count*room),moreI=Math.ceil(size*room),own=new BufferGeometry()
    Object.assign(this,{view,base:geometry,facts,geometry:own,fields:[],stride:0,count,size})
    for(const [name,{array,itemSize,normalized}] of Object.entries(geometry.attributes)){
      const copy=new array.constructor((count+moreV)*itemSize)
      copy.set(array)
      own.setAttribute(name,new BufferAttribute(copy,itemSize,normalized).setUsage(DynamicDrawUsage))
      if(name==='skinIndex'||name==='skinWeight'){if(name==='skinWeight')for(let i=count;i<count+moreV;i++)copy[i*4]=normalized?255:1;continue}
      // Position and normal lead, then whatever else the material reads.
      this.fields.push({name,array:copy,size:itemSize,whole:!(array instanceof Float32Array),at:0})
    }
    this.fields.sort((x,y)=>(y.name==='position')-(x.name==='position')||(y.name==='normal')-(x.name==='normal'))
    for(const f of this.fields){f.at=this.stride;this.stride+=f.size}
    const index=new Uint32Array(size+moreI)
    index.set(geometry.index.array)
    own.setIndex(new BufferAttribute(index,1).setUsage(DynamicDrawUsage))
    own.boundingBox=geometry.boundingBox;own.boundingSphere=geometry.boundingSphere
    this.index=index;this.position=own.attributes.position.array;this.bone=own.attributes.skinIndex.array
    this.normalScale=this.fields[1].whole?127:1
    this.vertices=new Room(count,moreV);this.triangles=new Room(size,moreI)
    // Dents leave this much for what cannot wait: cut limbs, cables and stumps.
    this.keep=[moreV*.15,moreI*.15];this.waste=0;this.stuck=false
    // The view leaves out the hidden guns at the start of the index.
    own.setDrawRange(view.model.geometry.drawRange.start,0);this.extend(size)
    // Which stretches of the buffers each piece owns now: its own first, then what was added to it.
    this.owned=facts.pieces.map(p=>({indices:[p.indices.slice()],vertices:[p.vertices.slice()],changed:false,gone:false}))
    // New things that no piece owns, such as cables.
    this.grafts=new Set()
    view.model.geometry=own
  }
  touch(name,from,count){
    const at=name==='index'?this.geometry.index:this.geometry.attributes[name],k=name==='index'?1:at.itemSize
    at.addUpdateRange(from*k,count*k);at.needsUpdate=true
  }
  // Draw up to here. The view decides where to start, because it leaves out guns that nobody holds.
  extend(end){const {start}=this.geometry.drawRange;this.used=end;this.geometry.setDrawRange(start,end-start)}
  // Once for each picture: a few larger uploads are quicker than hundreds of tiny ones.
  flush(){
    for(const at of [this.geometry.index,...Object.values(this.geometry.attributes)]){
      const list=at.updateRanges
      if(list.length<2)continue
      list.sort((x,y)=>x.start-y.start)
      let n=0
      for(const r of list){
        const last=list[n-1]
        if(n&&r.start<=last.start+last.count+3000)last.count=max(last.count,r.start+r.count-last.start)
        else list[n++]=r
      }
      list.length=n
    }
  }
  // Vertex -> corner
  load(i,frame){
    const out=new Float32Array(this.stride+4)
    for(const {array,size,at} of this.fields)for(let k=0;k<size;k++)out[at+k]=array[i*size+k]
    if(frame)for(let k=0;k<3;k++)out[this.stride+k]=frame[k*4]*out[0]+frame[k*4+1]*out[1]+frame[k*4+2]*out[2]+frame[k*4+3]
    return out
  }
  each(id,fn){
    const {index}=this
    for(const [from,size] of this.owned[id].indices)for(let i=from;i<from+size;i+=3)if(index[i]!==index[i+1])fn(i)
  }
  kill(i){if(i>=this.size)this.waste+=3;this.index[i]=this.index[i+1]=this.index[i+2]=0;this.touch('index',i,3)}
  // Corners that are the same in every number become one vertex.
  weld(polys){
    const list=[],index=[],known=new Map(),{stride}=this
    for(const poly of polys){
      let first=0,last=0
      poly.forEach((w,k)=>{
        let h=0
        for(let i=0;i<6;i++)h=Math.imul(h^Math.round(w[i]*4096),0x01000193)+i|0
        let n=known.get(h)
        if(n===undefined)known.set(h,n=list.push(w)-1)
        else{
          const v=list[n]
          for(let i=0;i<stride;i++)if(v[i]!==w[i]){n=list.push(w)-1;break}
        }
        if(k>1)index.push(first,last,n);else if(!k)first=n
        last=n
      })
    }
    return {list,index}
  }
  // Add polygons to a piece or to a graft. False when there is no room left, and then nothing has
  // changed. `keep` holds back some vertices and indices.
  add(to,polys,bone,keep=[0,0]){
    const {list,index}=this.weld(polys),nv=list.length,ni=index.length,own=typeof to==='number'?this.owned[to]:to
    if(!ni)return true
    const take=()=>{
      if(this.vertices.left-nv<keep[0]||this.triangles.left-ni<keep[1])return null
      const v=this.vertices.take(nv)
      if(v<0)return null
      const i=this.triangles.take(ni)
      if(i<0){this.vertices.give(v,nv);return null}
      return [v,i]
    }
    const got=take()
    if(!got){this.stuck=true;return false}
    const [v0,i0]=got
    for(const {array,size,at,whole} of this.fields)for(let k=0;k<nv;k++){
      const w=list[k],o=(v0+k)*size
      for(let j=0;j<size;j++)array[o+j]=whole?Math.round(w[at+j]):w[at+j]
    }
    for(let k=0;k<nv;k++)this.bone[(v0+k)*4]=bone
    for(let k=0;k<ni;k++)this.index[i0+k]=v0+index[k]
    this.told(v0,nv,i0,ni)
    own.vertices.push([v0,nv]);own.indices.push([i0,ni]);own.changed=true
    return true
  }
  told(v0,nv,i0,ni){
    for(const f of this.fields)this.touch(f.name,v0,nv)
    this.touch('skinIndex',v0,nv);this.touch('skinWeight',v0,nv);this.touch('index',i0,ni)
    if(i0+ni>this.used)this.extend(i0+ni)
  }
  // Metal that was cut again leaves holes in the buffers. Before the room runs out, pack all that was
  // added at the start of it. This moves triangles, so nothing may hold their places meanwhile.
  tidy(){
    const {left}=this.triangles,[,few]=this.keep
    if(this.waste<few*.7||!this.stuck&&left>few*2&&this.vertices.left>this.keep[0]*2)return
    this.waste=0;this.stuck=false
    const {count,size,index,fields,bone}=this,more=bone.length/4-count,live=new Uint8Array(more),place=new Uint32Array(more),runs=[]
    for(let i=size;i<this.used;i+=3)if(index[i]!==index[i+1])for(let k=0;k<3;k++)live[index[i+k]-count]=1
    // Everything only ever moves down, so it can be done in place.
    const added=list=>[...this.owned,...this.grafts].flatMap(own=>own[list]).filter(e=>e[0]>=(list==='vertices'?count:size)).sort((x,y)=>x[0]-y[0])
    let v=count,n=size
    for(const e of added('vertices')){
      const start=v,end=e[0]+e[1]
      for(let i=e[0],j;i<end;i=j){
        while(i<end&&!live[i-count])i++
        for(j=i;j<end&&live[j-count];j++)place[j-count]=v+j-i
        if(j>i){runs.push(i,j,v);v+=j-i}
      }
      e[0]=start;e[1]=v-start
    }
    for(const {array,size:k} of [...fields,{array:bone,size:4}])for(let i=0;i<runs.length;i+=3)array.copyWithin(runs[i+2]*k,runs[i]*k,runs[i+1]*k)
    for(const e of added('indices')){
      const start=n
      for(let i=e[0],end=i+e[1];i<end;i+=3)if(index[i]!==index[i+1]){for(let k=0;k<3;k++)index[n+k]=place[index[i+k]-count];n+=3}
      e[0]=start;e[1]=n-start
    }
    index.fill(0,n,this.used)
    this.vertices=new Room(v,count+more-v);this.triangles=new Room(n,index.length-n)
    this.told(count,v-count,size,this.used-size)
    this.extend(n)
  }
  // The bone that carries a piece.
  boneOf(id){return this.bone[this.facts.pieces[id].vertices[0]*4]}
  // Hang whole pieces on another bone.
  hang(ids,bone){
    for(const id of ids)for(const [from,count] of this.owned[id].vertices){
      for(let i=from;i<from+count;i++)this.bone[i*4]=bone
      this.touch('skinIndex',from,count);this.owned[id].changed=true
    }
    // The thinner bodies are put together again when the index changes.
    for(const id of ids)this.touch('index',...this.owned[id].indices[0])
  }
  // Take pieces away for good (until they are restored).
  drop(ids){
    for(const id of ids){
      const own=this.owned[id]
      for(const [from,size] of own.indices){this.index.fill(0,from,from+size);this.touch('index',from,size);if(from>=this.size)this.waste+=size}
      own.gone=own.changed=true
    }
  }
  // Give pieces back the shape, the place and the bone they were built with.
  restore(ids){
    const {base}=this
    for(const id of ids){
      const own=this.owned[id],{indices:[i0,ni],vertices:[v0,nv]}=this.facts.pieces[id]
      if(!own.changed)continue
      for(const [from,count] of own.vertices.slice(1))this.vertices.give(from,count)
      for(const [from,size] of own.indices.slice(1)){this.index.fill(0,from,from+size);this.touch('index',from,size);this.triangles.give(from,size)}
      this.index.set(base.index.array.subarray(i0,i0+ni),i0);this.touch('index',i0,ni)
      this.bone.set(base.attributes.skinIndex.array.subarray(v0*4,(v0+nv)*4),v0*4);this.touch('skinIndex',v0,nv)
      this.owned[id]={indices:[[i0,ni]],vertices:[[v0,nv]],changed:false,gone:false}
    }
  }
  // The first triangle on a line, in the rest pose: {t,at,normal,piece}. `ids` are the pieces to test.
  cast(ids,from,dir,reach,hit=null){
    const {position:at,index,facts}=this
    let best=hit?hit.t:reach,found=hit
    for(const id of ids){
      if(this.owned[id].gone)continue
      const {box}=facts.pieces[id]
      // Slabs, with a little room for dents and lips.
      let near=0,far=best
      for(const k of ['x','y','z']){
        const d=dir[k],o=from[k],lo=box.min[k]-.12,hi=box.max[k]+.12
        if(abs(d)<1e-9){if(o<lo||o>hi)near=Infinity;continue}
        const u=(lo-o)/d,w=(hi-o)/d
        near=max(near,min(u,w));far=min(far,max(u,w))
      }
      if(near>far)continue
      this.each(id,i=>{
        a.fromArray(at,index[i]*3);e1.fromArray(at,index[i+1]*3).sub(a);e2.fromArray(at,index[i+2]*3).sub(a)
        p.crossVectors(dir,e2)
        const det=e1.dot(p)
        if(det<1e-9)return
        s.copy(from).sub(a)
        const u=s.dot(p)/det
        if(u<0||u>1)return
        q.crossVectors(s,e1)
        const v=dir.dot(q)/det
        if(v<0||u+v>1)return
        const t=e2.dot(q)/det
        if(t>=0&&t<best){best=t;found={t,piece:id,normal:V().crossVectors(e1,e2).normalize()}}
      })
    }
    if(found&&!found.at)found.at=from.clone().addScaledVector(dir,found.t)
    return found
  }
  // The point of some pieces that is closest to a place, for a shot that missed the real armour.
  closest(ids,to){
    let least=Infinity,found=null
    for(const id of ids){
      if(this.owned[id].gone||this.facts.pieces[id].box.distanceToPoint(to)>=least)continue
      this.each(id,i=>{
        a.fromArray(this.position,this.index[i]*3);b.fromArray(this.position,this.index[i+1]*3);c.fromArray(this.position,this.index[i+2]*3)
        p.copy(a).add(b).add(c).divideScalar(3)
        if(p.distanceTo(to)-sqrt(max(p.distanceToSquared(a),p.distanceToSquared(b),p.distanceToSquared(c)))>=least)return
        const d=side.set(a,b,c).closestPointToPoint(to,p).distanceTo(to)
        if(d<least){least=d;found={t:d,piece:id,at:p.clone(),normal:side.getNormal(V())}}
      })
    }
    return found
  }
  // Push a crater into some pieces. `at` is on the surface and `normal` points out of it, both in the
  // rest pose. `rings` go from the outside to the middle: {r, h, out, jag} is a radius in metres, how far
  // the metal moves along the normal and away from the middle there, and how ragged that ring is.
  // Metal deeper than `reach` stays. With `open` the middle is torn out, and the edges of the front and
  // the back of the plate meet in one sharp lip.
  *carve(ids,{at,normal,rings,reach=.5,open=false,sides=14,random=Math.random,raw=null}){
    this.tidy()
    const u=V().crossVectors(abs(normal.y)<.9?V(0,1,0):V(1,0,0),normal).normalize(),v=V().crossVectors(normal,u)
    const K=sides+sides%2,turn=random()*PI,R=rings[0].r,flat=R*cos(PI/K)
    const X=this.stride,Y=X+1,H=X+2,E=X+3,frame=framed(at,u,v,normal),{position}=this
    const angle=k=>turn+2*PI*k/K,sides_=Array.from({length:K},(_,k)=>[cos(angle(k+.5)),sin(angle(k+.5))]),ways=Array.from({length:K},(_,k)=>[cos(angle(k)),sin(angle(k))])
    const net=rings.map((ring,j)=>ways.map(([x,y])=>{
      const r=ring.r*(j?1+(random()*2-1)*(ring.jag??.15):1),wild=j?1+(random()*2-1)*(ring.wild??.35):1
      return {x:x*r,y:y*r,h:(ring.h||0)*wild,out:(ring.out||0)*wild}
    }))
    // Where the ray through (x,y) meets ring j in sector k: its distance, and how far along the edge.
    const meet=(j,k,x,y)=>{
      const f=net[j][k],g=net[j][(k+1)%K],dx=g.x-f.x,dy=g.y-f.y,den=x*dy-y*dx
      if(abs(den)<1e-9)return [hypot(f.x,f.y),0]
      const r=(f.x*dy-f.y*dx)/den,t=abs(dx)>abs(dy)?(r*x-f.x)/dx:(r*y-f.y)/dy
      return [r,max(0,min(1,t))]
    }
    // Move a corner that lies in sector k between the rings j-1 and j.
    const bend=(w,k,j,middle,usual)=>{
      const w2=w.slice(),lx=w[X],ly=w[Y],lh=w[H],rho=Math.sqrt(lx*lx+ly*ly)
      const x=rho>1e-6?lx/rho:1,y=rho>1e-6?ly/rho:0,[r0,t0]=meet(j-1,k,x,y),A=net[j-1][k],B=net[j-1][(k+1)%K]
      let h=A.h+(B.h-A.h)*t0,push=A.out+(B.out-A.out)*t0
      if(j<=last){
        const [r1,t1]=meet(j,k,x,y),C=net[j][k],D=net[j][(k+1)%K],f=max(0,min(1,(r0-rho)/((r0-r1)||1)))
        h+=(C.h+(D.h-C.h)*t1-h)*f;push+=(C.out+(D.out-C.out)*t1-push)*f
        // The front and the back of a torn plate meet in one lip.
        if(open&&middle&&j===last&&f>.999){
          const m0=middle[k]??usual,m1=middle[(k+1)%K]??usual
          h+=m0+(m1-m0)*t1-lh
        }
      }else{h*=max(0,min(1,rho/(r0||1)))*.25+.75;push*=min(1,rho/(r0||1))}
      // Deep metal follows less.
      if(!open)h*=max(0,min(1,(lh+reach)/(reach*.6)))
      w2[0]+=normal.x*h+(u.x*x+v.x*y)*push;w2[1]+=normal.y*h+(u.y*x+v.y*y)*push;w2[2]+=normal.z*h+(u.z*x+v.z*y)*push
      w2[E]=j===1&&rho>r0*.999?1:0
      return w2
    }
    const sector=(x,y)=>((floor((atan2(y,x)-turn)/(2*PI/K))%K)+K)%K
    // The ring that a place lies inside of, or 0 outside all of them.
    const ring=(k,x,y)=>{const rho=Math.sqrt(x*x+y*y)||1e-6;let j=0;while(j<=last&&rho<=meet(j,k,x/rho,y/rho)[0])j++;return j}
    const last=rings.length-1,small=(.3*R)**2,far2=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2
    let done=0
    const l=[[0,0,0],[0,0,0],[0,0,0]]
    for(const id of ids){
      if(this.owned[id].gone)continue
      const {box}=this.facts.pieces[id]
      if(box.distanceToPoint(at)>R)continue
      const kept=[],moved=[],dead=[],seam=Array.from({length:K},()=>[Infinity,-Infinity]),work=[]
      this.each(id,i=>{
        // Most triangles of a piece are nowhere near: find that out from their positions alone.
        for(let c=0;c<3;c++){
          const o=this.index[i+c]*3,x=position[o],y=position[o+1],z=position[o+2]
          for(let k=0;k<3;k++)l[c][k]=frame[k*4]*x+frame[k*4+1]*y+frame[k*4+2]*z+frame[k*4+3]
        }
        const [A,B,C]=l
        if(A[2]<-reach&&B[2]<-reach&&C[2]<-reach||A[2]>reach+.6&&B[2]>reach+.6&&C[2]>reach+.6)return
        for(const [x,y] of sides_)if(A[0]*x+A[1]*y>flat&&B[0]*x+B[1]*y>flat&&C[0]*x+C[1]*y>flat)return
        // Fittings and metal that is broken up already move whole, or every blow would cut them finer.
        if(far2(A,B)<small&&far2(B,C)<small&&far2(C,A)<small){
          const mx=(A[0]+B[0]+C[0])/3,my=(A[1]+B[1]+C[1])/3,mid=ring(sector(mx,my),mx,my)
          if(!mid)return
          dead.push(i)
          if(open&&mid>last)return
          moved.push({j:mid,poly:[0,1,2].map(c=>{
            const w=this.load(this.index[i+c],frame),k=sector(w[X],w[Y]),j=ring(k,w[X],w[Y])
            return j&&w[H]>-reach?bend(w,k,j):w
          })})
          return
        }
        const poly=[this.load(this.index[i],frame),this.load(this.index[i+1],frame),this.load(this.index[i+2],frame)]
        if(open)for(let k=0;k<K;k++){
          // How high the front and the back of the plate are at each corner of the hole.
          const {x,y}=net[last][k],den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
          if(abs(den)<1e-9)continue
          const m=((B[1]-C[1])*(x-C[0])+(C[0]-B[0])*(y-C[1]))/den,n=((C[1]-A[1])*(x-C[0])+(A[0]-C[0])*(y-C[1]))/den
          if(m<0||n<0||m+n>1)continue
          const h=m*A[2]+n*B[2]+(1-m-n)*C[2],edge=seam[k]
          if(h>-reach){edge[0]=min(edge[0],h);edge[1]=max(edge[1],h)}
        }
        work.push([i,poly])
      })
      const middle=seam.map(([lo,hi])=>hi>-Infinity?(lo+hi)/2:null),usual=middle.filter(n=>n!==null).reduce((x,y,_,l)=>x+y/l.length,0)
      let turns=0
      for(const [i,whole] of work){
        if(++turns%24===0)yield
        const out=[]
        let poly=whole,deep
        ;[deep,poly]=split(poly,w=>w[H]+reach)
        if(deep)out.push(deep)
        for(let k=0;k<K&&poly;k++){
          const [x,y]=sides_[k];let far
          ;[poly,far]=split(poly,w=>w[X]*x+w[Y]*y-flat)
          if(far)out.push(far)
        }
        if(!poly)continue
        dead.push(i);kept.push(...out)
        let bits=[poly]
        for(let k=0;k<K/2;k++){
          const [x,y]=ways[k]
          bits=bits.flatMap(bit=>split(bit,w=>w[X]*y-w[Y]*x).filter(Boolean))
        }
        for(let bit of bits){
          let x=0,y=0
          for(const w of bit){x+=w[X];y+=w[Y]}
          const k=sector(x,y)
          for(let j=1;j<=last+1&&bit;j++){
            let outer=bit,inner=null
            if(j<=last){
              const f=net[j][k],g=net[j][(k+1)%K],dx=g.x-f.x,dy=g.y-f.y
              // Positive on the side of the middle.
              const sign=f.x*dy-f.y*dx>0?1:-1
              ;[outer,inner]=split(bit,w=>sign*((f.x-w[X])*dy-(f.y-w[Y])*dx))
            }else if(open)break
            if(outer)moved.push({k,j,poly:outer.map(w=>bend(w,k,j,middle,usual))})
            bit=inner
          }
        }
      }
      if(!dead.length)continue
      yield
      this.smooth(moved.map(m=>m.poly),open?.72:.45)
      if(raw)for(const {poly,j} of moved)if(j>=last)poly.forEach(raw)
      yield
      // The plate may have been torn off meanwhile.
      if(this.owned[id].gone||!this.add(id,[...kept,...moved.map(m=>m.poly)],this.boneOf(id),this.keep))continue
      dead.forEach(i=>this.kill(i));this.owned[id].changed=true;done++
    }
    return done
  }
  // New normals for metal that has moved: smooth over gentle bends, sharp over folds. Corners that
  // sit on the outer edge of a dent keep the normal they had.
  smooth(polys,fold){
    const E=this.stride+3
    const faces=polys.map(poly=>{
      a.fromArray(poly[0]);const n=V()
      for(let k=2;k<poly.length;k++)n.add(p.crossVectors(b.fromArray(poly[k-1]).sub(a),c.fromArray(poly[k]).sub(a)))
      return n
    }),around=new Map(),key=w=>((Math.round(w[0]*400)+16384)*32768+Math.round(w[1]*400)+16384)*32768+Math.round(w[2]*400)+16384
    polys.forEach((poly,i)=>{for(const w of poly){const k=key(w),l=around.get(k);l?l.push(i):around.set(k,[i])}})
    polys.forEach((poly,i)=>{
      const own=s.copy(faces[i]).normalize()
      for(const w of poly){
        if(w[E])continue
        p.set(0,0,0)
        for(const j of around.get(key(w)))if(faces[j].dot(own)>=fold*faces[j].length())p.add(faces[j])
        if(p.lengthSq()<1e-16)p.copy(own)
        p.normalize().multiplyScalar(this.normalScale)
        w[3]=p.x;w[4]=p.y;w[5]=p.z
      }
    })
  }
  // Cut some pieces in two along a ragged surface across an axis. What lies on the side that the axis
  // points to goes to `bone`. The cut ends are closed. Returns the points along the cut.
  // It stops after each piece, because a whole arm at once would be felt.
  *sever(ids,{at,axis,bone,ragged=.2,sides=10,random=Math.random,raw=null}){
    this.tidy()
    const u=V().crossVectors(abs(axis.y)<.9?V(0,1,0):V(1,0,0),axis).normalize(),v=V().crossVectors(axis,u),K=sides+sides%2,turn=random()*PI
    const X=this.stride,Y=X+1,H=X+2,frame=framed(at,u,v,axis),of=(i,k)=>{const o=i*3,f=k*4;return frame[f]*this.position[o]+frame[f+1]*this.position[o+1]+frame[f+2]*this.position[o+2]+frame[f+3]}
    const ways=Array.from({length:K},(_,k)=>{const t=turn+2*PI*k/K;return [cos(t),sin(t),(random()*2-1)*ragged]}),peak=(random()*2-1)*ragged*.5
    // Height above the cut: one slanted plane in each sector, a metre out at the given heights.
    const above=(lx,ly,lh,k)=>{
      const f=ways[k],g=ways[(k+1)%K],den=f[0]*g[1]-f[1]*g[0],m=(lx*g[1]-ly*g[0])/den,n=(f[0]*ly-f[1]*lx)/den
      return lh-peak-m*(f[2]-peak)-n*(g[2]-peak)
    }
    const sector=(x,y)=>((floor((atan2(y,x)-turn)/(2*PI/K))%K)+K)%K,rim=[]
    for(const id of ids){
      if(this.owned[id].gone)continue
      // Most pieces lie wholly on one side. The slanted cut leaves its middle by so much at the most.
      const {box}=this.facts.pieces[id],mid=box.getCenter(V()).sub(at),half=box.getSize(V()).multiplyScalar(.5),high=mid.dot(axis)
      const tall=half.x*abs(axis.x)+half.y*abs(axis.y)+half.z*abs(axis.z),slack=ragged*(.5+1.6*(mid.addScaledVector(axis,-high).length()+half.length()))+.02
      if(high+tall<-slack)continue
      if(high-tall>slack){this.hang([id],bone);continue}
      const near=[],far=[],dead=[],home=this.boneOf(id),caps=[]
      // Vertices are not shared between pieces, so each side can have its own.
      for(const [from,count] of this.owned[id].vertices){
        for(let i=from;i<from+count;i++){
          const x=of(i,0),y=of(i,1)
          if(above(x,y,of(i,2),sector(x,y))>0)this.bone[i*4]=bone
        }
        this.touch('skinIndex',from,count);this.owned[id].changed=true
      }
      this.each(id,i=>{
        const on=[0,1,2].map(k=>this.bone[this.index[i+k]*4]===bone)
        if(on[0]===on[1]&&on[1]===on[2])return
        let bits=[[0,1,2].map(k=>this.load(this.index[i+k],frame))]
        for(let k=0;k<K/2;k++){const [x,y]=ways[k];bits=bits.flatMap(bit=>split(bit,w=>w[X]*y-w[Y]*x).filter(Boolean))}
        for(const bit of bits){
          let x=0,y=0
          for(const w of bit){x+=w[X];y+=w[Y]}
          const k=sector(x,y),side=w=>above(w[X],w[Y],w[H],k),[low,high]=split(bit,side)
          if(low)near.push(low)
          if(high)far.push(high)
          if(low&&high){const cut=low.filter(w=>abs(side(w))<2e-4);if(cut.length>=2)caps.push([cut[0],cut[cut.length-1]])}
        }
        dead.push(i)
      })
      if(caps.length){
        const core=new Float32Array(this.stride+3)
        for(const [x,y] of caps)for(let i=0;i<core.length;i++)core[i]+=(x[i]+y[i])/2/caps.length
        for(const [x,y] of caps)for(const [list,sign] of [[near,1],[far,-1]]){
          const tri=[core.slice(),x.slice(),y.slice()]
          a.fromArray(tri[0]);p.crossVectors(b.fromArray(tri[1]).sub(a),c.fromArray(tri[2]).sub(a))
          if(p.dot(axis)*sign<0)tri.reverse()
          p.copy(axis).multiplyScalar(sign*this.normalScale)
          for(const w of tri){w[3]=p.x;w[4]=p.y;w[5]=p.z;raw?.(w)}
          list.push(tri)
        }
        rim.push(...caps.map(([x])=>V(x[0],x[1],x[2])))
      }
      // Triangles between the two ends must go, also when there is no room for their halves.
      dead.forEach(i=>this.kill(i))
      this.add(id,near,home);this.add(id,far,bone)
      yield
    }
    return rim
  }
  // New geometry on a bone: cables, bent struts, torn ends. Returns what owns it, for the next call with
  // `more` and for prune(), or null without room. `soup` has positions and normals of triangles, `look`
  // changes the corner that every vertex starts from, which is one of the piece `like`.
  graft(like,bone,{positions,normals},look,more=null){
    const model=this.load(this.facts.pieces[like].vertices[0]),polys=[]
    look?.(model)
    for(let i=0;i<positions.length;i+=9){
      const tri=[]
      for(let k=0;k<9;k+=3){
        const w=model.slice()
        for(let j=0;j<3;j++){w[j]=positions[i+k+j];w[3+j]=normals[i+k+j]*this.normalScale}
        tri.push(w)
      }
      polys.push(tri)
    }
    const own=more??{indices:[],vertices:[]}
    if(!this.add(own,polys,bone))return more
    this.grafts.add(own)
    return own
  }
  prune(graft){
    if(!this.grafts.delete(graft))return
    for(const [from,count] of graft.vertices)this.vertices.give(from,count)
    for(const [from,size] of graft.indices){this.index.fill(0,from,from+size);this.touch('index',from,size);this.triangles.give(from,size)}
  }
  dispose(){this.geometry.dispose()}
}
// Rows that turn a place into the frame of a cut.
const framed=(at,...axes)=>axes.flatMap(n=>[n.x,n.y,n.z,-n.dot(at)])
