// A small set of tools to draw buildings with: boxes, beams, tubes, girders, railings and stairs. It writes
// straight into one geometry with colour, finish and glow per vertex, in the format of cover.js:
//   color   linear tint      finish  metal, roughness, strength of the glow, 1 on a bevel (paint wears off there)
//   glow    colour of the glow
// Concrete is what has no metal and a roughness of .85 or more. Units are metres.
// A drawing can be built plain, for things that stand far away. Bars and pipes thinner than `fine` metres are left
// out, and boxes shorter than three times that, unless they glow. Edges lose their bevel. Sheets and prisms stay.
import {BufferAttribute, BufferGeometry, Color, Euler, Float32BufferAttribute, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3} from 'three'
import {GLOW} from '../../mech/palette.js'

export const D=Math.PI/180,O=[0,0,0]
// colour, metal, roughness, glow colour, strength of the glow
export const FINISH={
  concrete:[0x6d6b66,0,.92],pale:[0x85827b,0,.9],damp:[0x4a4946,0,.88],dark:[0x35353a,0,.9],asphalt:[0x26272a,0,.95],
  steel:[0x4e565e,.55,.5],girder:[0x2f3a40,.4,.55],primer:[0x5b2c22,.25,.7],galvan:[0x7f868a,.75,.45],iron:[0x202428,.6,.55],
  roof:[0x3a4046,.5,.6],yellow:[0xa8721c,.15,.55],red:[0x7c2219,.15,.55],white:[0xb9bbb6,.1,.55],rubber:[0x121315,0,.8],
  orange:[0xa84a17,.15,.6],blue:[0x1f3d5c,.2,.55],seat:[0x1d2733,0,.6],seatB:[0x5c2418,0,.6],
  glass:[0x0c1216,.2,.12],gap:[0x050607,0,.95],
  // Small and very bright. The graphics decide how bright.
  lamp:[0xffe2bd,0,.4,0xffc98a,7],warm:[0xffd9a8,0,.5,0xffb56b,2.2],office:[0xdfe9f2,0,.5,0xbcd4ea,1.5],
  beacon:[0xff5a3a,0,.4,0xff1c08,7],green:[0xa8ffce,0,.4,0x35ff8a,4],flood:[0xf4f8ff,0,.3,0xe4eeff,8],
  // A wall that lamps shine on where no real light reaches.
  lit:[0x9a9c9c,0,.9,0xb4c6d8,.55],
  // The same in a room with warm lamps, near them and away from them.
  cosy:[0x9a7a58,0,.9,0xffa860,1.25],cosyB:[0x7a5a40,0,.9,0xff9450,.42],cosyC:[0x6b5848,0,.88,0xff9450,.13]
}
const looks={}
const lookOf=name=>looks[name]??=(()=>{
  const row=FINISH[name]
  if(!row)throw Error('No finish '+name)
  const [hex,metal,rough,glow=0,strength=0]=row,c=new Color(hex),e=new Color(glow)
  return {tint:[c.r,c.g,c.b],metal,rough,strength:strength/GLOW,glow:[e.r,e.g,e.b]}
})()

