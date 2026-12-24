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
  dart:{length:2.1,radius:.112},petal:{length:1.15,radius:.118},ap:{length:.86,radius:.088},he:{length:1.42,radius:.158},
  cannon:{length:.5,radius:.066},bomb:{length:1,radius:.12},missile:{length:2.1,radius:.25},rocket:{length:2.3,radius:.282},
  micro:{length:.78,radius:.112},siege:{length:2.28,radius:.4},grenade:{length:.76,radius:.22},cap:{length:.045,radius:.18},
  drum:{length:.8,radius:.42}
}

// Colour as on a screen, metalness, roughness, grooves cut by the rifling. The colours in the geometry are
// linear. Mustard, rust and pink are the warheads that show in the tubes of Broadside, Thunderhead and Stiletto.
const SKINS=Object.fromEntries(Object.entries({
  olive:[0x44472f,0,.58],drab:[0x57573f,0,.56],grey:[0x7f8482,0,.5],slate:[0x484d50,0,.48],black:[0x17181a,0,.44],
  yellow:[0x8d7233,0,.56],brown:[0x3f2d21,0,.58],white:[0xb0afa5,0,.6],ivory:[0xa89e85,0,.6],mustard:[0x73551d,0,.46],rust:[0x5b2011,0,.46],stone:[0x8b8778,0,.55],oxide:[0x93361f,.12,.5],cream:[0xb9b3a2,.08,.62],pink:[0x8e1a55,0,.42],
  steel:[0xa09f9b,1,.33],dark:[0x5b5c60,1,.4],tungsten:[0x84838a,1,.28],alloy:[0xb9bbbd,1,.42],copper:[0x9c6a50,1,.38],scored:[0x9c6a50,1,.38,44],brass:[0x9e8450,1,.36],bronze:[0xa27a35,.9,.3],gold:[0xa3762a,.82,.33],
  graphite:[0x232325,0,.7],plastic:[0x3b3d3f,0,.78],glass:[0x07090d,0,.07],lens:[0x3a4048,0,.1],nylon:[0x20211f,0,.5],gap:[0x0b0b0c,0,.9],ember:[0x5b2414,0,.9]
}).map(([k,[hex,metal,rough,grooves=0]])=>[k,[...new Color(hex).toArray(),metal,rough,grooves]]))
const BARE=[...SKINS.steel.slice(0,3),SKINS.steel[4]],SOOT=[.012,.011,.01,.92]

// Whether this skin is a painted edge.
const chips=skin=>typeof skin==='string'&&skin.endsWith('*')&&!SKINS[skin.slice(0,-1)][3]
// Slow noise from 0 to 1. The larger k, the smaller the lumps.
const lumps=(x,y,z,k)=>.5+.25*sin(x*9*k+sin(z*7*k)*1.3)+.25*sin(y*11*k-z*5*k+sin(x*13*k))

