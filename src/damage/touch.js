// Whether the metal of two pieces of a mech is really close. Their boxes say little: an arch and what stands under it
// share a box, and the box of a leaning plate is full of air. This runs while the arena loads, so it makes no garbage.
const {min,max,abs,sqrt}=Math
// A direction that no plate of a mech lies along, for counting walls.
const X=.5377,Y=.3131,Z=.7829

// `at` and `index` are the arrays of the geometry. Returns close(p,q,gap) for two pieces of survey() and a gap in metres.
export function touch(at,index){
  let gap=0,wide=0
  const count=index.length/3,low=new Float32Array(count*3),high=new Float32Array(count*3),face=new Float64Array(count*4)
  const A=new Float64Array(9),B=new Float64Array(9),mine=new Int32Array(count),other=new Int32Array(count),room=new Float64Array(6)
  for(let t=0;t<count;t++){
    const a=index[t*3]*3,b=index[t*3+1]*3,c=index[t*3+2]*3
    for(let k=0;k<3;k++){low[t*3+k]=min(at[a+k],at[b+k],at[c+k]);high[t*3+k]=max(at[a+k],at[b+k],at[c+k])}
    const ux=at[b]-at[a],uy=at[b+1]-at[a+1],uz=at[b+2]-at[a+2],vx=at[c]-at[a],vy=at[c+1]-at[a+1],vz=at[c+2]-at[a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=sqrt(x*x+y*y+z*z)||1
    face[t*4]=x/l;face[t*4+1]=y/l;face[t*4+2]=z/l;face[t*4+3]=(x*at[a]+y*at[a+1]+z*at[a+2])/l
  }
  // Which of these triangles reach into the room. The room then shrinks to what they fill of it.
  const sift=(list,n,first)=>{
    const [x0,y0,z0,x1,y1,z1]=room
    let m=0,a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity
    for(let i=0;i<n;i++){
      const t=first<0?list[i]:first+i,k=t*3
      if(low[k]>x1||high[k]<x0||low[k+1]>y1||high[k+1]<y0||low[k+2]>z1||high[k+2]<z0)continue
      list[m++]=t
      a=min(a,low[k]);b=min(b,low[k+1]);c=min(c,low[k+2]);d=max(d,high[k]);e=max(e,high[k+1]);f=max(f,high[k+2])
    }
    room[0]=max(x0,a-gap);room[1]=max(y0,b-gap);room[2]=max(z0,c-gap);room[3]=min(x1,d+gap);room[4]=min(y1,e+gap);room[5]=min(z1,f+gap)
    return m
  }
  const corners=(t,out)=>{for(let c=0;c<3;c++){const v=index[t*3+c]*3;out[c*3]=at[v];out[c*3+1]=at[v+1];out[c*3+2]=at[v+2]}}
  // All corners of a triangle lie on one side of the plane of another one, and too far from it.
  const beside=(s,t)=>{
    const x=face[t*4],y=face[t*4+1],z=face[t*4+2],d=face[t*4+3],i=index[s*3]*3,h=at[i]*x+at[i+1]*y+at[i+2]*z-d
    if(abs(h)<=gap)return false
    const j=index[s*3+1]*3,k=index[s*3+2]*3,g=at[j]*x+at[j+1]*y+at[j+2]*z-d,f=at[k]*x+at[k+1]*y+at[k+2]*z-d
    return h>0?g>gap&&f>gap:g<-gap&&f<-gap
  }
  // The place (x,y,z) in the plane of a triangle is inside it.
  const within=(T,t,x,y,z)=>{
    const nx=face[t*4],ny=face[t*4+1],nz=face[t*4+2]
    for(let a=0;a<9;a+=3){
      const b=a<6?a+3:0,ex=T[b]-T[a],ey=T[b+1]-T[a+1],ez=T[b+2]-T[a+2],px=x-T[a],py=y-T[a+1],pz=z-T[a+2]
      if((ey*pz-ez*py)*nx+(ez*px-ex*pz)*ny+(ex*py-ey*px)*nz<0)return false
    }
    return true
  }
  // A corner of P lies over the face of t, or an edge of P goes through it.
  const over=(P,T,t)=>{
    const x=face[t*4],y=face[t*4+1],z=face[t*4+2],d=face[t*4+3]
    if(!x&&!y&&!z)return false
    for(let a=0;a<9;a+=3){
      const b=a<6?a+3:0,h=P[a]*x+P[a+1]*y+P[a+2]*z-d,k=P[b]*x+P[b+1]*y+P[b+2]*z-d,s=h/(h-k)
      if(abs(h)<=gap&&within(T,t,P[a]-x*h,P[a+1]-y*h,P[a+2]-z*h))return true
      if(h*k<0&&within(T,t,P[a]+(P[b]-P[a])*s,P[a+1]+(P[b+1]-P[a+1])*s,P[a+2]+(P[b+2]-P[a+2])*s))return true
    }
    return false
  }
  const edges=()=>{
    for(let a=0;a<9;a+=3)for(let c=0;c<9;c+=3){
      const b=a<6?a+3:0,d=c<6?c+3:0,ux=A[b]-A[a],uy=A[b+1]-A[a+1],uz=A[b+2]-A[a+2],vx=B[d]-B[c],vy=B[d+1]-B[c+1],vz=B[d+2]-B[c+2],rx=A[a]-B[c],ry=A[a+1]-B[c+1],rz=A[a+2]-B[c+2]
      const uu=ux*ux+uy*uy+uz*uz||1e-12,vv=vx*vx+vy*vy+vz*vz||1e-12,uv=ux*vx+uy*vy+uz*vz,ur=ux*rx+uy*ry+uz*rz,vr=vx*rx+vy*ry+vz*rz,den=uu*vv-uv*uv
      let s=den>1e-12?min(1,max(0,(uv*vr-ur*vv)/den)):0,t=(uv*s+vr)/vv
      if(t<0){t=0;s=min(1,max(0,-ur/uu))}else if(t>1){t=1;s=min(1,max(0,(uv-ur)/uu))}
      const x=rx+ux*s-vx*t,y=ry+uy*s-vy*t,z=rz+uz*s-vz*t
      if(x*x+y*y+z*z<=wide)return true
    }
    return false
  }
  // Metal deep inside a solid piece touches nothing of its skin: a line out of there crosses the skin an odd number of times.
  const inside=(p,q)=>{
    const v=p.vertices[0]*3,x=at[v],y=at[v+1],z=at[v+2],{min:lo,max:hi}=q.box
    if(x<lo.x||x>hi.x||y<lo.y||y>hi.y||z<lo.z||z>hi.z)return false
    let odd=false
    for(let t=q.indices[0]/3,end=t+q.indices[1]/3;t<end;t++){
      const nx=face[t*4],ny=face[t*4+1],nz=face[t*4+2],s=(face[t*4+3]-x*nx-y*ny-z*nz)/(X*nx+Y*ny+Z*nz)
      if(!(s>0&&s<1e3))continue
      corners(t,B)
      if(within(B,t,x+X*s,y+Y*s,z+Z*s))odd=!odd
    }
    return odd
  }
  return (p,q,far)=>{
    gap=far;wide=far*far
    // The one with fewer triangles goes first, and leaves less room to look for the other.
    if(p.indices[1]>q.indices[1])[p,q]=[q,p]
    const a=p.box,b=q.box
    room[0]=max(a.min.x,b.min.x)-gap;room[1]=max(a.min.y,b.min.y)-gap;room[2]=max(a.min.z,b.min.z)-gap
    room[3]=min(a.max.x,b.max.x)+gap;room[4]=min(a.max.y,b.max.y)+gap;room[5]=min(a.max.z,b.max.z)+gap
    let n=sift(mine,p.indices[1]/3,p.indices[0]/3),m=n&&sift(other,q.indices[1]/3,q.indices[0]/3)
    if(m)n=sift(mine,n,-1)
    if(n)m=sift(other,m,-1)
    for(let i=0;i<n;i++){
      const s=mine[i],a=s*3,x0=low[a]-gap,y0=low[a+1]-gap,z0=low[a+2]-gap,x1=high[a]+gap,y1=high[a+1]+gap,z1=high[a+2]+gap
      let ready=false
      for(let j=0;j<m;j++){
        const t=other[j],b=t*3
        if(low[b]>x1||high[b]<x0||low[b+1]>y1||high[b+1]<y0||low[b+2]>z1||high[b+2]<z0||beside(t,s)||beside(s,t))continue
        if(!ready){corners(s,A);ready=true}
        corners(t,B)
        if(over(A,B,t)||over(B,A,s)||edges())return true
      }
    }
    return inside(p,q)||inside(q,p)
  }
}
