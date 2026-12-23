// The solid models of everything that flies. +Z is the way it goes, the origin is the middle of the
// length on the axis, and all numbers are metres. Colours and finishes sit in the vertices, so every
// round of every kind shares one material.
import {BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, ShapeUtils, Vector2, Vector3} from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,cos,sin,hypot,min,max,floor,round}=Math,TAU=2*PI
const mix=(a,b,f)=>a+(b-a)*f,ease=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).flat()

// Each fits the barrel or tube it leaves. The radius is half the width of the box around it, fins included.
export const MODELS={
  dart:{length:2.1,radius:.112},petal:{length:.62,radius:.118},ap:{length:.86,radius:.088},he:{length:1.42,radius:.158},
  cannon:{length:.36,radius:.066},bomb:{length:1,radius:.12},missile:{length:2.1,radius:.25},rocket:{length:1.7,radius:.3},
  micro:{length:.78,radius:.112},siege:{length:4.5,radius:.66},cap:{length:.06,radius:.205}
}

// colour, metalness, roughness
const SKINS=Object.fromEntries(Object.entries({
  olive:[0x44472f,0,.58],drab:[0x57573f,0,.56],grey:[0x7f8482,0,.5],slate:[0x484d50,0,.48],black:[0x17181a,0,.44],
  yellow:[0x8d7233,0,.56],brown:[0x3f2d21,0,.58],white:[0xb0afa5,0,.6],
  steel:[0xa09f9b,1,.33],dark:[0x5b5c60,1,.4],tungsten:[0x84838a,1,.28],alloy:[0xb9bbbd,1,.42],copper:[0x9c6a50,1,.38],scored:[0x855843,1,.46],brass:[0x9e8450,1,.36],
  graphite:[0x232325,0,.7],glass:[0x07090d,0,.07],nylon:[0x20211f,0,.5],gap:[0x0b0b0c,0,.9],ember:[0x5b2414,0,.9]
}).map(([k,[hex,metal,rough]])=>[k,[...new Color(hex).toArray(),metal,rough]]))
const BARE=SKINS.steel,SOOT=[.012,.011,.01,0,.92]

// Slow noise from 0 to 1, about four lumps to the metre times k.
const lumps=(x,y,z,k)=>.5+.25*sin(x*9*k+sin(z*7*k)*1.3)+.25*sin(y*11*k-z*5*k+sin(x*13*k))

// A face is {skin, at:[[x,y,z,shade],...]}, anticlockwise from outside. Shade darkens a corner in a recess.
class Model{
  constructor(name,{soot}={}){Object.assign(this,MODELS[name]);this.soot=soot;this.data={position:[],normal:[],color:[],finish:[]}}
  // A star after the name of a skin means its edge, rubbed down to the metal in places. For paint, the
  // metalness is how much has rubbed off, and the shader breaks that up into chips.
  look(skin,[x,y,z,shade=1],near){
    const edge=skin.endsWith('*'),own=SKINS[edge?skin.slice(0,-1):skin],metal=own[3]===1,k=2.4/this.length,n=lumps(x,y,z,k),m=lumps(y,z,x,3.1*k)
    const tone=shade*(.88+.24*n)*(edge&&metal?1.3:1),worn=metal||skin==='gap'?0:edge?.2+.45*m:near*m
    let c=own.map((v,i)=>mix(i<3?v*tone:v,BARE[i],worn))
    c[4]+=.14*(m-.5)-(edge&&metal?.06:0)
    if(this.soot){
      const [from,to,most=.9]=this.soot,f=ease(from,to,z)*most*(.7+.3*m)
      c=c.map((v,i)=>i===3&&metal?v:mix(v,SOOT[i],f))
    }
    return c
  }
  // Faces that meet at less than `crease` degrees share a normal, weighted by area. So a narrow bevel
  // rolls the light round an edge while the wide faces beside it stay true, and a step stays hard.
  add(faces,crease=50){
    const limit=cos(crease*PI/180),corners=new Map(),key=p=>p.slice(0,3).map(v=>round(v*2e5)).join(),a=new Vector3(),b=new Vector3()
    for(const f of faces){
      f.up=new Vector3()
      f.at.forEach((p,i)=>f.up.add(a.fromArray(p).cross(b.fromArray(f.at[(i+1)%f.at.length]))))
      f.size=f.up.length();f.up.normalize()
      for(const p of f.at){const k=key(p);corners.get(k)?.push(f)??corners.set(k,[f])}
    }
    const {position,normal,color,finish}=this.data
    for(const f of faces){
      if(f.size<1e-12)continue
      const n=f.normals??f.at.map(p=>corners.get(key(p)).reduce((s,g)=>g.up.dot(f.up)>limit?s.addScaledVector(g.up,g.size):s,new Vector3()).normalize().toArray())
      const near=f.at.map(p=>corners.get(key(p)).some(g=>g.skin.endsWith('*'))),most=near.every(Boolean)?.08:.24
      const looks=f.at.map((p,i)=>this.look(f.skin,p,near[i]*most))
      for(const t of f.cut??f.at.slice(2).map((_,i)=>[0,i+1,i+2]))for(const i of t){
        const [x,y,z]=f.at[i],c=looks[i]
        position.push(x,y,z-this.length/2);normal.push(...n[i]);color.push(c[0],c[1],c[2]);finish.push(c[3],min(1,max(.05,c[4])))
      }
    }
    return this
  }
  get geometry(){
    const g=new BufferGeometry()
    for(const [k,v] of Object.entries(this.data))g.setAttribute(k,new Float32BufferAttribute(v,k==='finish'?2:3))
    return mergeVertices(g,1e-5)
  }
}

