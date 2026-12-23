// The solid shape of a piece of cover, whole or broken. No browser and no materials, only triangles.
//
// A piece is concrete with steel on it. The concrete is a field on a lattice of about 0.4 m: positive inside,
// negative where it has broken out. The way from one to the other is bent by noise, which gives torn edges.
// Flat sides are cut along that line, and marching cubes draw what broke. Reinforcement runs through the
// same field, so it shows where the concrete is gone. Everything is in the frame of the piece:
// X along it, Y up from the floor, Z through it. `home` keeps the place in the box before the walls taper.
import {triTable} from 'three/addons/objects/MarchingCubes.js'
import {FORMS} from './forms.js'

const {abs,min,max,floor,round,hypot,sin,cos,PI,sign}=Math
export const STEP=.42                             // metres between lattice points, about
// What a triangle is made of. The shader reads it.
export const SKIN=0,BREAK=1,PAINTED=2,STEEL=3,BAR=4,LAMP=5,GLASS=6
const clamp=(n,a,b)=>max(a,min(b,n)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,n)=>{n=clamp((n-a)/(b-a),0,1);return n*n*(3-2*n)}

// ---- noise ----
export const hash=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
export const dice=seed=>()=>{seed=seed+0x6D2B79F5>>>0;let t=Math.imul(seed^seed>>>15,seed|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
const knot=(x,y,z,s)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647)+Math.imul(s,1274126177);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/2147483648-1}
// Smooth noise from -1 to 1.
export function noise(x,y,z,s){
  const i=floor(x),j=floor(y),k=floor(z),e=t=>t*t*(3-2*t),u=e(x-i),v=e(y-j),w=e(z-k)
  const line=(b,c)=>mix(knot(i,b,c,s),knot(i+1,b,c,s),u),side=c=>mix(line(j,c),line(j+1,c),v)
  return mix(side(k),side(k+1),w)
}