// A face is {skin, at:[[x,y,z,shade],...]}, anticlockwise from outside. Shade darkens a corner in a recess.
class Model{
  // `soot` blackens the tail: [clean from here on, black from here back, how black]. `girth` is the radius of the body.
  constructor(name,{soot,girth=.15}={}){Object.assign(this,MODELS[name],{soot,girth});this.data={position:[],normal:[],color:[],finish:[]}}
  // Colour, then the finish: wear, roughness, soot, detail. Wear 1 is bare metal, and its detail the number of
  // grooves. Less than 1 is paint, which the shader breaks up into chips, and its detail how fine they are.
  // A star after the name of a skin means its edge: brighter metal, or paint that starts to chip.
  look(skin,[x,y,z,shade=1],near){
    const edge=skin.endsWith('*'),[r,g,b,metal,rough,grooves]=SKINS[edge?skin.slice(0,-1):skin],k=2.4/this.length,n=lumps(x,y,z,k),m=lumps(y,z,x,3.1*k)
    const tone=shade*(.88+.24*n)*(edge&&metal?1.3:1),[from,to,most=.9]=this.soot??[0,-1,0],soot=ease(from,to,z)*most*(.7+.3*m)
    return [...[r,g,b].map((v,i)=>mix(v*tone,SOOT[i],soot)),metal||(edge||near?.05+.2*m:0),mix(rough+.14*(m-.5)-(edge&&metal?.06:0),SOOT[3],soot),soot,metal?grooves:.15/this.girth]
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
      // Paint chips beside a painted edge too, but not on the flat of a blade that lies between two of them.
      const near=f.at.map(p=>corners.get(key(p)).some(g=>chips(g.skin))),flat=near.every(Boolean)
      const looks=f.at.map((p,i)=>this.look(f.skin,p,near[i]&&!flat))
      for(const t of f.cut??f.at.slice(2).map((_,i)=>[0,i+1,i+2]))for(const i of t){
        const [x,y,z]=f.at[i],c=looks[i]
        position.push(x,y,z-this.length/2);normal.push(...n[i]);color.push(c[0],c[1],c[2]);finish.push(c[3],min(1,max(.05,c[4])),c[5],c[6])
      }
    }
    return this
  }
  get geometry(){
    const g=new BufferGeometry()
    for(const [k,v] of Object.entries(this.data))g.setAttribute(k,new Float32BufferAttribute(v,k==='finish'?4:3))
    return mergeVertices(g,1e-5)
  }
}

const turned=(faces,a,x=0,y=0)=>faces.map(f=>({...f,at:f.at.map(([u,v,...rest])=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),...rest])}))
const around=(n,faces,from=0)=>times(n,i=>turned(faces,from+i*TAU/n))

// Turned on a lathe, from the tail to the nose: rows of [z, r, skin, shade]. The skin covers the way to
// the next row. It can be a function of the segment. Rows that come back towards the tail make a recess.
function turn(rows,{n=24,from=0,to=TAU}={}){
  const at=([z,r,,shade=1],k)=>{const t=from+(to-from)*k/n;return [r*cos(t),r*sin(t),z,shade]}
  return feather(rows).flatMap((a,i,all)=>i===all.length-1?[]:times(n,k=>{
    const b=all[i+1],p=[at(a,k),at(a,k+1),at(b,k+1),at(b,k)]
    return {skin:typeof a[2]==='function'?a[2](k):a[2],at:a[1]<1e-6?[p[0],p[2],p[3]]:b[1]<1e-6?p.slice(0,3):p}
  }))
}
// The chips of a worn edge end within a tenth of the radius. So a long painted face gets a row there.
function feather(rows){
  const worn=row=>chips(row?.[2])
  return rows.flatMap((a,i)=>{
    const b=rows[i+1]
    if(!b||worn(a)||SKINS[a[2]]?.[3])return [a]
    const f=.1*max(a[1],b[1])/hypot(b[0]-a[0],b[1]-a[1]),at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t),a[2],mix(a[3]??1,b[3]??1,t)]
    return f>.3?[a]:[a,...worn(rows[i-1])?[at(f)]:[],...worn(b)?[at(1-f)]:[]]
  })
}
// Where two sections are screwed together: a narrow groove in the paint of the front one.
const seam=(z,r,skin,wide=.003)=>[[z-wide/2,r,skin],[z-wide*.4,r-wide/2,skin,.35],[z+wide*.4,r-wide/2,skin,.35],[z+wide/2,r,skin]]
// Half a ball of glass. The seeker head behind it shows as a paler disc in the middle.
const dome=(z,r)=>times(6,i=>[[z+r*sin(i*PI/10),r*cos(i*PI/10),i<3?'glass':'lens']])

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
  8:[[0,.1,.15,.9],[.45,.1,.6,.9],[.18,.86,.42,1],[.18,.43,.42,.57],[.18,0,.42,.14]],
  0:[[0,.1,.15,.9],[.45,.1,.6,.9],[.18,.86,.42,1],[.18,0,.42,.14]],1:[[.22,0,.38,1]],2:[[0,.86,.52,1],[.45,.57,.6,.84],[.08,.43,.52,.57],[0,.16,.15,.43],[0,0,.6,.14]],
  3:[[0,.86,.42,1],[.12,.43,.42,.57],[0,0,.42,.14],[.45,.06,.6,.94]],5:[[0,.86,.6,1],[0,.57,.15,.82],[0,.43,.52,.57],[.45,.16,.6,.43],[0,0,.52,.14]],6:[[0,.1,.15,.9],[.18,.86,.6,1],[.2,.43,.42,.57],[.45,.14,.6,.45],[.18,0,.42,.14]],7:[[0,.86,.6,1],[.45,0,.6,.82]],'-':[[.1,.43,.5,.57]]
}
// Text along both sides of a body of n segments and radius r, upright when the nose points left on the +x
// side. It lies on the flat faces of the body and has the normals of the round one.
function stencil(text,{r,z,size,skin='yellow',n}){
  const step=TAU/n,wide=text.length*.78-.18,faces=[],up=t=>[cos(t),sin(t),0]
  const point=(t,h)=>{const q=((t%step)+step)%step-step/2,d=r*cos(step/2)/cos(q)+.0004;return [d*cos(t),d*sin(t),h,1]}
  for(const [side,way] of [[0,-1],[PI,1]])[...text].forEach((c,i)=>{for(const [x0,y0,x1,y1] of STROKES[c]??[]){
    const [z0,z1]=[x0,x1].map(x=>z+way*(x+i*.78-wide/2)*size).sort((a,b)=>a-b),[t0,t1]=[y0,y1].map(y=>side-way*(y-.5)*size/r).sort((a,b)=>a-b)
    const cuts=[t0];for(let k=floor(t0/step)+1;k*step<t1-1e-4;k++)if(k*step>t0+1e-4)cuts.push(k*step)
    cuts.push(t1)
    cuts.slice(1).forEach((q,k)=>{const p=cuts[k];faces.push({skin,at:[point(p,z0),point(q,z0),point(q,z1),point(p,z1)],normals:[up(p),up(q),up(q),up(p)]})})
  }})
  return faces
}
// A painted stripe with the gaps of its stencil.
const stripe=(paint,under,every)=>k=>k%every?paint:under
// A belt of soft metal that stands proud of a body, with rolled shoulders. The rifling has cut into it.
const belt=(z0,z1,low,high,next)=>[[z0,low,'scored'],[z0+high-low,high,'scored'],[z1-high+low,high,'scored'],[z1,low,next]]