const turned=(faces,a,x=0,y=0)=>faces.map(f=>({...f,at:f.at.map(([u,v,...rest])=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),...rest])}))
const around=(n,faces,from=0)=>times(n,i=>turned(faces,from+i*TAU/n))

// Turned on a lathe, from the tail to the nose: rows of [z, r, skin, bevel, shade]. The skin covers the
// way to the next row, or is a function of the segment. A bevel cuts the corner, and what it lays bare
// belongs to the surface that lies further out.
function turn(rows,{n=24,from=0,to=TAU}={}){
  const path=rows.flatMap(([z,r,skin,bevel=0,shade=1],i)=>{
    const a=rows[i-1],b=rows[i+1]
    if(!bevel||!a||!b)return [[z,r,skin,shade]]
    const cut=q=>{const f=min(.48,bevel/hypot(q[0]-z,q[1]-r));return [mix(z,q[0],f),mix(r,q[1],f)]},outer=b[1]<r-1e-6?a[2]:skin
    return [[...cut(a),(typeof outer==='function'?outer(1):outer)+'*',shade],[...cut(b),skin,shade]]
  })
  const at=([z,r,,shade],k)=>{const t=from+(to-from)*k/n;return [r*cos(t),r*sin(t),z,shade]}
  return path.slice(1).flatMap((b,i)=>times(n,k=>{
    const a=path[i],p=[at(a,k),at(a,k+1),at(b,k+1),at(b,k)]
    return {skin:typeof a[2]==='function'?a[2](k):a[2],at:a[1]<1e-6?[p[0],p[2],p[3]]:b[1]<1e-6?p.slice(0,3):p}
  }))
}
// Where two sections are screwed together: the front one starts a little deeper.
const seam=(z,r,skin,wide=.006)=>[[z-wide,r,'gap'],[z,r-wide*.7,skin,0,.8]]
// The radius of that front section, which is back to r at `end`.
const taper=(z,end,r,wide=.006)=>h=>mix(r-wide*.7,r,(h-z)/(end-z))