// ---- lattice ----
// `piece` needs kind, size, grid and block. `state(n)` is what is left of block n, from 1 to 0.
export class Lattice{
  constructor({id,kind,size,grid,number=0}){
    const form=this.form=FORMS[kind]
    Object.assign(this,{kind,size,grid,number:number/255,seed:hash(id)&0xffff})
    this.per=size.map((s,a)=>max(2,round(s/grid[a]/STEP)))
    this.cells=this.per.map((n,a)=>n*grid[a]);this.pitch=size.map((s,a)=>s/this.cells[a])
    this.field=new Float32Array((this.cells[0]+1)*(this.cells[1]+1)*(this.cells[2]+1))
    this.bent=null
    // How far each row of the lattice is from the middle, as a share of the box.
    this.rows=Array.from({length:this.cells[1]+1},(_,j)=>form.taper(j*this.pitch[1],size))
  }
  at(i,j,k){return i+(this.cells[0]+1)*(j+(this.cells[1]+1)*k)}
  // From the box to the real, tapered shape.
  warp([x,y,z]){
    const f=clamp(y/this.pitch[1],0,this.cells[1]),j=min(floor(f),this.cells[1]-1),t=f-j,[a,b]=this.rows[j],[c,d]=this.rows[j+1]
    return [x*mix(a,c,t),y,z*mix(b,d,t)]
  }
  // The noise that bends the break. It never changes, so it is worked out once for each point.
  bend(n,x,y,z){
    this.bent??=new Float32Array(this.field.length*3).fill(9)
    const o=n*3,{bent,seed}=this
    if(bent[o]!==9)return o
    for(let a=0;a<3;a++)bent[o+a]=.42*noise(x*.85+a*17,y*.85,z*.85,seed)+.2*noise(x*2.3,y*2.3+a*11,z*2.3,seed+7)
    return o
  }
  // Fill the field from what is left of the blocks, 1 to 0, in short steps. Only the surroundings of what has changed are
  // done again, or all of it if the last time was broken off.
  *fill(state){
    const {field,cells,pitch,size,grid,per,seed}=this,[A,B,C]=grid,[u,v,w]=size.map((s,a)=>s/grid[a]),[W,H,D]=size
    const count=A*B*C,left=new Float32Array(count),old=this.ready?this.left:null,wild=new Uint8Array(count),dirty=new Uint8Array(count)
    for(let n=0;n<count;n++)left[n]=state(n)
    this.left=left;this.plain=true;this.ready=false
    // Blocks beside a gap or badly hurt need a closer look. All others are plain.
    for(let k=0;k<C;k++)for(let j=0;j<B;j++)for(let i=0;i<A;i++){
      const n=i+A*(j+B*k)
      let near=left[n]<.62,moved=false
      for(let c=max(0,k-1);c<=min(C-1,k+1);c++)for(let b=max(0,j-1);b<=min(B-1,j+1);b++)for(let a=max(0,i-1);a<=min(A-1,i+1);a++){
        const m=a+A*(b+B*c),now=left[m],was=old?old[m]:1
        if(!(now>0))near=true
        if(now!==was&&(now<.7||was<.7))moved=true
      }
      if(near){wild[n]=1;this.plain=false}
      if(moved)dirty[n]=1
    }
    const near=(i,j,k,flags)=>{
      // A point on the border of a block belongs to both.
      const x=min(A-1,i/per[0]|0),y=min(B-1,j/per[1]|0),z=min(C-1,k/per[2]|0),x0=i&&i%per[0]===0?x-(i<cells[0]?1:0):x,y0=j&&j%per[1]===0?y-(j<cells[1]?1:0):y,z0=k&&k%per[2]===0?z-(k<cells[2]?1:0):z
      for(let c=z0;c<=z;c++)for(let b=y0;b<=y;b++)for(let a=x0;a<=x;a++)if(flags[a+A*(b+B*c)])return true
      return false
    }
    let work=0
    for(let k=0;k<=cells[2];k++)for(let j=0;j<=cells[1];j++)for(let i=0;i<=cells[0];i++){
      const n=this.at(i,j,k)
      if(!near(i,j,k,dirty)){if(!old)field[n]=1;continue}
      if(!near(i,j,k,wild)){field[n]=1;continue}
      if(++work%250===0)yield
      const x=i*pitch[0]-W/2,y=j*pitch[1],z=k*pitch[2]-D/2,o=this.bend(n,x,y,z),{bent}=this,qx=x+bent[o],qy=y+bent[o+1],qz=z+bent[o+2]
      const ci=clamp(floor((qx+W/2)/u),0,A-1),cj=clamp(floor(qy/v),0,B-1),ck=clamp(floor((qz+D/2)/w),0,C-1),solid=left[ci+A*(cj+B*ck)]>0
      // Metres to the nearest block of the other sort.
      const lx=qx-ci*u+W/2,ly=qy-cj*v,lz=qz-ck*w+D/2
      let gap=1
      for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){
        const I=ci+a,J=cj+b,K=ck+c
        if(I<0||J<0||K<0||I>=A||J>=B||K>=C||left[I+A*(J+B*K)]>0===solid)continue
        const dx=a?max(0,a>0?u-lx:lx):0,dy=b?max(0,b>0?v-ly:ly):0,dz=c?max(0,c>0?w-lz:lz):0
        gap=min(gap,Math.sqrt(dx*dx+dy*dy+dz*dz))
      }
      let f=solid?gap+.12:.12-gap
      // Badly hurt blocks lose the concrete over their steel.
      if(f>0){
        const hurt=1-this.hurt(x,y,z),skin=min(z+D/2,D/2-z,x+W/2,W/2-x,H-y+.1)
        if(hurt>.38&&skin<1){
          const deep=.62*smooth(.42,1,hurt+.24*noise(x*.9,y*.9,z*.9+4,seed+3))+.1*noise(x*2.2,y*2.2,z*2.2,seed+5)-.06
          if(deep>0)f=min(f,(skin-deep)*1.2)
        }
      }
      field[n]=clamp(f,-1,1)||1e-4
    }
    this.ready=true
  }
  // What is left at a point, without a step from block to block.
  hurt(x,y,z){
    const {grid:[A,B,C],size:[W,H,D],left}=this
    const f=clamp((x+W/2)/W*A-.5,0,A-1),g=clamp(y/H*B-.5,0,B-1),h=clamp((z+D/2)/D*C-.5,0,C-1),i=min(f|0,max(0,A-2)),j=min(g|0,max(0,B-2)),k=min(h|0,max(0,C-2)),s=f-i,t=g-j,r=h-k
    let sum=0,all=0
    for(let c=0;c<8;c++){
      const v=left[min(A-1,i+(c&1))+A*(min(B-1,j+(c>>1&1))+B*min(C-1,k+(c>>2)))],w=(c&1?s:1-s)*(c&2?t:1-t)*(c&4?r:1-r)
      if(v>0){sum+=v*w;all+=w}
    }
    return all?sum/all:1
  }
  // The field anywhere in the box.
  probe(x,y,z){
    const {cells:[A,B,C],pitch,size,field}=this
    const f=clamp((x+size[0]/2)/pitch[0],0,A),g=clamp(y/pitch[1],0,B),h=clamp((z+size[2]/2)/pitch[2],0,C),i=min(f|0,A-1),j=min(g|0,B-1),k=min(h|0,C-1),s=f-i,t=g-j,r=h-k,o=this.at(i,j,k),up=A+1,far=up*(B+1)
    return (field[o]*(1-s)+field[o+1]*s)*(1-t)*(1-r)+(field[o+up]*(1-s)+field[o+up+1]*s)*t*(1-r)+(field[o+far]*(1-s)+field[o+far+1]*s)*(1-t)*r+(field[o+far+up]*(1-s)+field[o+far+up+1]*s)*t*r
  }
  // Which way is out at a point of the lattice, not of length 1.
  slope(i,j,k){
    const {cells:[A,B,C],field:f}=this
    return [f[this.at(max(0,i-1),j,k)]-f[this.at(min(A,i+1),j,k)],f[this.at(i,max(0,j-1),k)]-f[this.at(i,min(B,j+1),k)],f[this.at(i,j,max(0,k-1))]-f[this.at(i,j,min(C,k+1))]]
  }
}

