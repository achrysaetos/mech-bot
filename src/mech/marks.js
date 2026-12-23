// Painted marks on the armour: warnings, stencils, data plates, the emblem and what the crew has written.
// A mark is part of the paint. The triangles under it are cut along its border and get their place on the MARKS layer
// of the scans in the vertex attribute `mark`, so it costs no draw call, never floats, and chips and dust lie over it.
//
// Every mech gets service marks by itself, on flat plates that are free. Its blueprint can add to them:
//   marks:{amount:1,seed:3,emblem:'emblem-kestrel',
//     place:[{mark:'kestrel',part:'chest',at:[1.2,9.8,1.9],facing:[0,0,1],size:1.4,tint:'white',turn:0}]}
// `at` is a point near the plate, in the pose the mech is drawn in, `size` the width in metres. `amount:0` leaves only
// what `place` names. `marks:false` leaves the armour plain. The names are in src/render/marks-sheet.js.
import {BufferAttribute, BufferGeometry, Color} from 'three'
import {sheet} from '../render/marks-sheet.js'

export const TINTS={white:[.6,.58,.53],black:[.018,.018,.02],yellow:[.56,.33,.03],red:[.34,.03,.02],orange:[.55,.17,.03],grey:[.2,.2,.2]}
const TINT=Object.keys(TINTS)
// Marks on a part with one square metre of plate in sight. Large parts get more, but not in proportion.
const RATE=.6
// Paint in which numbers, stripes and signs are modelled on the armour.
const SIGNS=['ivory','white','amber','signal']
const PAINTED=['light','armor','mid','white','ivory','amber','enamel','paint','plate/coat']
const {abs,min,max,hypot,round,floor,sqrt}=Math
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=hypot(...a)||1;return a.map(n=>n/l)},sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]

// ---- What goes where by itself: [marks to choose from, width in metres, how often, tint on dark paint, on light paint] ----
const pick=(prefix,n)=>[...Array(n).keys()].map(i=>prefix+i)
const KINDS=[
  [pick('note-',8),.62,9,'white','black'],
  [pick('plate-',6),.46,6,'grey','black'],
  [pick('tag-',10),.4,9,'white','black'],
  [[...pick('code-',4),...pick('grid-',4)],.24,5,'white','black'],
  [['danger-arm','danger-jet','danger-ammo','caution-hot','caution-pressure','caution-crush','warning-volts','warning-vent'],.86,6,'yellow','red'],
  [['icon-bolt','icon-heat','icon-hand','icon-blast'],.4,5,'yellow','black'],
  [['no-step','hoist','jack','rescue','tow','no-push','lift-door','lock','open','armed','ground'],.8,8,'white','black'],
  [pick('pipe-',6),.6,4,'white','black'],
  [['lines','ruler','bolts'],.9,3,'white','black'],
  [['cross','target'],.34,3,'white','black'],
  [['bars','zebra'],.55,2,'yellow','black'],
  [['hazard'],1.5,3,'yellow','black'],
  [[...pick('tally-',4),...pick('chalk-',4)],.55,3,'white','white'],
  [pick('hand-',6),.8,1.2,'white','white']
]
// The emblem: the longer side of the largest and the smallest in metres, how many of its 35 points may lie under a
// fitting, and points to try on a plate. Each mech wears it on a shoulder. These spots were picked by eye, on
// the fight version and on the full one, so a little more may lie on top. If the armour there is redrawn and hides the
// emblem, it looks for another plate by itself.
const EMBLEM={size:1.3,least:.2,under:7,tries:80,on:{
  kestrel:{part:'pauldron.R',at:[-3.54,8.83,-1.04],facing:[-1,0,0],size:.69},
  thunderhead:{part:'pauldron.R',at:[-4.16,8.66,-.3],facing:[-.76,.65,0],size:.48},
  broadside:{part:'pauldron.R',at:[-4.38,9.4,-1.38],facing:[-.88,0,-.47],size:.36},
  longreach:{part:'pauldron.R',at:[-2.25,10.39,-.51],facing:[.62,.78,0],size:.41},
  stiletto:{part:'pauldron.R',at:[-2.83,8.96,.62],facing:[-1,0,0],size:.53}
}}
const hash=(...list)=>{let h=2166136261;for(const n of list)for(const c of String(n))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return (h^h>>>15)>>>0}
const dice=seed=>()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}