const FORMS={
  dart(){
    const m=new Model('dart',{soot:[.55,0,.7]}),R=.034,n=20
    // The sabot pushes on the steep side of the teeth, which looks to the rear.
    m.add(turn([[.04,0,'gap'],[.03,.02,'gap'],[0,.024,'dark'],[0,.034,'dark'],[.02,.039,'dark'],[.42,.039,'steel'],[.45,R,'tungsten'],
      ...times(27,i=>[[.52+i*.04,R-.0035,'tungsten',.4],[.521+i*.04,R,'tungsten']]),[1.6,R-.0035,'tungsten',.4],[1.601,R,'tungsten'],
      ...seam(1.66,R,'steel',.002),[1.8,.0268,'steel'],[1.95,.0162,'steel'],[2.085,.0055,'steel'],[2.1,0,'steel']],{n}),30)
    m.add(around(4,fin([[.03,.035,.5,.016,.45],[.05,.03,.4,.014],[.112,.004,.13,.009]],{skin:'dark',bevel:.022,tip:.005})),30)
    return m
  },
  // Sits round the rod in its place. The scoop in front catches the air and throws the petal off.
  petal(){
    const m=new Model('petal'),half=PI/3-.015,n=12,from=PI/2-half,to=PI/2+half
    const rows=[[1.15,.044,'alloy',.5],[0,.036,'alloy',.8],[0,.045,'alloy'],[.6,.102,'alloy',.85],[.604,.116,'nylon'],[.655,.118,'alloy'],[.7,.092,'alloy',.75],[.77,.071,'alloy',.6],[.94,.07,'alloy',.7],[1.05,.094,'alloy'],[1.1,.118,'steel'],[1.14,.118,'steel'],[1.15,.109,'alloy'],[1.07,.088,'alloy',.55],[1.08,.054,'alloy',.55],[1.15,.044,'alloy']]
    m.add(turn(rows,{n,from,to}),36)
    for(const a of [from,to]){
      const loop=a===to?rows.slice(1).reverse():rows.slice(1),cut=ShapeUtils.triangulateShape(loop.map(([z,r])=>new Vector2(z,r)),[])
      m.add([{skin:'alloy',at:loop.map(([z,r,,shade])=>[r*cos(a),r*sin(a),z,shade]),cut:a===to?cut:cut.map(t=>t.toReversed())}])
    }
    // Ribs between the two bulkheads, whose ends are inside them.
    for(const a of [-.4,.4]){
      const at=z=>[[.055,-.007,.5],[.09,-.006],[.095,-.002],[.095,.002],[.09,.006],[.055,.007,.5]].map(([u,w,shade])=>[u,w,z,shade]),[p,q]=[at(.67),at(1.07)]
      m.add(turned(times(5,i=>({skin:i===1||i===3?'alloy*':'alloy',at:[p[i],p[i+1],q[i+1],q[i]]})),PI/2+a),30)
    }
    return m
  },
  ap(){
    const m=new Model('ap',{soot:[.16,-.02,.65]}),R=.084,n=36
    m.add(turn([[.05,0,'ember'],[.05,.017,'gap'],[.016,.02,'steel'],[.016,.028,'dark'],[.02,.03,'dark',.7],[.02,.058,'dark',.7],[0,.062,'steel'],[0,.074,'steel'],[.006,.077,'dark'],[.05,R-.001,'dark'],
      ...belt(.12,.152,R-.001,.088,'dark'),...seam(.2,R,'dark'),[.43,R,'steel'],...seam(.5,R,'black'),[.6,.0755,'black'],[.7,.0565,'black'],[.79,.0305,'black'],[.83,.0155,'steel'],[.855,.0075,'steel'],[.86,0,'steel']],{n}))
    m.add(stencil('AP 170',{r:R,z:.318,size:.044,skin:'white',n}))
    return m
  },
  he(){
    const m=new Model('he',{soot:[.24,-.04,.45]}),R=.152,n=36
    m.add(turn([[.032,0,'gap'],[.03,.035,'dark',.4],[.004,.037,'steel'],[.004,.1,'steel',.6],[0,.101,'steel'],[0,.12,'olive*'],[.006,.126,'olive'],
      ...belt(.19,.24,R-.002,.158,'olive'),
      [.8,R,'steel'],[.86,R,stripe('yellow','olive',9)],[.905,.1475,'olive'],[.925,.1445,stripe('yellow','olive',9)],[.97,.137,'olive'],[1.08,.112,'olive'],[1.17,.083,'olive'],[1.22,.062,'olive*'],[1.226,.045,'gap']],{n}))
    // The flats that a spanner sets the fuze with.
    m.add(turn([[1.222,.05,'steel'],[1.226,.053,'steel'],[1.267,.053,'steel'],[1.272,.0455,'steel'],[1.272,.032,'steel']],{n:8}),20)
    m.add(turn([[1.268,.045,'steel'],[1.335,.0355,'brass'],[1.4,.021,'brass*'],[1.406,.017,'dark'],[1.42,.015,'dark'],[1.42,0,'dark']],{n:24}))
    m.add(stencil('HE 320',{r:R,z:.55,size:.078,n}))
    return m
  },
  cannon(){
    const m=new Model('cannon',{soot:[.09,-.03,.3],girth:.066}),R=.0615
    return m.add(turn([[.0125,0,'gap'],[.0125,.016,'gap'],[.0025,.016,'steel'],[0,.05,'steel'],[.003,.053,'steel'],[.053,R,'steel'],...belt(.062,.088,R,.066,'olive'),[.2,R,'yellow'],[.222,R,'olive'],[.26,R,'olive'],
      [.325,.0575,'olive'],[.385,.0465,'olive'],[.43,.034,'dark'],[.47,.0195,'dark'],[.5,.0075,'steel'],[.5,0,'steel']],{n:24}))
  },
  // A fuel drum with its fuse in front. It is as wide as the barrel that throws it, src/armory/items/napalm.js.
  drum(){
    const m=new Model('drum',{girth:.42}),R=.4,W=.42,n=36,hoop=z=>[[z-.022,R,'rust'],[z-.012,W,'rust*'],[z+.012,W,'rust*'],[z+.022,R,'rust']]
    m.add(turn([[.03,0,'dark',.7],[.03,.33,'steel'],[0,.35,'steel'],[0,.38,'steel'],[.03,R,'rust'],...hoop(.2),...hoop(.43),[.52,R,'ivory'],[.57,R,'rust'],[.62,R,'rust'],[.67,.37,'rust'],[.69,.33,'steel'],[.73,.33,'steel'],[.73,.3,'steel'],[.7,.3,'rust'],[.72,.12,'dark'],[.72,.1,'brass'],[.79,.1,'brass'],[.8,.08,'gap'],[.8,0,'gap']],{n}))
    for(const a of [0,PI/2])m.add(turned(stencil('HE',{r:R,z:.315,size:.11,skin:'ivory',n}),a))
    return m
  },
  bomb(){
    const m=new Model('bomb',{soot:[.42,-.05,.7]}),B=.036
    m.add(turn([[.03,0,'copper',.8],[.03,.017,'gap'],[0,.02,'dark'],[0,.033,'dark'],[.01,B,'dark'],[.355,B,'steel'],[.36,.043,'steel'],[.41,.043,'gap']],{n:16}))
    m.add(turn([[.402,.03,'olive',.6],[.402,.05,'olive'],[.5,.093,'olive'],[.565,.1125,'olive'],...times(3,i=>[[.605+i*.021,.12,'dark',.7],[.609+i*.021,.112,'steel',.35]]),
      [.668,.1175,'olive'],[.72,.1125,'ivory'],[.745,.1085,'rust'],[.8,.0965,'rust'],[.855,.0795,'rust'],[.905,.0585,'rust'],[.932,.0445,'rust*'],[.938,.038,'gap'],[.938,.03,'gap']],{n:28}))
    m.add(turn([[.932,.034,'steel',.7],[.956,.033,'alloy*'],[.96,.029,'alloy'],[.985,.02,'dark*'],[1,.013,'dark'],[1,0,'dark']],{n:20}))
    m.add(around(8,fin([[B-.006,.012,.2,.01,.45],[.115,.006,.13,.007]],{skin:'alloy',bevel:.012,tip:.003}),PI/8),30)
    for(const z of [.245,.305])m.add(times(4,i=>stud(B,z,.0085,'gap',{n:16,k:i*4+(z>.3)*2})))
    return m
  },
  missile(){
    const m=new Model('missile',{soot:[.5,-.05,.85],girth:.1}),R=.1,n=28
    m.add(turn([[.13,0,'gap'],[.13,.027,'graphite',.35],[.002,.069,'steel'],[0,.076,'dark'],[.035,.08,'dark',.6],[.035,.093,'slate*'],[.045,R,'slate'],
      ...seam(.48,R,'grey'),[.55,R,'brown'],[.6,R,'grey'],...seam(1.18,R,'grey'),[1.36,R,'yellow'],[1.4,R,'grey'],...seam(1.53,R,'slate'),
      [1.72,R,'slate'],[1.83,.0945,'slate'],[1.94,.0815,'slate'],[2.03,.064,'steel'],[2.037,.063,'steel*'],...dome(2.042,.058)],{n}))
    for(const z of [.495,1.545])m.add(times(7,i=>stud(R,z,.005,'steel',{n,k:i*4})))
    m.add(around(4,fin([[.09,.1,.46,.02,.45],[.115,.1,.44,.016],[.25,.05,.2,.009]],{skin:'grey',bevel:.022,tip:.005})),30)
    m.add(around(4,fin([[.085,1.61,1.75,.014,.45],[.19,1.595,1.66,.007]],{skin:'grey',bevel:.016,tip:0})),30)
    m.add(around(2,rail(R,.52,1.5,.034,.014,'grey'),PI/4),40)
    m.add(stencil('K-207',{r:R,z:.95,size:.06,skin:'black',n}))
    return m
  },
  rocket(){
    const m=new Model('rocket',{soot:[.42,-.05,.85],girth:.12}),R=.1,W=.122,n=28
    m.add(turn([[.05,0,'dark',.5],[.05,.09,'dark',.6],[.036,R-.003,'dark'],...seam(.3,R,'olive'),[.42,R,'olive'],[1.1,R,'brown'],[1.16,R,'olive'],...times(2,i=>[[1.585+i*.03,R,'olive',.5],[1.593+i*.03,R-.006,'olive',.35]]),[1.63,R,'olive',.7],
      [1.685,.118,'mustard*'],[1.7,W,'mustard'],[1.95,W,'mustard'],[2.04,.1135,'mustard'],[2.12,.0945,'mustard'],[2.19,.068,'mustard'],[2.24,.0445,'mustard*'],[2.246,.037,'dark'],[2.29,.0225,'dark*'],[2.3,.014,'dark'],[2.3,0,'dark']],{n}))
    m.add(times(4,i=>turned(turn([[.06,0,'gap'],[.06,.012,'graphite',.4],[0,.027,'steel'],[0,.032,'dark'],[.06,.025,'dark']],{n:12}),0,.05*cos(i*PI/2+PI/4),.05*sin(i*PI/2+PI/4))),60)
    m.add(stencil('HE',{r:W,z:1.82,size:.08,skin:'black',n}))
    const c=.16,bend=u=>{const a=(u-R)/c-.62;return [R-.004+c*(sin(a)+sin(.62)),c*(cos(.62)-cos(a)),a]}
    m.add(around(4,fin([0,1,2,3].map(i=>[R+i*.0661,.06+i*.004,.29-i*.022,.009,i?1:.5]),{skin:'dark',bevel:.01,tip:0,bend})),40)
    m.add(around(4,rail(R,.055,.29,.026,.011,'steel')),40)
    return m
  },
  micro(){
    const m=new Model('micro',{soot:[.22,-.03,.85],girth:.043}),R=.043,n=28
    m.add(turn([[.07,0,'gap'],[.07,.012,'graphite',.4],[.001,.03,'steel'],[0,.036,'dark'],[.012,.036,'slate*'],[.018,R,'slate'],...seam(.173,R,'grey',.002),[.25,R,'brown'],[.275,R,'grey'],[.5,R,'yellow'],[.52,R,'grey'],...seam(.6,R,'pink',.002),
      [.645,R,'pink'],[.685,.0405,'pink'],[.72,.0352,'pink'],[.748,.0285,'steel'],[.752,.028,'steel*'],...dome(.755,.025)],{n}))
    m.add(times(7,i=>stud(R,.61,.0026,'steel',{n,k:i*4,high:.0004})))
    m.add(around(4,[...fin([[.036,.02,.14,.009,.45],[.05,.02,.135,.007],[.112,.002,.06,.004]],{skin:'dark',bevel:.01,tip:.002}),...rail(R,.03,.15,.017,.006,'steel')]),30)
    m.add(around(4,fin([[.036,.3,.585,.007,.5],[.058,.31,.5,.004]],{skin:'grey',bevel:.012,tip:.001}),PI/4),30)
    return m
  },
  // The rocket that shows in the bazooka (src/arsenal/siege.js): the same fat red nose, with a motor behind it and its fins out.
  siege(){
    const m=new Model('siege',{soot:[.8,-.1,.85],girth:.32}),n=40,R=.3,W=.32
    m.add(turn([[.16,0,'gap'],[.16,.05,'graphite',.4],[.1,.06,'graphite',.7],[.02,.15,'steel'],[0,.16,'steel'],[0,.175,'dark'],[.14,.1,'dark',.5],[.14,.25,'olive'],[.2,.27,'olive'],
      ...seam(.72,.27,'olive',.008),[1.12,.27,'olive'],[1.24,R,'olive*'],[1.3,R,'olive'],[1.42,W+.006,'steel*'],[1.475,W+.006,'steel'],[1.48,W,'oxide'],
      [1.6,W,'oxide'],[1.72,.31,'oxide'],[1.84,.28,'oxide'],[1.87,.2705,'yellow'],[1.93,.2475,'oxide'],[1.97,.225,'oxide'],[2.09,.15,'oxide'],[2.18,.092,'steel*'],[2.22,.078,'steel'],[2.235,.05,'dark'],[2.268,.044,'steel*'],[2.28,.03,'steel'],[2.28,0,'steel']],{n}))
    m.add(times(6,i=>turned(turn([[.14,0,'gap'],[.14,.026,'graphite',.4],[.1,.028,'graphite',.7],[.045,.05,'steel'],[.04,.054,'steel'],[.04,.06,i%2?'dark':'steel'],[.142,.045,'dark']],{n:10}),0,.2*cos(i*PI/3),.2*sin(i*PI/3))))
    m.add(around(4,[...fin([[.255,.18,.72,.04,.45],[.34,.175,.68,.032,.9],[.55,.12,.42,.022],[.565,.15,.4,.018]],{skin:'steel',bevel:.024,tip:.008}),...rail(.27,.2,.68,.09,.014,'dark')],PI/4),30)
    m.add(times(10,i=>stud(.27,.8,.013,'dark',{n,k:i*4+1})))
    return m
  },
  // The shell that shows in the drum of the grenade launcher (src/armory/items/grenades/model.js). Its fuse burns in the base.
  grenade(){
    const m=new Model('grenade',{soot:[.2,-.03,.55],girth:.21}),R=.21,n=36
    m.add(turn([[.05,0,'ember'],[.05,.045,'gap'],[.012,.055,'steel'],[0,.07,'steel'],[0,.17,'dark'],[.03,R-.008,'olive*'],[.045,R,'olive'],
      ...belt(.1,.15,R-.002,.217,'olive'),...seam(.3,R,'olive',.006),[.44,R,stripe('yellow','olive',9)],[.445,.214,'copper'],[.487,.214,'copper'],
      [.49,R,'gold*'],[.515,R,'gold'],[.59,.193,'gold'],[.652,.162,'gold'],[.7,.115,'gold'],[.71,.06,'steel*'],[.748,.044,'steel'],[.76,.03,'steel'],[.76,0,'steel']],{n}))
    m.add(stencil('HE',{r:R,z:.22,size:.09,n}))
    return m
  },
  // The brittle disc that shuts a tube, as the rocket leaves it: one piece has broken out along the scores.
  cap(){
    const m=new Model('cap'),n=36,R=.18,thick=.007,TORN=[1,.64,.55,.6,.5,.57,.52,.61,.56,1]
    const face=[[0,.045],[.1,.042],[.11,.032],[.163,.026],[R,.007],[1,.007]],reach=k=>R*(TORN[k%n-9]??1)
    const height=r=>{const i=face.findIndex(p=>p[0]>r)-1,[a,b]=[face[i],face[i+1]];return mix(a[1],b[1],(r-a[0])/(b[0]-a[0]))}
    const at=(r,k,low,shade)=>{const q=min(r,reach(k)),a=k*TAU/n;return [q*cos(a),q*sin(a),height(q)-low,shade]}
    const quad=(skin,...p)=>({skin,at:p.filter((v,i)=>v.some((c,j)=>c!==p[(i+3)%4][j]))}),broken=k=>reach(k)<R||reach(k+1)<R
    m.add(times(n,k=>[...face.slice(1,5).flatMap(([b],i)=>{
      const a=face[i][0]
      return [quad('plastic',at(a,k,0),at(b,k,0),at(b,k+1,0),at(a,k+1,0)),quad('plastic',at(a,k+1,thick,.7),at(b,k+1,thick,.7),at(b,k,thick,.7),at(a,k,thick,.7))]
    }),quad(broken(k)?'grey':'plastic',at(R,k,thick),at(R,k+1,thick),at(R,k+1,0),at(R,k,0))]).filter(f=>f.at.length>2),30)
    // The two scores that are still whole.
    const line=(r,w)=>[r,w*.0016,height(r)+.0004]
    return m.add(times(2,i=>turned([[.02,.1],[.1,.11],[.11,.163],[.163,.176]].map(([a,b])=>({skin:'gap',at:[line(a,-1),line(b,-1),line(b,1),line(a,1)]})),-i*PI/2)))
  }
}