// ---- triangles ----
// Growing lists of numbers. `mark` is where the marks of shots lie, unwrapped round the piece in metres.
// kind holds what it is made of, its paint, a tone of its own for each part, and how far inside it lies.
const LISTS={position:3,home:3,normal:3,mark:2,kind:4}
export class Soup{
  constructor(room=9000){this.count=0;this.room=room;for(const k in LISTS)this[k]=new (k==='kind'?Uint8Array:Float32Array)(room*LISTS[k])}
  tri(a,b,c,na,nb,nc,ha,hb,hc,type,paint=0,tone=.5,deep=0,mark=null){
    if(this.count+3>this.room){
      this.room*=2
      for(const k in LISTS){const was=this[k];this[k]=new was.constructor(this.room*LISTS[k]);this[k].set(was)}
    }
    this.put(a,na,ha,type,paint,tone,deep,mark?.[0]);this.put(b,nb,hb,type,paint,tone,deep,mark?.[1]);this.put(c,nc,hc,type,paint,tone,deep,mark?.[2])
  }
  put(p,n,h,type,paint,tone,deep,mark){
    const i=this.count++,o=i*3,{position,normal,home,kind}=this
    position[o]=p[0];position[o+1]=p[1];position[o+2]=p[2];normal[o]=n[0];normal[o+1]=n[1];normal[o+2]=n[2];home[o]=h[0];home[o+1]=h[1];home[o+2]=h[2]
    kind[i*4]=type;kind[i*4+1]=paint;kind[i*4+2]=tone*255;kind[i*4+3]=deep*255
    this.mark[i*2]=mark?mark[0]:0;this.mark[i*2+1]=mark?mark[1]:-1
  }
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const unit=v=>{const l=hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l]}
const facet=(a,b,c)=>unit(cross(minus(b,a),minus(c,a)))

// Where on the unwrapped piece a point of a side lies: front, right end, back, left end, one after the other.
// The top gets the strip above. `axis` and `way` say which side.
export function unwrap([x,y,z],axis,way,[W,H,D]){
  if(axis===1)return [x+W/2,H+z+D/2]
  return [axis===2?(way>0?x+W/2:W+D+W/2-x):(way>0?W+D/2-z:2*W+D+z+D/2),y]
}
export const sheet=([W,H,D])=>[2*(W+D),H+D]