// ---- Flat plates ----
// A plate is what hangs together and is nearly flat. Lofted armour has quads with a slight twist, so a plate may bend by
// a few degrees. n points out of its largest triangle, and `from` says where its triangles start in the index.
const BEND=Math.cos(5*Math.PI/180),RISE=.05
function facets(geometry,piece){
  const p=geometry.attributes.position.array,ids=geometry.index.array,[first,count]=piece.indices,all=[],edges=new Map()
  const key=q=>round(q[0]*2e3)*4e9+round(q[1]*2e3)*6e4+round(q[2]*2e3)
  for(let i=first;i<first+count;i+=3){
    const t=[0,1,2].map(k=>{const j=ids[i+k]*3;return [p[j],p[j+1],p[j+2]]}),n=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=hypot(...n)
    if(l<2e-4)continue
    const it={i,t,n:n.map(x=>x/l),area:l/2,keys:t.map(key)}
    all.push(it)
    it.keys.forEach((k,j)=>edges.set(k+'|'+it.keys[(j+1)%3],it))
  }
  all.sort((a,b)=>b.area-a.area)
  const out=[],used=new Set()
  for(const seed of all){
    if(used.has(seed))continue
    const f={n:seed.n,d:dot(seed.n,seed.t[0]),area:0,list:[],from:new Set()},queue=[seed]
    used.add(seed)
    while(queue.length){
      const it=queue.pop()
      f.area+=it.area;f.list.push(it.t);f.from.add(it.i)
      it.keys.forEach((k,j)=>{
        const next=edges.get(it.keys[(j+1)%3]+'|'+k)
        if(!next||used.has(next)||dot(next.n,f.n)<BEND||next.t.some(q=>abs(dot(q,f.n)-f.d)>RISE))return
        used.add(next);queue.push(next)
      })
    }
    out.push(f)
  }
  return out
}
// `turn` in radians, or 'edge' to lie along the longest edge of the plate if that is nearly level.
function framed(f,turn=0){
  let up=abs(f.n[1])>.94?[0,0,f.n[1]>0?-1:1]:[0,1,0]
  let v=unit(sub(up,f.n.map(x=>x*dot(up,f.n)))),u=cross(v,f.n)
  if(turn==='edge'){
    let long=0;turn=0
    const seen=new Map(),key=(a,b)=>[a,b].map(q=>q.map(n=>round(n*1e3)).join()).join('|')
    for(const t of f.list)t.forEach((a,i)=>{const b=t[(i+1)%3];seen.has(key(b,a))?seen.delete(key(b,a)):seen.set(key(a,b),[a,b])})
    for(const [a,b] of seen.values()){
      const e=sub(b,a),l=hypot(...e);let t=Math.atan2(dot(e,v),dot(e,u));t-=round(t/Math.PI)*Math.PI
      if(l>long&&abs(t)<.7){long=l;turn=t}
    }
  }
  if(turn){const c=Math.cos(turn),s=Math.sin(turn),w=u;u=u.map((x,i)=>x*c+v[i]*s);v=v.map((x,i)=>x*c-w[i]*s)}
  const flat=f.list.map(t=>t.map(q=>[dot(q,u),dot(q,v),dot(q,f.n)-f.d])),all=flat.flat()
  return {...f,u,v,flat,lo:[0,1].map(i=>min(...all.map(q=>q[i]))),hi:[0,1].map(i=>max(...all.map(q=>q[i])))}
}
const side=(a,b,q)=>(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])
// How far the plate stands out at a point, or null beside the plate.
function lift(f,x,y){
  for(const [a,b,c] of f.flat){
    const q=[x,y],all=side(a,b,c),A=side(b,c,q)/all,B=side(c,a,q)/all,C=1-A-B
    if(A>=-1e-6&&B>=-1e-6&&C>=-1e-6)return a[2]*A+b[2]*B+c[2]*C
  }
  return null
}
// Does the whole rectangle lie on the plate?
function fits(f,x,y,w,h){
  for(const i of [0,4,2,1,3])for(let j=0;j<4;j++)if(lift(f,x+w*(i/4-.5),y+h*(j/3-.5))===null)return false
  return true
}
// Everything on the mech, sorted into cells, to ask whether something stands in front of a plate.
function cover(meshes,gun){
  const CELL=.5,grid=new Map(),name=(x,y,z)=>(x+512)*1048576+(y+512)*1024+z+512,cell=n=>floor(n/CELL)
  for(const {geometry:{attributes:{position:{array:p}},index:{array:ids}},pieces} of meshes)for(const {part,indices:[from,count]} of pieces)for(let i=from,of=gun(part);i<from+count;i+=3){
    const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3
    const [x0,y0,z0]=[0,1,2].map(k=>cell(min(p[a+k],p[b+k],p[c+k]))),[x1,y1,z1]=[0,1,2].map(k=>cell(max(p[a+k],p[b+k],p[c+k])))
    if((x1-x0+1)*(y1-y0+1)*(z1-z0+1)>400)continue
    const t={o:[p[a],p[a+1],p[a+2]],e:[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],g:[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]],of,asked:0}
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){const k=name(x,y,z),list=grid.get(k);list?list.push(t):grid.set(k,[t])}
  }
  let ask=0
  return ([x,y,z],[u,v,w],reach,mine)=>{
    let before
    ask++
    for(let s=0;s<=reach;s+=CELL/3){
      const k=name(cell(x+u*s),cell(y+v*s),cell(z+w*s))
      if(k===before)continue
      before=k
      for(const t of grid.get(k)||[]){
        if(t.asked===ask||t.of&&t.of!==mine)continue
        t.asked=ask
        const {o,e,g}=t,hx=v*g[2]-w*g[1],hy=w*g[0]-u*g[2],hz=u*g[1]-v*g[0],det=e[0]*hx+e[1]*hy+e[2]*hz
        if(abs(det)<1e-9)continue
        const qx=x-o[0],qy=y-o[1],qz=z-o[2],a=(qx*hx+qy*hy+qz*hz)/det
        if(a<0||a>1)continue
        const rx=qy*e[2]-qz*e[1],ry=qz*e[0]-qx*e[2],rz=qx*e[1]-qy*e[0],b=(u*rx+v*ry+w*rz)/det
        if(b<0||a+b>1)continue
        const far=(g[0]*rx+g[1]*ry+g[2]*rz)/det
        if(far>.0005&&far<reach)return true
      }
    }
    return false
  }
}
const world=(f,x,y,lift=0)=>[0,1,2].map(i=>f.u[i]*x+f.v[i]*y+f.n[i]*(f.d+lift))