const v=new Vector3(),n=new Vector3(),e1=new Vector3(),e2=new Vector3(),X=new Vector3(1,0,0),UP=new Vector3(0,1,0)
class Kit{
  constructor(out,matrix){this.out=out;this.matrix=matrix}
  // The same drawing board, moved and turned. `turn` is Euler angles in radians, or a quaternion.
  at(p=O,turn=O,size=1){
    const q=turn.isQuaternion?turn:new Quaternion().setFromEuler(new Euler(...turn)),s=typeof size==='number'?[size,size,size]:size
    return new Kit(this.out,this.matrix.clone().multiply(new Matrix4().compose(new Vector3(...p),q,new Vector3(...s))))
  }
  // Polar: a board at bearing `a` (radians, from +Z towards +X) and radius r, with +Z pointing outwards.
  polar(a,r,y=0){return this.at([Math.sin(a)*r,y,Math.cos(a)*r],[0,a,0])}
  // A flat polygon. Points run counter-clockwise, seen from outside. `edge` marks a bevel.
  face(mat,points,edge=0,normal=null){
    const {out}=this,look=lookOf(mat),base=out.position.length/3,flip=this.matrix.determinant()<0,pts=points.map(p=>new Vector3(...p).applyMatrix4(this.matrix))
    if(!normal){
      // Newell's method also works for long thin and slightly bent polygons.
      n.set(0,0,0)
      pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];n.x+=(p.y-q.y)*(p.z+q.z);n.y+=(p.z-q.z)*(p.x+q.x);n.z+=(p.x-q.x)*(p.y+q.y)})
      if(n.lengthSq()<1e-12)return this
      n.normalize();if(flip)n.negate()
    }
    pts.forEach((p,i)=>{
      const m=normal?v.set(...(normal[i]??normal)).transformDirection(this.matrix):n
      out.position.push(p.x,p.y,p.z);out.normal.push(m.x,m.y,m.z);out.tint.push(...look.tint);out.finish.push(look.metal,look.rough,look.strength,edge);out.glow.push(...look.glow)
    })
    for(let i=1;i<pts.length-1;i++)flip?out.index.push(base,base+i+1,base+i):out.index.push(base,base+i,base+i+1)
    return this
  }
  // A box around p. `bevel` cuts its edges. `skip` leaves out sides nobody sees, such as 'y-' or 'z+ y-'.
  box(mat,p,size,{turn,bevel=0,skip=''}={}){
    const {fine}=this.out
    if(fine){
      const [,mid,most]=size.toSorted((a,b)=>a-b)
      if((mid<fine||most<fine*3)&&!lookOf(mat).strength)return this
      bevel=0
    }
    if(turn){this.at(p,turn).box(mat,O,size,{bevel,skip});return this}
    const [w,h,d]=size.map(s=>s/2),[x,y,z]=p,b=Math.min(bevel,w*.9,h*.9,d*.9),half=[w,h,d]
    const at=(a,s,b1,s1,b2,s2)=>{const q=[0,0,0];q[a]=s*half[a];q[(a+1)%3]=s1*(half[(a+1)%3]-b1);q[(a+2)%3]=s2*(half[(a+2)%3]-b2);return [q[0]+x,q[1]+y,q[2]+z]}
    for(let a=0;a<3;a++)for(const s of [-1,1]){
      if(skip.includes('xyz'[a]+(s<0?'-':'+')))continue
      const ring=[[-1,-1],[1,-1],[1,1],[-1,1]];if(s<0)ring.reverse()
      this.face(mat,ring.map(([u,t])=>at(a,s,b,u,b,t)))
    }
    if(!b)return this
    for(let a=0;a<3;a++){
      // The four edges that run along the axis `a`, between the two sides next to them.
      const i=(a+1)%3,j=(a+2)%3
      for(const s of [-1,1])for(const t of [-1,1]){
        if(skip.includes('xyz'[i]+(s<0?'-':'+'))||skip.includes('xyz'[j]+(t<0?'-':'+')))continue
        const pt=(along,big)=>{const q=[0,0,0];q[a]=along*(half[a]-b);q[i]=s*(half[i]-(big?0:b));q[j]=t*(half[j]-(big?b:0));return [q[0]+x,q[1]+y,q[2]+z]}
        const quad=[pt(-1,true),pt(1,true),pt(1,false),pt(-1,false)]
        this.face(mat,s*t>0?quad.reverse():quad,1)
      }
    }
    if(!skip)for(const s of [-1,1])for(const t of [-1,1])for(const u of [-1,1]){
      const tri=[[s*w,t*(h-b),u*(d-b)],[s*(w-b),t*h,u*(d-b)],[s*(w-b),t*(h-b),u*d]].map(q=>[q[0]+x,q[1]+y,q[2]+z])
      this.face(mat,s*t*u>0?tri:tri.reverse(),1)
    }
    return this
  }
  // A bar from p to q, w wide and h high. `up` says which way its height points.
  beam(mat,p,q,w=.2,h=w,{up=UP,bevel=0,skip=''}={}){
    if(this.out.fine)skip+=' z- z+'
    e1.set(q[0]-p[0],q[1]-p[1],q[2]-p[2])
    const long=e1.length();if(long<1e-6)return this
    e1.divideScalar(long);const side=e2.crossVectors(up.isVector3?up:v.set(...up),e1)
    if(side.lengthSq()<1e-6)side.copy(X)
    side.normalize();const top=new Vector3().crossVectors(e1,side)
    const q1=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,top,e1))
    this.at([(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],q1).box(mat,O,[w,h,long],{bevel,skip})
    return this
  }
  // A round bar or pipe from p to q, without ends unless `cap`.
  tube(mat,p,q,r=.1,sides=6,{cap=false,r2=r}={}){
    const {fine}=this.out
    if(fine){if(Math.max(r,r2)*2<fine)return this;sides=Math.min(sides,Math.max(r,r2)>.6?8:4)}
    const a=new Vector3(...p),b=new Vector3(...q),k=this.at(p,new Quaternion().setFromUnitVectors(new Vector3(0,0,1),b.clone().sub(a).normalize())),long=a.distanceTo(b)
    const ring=(z,r)=>Array.from({length:sides},(_,i)=>{const t=i/sides*Math.PI*2;return [Math.cos(t)*r,Math.sin(t)*r,z]}),lo=ring(0,r),hi=ring(long,r2)
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides,ni=[lo[i][0]/r,lo[i][1]/r,0],nj=[lo[j][0]/r,lo[j][1]/r,0]
      k.face(mat,[lo[i],lo[j],hi[j],hi[i]],0,[ni,nj,nj,ni])
    }
    if(cap){k.face(mat,hi);k.face(mat,lo.slice().reverse())}
    return this
  }
  // A solid turned around the y axis through p. The profile is [radius, height] from below to above, on the outside.
  lathe(mat,p,profile,sides=24,{from=0,to=Math.PI*2,sharp=.5}={}){
    if(this.out.fine)sides=Math.max(6,Math.ceil(sides/2))
    const k=this.at(p),slope=profile.slice(1).map(([r,y],i)=>{const dr=r-profile[i][0],dy=y-profile[i][1],l=Math.hypot(dr,dy)||1;return [dy/l,-dr/l]})
    const point=(t,[r,y])=>[Math.sin(t)*r,y,Math.cos(t)*r]
    for(let j=0;j<slope.length;j++){
      const s=slope[j],before=slope[j-1],after=slope[j+1]
      const soft=(a,b)=>b&&a[0]*b[0]+a[1]*b[1]>sharp?[(a[0]+b[0])/2,(a[1]+b[1])/2]:a,low=soft(s,before),high=soft(s,after)
      for(let i=0;i<sides;i++){
        const a=from+(to-from)*i/sides,b=from+(to-from)*(i+1)/sides,nm=(t,q)=>[Math.sin(t)*q[0],q[1],Math.cos(t)*q[0]]
        k.face(mat,[point(a,profile[j]),point(b,profile[j]),point(b,profile[j+1]),point(a,profile[j+1])],0,[nm(a,low),nm(b,low),nm(b,high),nm(a,high)])
      }
    }
    return this
  }
  // A flat shape pushed out along an axis from lo to hi. Points are [u,v], counter-clockwise when the axis
  // points at you: z gives [x,y], x gives [z,y] mirrored, y gives [x,z] mirrored. Any simple outline works.
  prism(mat,points,axis,lo,hi,{bevel=0,ends=true}={}){
    const place=axis==='z'?(u,w,t)=>[u,w,t]:axis==='x'?(u,w,t)=>[t,w,u]:(u,w,t)=>[u,t,w],turned=axis!=='z'
    const area=ShapeUtils.area(points.map(p=>new Vector2(...p))),poly=(area<0)!==turned?points.slice().reverse():points
    // `poly` now runs so that the sides face outwards.
    const put=(list,edge)=>this.face(mat,list,edge)
    for(let i=0;i<poly.length;i++){
      const [a,b]=[poly[i],poly[(i+1)%poly.length]]
      put([place(...a,lo),place(...b,lo),place(...b,hi),place(...a,hi)])
    }
    if(ends){
      const flat=poly.map(p=>new Vector2(...p))
      for(const [a,b,c] of ShapeUtils.triangulateShape(flat,[])){
        const tri=[poly[a],poly[b],poly[c]],turn=ShapeUtils.area(tri.map(p=>new Vector2(...p)))>0!==turned
        const up=turn?tri:tri.slice().reverse()
        put(up.map(p=>place(...p,hi)));put(up.slice().reverse().map(p=>place(...p,lo)))
      }
    }
    return this
  }
  // A square girder from p to q that narrows from w0 to w1, with bracing. `h0` and `h1` set another height.
  girder(mat,p,q,w0,w1,bays,{h0=w0,h1=w1,chord=.3,brace=.14,up=UP,sides='xy'}={}){
    const a=new Vector3(...p),b=new Vector3(...q),dir=b.clone().sub(a),long=dir.length();dir.divideScalar(long)
    const side=new Vector3().crossVectors(up.isVector3?up:new Vector3(...up),dir);if(side.lengthSq()<1e-6)side.copy(X);side.normalize()
    const top=new Vector3().crossVectors(dir,side),k=this.at(p,new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,top,dir)))
    const w=t=>(w0+(w1-w0)*t)/2,h=t=>(h0+(h1-h0)*t)/2,corner=(sx,sy,t)=>[sx*w(t),sy*h(t),t*long]
    for(const sx of [-1,1])for(const sy of [-1,1])k.beam(mat,corner(sx,sy,0),corner(sx,sy,1),chord,chord,{skip:'z- z+'})
    for(let i=0;i<=bays;i++){
      const t=i/bays,u=(i+1)/bays,flip=i%2?1:-1
      for(const s of [-1,1]){
        if(sides.includes('y'))k.beam(mat,corner(-1,s,t),corner(1,s,t),brace,brace,{skip:'z- z+'})
        if(sides.includes('x'))k.beam(mat,corner(s,-1,t),corner(s,1,t),brace,brace,{up:[1,0,0],skip:'z- z+'})
        if(i===bays)continue
        if(sides.includes('y'))k.beam(mat,corner(-flip,s,t),corner(flip,s,u),brace,brace,{skip:'z- z+'})
        if(sides.includes('x'))k.beam(mat,corner(s,-flip,t),corner(s,flip,u),brace,brace,{up:[1,0,0],skip:'z- z+'})
      }
    }
    return this
  }
  // Draws something thin that is needed far away too.
  whole(draw){const {fine}=this.out;this.out.fine=0;draw(this);this.out.fine=fine;return this}
  // A railing 1.1 m high along a line of points, with a rail at the knee.
  rail(mat,points,{h=1.1,every=1.8,r=.035}={}){
    if(this.out.fine>.2)return this
    for(let i=0;i<points.length-1;i++){
      const [p,q]=[points[i],points[i+1]],long=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),posts=Math.max(1,Math.round(long/every))
      for(const y of this.out.fine?[h]:[h,h*.52])this.whole(k=>k.beam(mat,[p[0],p[1]+y,p[2]],[q[0],q[1]+y,q[2]],r*2,r*2,{skip:'z- z+'}))
      if(this.out.fine)continue
      for(let j=i?1:0;j<=posts;j++){const t=j/posts,b=[0,1,2].map(k=>p[k]+(q[k]-p[k])*t);this.beam(mat,b,[b[0],b[1]+h,b[2]],r*1.8,r*1.8,{up:[0,0,1],skip:'z- z+'})}
    }
    return this
  }
  // Open steps from p up to q.
  stairs(mat,p,q,wide,{rail='galvan'}={}){
    const a=new Vector3(...p),b=new Vector3(...q),flat=new Vector3(b.x-a.x,0,b.z-a.z),run=flat.length(),rise=b.y-a.y,steps=Math.max(2,Math.round(rise/.2)),k=this.at(p,[0,Math.atan2(flat.x,flat.z),0])
    if(this.out.fine)return k.beam(mat,[0,0,0],[0,rise,run],wide,.2),this
    for(let i=1;i<=steps;i++)k.box(mat,[0,rise*i/steps-.03,run*(i-.5)/steps],[wide,.06,run/steps*1.05])
    for(const s of [-1,1]){
      k.beam(mat,[s*wide/2,0,0],[s*wide/2,rise,run],.08,.3)
      if(rail)k.rail(rail,[[s*wide/2,.1,0],[s*wide/2,rise+.1,run]])
    }
    return this
  }
  ladder(mat,p,h,{cage=false}={}){
    if(this.out.fine)return this
    for(const s of [-1,1])this.box(mat,[p[0]+s*.25,p[1]+h/2,p[2]],[.06,h,.06],{skip:'y- y+'})
    for(let y=.3;y<h;y+=.32)this.box(mat,[p[0],p[1]+y,p[2]],[.5,.04,.04],{skip:'x- x+'})
    if(cage)for(let y=2.4;y<h;y+=1.1)for(const [x0,z0,x1,z1] of [[-.38,0,-.3,.6],[-.3,.6,.3,.6],[.3,.6,.38,0]])this.beam(mat,[p[0]+x0,p[1]+y,p[2]+z0],[p[0]+x1,p[1]+y,p[2]+z1],.05,.05,{skip:'z- z+'})
    return this
  }
  // A standing person, 1.8 m, facing +Z. Only for places that no camera gets near.
  person(p,coat='orange',turn=0,arms=0){
    const k=this.at(p,[0,turn,0])
    if(this.out.fine)return this.out.fine<.4&&k.whole(k=>k.box(coat,[0,.95,0],[.45,1.7,.26],{skip:'y-'})),this
    for(const s of [-1,1]){
      k.box('rubber',[s*.11,.42,0],[.15,.84,.17],{skip:'y+ y-'})
      k.beam(coat,[s*.27,1.42,0],[s*(.3+arms*.1),.95+arms*.75,.12+arms*.1],.11,.11)
    }
    k.box(coat,[0,1.14,0],[.42,.62,.25]);k.box('white',[0,1.62,.01],[.2,.25,.22])
    return this
  }
}
export function kit(fine=0){
  const out={fine,position:[],normal:[],tint:[],finish:[],glow:[],index:[]}
  return new Kit(out,new Matrix4())
}
// Turn a drawing into a geometry. `draw(k)` gets an empty board.
export function build(draw,name="",fine=0){
  const k=kit(fine);draw(k)
  const {position,normal,tint,finish,glow,index}=k.out,g=new BufferGeometry(),bytes=(list,size)=>new BufferAttribute(Uint8Array.from(list,n=>Math.round(Math.max(0,Math.min(1,n))*255)),size,true)
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('normal',new BufferAttribute(Int8Array.from(normal,n=>Math.round(n*127)),3,true))
  g.setAttribute('color',new BufferAttribute(Uint16Array.from(tint,n=>Math.round(n*65535)),3,true))
  g.setAttribute('finish',bytes(finish,4));g.setAttribute('glow',bytes(glow,3))
  g.name=name;g.setIndex(index);g.computeBoundingSphere()
  return g
}