// One flat side of the box, cut along the line where the concrete ends.
function side(out,lat,axis,way){
  const {cells,pitch,size,field,rows}=lat,[u,v]=axis===0?[2,1]:axis===1?[0,2]:[0,1],nu=cells[u],nv=cells[v],fix=way>0?cells[axis]:0
  const flip=(axis===2)===(way>0),at=(a,b)=>{const p=[0,0,0];p[axis]=fix;p[u]=a;p[v]=b;return p}
  const home=p=>[p[0]*pitch[0]-size[0]/2,p[1]*pitch[1],p[2]*pitch[2]-size[2]/2],value=(a,b)=>field[lat.at(...at(a,b))]
  const put=poly=>{
    const h=poly.map(([a,b])=>home(at(a,b))),p=h.map(q=>lat.warp(q)),m=h.map(q=>unwrap(q,axis,way,size))
    for(let i=2;i<poly.length;i++){
      const t=flip?[0,i-1,i]:[0,i,i-1],n=facet(...t.map(k=>p[k]))
      out.tri(...t.map(k=>p[k]),n,n,n,...t.map(k=>h[k]),SKIN,lat.form.skin,lat.number,0,t.map(k=>m[k]))
    }
  }
  // Rows that lie in one plane may share a rectangle.
  const flat=b=>v!==1||b+1>=nv||rows[b+1].every((r,i)=>abs(2*r-rows[b][i]-rows[b+2][i])<1e-6)
  const full=new Uint8Array(nu*nv)
  for(let b=0;b<nv;b++)for(let a=0;a<nu;a++){
    const f=[value(a,b),value(a+1,b),value(a+1,b+1),value(a,b+1)],on=f.map(n=>n>0),c=on.reduce((s,n)=>s+n,0)
    if(c===4){full[a+nu*b]=1;continue}
    if(!c)continue
    // Walk round the square and keep what is inside.
    const corner=[[a,b],[a+1,b],[a+1,b+1],[a,b+1]],poly=[]
    for(let i=0;i<4;i++){
      const n=(i+1)%4
      if(on[i])poly.push(corner[i])
      if(on[i]!==on[n]){const t=clamp(f[i]/(f[i]-f[n]),.02,.98);poly.push(corner[i].map((q,k)=>mix(q,corner[n][k],t)))}
    }
    put(poly)
  }
  for(let b=0;b<nv;b++)for(let a=0;a<nu;a++){
    if(!full[a+nu*b])continue
    let a1=a+1,b1=b+1
    while(a1<nu&&full[a1+nu*b])a1++
    const row=k=>{for(let i=a;i<a1;i++)if(!full[i+nu*k])return false;return true}
    while(b1<nv&&flat(b1-1)&&row(b1))b1++
    for(let k=b;k<b1;k++)full.fill(0,a+nu*k,a1+nu*k)
    // A hair wider than it is, so that no light comes through where big and small faces meet.
    const e=.008,x0=max(0,a-e),x1=min(nu,a1+e),y0=max(0,b-e),y1=min(nv,b1+e)
    put([[x0,y0],[x1,y0],[x1,y1],[x0,y1]])
  }
}
const CORNER=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],EDGES=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]
// What the break looks like from inside.
function *torn(out,lat){
  let drawn=out.count
  const {cells,pitch,size,field,seed}=lat,f=new Float32Array(8),off=CORNER.map(([a,b,c])=>lat.at(a,b,c)),[W,H,D]=size
  for(let k=0;k<cells[2];k++)for(let j=0;j<cells[1];j++){if(j%8===7||out.count-drawn>150){drawn=out.count;yield}for(let i=0;i<cells[0];i++){
    const o=lat.at(i,j,k)
    let code=0
    for(let n=0;n<8;n++){f[n]=field[o+off[n]];if(f[n]>0)code|=1<<n}
    if(!code||code===255)continue
    const pin=[],grad=[]
    for(let t=code*16;triTable[t]>=0;t+=3){
      const e=[triTable[t],triTable[t+1],triTable[t+2]]
      for(const n of e)if(!pin[n]){
        const [a,b]=EDGES[n],s=clamp(f[a]/(f[a]-f[b]),.02,.98),A=CORNER[a],B=CORNER[b],g=lat.slope(i+A[0],j+A[1],k+A[2]),h=lat.slope(i+B[0],j+B[1],k+B[2])
        pin[n]=[(i+mix(A[0],B[0],s))*pitch[0]-W/2,(j+mix(A[1],B[1],s))*pitch[1],(k+mix(A[2],B[2],s))*pitch[2]-D/2]
        grad[n]=unit([mix(g[0],h[0],s),mix(g[1],h[1],s),mix(g[2],h[2],s)])
      }
      let p=e.map(n=>lat.warp(pin[n])),face=facet(...p)
      const way=e.reduce((s,n)=>s+grad[n][0]*face[0]+grad[n][1]*face[1]+grad[n][2]*face[2],0)
      if(way<0){face=[-face[0],-face[1],-face[2]];p.reverse();e.reverse()}
      const h=e.map(n=>pin[n]),normals=e.map(n=>unit([grad[n][0]*.75+face[0],grad[n][1]*.75+face[1],grad[n][2]*.75+face[2]]))
      const deep=h.reduce((s,q)=>s+smooth(.1,1.7,min(q[2]+D/2,D/2-q[2],q[0]+W/2,W/2-q[0],H-q[1]))/3,0)
      out.tri(...p,...normals,...h,BREAK,0,.5+.5*noise(h[0][0]*.7,h[0][1]*.7,h[0][2]*.7,seed+9),deep)
    }
  }}
}