function choose(mech,meshes){
  const plan={amount:1,seed:0,place:[],emblem:'emblem-'+mech.id,...mech.marks},marks=[],taken=[]
  // Guns that change hands all hang in one place. They do not hide each other, and the body looks the same behind each.
  const gun=part=>{const [id]=part.split(':');return mech.hand?.guns[id]?id:null},hidden=cover(meshes,gun)
  // Every part draws its own lots, so a mech keeps its marks when it gets another gun.
  let random=dice(hash(mech.id,plan.seed))
  // Where black letters show better than white ones.
  const light=({mat})=>{const c=new Color(mech.finishes[mat][0]);return c.r*.21+c.g*.72+c.b*.07>.157}
  const pieces=meshes.flatMap(({geometry,pieces})=>pieces.map(piece=>({geometry,piece})))
  // `under` is how many of the 35 points of a mark may lie under something. Returns how many do, or null if that is too many.
  const covered=(f,x,y,w,h,part,under=0)=>{
    const at=world(f,x,y),r=hypot(w,h)/2;let n=0
    if(taken.some(t=>t.part===part&&hypot(...sub(t.at,at))<t.r+r+.12))return null
    // Painted figures that are part of the model stand out by a centimetre or two, and have holes.
    for(let i=0;i<(w?7:1);i++)for(let j=0;j<(h?5:1);j++){
      const a=x+w*(i/6-.5),b=y+h*(j/4-.5)
      if(hidden(world(f,a,b,lift(f,a,b)+.001),f.n,.45,gun(part))&&++n>under)return null
    }
    return n
  }
  const free=(...at)=>covered(...at)===0
  // A random point on the plate.
  const inside=g=>{
    const t=g.flat[floor(random()*g.flat.length)],[a,b]=[random(),random()],[c,d]=a+b>1?[1-a,1-b]:[a,b]
    return [0,1].map(i=>t[0][i]+(t[1][i]-t[0][i])*c+(t[2][i]-t[0][i])*d)
  }
  const put=(f,piece,name,x,y,w,tint)=>{
    const [,,,sw,sh]=sheet[name],h=w*sh/sw
    marks.push({f,piece,name,x,y,w,h,tint});taken.push({part:piece.part,at:world(f,x,y),r:hypot(w,h)/2})
  }
  // The plate of a part that lies nearest to a point.
  const nearest=(want,turn)=>{
    const facing=want.facing&&unit(want.facing)
    let best=null
    for(const {geometry,piece} of pieces){
      if(piece.part!==want.part)continue
      for(const f of facets(geometry,piece)){
        const gap=abs(dot(f.n,want.at)-f.d)
        if(gap>.6||facing&&dot(facing,f.n)<.8||f.area<.02)continue
        const g=framed(f,turn),q=[dot(want.at,g.u),dot(want.at,g.v)]
        if((!best||gap<best.gap)&&lift(g,...q)!==null)best={gap,g,q,piece}
      }
    }
    return best
  }
  for(const want of plan.place){
    if(!sheet[want.mark])throw Error(mech.id+' wants an unknown mark '+want.mark)
    const best=nearest(want,want.turn)
    if(!best)throw Error(`${mech.id} has no flat plate near [${want.at}] on ${want.part} for the mark ${want.mark}`)
    put(best.g,best.piece,want.mark,...best.q,want.size??.6,want.tint??(light(best.piece)?'black':'white'))
  }
  if(!plan.amount)return marks
  const parts=Object.values(Object.groupBy(pieces.filter(({piece:{mat}})=>PAINTED.includes(mat)&&mech.finishes[mat]&&!mech.finishes[mat][4]),({piece})=>piece.part)).map(list=>{
    const {part}=list[0].piece,lots=random=dice(hash(mech.id,plan.seed,part))
    const plates=list.flatMap(({geometry,piece})=>facets(geometry,piece).filter(f=>f.area>.06).map(f=>({f,piece})))
      // Much of the armour lies in layers, with whole plates out of sight.
      .filter(({f})=>{
        const g=framed(f);let open=0
        for(let n=0;n<8;n++){const [x,y]=inside(g);if(free(g,x,y,0,0,part))open++}
        return open>1
      }).sort((a,b)=>b.f.area-a.f.area)
    return {part,plates,lots,area:plates.reduce((n,{f})=>n+f.area,0)}
  })
  const bag=KINDS.flatMap(([names,size,share,dark,pale])=>[...Array(round(share*1.25))].map(()=>({names,size,dark,pale})))
  // The best of a few points. It leaves the mark near its size and close to an edge, as crews paint them.
  const spot=(g,piece,w,h,tries,least)=>{
    let best=null
    for(let n=0;n<tries;n++){
      const [x,y]=inside(g)
      for(let k=1;k>least;k*=.84){
        if(!fits(g,x,y,w*k+.05,h*k+.05)||!free(g,x,y,w*k,h*k,piece.part))continue
        const edge=min(x-g.lo[0]-w*k/2,g.hi[0]-x-w*k/2,1)+min(y-g.lo[1]-h*k/2,g.hi[1]-y-h*k/2,1),score=k*2-edge
        if(!best||score>best.score)best={x,y,k,score}
        break
      }
    }
    return best
  }
  // The emblem goes on its spot, or else on the upright plate where most of it can be seen. It is painted on the bare
  // plate, so a few bolts, latches or the end of a vent may sit on top of it.
  if(sheet[plan.emblem]&&!plan.place.some(m=>m.mark===plan.emblem)){
    const [,,,sw,sh]=sheet[plan.emblem],wide=sw/max(sw,sh),tall=sh/max(sw,sh)
    // The modelled numbers and signs on a plate, as [left, bottom, right, top]. The emblem stays clear of them.
    const signs=(g,piece)=>g.signs??=pieces.filter(p=>p.piece!==piece&&p.piece.part===piece.part&&SIGNS.includes(p.piece.mat)).map(({geometry,piece:{vertices:[from,count]}})=>{
      const p=geometry.attributes.position.array,box=[Infinity,Infinity,-Infinity,-Infinity];let near=Infinity
      for(let i=from;i<from+count;i++){
        const q=[p[i*3],p[i*3+1],p[i*3+2]],x=dot(q,g.u),y=dot(q,g.v)
        near=min(near,abs(dot(q,g.n)-g.d));box[0]=min(box[0],x);box[1]=min(box[1],y);box[2]=max(box[2],x);box[3]=max(box[3],y)
      }
      return near<.12?box:null
    }).filter(Boolean)
    // How well it shows there: its longer side in metres, less what fittings hide. 0 if it can't be there.
    const shows=(g,piece,x,y,size,most=EMBLEM.under)=>{
      const w=size*wide,h=size*tall,part=piece.part
      if(!fits(g,x,y,w+.05,h+.05)||hidden(world(g,x,y,.45),g.n,8,null))return 0
      if(signs(g,piece).some(([a,b,c,d])=>x+w/2+.03>a&&x-w/2-.03<c&&y+h/2+.03>b&&y-h/2-.03<d))return 0
      const under=covered(g,x,y,w,h,part,most)
      return under===null?0:size*(1-under/35*2)
    }
    const wish=EMBLEM.on[mech.id],there=wish&&nearest(wish);let best=null
    if(there&&shows(there.g,there.piece,...there.q,wish.size,12))best={g:there.g,piece:there.piece,x:there.q[0],y:there.q[1],size:wish.size}
    else for(const {part,plates,lots} of parts)if(!gun(part))for(const {f,piece} of plates)if(f.area>.1&&abs(f.n[1])<.8){
      random=lots
      const g=framed(f),room=min((g.hi[0]-g.lo[0]-.05)/wide,(g.hi[1]-g.lo[1]-.05)/tall)
      for(let n=0;n<EMBLEM.tries;n++){
        const [x,y]=inside(g)
        for(let size=EMBLEM.size;size>EMBLEM.least&&size>(best?.score??0);size*=.88){
          const score=size>room?0:shows(g,piece,x,y,size)
          if(score>(best?.score??0))best={g,piece,x,y,size,score}
        }
      }
    }
    if(best)put(best.g,best.piece,plan.emblem,best.x,best.y,best.size*wide,plan.tint??(light(best.piece)?'black':'white'))
  }
  for(const {part,plates,lots,area} of parts){
    let left=round(RATE*area**.7*plan.amount)
    random=lots
    for(let turn=0;turn<6&&left>0;turn++)for(const {f,piece} of plates){
      if(left<1)break
      if(random()>min(.9,.25+f.area*.5))continue
      const {names,size,pale,dark}=bag[floor(random()*bag.length)],name=names[floor(random()*names.length)],[,,,sw,sh]=sheet[name]
      const w=size*(.85+random()*.3),g=framed(f,'edge'),at=spot(g,piece,w,w*sh/sw,14,.5)
      if(at){put(g,piece,name,at.x,at.y,w*at.k,light(piece)?pale:dark);left--}
    }
  }
  return marks
}