// A blade standing on the axis along +x, from stations of [distance out, rear z, front z, thickness, shade].
// Both edges and the tip are chamfered to a blunt land. `bend` maps a distance out to [x, y, heading].
function fin(stations,{skin,bevel=.02,tip=.004,land=.35,bend=u=>[u,0,0]}){
  const ring=([u,z0,z1,t,shade=1],thin=1,inset=0)=>{
    const b=min(bevel,(z1-z0)*.45),h=t/2*thin,e=h*land,[x,y,a]=bend(u)
    return [[e,z0+inset],[h,z0+b],[h,z1-b],[e,z1-inset],[-e,z1-inset],[-h,z1-b],[-h,z0+b],[-e,z0+inset]].map(([w,z])=>[x-w*sin(a),y+w*cos(a),z,shade])
  }
  const end=stations.at(-1),rows=stations.map(s=>ring(s))
  if(tip)rows.splice(-1,1,ring([end[0]-tip,...end.slice(1)]),ring(end,.45,tip))
  const faces=rows.slice(1).flatMap((b,j)=>times(8,k=>{
    const a=rows[j],m=(k+1)%8,flat=k===1||k===5,edge=tip&&j===rows.length-2
    return {skin:flat&&!edge?skin:skin+'*',at:[a[k],a[m],b[m],b[k]]}
  }))
  return [...faces,{skin:land>.5?skin:skin+'*',at:rows.at(-1)}]
}
// A box with chamfered ends that lies along a body: a cable raceway, a launch shoe, a hinge.
const rail=(r,z0,z1,wide,high,skin)=>fin([[r-.012,z0,z1,wide,.5],[r+high,z0+high,z1-high,wide*.62]],{skin,bevel:wide*.4,tip:0,land:.6})
// A fastener or a hole on a body of n segments, in the middle of segment k.
function stud(r,z,size,skin,{high=.0006,n=24,k=0,sides=6}={}){
  const a=(k+.5)*TAU/n,x=r*cos(PI/n)
  const ring=(h,s)=>Array.from({length:sides},(_,i)=>[x+h,s*cos(i*TAU/sides),z+s*sin(i*TAU/sides),1]),top=ring(high,size)
  const faces=[{skin,at:top}]
  if(high>.001){const foot=ring(-.002,size*1.15);faces.push(...times(sides,i=>{const j=(i+1)%sides;return {skin:skin+'*',at:[foot[i],foot[j],top[j],top[i]]}}))}
  return turned(faces,a)
}

// Stencilled marks: strokes in a box .6 wide and 1 high, with the gaps that hold a stencil together.
const STROKES={
  A:[[0,0,.15,.94],[.45,0,.6,.94],[.2,.86,.4,1],[.2,.38,.4,.52]],E:[[0,0,.15,1],[.2,0,.6,.14],[.2,.43,.52,.57],[.2,.86,.6,1]],
  H:[[0,0,.15,1],[.45,0,.6,1],[.2,.43,.4,.57]],P:[[0,0,.15,1],[.2,.86,.52,1],[.2,.4,.52,.54],[.45,.56,.6,.84]],
  T:[[0,.86,.6,1],[.22,0,.38,.81]],K:[[0,0,.15,1],[.2,.43,.4,.57],[.44,.6,.6,1],[.44,0,.6,.4]],
  0:[[0,.1,.15,.9],[.45,.1,.6,.9],[.18,.86,.42,1],[.18,0,.42,.14]],1:[[.22,0,.38,1]],2:[[0,.86,.52,1],[.45,.57,.6,.84],[.08,.43,.52,.57],[0,.16,.15,.43],[0,0,.6,.14]],
  3:[[0,.86,.42,1],[.12,.43,.42,.57],[0,0,.42,.14],[.45,.06,.6,.94]],5:[[0,.86,.6,1],[0,.57,.15,.82],[0,.43,.52,.57],[.45,.16,.6,.43],[0,0,.52,.14]],6:[[0,.1,.15,.9],[.18,.86,.6,1],[.2,.43,.42,.57],[.45,.14,.6,.45],[.18,0,.42,.14]],7:[[0,.86,.6,1],[.45,0,.6,.82]],'-':[[.1,.43,.5,.57]]
}
// Text on a body of n segments: round it, or with `along` 1 towards the nose and -1 towards the tail. It lies on the
// flat faces of the body and takes the normals of the round one. `r` is a radius, or one for each z.
function stencil(text,{r,z,turn:a0=0,size,skin='yellow',n=24,along}){
  const step=TAU/n,wide=text.length*.78-.18,faces=[],out=typeof r==='function'?r:()=>r
  const point=(t,h)=>{const q=((t%step)+step)%step-step/2,d=out(h)*cos(step/2)/cos(q)+.0004;return [d*cos(t),d*sin(t),h,1]}
  ;[...text].forEach((c,i)=>{for(const [x0,y0,x1,y1] of STROKES[c]??[]){
    const u=[x0,x1].map(x=>(x+i*.78-wide/2)*size),v=[y0,y1].map(y=>(y-.5)*size)
    const [t0,t1]=(along?v.map(w=>-along*w).sort((a,b)=>a-b):u).map(w=>a0+w/out(z)),[z0,z1]=(along?u.map(w=>along*w).sort((a,b)=>a-b):v).map(w=>z+w),cuts=[t0]
    for(let k=floor(t0/step)+1;k*step<t1-1e-4;k++)if(k*step>t0+1e-4)cuts.push(k*step)
    cuts.push(t1)
    for(let k=1;k<cuts.length;k++){
      const [p,q]=[cuts[k-1],cuts[k]],up=t=>[cos(t),sin(t),0]
      faces.push({skin,at:[point(p,z0),point(q,z0),point(q,z1),point(p,z1)],normals:[up(p),up(q),up(q),up(p)]})
    }
  }})
  return faces
}
// A painted stripe with the gaps of its stencil.
const stripe=(paint,under,every=6)=>k=>k%every?paint:under
// A fuze or a joint that a spanner fits: flat sides, seen as flats.
const flats=(z0,z1,r,skin,sides=8)=>turn([[z0,r*.94,skin],[z0+r*.08,r,skin],[z1-r*.1,r,skin],[z1,r*.86,skin],[z1,r*.6,skin]],{n:sides})