// ---- reinforcement ----
// A bent bar with four sides through some points.
function rod(out,points,homes,r,tone){
  const ring=points.map((p,i)=>{
    const d=unit(minus(points[min(i+1,points.length-1)],points[max(i-1,0)])),u=unit(cross(d,abs(d[1])>.8?[1,0,0]:[0,1,0])),v=cross(d,u)
    return [u,v,u.map(n=>-n),v.map(n=>-n)].map(n=>[n,p.map((c,a)=>c+n[a]*r)])
  })
  for(let i=1;i<ring.length;i++)for(let s=0;s<4;s++){
    const [a,b]=[ring[i-1][s],ring[i-1][(s+1)%4]],[c,d]=[ring[i][s],ring[i][(s+1)%4]],h=homes[i-1],g=homes[i]
    out.tri(a[1],b[1],d[1],a[0],b[0],d[0],h,h,g,BAR,0,tone);out.tri(a[1],d[1],c[1],a[0],d[0],c[0],h,g,g,BAR,0,tone)
  }
  const [a,b,c,d]=ring.at(-1),n=facet(a[1],b[1],c[1]),h=homes.at(-1)
  out.tri(a[1],b[1],c[1],n,n,n,h,h,h,BAR,0,.9);out.tri(a[1],c[1],d[1],n,n,n,h,h,h,BAR,0,.9)
}
const COVERING=.2,MESH=.66,ROD=.042
function *bars(out,lat){
  const {size,seed,form}=lat,[W,H,D]=size,rnd=dice(seed+77)
  // Follow one bar. Short gaps keep it whole and bowed, long ones leave bent stubs at both ends.
  const follow=(from,to,face)=>{
    const len=hypot(...minus(to,from)),n=max(2,round(len/.2)),p=t=>from.map((c,a)=>mix(c,to[a],t)),bare=Array.from({length:n+1},(_,i)=>lat.probe(...p(i/n))<0)
    const along=unit(minus(to,from)),tone=rnd()
    for(let i=0;i<=n;i++){
      if(!bare[i])continue
      let e=i;while(e<n&&bare[e+1])e++
      const span=(e-i)*len/n,a=max(0,i/n-.1/len),b=min(1,e/n+.1/len),lo=i>0,hi=e<n,bow=(.05+.16*rnd())*min(1,span)
      if(lo&&hi&&span<1.5){
        const at=[0,.33,.67,1].map(t=>{const q=p(mix(a,b,t)),s=sin(t*PI)*bow;return q.map((c,x)=>c+face[x]*s)})
        rod(out,at.map(q=>lat.warp(q)),at,ROD,tone)
      }else for(const [ok,at,way] of [[lo,a,1],[hi,b,-1]]){
        if(!ok)continue
        const long=min(.25+rnd()**1.6*1.25,span*.8),turn=[rnd()-.5,rnd()-.62,rnd()-.5].map((c,x)=>c*1.1+face[x]*(rnd()*1.1-.25)),root=p(at),points=[root]
        let d=along.map(c=>c*way)
        for(let s=1;s<=3;s++){d=unit(d.map((c,x)=>c+turn[x]*.42*s*.6));points.push(points.at(-1).map((c,x)=>c+d[x]*long/3))}
        points.forEach(q=>q[1]=max(q[1],.05))
        rod(out,points.map(q=>lat.warp(q)),points,ROD,tone)
      }
      i=e
    }
  }
  const lines=(size,off=0)=>{const n=max(1,round(size/MESH));return Array.from({length:n},(_,i)=>(i+.5)*size/n+off)}
  for(const way of [-1,1]){
    const z=way*(D/2-COVERING),face=[0,0,way]
    for(const x of lines(W,-W/2))follow([x,.05,z],[x,H-.15,z],face)
    yield
    for(const y of lines(H-.3,.15))follow([-W/2+.15,y,z-way*.08],[W/2-.15,y,z-way*.08],face)
    const x=way*(W/2-COVERING),end=[way,0,0]
    yield
    for(const z of lines(D,-D/2))follow([x,.05,z],[x,H-.15,z],end)
    yield
    if(form.ends!==false)for(const y of lines(H-.3,.15))follow([x-way*.08,y,-D/2+.15],[x-way*.08,y,D/2-.15],end)
  }
}