// ---- Cutting ----
// Cuts the triangles under the marks and returns new geometry in the same order of pieces. Every attribute runs straight
// across a triangle, so the new corners take their values from the old ones. Each piece keeps its corners together, with
// the new ones behind the old, and most pieces are copied as they are.
function cutting(geometry,pieces,marks){
  const old=geometry.attributes,names=Object.keys(old),ids=geometry.index.array,work=new Map()
  for(const piece of pieces){
    const mine=marks.filter(m=>m.piece===piece),[from,count]=piece.indices,p=old.position.array
    if(!mine.length)continue
    // `more` holds [three old corners, shares, mark], and `index` counts the old corners as they were and new ones from -1 down.
    const more=[],index=[],add=(corners,q,uv)=>{more.push([corners,q,uv]);return -more.length}
    for(let i=from;i<from+count;i+=3){
      const corners=[ids[i],ids[i+1],ids[i+2]]
      let at,bare
      for(const m of mine){
        if(!m.f.from.has(i))continue
        at??=corners.map(c=>[p[c*3],p[c*3+1],p[c*3+2]])
        const X=at.map(q=>dot(q,m.f.u)-m.x),Y=at.map(q=>dot(q,m.f.v)-m.y),w=m.w/2,h=m.h/2
        if(min(...X)>w||max(...X)<-w||min(...Y)>h||max(...Y)<-h)continue
        const planes=[q=>w-dot(q,X),q=>w+dot(q,X),q=>h-dot(q,Y),q=>h+dot(q,Y)],rest=[]
        // Polygons of this triangle that carry no mark yet, with corners as shares of the three old ones.
        for(const whole of bare||[[[1,0,0],[0,1,0],[0,0,1]]]){
          let poly=whole
          for(const plane of planes)if((poly=clip(poly,plane)).length<3)break
          if(poly.length<3){rest.push(whole);continue}
          rest.push(...around(whole,poly,q=>[dot(q,X),dot(q,Y)]))
          const [channel,sx,sy,sw,sh]=sheet[m.name],tint=(TINT.indexOf(m.tint)+1)/8*65535
          const list=poly.map(q=>add(corners,q,[(sx+sw*(dot(q,X)+w)/(2*w))/1024*65535,(1-(sy+sh*(1-(dot(q,Y)+h)/(2*h)))/1024)*65535,tint,channel/3*65535]))
          for(let k=2;k<list.length;k++)index.push(list[0],list[k-1],list[k])
        }
        bare=rest
      }
      if(!bare){index.push(...corners);continue}
      for(const poly of bare){const list=poly.map(q=>q.includes(1)?corners[q.indexOf(1)]:add(corners,q,null));for(let k=2;k<list.length;k++)index.push(list[0],list[k-1],list[k])}
    }
    work.set(piece,{more,index})
  }
  let vertices=old.position.count,triangles=ids.length
  for(const [{indices:[,count]},{more,index}] of work){vertices+=more.length;triangles+=index.length-count}
  const g=new BufferGeometry(),mark=new Uint16Array(vertices*4),index=new Uint32Array(triangles)
  const out=names.map(n=>{const {array,itemSize:size,normalized}=old[n],a=new array.constructor(vertices*size);g.setAttribute(n,new BufferAttribute(a,size,normalized));return {n,array,size,a}})
  let v=0,t=0
  for(const piece of pieces){
    const [from,count]=piece.vertices,[first,length]=piece.indices,shift=v-from,done=work.get(piece)
    for(const {array,size,a} of out)a.set(array.subarray(from*size,(from+count)*size),v*size)
    piece.vertices=[v,count+(done?done.more.length:0)];piece.indices=[t,done?done.index.length:length]
    v+=count
    if(!done){for(let i=0;i<length;i++)index[t++]=ids[first+i]+shift;continue}
    for(const i of done.index)index[t++]=i<0?v-1-i:i+shift
    for(const [corners,[x,y,z],uv] of done.more){
      for(const {n,array,size,a} of out)for(let k=0;k<size;k++){
        const [p,q,r]=corners.map(c=>array[c*size+k]),value=n.startsWith('skin')?p:p*x+q*y+r*z
        a[v*size+k]=array instanceof Float32Array?value:round(value)
      }
      if(uv)mark.set(uv.map(round),v*4)
      v++
    }
  }
  g.setAttribute('mark',new BufferAttribute(mark,4,true))
  g.setIndex(new BufferAttribute(index,1))
  if(geometry.boundingBox)g.computeBoundingBox()
  if(geometry.boundingSphere)g.computeBoundingSphere()
  return g
}
// The part of a polygon on the good side of a line.
function clip(poly,plane){
  const d=poly.map(plane),out=[]
  const add=q=>{if(!out.length||far(q,out.at(-1)))out.push(q)}
  poly.forEach((q,i)=>{
    const j=(i+1)%poly.length,a=d[i],b=d[j]
    if(a>=0)add(q)
    if(a>0&&b<0||a<0&&b>0){const t=a/(a-b);add(q.map((x,k)=>x+(poly[j][k]-x)*t))}
  })
  while(out.length>1&&!far(out[0],out.at(-1)))out.pop()
  return out
}
const far=(a,b)=>a.some((x,i)=>abs(x-b[i])>1e-6)
// Triangles that fill the space between a triangle and a polygon inside it. They put no new corner on the edges of the
// triangle, so its neighbours still meet it without a gap. `flat` gives the place of a corner in the plane.
function around(outer,inner,flat){
  const size=list=>{const p=list.map(flat);let sum=0;for(let i=2;i<p.length;i++)sum+=abs(side(p[0],p[i-1],p[i]));return sum}
  const gap=size(outer)-size(inner)
  let best=null
  // Where the two touch, the walk may start badly. From another corner it works.
  for(let i=0;i<3;i++){
    const list=walk([0,1,2].map(k=>outer[(i+k)%3]),inner,flat),off=abs(gap-list.reduce((n,t)=>n+size(t),0))
    if(!best||off<best.off)best={list,off}
    if(off<1e-6)break
  }
  return best.list
}
function walk(outer,inner,flat){
  const O=outer.map(flat),P=inner.map(flat),out=[],turn=side(O[0],O[1],O[2])>0?1:-1,n=P.length
  const area=(a,b,c)=>side(a,b,c)*turn,tiny=1e-7,add=(a,b,c,x,y,z)=>{if(area(a,b,c)>tiny)out.push([x,y,z])}
  // An edge of the inner polygon is in sight of a point that lies to the right of it.
  const seen=(o,j)=>area(P[j%n],P[(j+1)%n],o)<-tiny
  // Begin at the first edge that the first corner can see, or at the corner where it touches the polygon.
  let j=P.findIndex((_,k)=>seen(O[0],k)&&!seen(O[0],k+n-1))
  if(j<0)j=P.reduce((best,p,k)=>hypot(p[0]-O[0][0],p[1]-O[0][1])<hypot(P[best][0]-O[0][0],P[best][1]-O[0][1])?k:best,0)
  const last=j+n
  for(let i=0;i<3;i++){
    while(j<last&&seen(O[i],j)){add(O[i],P[(j+1)%n],P[j%n],outer[i],inner[(j+1)%n],inner[j%n]);j++}
    // Along an edge of the triangle that the polygon lies on there is nothing to fill.
    while(j<last&&abs(area(O[i],O[(i+1)%3],P[j%n]))<=tiny&&abs(area(O[i],O[(i+1)%3],P[(j+1)%n]))<=tiny)j++
    add(O[i],O[(i+1)%3],P[j%n],outer[i],outer[(i+1)%3],inner[j%n])
  }
  while(j<last){add(O[0],P[(j+1)%n],P[j%n],outer[0],inner[(j+1)%n],inner[j%n]);j++}
  return out
}