// A belt of soft metal that stands proud of a body, with rolled shoulders. The rifling has cut into it.
const belt=(z0,z1,low,high,next)=>[[z0,low,'copper'],[z0+high-low,high,k=>k%2?'copper':'scored'],[z1-high+low,high,'copper'],[z1,low,next]]

const FORMS={
  dart(){
    const m=new Model('dart',{soot:[.55,0,.7]}),R=.034
    m.add(turn([[.04,0,'gap'],[.03,.02,'gap'],[0,.024,'dark'],[0,.034,'dark'],[.02,.039,'dark'],[.42,.039,'steel'],[.45,R,'tungsten'],
      ...times(8,i=>[[.76+i*.07,R-.007,'tungsten',0,.35],[.823+i*.07,R+.0015,'gap']]),
      [1.32,R-.006,'tungsten',0,.5],[1.34,R,'tungsten'],...seam(1.61,R,'steel'),[1.78,.0265,'steel'],[1.95,.0155,'steel'],[2.085,.0055,'steel'],[2.1,0,'steel']],{n:14}),30)
    m.add(around(4,fin([[.03,.035,.5,.016,.45],[.05,.03,.4,.014],[.112,.004,.13,.009]],{skin:'dark',bevel:.022,tip:.005})),30)
    return m
  },
  // Sits round the rod in its place. The scoop in front catches the air and throws the petal off.
  petal(){
    const m=new Model('petal'),half=PI/3-.015,n=6,from=PI/2-half,to=PI/2+half
    const rows=[[.62,.044,'alloy',0,.5],[0,.036,'alloy'],[0,.044,'alloy'],[.2,.078,'alloy',0,.8],[.204,.116,'nylon'],[.262,.118,'alloy'],[.3,.066,'alloy',0,.6],[.42,.062,'alloy',0,.6],[.52,.112,'alloy'],[.6,.118,'steel'],[.61,.109,'alloy'],[.54,.09,'alloy',0,.55],[.55,.054,'alloy',0,.55],[.62,.044,'alloy']]
    m.add(turn(rows,{n,from,to}),36)
    for(const a of [from,to]){
      const loop=a===to?rows.slice(1).reverse():rows.slice(1),cut=ShapeUtils.triangulateShape(loop.map(([z,r])=>new Vector2(z,r)),[])
      m.add([{skin:'alloy',at:loop.map(([z,r,,,shade])=>[r*cos(a),r*sin(a),z,shade]),cut:a===to?cut:cut.map(t=>t.toReversed())}])
    }
    // Ribs between the two bulkheads, whose ends are inside them.
    for(const a of [-.4,.4]){
      const at=z=>[[.055,-.007,.5],[.09,-.006],[.095,-.002],[.095,.002],[.09,.006],[.055,.007,.5]].map(([u,w,shade])=>[u,w,z,shade]),[p,q]=[at(.25),at(.5)]
      m.add(turned(times(5,i=>({skin:i===1||i===3?'alloy*':'alloy',at:[p[i],p[i+1],q[i+1],q[i]]})),PI/2+a),30)
    }
    return m
  },
  ap(){
    const m=new Model('ap',{soot:[.16,-.02,.65]}),R=.084,n=22
    m.add(turn([[.05,0,'ember'],[.05,.017,'gap'],[.016,.02,'steel'],[.016,.028,'dark',0,.7],[.036,.03,'dark',0,.35],[.036,.056,'dark',0,.35],[0,.062,'steel'],[0,.074,'steel'],[.006,.077,'dark'],[.05,R-.001,'dark'],
      ...belt(.115,.165,R-.001,.088,'dark'),...seam(.2,R,'dark'),[.43,R,'steel'],...seam(.5,R,'black'),[.6,.0735,'black'],[.7,.053,'black'],[.79,.0285,'black'],[.83,.0145,'steel'],[.855,.0075,'steel'],[.86,0,'steel']],{n}))
    m.add([0,PI].flatMap(a=>stencil('AP 170',{r:taper(.2,.43,R),z:.318,turn:a,size:.044,skin:'white',n,along:a?1:-1})))
    return m
  },
  he(){
    const m=new Model('he',{soot:[.24,-.04,.6]}),R=.152,n=22
    m.add(turn([[.05,0,'gap'],[.045,.098,'dark',0,.5],[0,.106,'steel'],[0,.122,'olive*'],[.006,.127,'olive'],
      ...belt(.18,.27,R-.002,.158,'dark'),...belt(.31,.345,R,.157,'olive'),
      [.8,R,'steel'],[.86,R,stripe('yellow','olive')],[.905,.1475,'olive'],[.925,.1445,stripe('yellow','olive')],[.97,.137,'olive'],[1.08,.112,'olive'],[1.17,.083,'olive'],[1.22,.062,'olive*'],[1.226,.045,'gap']],{n}))
    m.add(flats(1.222,1.272,.053,'steel'),20)
    m.add(turn([[1.268,.045,'steel'],[1.335,.0355,'brass'],[1.4,.021,'brass*'],[1.406,.017,'dark'],[1.42,.015,'dark'],[1.42,0,'dark']],{n:12}))
    m.add([0,PI].flatMap(a=>stencil('HE 320',{r:R,z:.575,turn:a,size:.078,n,along:a?1:-1})))
    return m
  },
  cannon(){
    const m=new Model('cannon',{soot:[.09,-.03,.6]}),R=.0615
    return m.add(turn([[.014,0,'dark',0,.3],[0,.046,'steel'],[.045,R,'copper'],[.05,.066,k=>k%2?'copper':'scored'],[.082,.066,'copper'],[.088,R,'olive'],[.2,R,'yellow'],[.222,.059,'olive'],[.29,.04,'dark'],[.354,.0125,'steel'],[.36,0,'steel']],{n:16}))
  },
  bomb(){
    const m=new Model('bomb',{soot:[.42,-.05,.7]}),B=.036
    m.add(turn([[.03,0,'copper',0,.8],[.03,.017,'gap'],[0,.02,'dark'],[0,.033,'dark'],[.01,B,'dark'],[.355,B,'steel'],[.36,.043,'steel'],[.41,.043,'gap']],{n:10}))
    m.add(turn([[.402,.03,'olive',0,.6],[.402,.05,'olive'],[.5,.093,'olive'],[.565,.1125,'olive'],...times(3,i=>[[.605+i*.021,.12,'dark',0,.7],[.609+i*.021,.112,'steel',0,.35]]),
      [.668,.1175,'olive'],[.74,.108,stripe('yellow','olive')],[.77,.101,'olive'],[.83,.081,'olive'],[.885,.054,'olive*'],[.89,.047,'gap'],[.89,.036,'gap']],{n:18}))
    m.add(turn([[.885,.041,'steel',0,.7],[.922,.04,'alloy*'],[.926,.035,'alloy'],[.975,.021,'dark'],[.995,.015,'dark*'],[1,.01,'dark'],[1,0,'dark']],{n:12}))
    m.add(around(8,fin([[B-.006,.012,.2,.01,.45],[.115,.006,.13,.007]],{skin:'alloy',bevel:.012,tip:.003}),PI/12),30)
    for(const z of [.245,.305])m.add(times(5,i=>stud(B,z,.0085,'gap',{n:10,k:i*2+(z>.3)})))
    return m
  },
  missile(){
    const m=new Model('missile',{soot:[.5,-.05,.85]}),R=.1,n=16
    m.add(turn([[.13,0,'gap'],[.13,.027,'graphite',0,.35],[.002,.069,'steel'],[0,.076,'dark'],[.035,.08,'dark',0,.6],[.035,.093,'slate*'],[.045,R,'slate'],[.25,R,'slate'],
      ...seam(.48,R,'grey'),[.55,R,'brown'],[.6,R,'grey'],...seam(1.18,R,'grey'),[1.36,R,'yellow'],[1.4,R,'grey'],...seam(1.53,R,'slate'),[1.875,.0885,'steel'],[1.9,.0865,'glass'],[1.99,.0755,'glass'],[2.055,.0525,'glass'],[2.088,.029,'glass'],[2.1,0,'glass']],{n}))
    m.add(around(4,fin([[.09,.1,.46,.02,.45],[.115,.1,.44,.016],[.25,.05,.2,.009]],{skin:'grey',bevel:.022,tip:.005}),0),30)
    m.add(around(4,fin([[.085,1.66,1.8,.014,.45],[.19,1.645,1.71,.007]],{skin:'grey',bevel:.016,tip:0}),0),30)
    m.add(around(2,rail(R,.5,1.66,.034,.014,'grey'),PI/4),40)
    m.add([0,PI].flatMap(a=>stencil('K-207',{r:R,z:.95,turn:a,size:.06,skin:'black',n,along:a?1:-1})))
    return m
  },
  rocket(){
    const m=new Model('rocket',{soot:[.42,-.05,.85]}),R=.115,n=16
    m.add(turn([[.05,0,'dark',0,.5],[.05,.104,'dark',0,.6],[.036,R-.003,'dark'],[.3,R,'gap'],[.305,R-.004,'olive'],[.6,R,'brown'],[.66,R,'olive'],...times(2,i=>[[.985+i*.03,R,'olive',0,.5],[.993+i*.03,R-.007,'olive',0,.35]]),[1.03,R,'olive',0,.7],
      [1.09,.131,'olive*'],[1.105,.135,'olive'],[1.3,.135,stripe('yellow','olive')],[1.345,.133,'olive'],[1.45,.12,'olive'],[1.55,.092,'olive'],[1.62,.061,'steel'],[1.635,.05,'dark'],[1.68,.034,'dark'],[1.7,0,'dark']],{n}))
    m.add(times(4,i=>turned(turn([[.06,0,'gap'],[.06,.013,'graphite',0,.4],[0,.03,'steel'],[0,.036,'dark'],[.06,.028,'dark']],{n:7}),0,.056*cos(i*PI/2+PI/4),.056*sin(i*PI/2+PI/4))),60)
    m.add([0,PI].flatMap(a=>stencil('HE',{r:R,z:.83,turn:a,size:.075,n,along:a?1:-1})))
    const c=.16,bend=u=>{const a=(u-R)/c-.62;return [R-.004+c*(sin(a)+sin(.62)),c*(cos(.62)-cos(a)),a]}
    m.add(around(4,fin([0,1,2,3].map(i=>[R+i*.0661,.06+i*.004,.29-i*.022,.009,i?1:.5]),{skin:'dark',bevel:.01,tip:0,bend})),40)
    m.add(around(4,rail(R,.055,.3,.026,.011,'steel')),40)
    return m
  },
  micro(){
    const m=new Model('micro',{soot:[.22,-.03,.85]}),R=.043,n=16
    m.add(turn([[.07,0,'gap'],[.07,.012,'graphite',0,.4],[.001,.03,'steel'],[0,.036,'dark'],[.012,.036,'slate*'],[.018,R,'slate'],...seam(.173,R,'grey',.004),[.25,R,'brown'],[.275,R,'grey'],[.5,R,'yellow'],[.52,R,'grey'],...seam(.6,R,'slate',.004),[.7,.038,'steel'],[.706,.0355,'glass'],[.74,.0305,'glass'],[.768,.0175,'glass'],[.78,0,'glass']],{n}))
    m.add(around(4,[...fin([[.036,.02,.14,.009,.45],[.05,.02,.135,.007],[.112,.002,.06,.004]],{skin:'dark',bevel:.01,tip:.002}),...rail(R,.03,.15,.017,.006,'steel')]),30)
    m.add(around(4,fin([[.036,.3,.585,.007,.5],[.058,.31,.5,.004]],{skin:'grey',bevel:.012,tip:.001}),PI/4),30)
    return m
  },
  siege(){
    const m=new Model('siege',{soot:[.9,-.1,.85]}),n=24,R=.17,W=.28
    m.add(turn([[.42,0,'gap'],[.42,.06,'graphite',0,.3],[.32,.064,'graphite',0,.55],[.16,.105,'graphite',0,.85],[.005,.137,'steel'],[0,.152,'dark'],[.08,.158,'dark',0,.6],[.08,.17,'dark*'],[.09,.178,'dark'],[.4,.178,'dark'],[.79,.178,'dark*'],[.8,R,'drab'],
      [1.05,R,'brown'],[1.14,R,'drab'],...seam(1.4,R,'drab',.012),[2.05,R,'dark'],[2.055,.186,'dark'],[2.11,.186,'dark*'],[2.115,.176,'drab'],[2.22,.186,'drab'],[2.42,.247,'drab'],[2.5,.27,'drab'],...seam(2.57,W,'drab',.012),
      [2.67,W,stripe('yellow','drab',8)],[2.74,W,'drab'],[2.83,W,'drab*'],[2.842,W-.014,'drab'],[2.98,.238,'drab'],[3.2,.178,'drab'],[3.42,.115,'drab'],[3.56,.08,'dark'],[3.565,.09,'dark'],[3.63,.09,'dark*'],[3.635,.052,'steel',0,.7],[4.27,.05,'dark'],[4.275,.06,'dark'],[4.4,.056,'brass'],[4.48,.03,'brass*'],[4.5,.017,'steel'],[4.5,0,'steel']],{n}))
    m.add(around(6,[...fin([[.16,.16,.76,.05,.4],[.24,.15,.74,.045,.9],[.247,.15,.74,.024],[.66,.03,.36,.014]],{skin:'drab',bevel:.03,tip:.01}),...rail(.178,.2,.7,.09,.03,'dark')],PI/2),30)
    m.add(around(2,rail(R,.84,2.04,.06,.022,'drab'),PI/3),40)
    m.add(times(12,i=>stud(.186,2.083,.013,'steel',{high:.006,n,k:i*2,sides:5})),30)
    m.add(times(12,i=>stud(W-.004,2.62,.011,'gap',{n,k:i*2+1})))
    m.add([0,PI].flatMap(a=>stencil('HEAT 560',{r:taper(1.4,2.05,R,.012),z:1.735,turn:a,size:.09,n,along:a?1:-1})))
    return m
  },
  // A pressed lid of thin plate. The edge that the rocket tore is ragged.
  cap(){
    const m=new Model('cap'),R=.205,far=([x,y])=>max(x,-x,y,-y,(max(x,-x)+max(y,-y))/1.86)
    const rim=[[-.86,-1],[.86,-1],[1,-.86],[1,.12],[.9,.3],[.95,.5],[.79,.61],[.8,.78],[.55,.82],[.38,1],[-.86,1],[-1,.86],[-1,-.86]]
    const edge=z=>rim.map(p=>[p[0]*R,p[1]*R,z-(1-far(p))*.045]),ring=(k,z,shade)=>rim.map(p=>[...p.map(v=>v*k*R/far(p)),z,shade])
    const front=[edge(.018),ring(.74,.018,.7),ring(.65,.054),ring(.59,.06)],back=[edge(.01),ring(.74,.01,.8),ring(.63,.05,.5)]
    const wrap=(a,b,skin)=>times(a.length,i=>{const j=(i+1)%a.length;return {skin:typeof skin==='function'?skin(i):skin,at:[a[i],a[j],b[j],b[i]]}})
    m.add([...wrap(back[0],front[0],i=>i>2&&i<9?'steel*':'olive*'),...wrap(front[0],front[1],'olive'),...wrap(front[1],front[2],'olive'),...wrap(front[2],front[3],'olive*'),{skin:'olive',at:front[3]},
      ...wrap(back[1],back[0],'slate'),...wrap(back[2],back[1],'slate'),{skin:'slate',at:back[2].toReversed()}],34)
    return m.add([[-1,1],[-1,-1],[1,-1]].map(([x,y])=>({skin:'gap',at:times(6,i=>[[(x*.83+.045*cos(i*PI/3))*R,(y*.83+.045*sin(i*PI/3))*R,.0184]])})))
  }
}