// ---- steel fittings ----
// A box with cut edges, which catch the light. Turned by [x,y,z] radians round its middle. `back` is the
// side that nobody sees, as [axis,way]: neither it nor its edges are drawn.
export function slab(out,lat,{at,size,cut=.03,turn=null,type=STEEL,paint=0,tone=.5,skew=null,back=null}){
  const half=size.map(s=>s/2),c=min(cut,...half.map(h=>h*.48)),spot=[]
  const rotate=p=>{
    if(!turn)return p
    let [x,y,z]=p
    const [a,b,d]=turn
    ;[x,y]=[x*cos(d)-y*sin(d),x*sin(d)+y*cos(d)];[y,z]=[y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)];[x,z]=[x*cos(b)+z*sin(b),z*cos(b)-x*sin(b)]
    return [x,y,z]
  }
  const point=(s,inset)=>{const p=half.map((h,a)=>s[a]*(h-(a===inset?0:c)));if(skew)p[skew[0]]+=skew[1]*p[skew[2]];return rotate(p).map((v,a)=>v+at[a])}
  // Every corner has three points, one on each face that meets there.
  for(let i=0;i<8;i++){const s=[i&1?1:-1,i&2?1:-1,i&4?1:-1];spot.push([0,1,2].map(a=>point(s,a)))}
  const mid=at,hidden=(...sides)=>back&&sides.some(([a,s])=>a===back[0]&&s===(back[1]>0?1:0)),face=(...pts)=>{
    let n=facet(pts[0],pts[1],pts[2])
    const c=pts.reduce((s,p)=>s.map((v,a)=>v+p[a]/pts.length),[0,0,0])
    if(n[0]*(c[0]-mid[0])+n[1]*(c[1]-mid[1])+n[2]*(c[2]-mid[2])<0){pts.reverse();n=n.map(v=>-v)}
    const axis=[0,1,2].reduce((x,a)=>abs(n[a])>abs(n[x])?a:x,0),way=sign(n[axis])||1
    for(let i=2;i<pts.length;i++){const t=[pts[0],pts[i-1],pts[i]];out.tri(...t,n,n,n,...t,type,paint,tone,0,t.map(p=>unwrap(p,axis,way,lat.size)))}
  }
  for(let a=0;a<3;a++){
    const b=(a+1)%3,d=(a+2)%3
    for(const s of [0,1]){
      const id=(p,q)=>(s<<a)|(p<<b)|(q<<d)
      if(!hidden([a,s]))face(spot[id(0,0)][a],spot[id(1,0)][a],spot[id(1,1)][a],spot[id(0,1)][a])
      if(c>.004){
        // The cut edge between face a and face b.
        for(const t of [0,1])if(!hidden([a,s],[b,t])){const e=q=>(s<<a)|(t<<b)|(q<<d);face(spot[e(0)][a],spot[e(1)][a],spot[e(1)][b],spot[e(0)][b])}
      }
    }
  }
  if(c>.004)spot.forEach((s,i)=>{if(!hidden([0,i&1],[1,i>>1&1],[2,i>>2]))face(...s)})
}
// A bolt head on a surface with the normal `out`.
export function bolt(soup,lat,at,axis,way,r=.075,tone=.7){
  const u=(axis+1)%3,v=(axis+2)%3,ring=(k,h)=>Array.from({length:5},(_,i)=>{const p=[...at],a=i*2*PI/5;p[u]+=cos(a)*r*k;p[v]+=sin(a)*r*k;p[axis]+=way*h;return p})
  const low=ring(1.1,0),top=ring(.85,r*.75),out=[0,0,0];out[axis]=way
  const put=(a,b,c)=>{let n=facet(a,b,c);const d=minus(a.map((x,i)=>(x+b[i]+c[i])/3),at);if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<0){[b,c]=[c,b];n=n.map(x=>-x)}soup.tri(a,b,c,n,n,n,a,b,c,STEEL,0,tone)}
  for(let i=0;i<5;i++){const n=(i+1)%5;put(low[i],low[n],top[n]);put(low[i],top[n],top[i])}
  put(top[0],top[1],top[2]);put(top[0],top[2],top[3]);put(top[0],top[3],top[4])
}