// meshes is [{geometry,pieces:[{part,mat,vertices,indices}]}]. Returns the same list with marks on it, and what was put where.
export function press(mech,meshes){
  if(mech.marks===false||!mech.weapons)return {meshes,marks:[]}
  const marks=choose(mech,meshes)
  return {marks,meshes:meshes.map(m=>({...m,geometry:cutting(m.geometry,m.pieces,marks.filter(k=>m.pieces.includes(k.piece)))}))}
}

// ---- Shader ----
export const markVertexGLSL='attribute vec4 mark;varying vec4 vMark;\n'
export const markFillGLSL='vMark=mark;\n'
// Needs scansGLSL before it. worn() in worn.js calls it on the plain paint, before any wear.
export const markGLSL=`
varying vec4 vMark;
void marked(vec4 m,inout vec3 albedo,inout float roughness){
  vec2 dx=dFdx(m.xy)*finer,dy=dFdy(m.xy)*finer;
  if(m.z<.06)return;
  vec4 s=textureGrad(scanMap,vec3(m.xy,MARKS),dx,dy);
  float k=floor(m.w*3.+.5),d=k<.5?s.r:k<1.5?s.g:k<2.5?s.b:s.a;
  // Pixels of the sheet in a pixel of the picture. Far off the edge gets as soft as the letters are thin.
  float soft=clamp(1024.*max(length(dx),length(dy))/11.,.03,.5);
  float t=floor(m.z*8.+.5);
  vec3 tint=${TINT.map((n,i)=>`t<${i+1}.5?vec3(${TINTS[n].join()}):`).join('')}vec3(.5);
  float on=smoothstep(.5-soft,.5+soft,d)*.93;
  albedo=mix(albedo,tint,on);roughness=mix(roughness,.62,on);
}
`