export function forge(name){
  if(!FORMS[name])throw Error('No model for a '+name)
  return FORMS[name]().geometry
}

// One material for all. Metalness and roughness come from the vertices, on plain and instanced meshes.
// The grain is drawn from the place on the body: mottled paint, and fine tool marks round bare metal.
// Both fade out before they get smaller than a pixel.
export function material(){
  const m=new MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1})
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;vSpot=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vFinish;varying vec3 vSpot;
const vec4 BARE=vec4(${[...BARE.slice(0,3),BARE[4]].map(v=>v.toFixed(4))});
float speck(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float grain(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);
  return mix(mix(mix(speck(i),speck(i+e.yxx),f.x),mix(speck(i+e.xyx),speck(i+e.yyx),f.x),f.y),
    mix(mix(speck(i+e.xxy),speck(i+e.yxy),f.x),mix(speck(i+e.xyy),speck(i+e.yyy),f.x),f.y),f.z);
}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
  float wide=length(fwidth(vSpot)),bare=vFinish.x,rough=vFinish.y,coat=0.,dust=0.,cut=0.;
  if(wide<.03){
    float fine=1.-smoothstep(.002,.006,wide);
    coat=(grain(vSpot*vec3(22.,22.,5.))-.5)*(1.-smoothstep(.01,.03,wide));dust=(grain(vSpot*260.)-.5)*fine;
    cut=(grain(vec3(0.,length(vSpot.xy)*140.,vSpot.z*900.))-.5)*fine;
    if(bare<.98&&bare>.01){
      float chip=bare+(grain(vSpot*95.)*.6+grain(vSpot*290.)*.4-.5)*1.5+coat*.7,soft=.06+wide*60.;
      vec3 paint=max((diffuseColor.rgb-BARE.rgb*bare)/(1.-bare),0.);
      rough=(rough-BARE.a*bare)/(1.-bare);bare=mix(bare,smoothstep(.5-soft,.5+soft,chip),fine);
      diffuseColor.rgb=mix(paint*(1.-.35*fine*smoothstep(.3,.5,chip)),BARE.rgb,bare);rough=mix(rough,BARE.a,bare);
    }
  }
  diffuseColor.rgb*=1.+mix(coat*.3+dust*.1,coat*.2+cut*.08,bare);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(rough+mix(coat*.2+dust*.1,coat*.2+cut*.15,bare),.05,1.);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=bare;')
  }
  return m
}