// The same box as it looks from afar, and for its shadow. What is thinner than a hand is left out,
// except long bright rails, which the eye would miss.
export const plain=(out,lat,o)=>{const [,wide,long]=[...o.size].sort((a,b)=>a-b);if(wide>.15||o.type===PAINTED&&long>1.5)slab(out,lat,{...o,cut:0})}

// ---- the whole piece ----
// state(n): what is left of block n, 1 to 0. Returns the triangles, and the lattice to use again.
export function build(...all){const job=draft(...all);for(;;){const {done,value}=job.next();if(done)return value}}
// The same in steps of a millisecond or two, for a game that has to keep drawing. Finish one before the next: they share a lattice.
// One buffer holds two versions, one after the other: plain steel, the concrete, then bars and all of the steel. `far` is
// the stretch without the end, `near` the one without the beginning, each as [start,count].
export function *draft(piece,state,lat=new Lattice(piece),out=new Soup()){
  const {grid,size,form}=lat
  out.count=0;yield *lat.fill(state);yield
  const [A,B]=grid,left=(i,j,k)=>lat.left[i+A*(j+B*k)],rnd=dice(lat.seed),steel=[]
  form.fit({size,grid,lat,rnd,
    // Steel belongs to the block that holds it, and hangs crooked when that block is hurt.
    slab(block,o){
      const h=left(...block),r=[rnd(),rnd(),rnd(),rnd()]
      if(!(h>0))return
      const loose=smooth(.5,.05,h)
      if(loose>0){o={...o,back:null,turn:(o.turn||[0,0,0]).map((t,a)=>t+(r[a]-.5)*.26*loose),at:o.at.map((c,a)=>c+(r[(a+1)%3]-.45)*.16*loose)}}
      steel.push([slab,{tone:.35+.3*r[3],...o}])
    },
    bolt(block,...a){if(left(...block)>.3)steel.push([bolt,...a])}
  })
  for(const [make,o] of steel)if(make===slab)plain(out,lat,o)
  const start=out.count
  yield
  for(const [axis,way] of [[2,1],[2,-1],[0,1],[0,-1],[1,1]]){side(out,lat,axis,way);if(axis===2)yield}
  if(!lat.plain){side(out,lat,1,-1);yield;yield *torn(out,lat);yield}
  out.far=[0,out.count]
  if(!lat.plain){yield *bars(out,lat);yield}
  for(let i=0;i<steel.length;i++){const [make,...a]=steel[i];make(out,lat,...a);if(i%50===49)yield}
  out.near=[start,out.count-start]
  return {soup:out,lat}
}