export function forge(name){
  if(!FORMS[name])throw Error('No model for a '+name)
  return FORMS[name]().geometry
}

// One material for all. Metalness and roughness come from the vertices, on plain and instanced meshes.
// The rest is drawn from the place on the body: mottled paint and its chips, tool marks, and the grooves
// of the rifling. All of it fades out before it gets smaller than a pixel.
export function material(){
  const m=new MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1})
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 finish;\nvarying vec4 vFinish;\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;vSpot=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vFinish;varying vec3 vSpot;
const vec4 BARE=vec4(${BARE.map(v=>v.toFixed(4))}),SOOT=vec4(${SOOT.map(v=>v.toFixed(4))});
float speck(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float grain(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);
  return mix(mix(mix(speck(i),speck(i+e.yxx),f.x),mix(speck(i+e.xyx),speck(i+e.yyx),f.x),f.y),
    mix(mix(speck(i+e.xxy),speck(i+e.yxy),f.x),mix(speck(i+e.xyy),speck(i+e.yyy),f.x),f.y),f.z);
}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
  float wide=length(fwidth(vSpot)),bare=step(.98,vFinish.x),rough=vFinish.y,coat=0.,dust=0.,cut=0.;
  vec3 up=cross(dFdx(vSpot),dFdy(vSpot));
  if(wide<.03){
    float fine=1.-smoothstep(.002,.006,wide);
    coat=(grain(vSpot*vec3(22.,22.,5.))-.5)*(1.-smoothstep(.01,.03,wide));dust=(grain(vSpot*260.)-.5)*fine;
    if(bare>.5){
      // Marks run round the axis on a side and in circles on an end. Sheet that stands off the axis has fainter ones.
      bool end=up.z*up.z>.56*dot(up,up);float out2=dot(up.xy,vSpot.xy),along=end?length(vSpot.xy):vSpot.z;
      cut=((grain(vec3(0.,0.,along*420.))-.5)*.5*(1.-smoothstep(.001,.003,wide))+(grain(vec3(0.,7.,along*1100.))-.5)*(1.-smoothstep(.0005,.0015,wide)))*(end||out2*out2>.5*dot(up.xy,up.xy)*dot(vSpot.xy,vSpot.xy)?1.:.5);
      if(vFinish.w>0.){
        float r=length(vSpot.xy),soft=.08+wide*vFinish.w*.2/r,groove=abs(fract(vFinish.w*(atan(vSpot.y,vSpot.x)+.16*vSpot.z/r)/6.283185)-.5)*2.;
        groove=smoothstep(.6-soft,.6+soft,groove)*(1.-smoothstep(.4,1.,soft));
        cut*=.3;diffuseColor.rgb*=1.-.25*groove;
      }
    }else if(vFinish.x>.01){
      vec3 q=vSpot*vFinish.w;
      float chip=vFinish.x+(grain(q*95.)*.6+grain(q*290.)*.4-.5)*1.5+coat*.7,soft=.06+wide*60.;
      vec4 metal=mix(BARE,SOOT,vFinish.z);bare=smoothstep(.5-soft,.5+soft,chip)*fine;
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.35*fine*smoothstep(.3,.5,chip)),metal.rgb,bare);rough=mix(rough,metal.a,bare);
    }
  }
  diffuseColor.rgb*=1.+mix(coat*.3+dust*.1,coat*.2+cut*.08,bare);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(rough+mix(coat*.2+dust*.1,coat*.2+cut*.15,bare),.05,1.);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=bare;')
  }
  return m
}
