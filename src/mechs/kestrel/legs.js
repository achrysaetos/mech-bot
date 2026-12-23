import {Matrix3, Matrix4, Quaternion, Vector3} from 'three'
import {MeshData, smoothShade, tubeAlong} from '../../../geometry-quality-kit/procedural-mesh.js'
import {O, PI, mix, shape} from '../../mech/forge.js'
import {handle, eye, shackle, hinge, latch, hatch, boltline, weld, cable, placard, hazard, stencil} from './trim.js'

const V=p=>new Vector3(...p)
const crude=f=>f.lite&&f.level.bevel>1
// The shortest step that goes d along each normal n of the list [[n,d],...].
function step(list){
  const m=new Matrix3().set(1e-4,0,0,0,1e-4,0,0,0,1e-4),r=new Vector3()
  for(const [n,d] of list){
    r.addScaledVector(n,d)
    const a=n.toArray();for(let i=0;i<9;i++)m.elements[i]+=a[i%3]*a[i/3|0]
  }
  return r.applyMatrix3(m.invert())
}
// The corners and cells of a net of points, with the corners at the four ends cut off.
function net(rows,cut=[]){
  const n=rows[0].length,m=rows.length,P=rows.flat(),id=(i,j)=>i*n+j,faces=[]
  for(let i=0;i<m-1;i++)for(let j=0;j<n-1;j++)faces.push([id(i,j),id(i,j+1),id(i+1,j+1),id(i+1,j)])
  ;[id(0,0),id(0,n-1),id(m-1,n-1),id(m-1,0)].forEach((v,k)=>{
    if(!cut[k])return
    const face=faces.find(q=>q.includes(v)),at=face.indexOf(v)
    const near=[3,1].map(d=>{const to=P[face[(at+d)%4]].clone().sub(P[v]);return P[v].clone().add(to.setLength(cut[k]))})
    P[v]=near[0];P.push(near[1]);face.splice(at,1,v,P.length-1)
  })
  const normals=faces.map(q=>q.reduce((s,a,i)=>s.add(P[a].clone().cross(P[q[(i+1)%q.length]])),new Vector3()).normalize())
  const around=P.map((_,v)=>faces.flatMap((q,k)=>q.includes(v)?[normals[k]]:[]))
  return {P,faces,normals,around,deep:around.map(list=>step(list.map(n=>[n,1])))}
}
// A folded armour plate. `rows` holds the corners of its outer face, bottom to top and in each row
// left to right as seen from outside. The steel goes t inwards. c is the chamfer round the rim, e half
// the width of the bend at a fold, and cut takes off the corners: [bottom left, bottom right, top
// right, top left].
function fold(f,mat,rows,{t=.1,c=.036,e=.013,cut=[]}={}){
  if(f.hidden)return rows
  if(crude(f)){c=0;cut=[]}
  const G=rows.map(r=>r.map(V)),n=G[0].length,m=G.length
  const bent=(a,p,b)=>p.clone().sub(a).normalize().dot(b.clone().sub(p).normalize())<.985
  // A line where the plate bends is drawn as two lines close together.
  const lines=(n,folds)=>Array.from({length:n},(_,k)=>k&&k<n-1&&!f.lite&&folds(k)?[[k,-1],[k,1]]:[[k,0]]).flat()
  const across=lines(n,j=>G.some(r=>bent(r[j-1],r[j],r[j+1]))),along=lines(m,i=>G[0].some((_,j)=>bent(G[i-1][j],G[i][j],G[i+1][j])))
  const near=(p,q)=>q.clone().sub(p).setLength(e)
  const skin=net(along.map(([i,di])=>across.map(([j,dj])=>{
    const p=G[i][j].clone()
    if(dj)p.add(near(G[i][j],G[i][j+dj]))
    if(di)p.add(near(G[i][j],G[i+di][j]))
    return p
  })),cut),back=net(G,cut),{P,faces,normals,around,deep}=skin
  const corners=along.length*across.length
  const under=v=>v<corners?along[v/across.length|0][0]*n+across[v%across.length][0]:v-corners+m*n
  const next=new Map(),edges=new Set(faces.flatMap(q=>q.map((a,i)=>a+'>'+q[(i+1)%q.length])))
  faces.forEach((q,k)=>q.forEach((a,i)=>{
    const b=q[(i+1)%q.length]
    if(!edges.has(b+'>'+a))next.set(a,[b,normals[k].clone().cross(P[b].clone().sub(P[a])).normalize()])
  }))
  const rim=[0];while(next.get(rim.at(-1))[0]!==0)rim.push(next.get(rim.at(-1))[0])
  const verts=P.map(p=>p.clone()),put=(p,o,d)=>verts.push(p.clone().addScaledVector(o,-d))-1
  const inner=back.P.map((p,v)=>put(p,back.deep[v],t)),edge=c&&new Map(rim.map(v=>[v,put(P[v],deep[v],c*.8)]))
  if(c)rim.forEach((v,k)=>verts[v].add(step([[next.get(rim.at(k-1))[1],c],[next.get(v)[1],c],...around[v].map(n=>[n,0])])))
  const out=[...faces,...back.faces.map(q=>q.map(v=>inner[v]).reverse())]
  rim.forEach((a,k)=>{
    const b=rim[(k+1)%rim.length],[i,j]=[inner[under(a)],inner[under(b)]],[p,q]=c?[edge.get(a),edge.get(b)]:[a,b]
    if(c)out.push([b,a,p,q])
    out.push(i===j?[q,p,i]:[q,p,i,j])
  })
  const mesh=smoothShade(MeshData.from(verts.map(v=>v.toArray()),out),8)
  mesh.shading.edge=.036
  f.add(mat,mesh,'plate')
  return rows
}
// A frame on one cell of such a plate, u across and v up. z points out and y runs up the plate.
function on(f,rows,i,j,u=.5,v=.5,out=0){
  const [a,b,c,d]=[rows[i][j],rows[i][j+1],rows[i+1][j],rows[i+1][j+1]]
  const p=V(mix(mix(a,b,u),mix(c,d,u),v)),up=V(mix(c,d,u)).sub(V(mix(a,b,u))),z=V(mix(b,d,v)).sub(V(mix(a,c,v))).cross(up).normalize()
  const y=up.addScaledVector(z,-up.dot(z)).normalize(),x=y.clone().cross(z)
  return f.at(p.addScaledVector(z,out).toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)))
}
// A small hex head on dark steel, without the seat that a bolt on a plate has.
const nut=(f,x,y,z,r)=>f.lite||f.disk('nickel',[x,y,z+r*.25],'z',r,r*.7,r*.1,6,'fastener')
// The end of a pin that carries a joint: collar, pin head, and a keeper plate in a slot that stops it
// from turning. Faces +z. The pins on the inner side go in from outside and need no nuts.
function pin(f,p,r,nuts=6){
  const g=f.at(p)
  g.disk('frame',[0,0,.015],'z',r*1.34,.07,.014)
  if(!f.lite)g.disk('bronze',[0,0,.04],'z',r*1.08,.05,.008)
  g.disk('nickel',[0,0,.055],'z',r,.07,.014)
  if(f.lite)return
  for(let i=0;i<nuts;i++){const a=(i+.5)*2*PI/nuts;nut(g,r*1.21*Math.cos(a),r*1.21*Math.sin(a),.05,r*.075)}
  g.pad('frame',[0,r*.62,.095],r*1.5,r*.4,.035,r*.09,.005)
  for(const x of [-.5,.5])nut(g,x*r,r*.62,.112,r*.095)
  g.disk('gap',[0,-r*.3,.092],'z',r*.17,.008,.002,12)
  g.disk('bronze',[0,-r*.3,.1],'z',r*.07,.03,.004,8)
}
// The two heel dampers of a leg work as one pair. The sleeves with their springs hang from the shin, the
// rods stand on the foot. p and q are the middles of the two ends, u and v half the way from ram to ram.
const pair=(p,q,u,v,draw)=>{for(const s of [-1,1]){const by=(a,b)=>a.map((n,i)=>n+s*b[i]);draw(by(p,u),by(q,v))}}
const pivot=(f,e,r)=>{
  f.disk('frame',e,'x',r*.95,r*1.5,.012);f.disk('nickel',e,'x',r*.5,r*2.1,.008)
  if(!f.lite)f.disk('dark',e,'x',r*.24,r*2.2,.004,6)
}
export function sleeves(f,q,u,v,r=.1){
  pair(O,q,u,v,(p,q)=>{
    const s=k=>mix(p,q,k)
    pivot(f,p,r)
    if(crude(f))return void f.link('mid',s(.03),s(.56),r)
    f.link('graphite',s(.02),s(.6),r*.7)
    for(const k of [.06,.55])f.link('frame',s(k-.014),s(k+.014),r*1.12)
    f.link('nickel',s(.585),s(.61),r*.84)
    if(f.lite)return void f.link('mid',s(.09),s(.52),r*.92)
    const n=9,long=V(q).sub(V(p)),turns=Array.from({length:n*10+1},(_,i)=>{const a=i*PI/5;return [r*.88*Math.cos(a),r*.88*Math.sin(a),(i/(n*10)-.5)*long.length()*.47]})
    f.at(s(.305),new Quaternion().setFromUnitVectors(V([0,0,1]),long.normalize()))
      .add('mid',smoothShade(tubeAlong(turns,Array.from({length:6},(_,i)=>[r*.15*Math.cos(i*PI/3),r*.15*Math.sin(i*PI/3)]),{up:[0,0,1]}),50),'spring')
  })
}
export function rods(f,p,u,v,r=.1){
  pair(p,O,u,v,(p,q)=>{
    const s=k=>mix(p,q,k)
    f.link('chrome',s(.25),s(.95),r*.46)
    f.link('frame',s(.9),s(1),r*.8)
    pivot(f,q,r)
  })
}
// The weld between two sheets of a plate, from edge to edge.
const seam=(f,[a,...row])=>{const z=row.pop();weld(f,[mix(a,row[0],.12),...row,mix(z,row.at(-1),.12)],.009,'mid')}
// Rubber on a bolted steel tray.
function bumper(f,w,h,n){
  f.pad('frame',[0,0,.008],w,h,.05,.05,.008)
  const pitch=(h-.05)/n
  for(let i=0;i<n;i++)f.pad('rubber',[0,(i-(n-1)/2)*pitch,.06],w-.15,pitch-.022,.09,.022,.014)
  for(const x of [-1,1])for(const y of [-1,1])nut(f,x*(w/2-.036),y*(h/2-.07),.033,.02)
}
// Louvres behind a thick armoured frame. Faces +z.
function vent(f,w,h,n){
  const o=shape(w,h,.07),pitch=(h-.2)/n
  f.plate('gap','z',shape(w-.05,h-.05,.05),-.09,.004,.006)
  f.border('armor',o,-.03,.09,.075,.012)
  for(let i=0;i<n;i++)f.at([0,(i-(n-1)/2)*pitch,.035],[-.62,0,0]).pad('mid',O,w-.13,pitch*.86,.028,.012,.006)
  for(const x of [-1,1])for(const y of [-1,0,1])f.bolt(x*(w/2-.037),y*(h/2-.09),.09,.017)
}
// One tread: a pad with cleats of height h, from z0 to z1 and as wide as w at each end.
function tread(f,z0,z1,[a,b],n){
  const h=.105,wide=z=>a+(b-a)*(z-z0)/(z1-z0)
  if(crude(f))return void f.hull('rubber','z',[[z0,0,.1,a,.2,.03],[z1,0,.1,b,.2,.03]],0)
  f.hull('rubber','z',[[z0,0,.155,a,.11,.03],[z1,0,.155,b,.11,.03]],.012)
  const pitch=(z1-z0)/n
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    const z=z0+(i+.5)*pitch,l=pitch*.36,x=wide(z)/2
    f.plate('rubber','x',[[z-l,h],[z-l*.62,0],[z+l*.62,0],[z+l,h]],s>0?.06:-x,s>0?x:-.06,.012)
  }
}

// The inner foot without the fixed heel dampers of the shared body.
export function ankle(f){
  f.disk('dark',[0,.695,.067],'x',.419,1.015,.035)
  f.disk('bronze',[0,.755,.053],'x',.298,1.16,.022)
}
export function foot(f){
  f.bone.disk('dark',[0,.695,.067],'x',.419,1.015,.035)
  f.bone.disk('bronze',[0,.755,.053],'x',.298,1.16,.022)
  tread(f,1.5,2.095,[1.01,.86],3)
  tread(f,.44,1.44,[.86,1.02],4)
  tread(f,-1.06,-.22,[.98,1.09],4)
  // Chassis: heel block, a beam forward under the ankle, and the two toe segments on one hinge.
  f.hull('frame','z',[[-1.04,0,.31,.8,.26,.07],[-.84,0,.4,1.07,.44,.11],[-.22,0,.39,1.07,.46,.12],[.3,0,.34,1.07,.34,.09],[1.42,0,.33,.98,.25,.07]],.02)
  f.hull('frame','z',[[1.515,0,.31,.96,.26,.07],[2.08,0,.23,.84,.14,.04]],.016)
  f.disk('nickel',[0,.34,1.465],'x',.055,1.06,.01)
  if(!crude(f))for(const x of [-.36,0,.36])f.disk('frame',[x,.34,1.465],'x',.095,.2,.012,18)
  const toe=fold(f,'mid',[
    [[-.43,.13,2.12],[-.35,.13,2.15],[.35,.13,2.15],[.43,.13,2.12]],
    [[-.45,.23,2.07],[-.36,.33,2.12],[.36,.33,2.12],[.45,.23,2.07]],
    [[-.535,.27,1.5],[-.43,.535,1.5],[.43,.535,1.5],[.535,.27,1.5]]
  ],{t:.08,c:.032})
  fold(f,'mid',[
    [[-.55,.27,1.43],[-.445,.55,1.43],[.445,.55,1.43],[.55,.27,1.43]],
    [[-.55,.28,1.04],[-.44,.66,1.04],[.44,.66,1.04],[.55,.28,1.04]],
    [[-.5,.3,.62],[-.4,.66,.62],[.4,.66,.62],[.5,.3,.62]]
  ],{t:.08,c:.032})
  // Wear plate that takes the kicks. It is bolted on, to be changed.
  f.plate('nickel','x',[[2.04,.045],[2.175,.045],[2.19,.09],[2.165,.23],[2.1,.235]],-.42,.42,.012)
  boltline(f.at([0,.15,2.183],[-.17,0,0]),[-.35,0,0],[.35,0,0],5,.02)
  hazard(on(f,toe,0,1,.5,.76,.002),O,.66,.075)
  if(!crude(f))for(const x of [.17,.83])shackle(on(f,toe,1,1,x,.17),O,.21)
  // Bridge over the instep, low enough for the shin to lean across it.
  const bridge=fold(f,'light',[
    [[-.515,.48,1.17],[-.4,.56,1.2],[.4,.56,1.2],[.515,.48,1.17]],
    [[-.515,.57,1.08],[-.39,.74,1.1],[.39,.74,1.1],[.515,.57,1.08]],
    [[-.515,.73,.6],[-.38,.87,.6],[.38,.87,.6],[.515,.73,.6]],
    [[-.515,.75,.47],[-.38,.89,.46],[.38,.89,.46],[.515,.75,.47]]
  ],{t:.09,c:.034})
  // Grip strips: from here a foot reaches the first rung.
  for(let i=0;i<4;i++)on(f,bridge,1,1,.62,.2+i*.2).pad('rubber',[0,0,.004],.44,.05,.03,.012,.006)
  // Heel spur: it digs in when the guns fire.
  f.plate('frame','x',[[-.9,.25],[-.93,.64],[-1.05,.67],[-1.16,.5],[-1.19,.2],[-1.16,.05],[-1.05,.05],[-.98,.2]],-.085,.085,.02)
  f.plate('nickel','x',[[-1.2,.22],[-1.205,.1],[-1.165,.03],[-1.03,.03],[-1.05,.22]],-.105,.105,.012)
  for(const s of [-1,1]){
    const a=f.flip(s)
    a.bone.ram([.328,.637,-.771],[.357,1.337,-.428],.064)
    a.bone.disk('frame',[.339,1.339,-.425],'x',.143,.328,.015)
    a.bone.face([.497,1.339,-.425],'x').hub(O,.116,'mid',3)
    a.plate('frame','x',[[-.9,.36],[-.82,.74],[-.52,.92],[-.25,1.09],[.13,1.11],[.35,.97],[.6,.75],[1.02,.53],[1.02,.36],[.3,.3]],.525,.61,.02)
    pin(a.face([.62,.755,.053],'x'),O,.2,s>0?6:0)
    // Heel guard round the corner, bolted to the fork. The damper works behind it.
    fold(a,'armor',[
      [[.68,.26,-.38],[.67,.26,-.86],[.44,.28,-1.09]],
      [[.7,.72,-.34],[.69,.74,-.86],[.45,.76,-1.1]],
      [[.685,1.03,-.42],[.675,1.07,-.7],[.47,1.05,-.92]]
    ],{t:.1,c:.036,cut:[.08,0,.05,.08]})
    for(const z of [-.48,-.74])a.face([.688,.4,z],'x').bolt(0,0,0,.034)
    fold(a,'mid',[
      [[.6,.32,1.19],[.69,.32,.74],[.69,.32,.35]],
      [[.59,.47,1.19],[.685,.72,.74],[.68,.92,.37]]
    ],{t:.08,c:.03})
    fold(a,'mid',[
      [[.4,.19,-1.05],[.12,.19,-1.08]],
      [[.41,.44,-1.09],[.12,.44,-1.13]],
      [[.37,.7,-.97],[.12,.7,-1]]
    ],{t:.09,c:.034})
    // Feet of the two heel dampers.
    a.pad('frame',[.33,.66,-.77],.2,.14,.22,.03,.01)
    a.disk('nickel',[.33,.69,-.75],'x',.045,.26,.008,12)
  }
}
export function shin(f,side=1){
  f.bone.disk('dark',[0,.132,0],'x',.377,1.029,.025)
  f.bone.hull('frame','y',[[.08,0,.013,.791,.797,.224],[.529,0,.017,1.052,1.233,.276],[1.47,0,.07,.785,.894,.176],[2.012,0,.04,.814,.876,.213],[2.084,0,.096,.574,.636,.176]],.024)
  for(let s of [-1,1]){
    const a=f.flip(s)
    a.bone.ram([.377,.263,-.49],[.406,1.902,-.56],.077)
    a.bone.hose('rubber',[[.243,.579,-.623],[.352,1.09,-.791],[.328,1.785,-.689],[.359,2.003,-.277]],.062)
  }
  // The frame of the shin is stretched along y. This one is in true metres, with the knee at 2.82.
  const g=f.at(O,O,[1,1/1.237,1])
  for(const [y,w,z,front] of [[1.24,.535,.34,.7],[1.74,.48,.3,.6],[2.24,.46,.26,.52]])g.plate('frame','y',[[-w,-.5],[-w,z],[-.24,front],[.24,front],[w,z],[w,-.5]],y-.035,y+.035,.01)
  // Greave: a blade with a hard centre edge over a cuff that is cut away for the instep.
  const wing=r=>[...r.slice(1).map(([x,y,z])=>[-x,y,z]).reverse(),...r]
  const cuff=fold(g,'armor',[
    wing([[0,.6,.9],[.35,.5,.8],[.6,.42,.36],[.6,.52,-.43]]),
    wing([[0,.74,.945],[.34,.7,.83],[.625,.66,.37],[.625,.7,-.47]]),
    wing([[0,.94,.935],[.31,.995,.81],[.62,1.085,.37],[.62,1.06,-.45]])
  ],{t:.11,c:.035,cut:[.08,.08,.08,.08]})
  const blade=fold(g,'light',[
    wing([[0,.985,.93],[.3,1.04,.8],[.585,1.13,.4]]),
    wing([[0,1.8,.79],[.25,1.8,.68],[.47,1.85,.33]]),
    wing([[0,2.46,.7],[.24,2.44,.6],[.47,2.36,.28]])
  ],{t:.1,c:.032,cut:[0,0,.1,.1]})
  seam(g,blade[1])
  for(const j of [1,2])for(const [i,v] of [[0,.24],[1,.66]])on(g,blade,i,j,j>1?.72:.28,v).bolt(0,0,0,.034)
  // Kick bar over the edge. It takes the scars and is changed with four bolts.
  const bar=fold(g,'mid',[
    wing([[0,1.09,.955],[.13,1.115,.9]]),
    wing([[0,1.8,.832],[.13,1.8,.775]]),
    wing([[0,2.2,.79],[.13,2.2,.735]])
  ],{t:.09,c:.022,cut:[.05,.05,.05,.05]})
  for(const j of [0,1])for(const [i,v] of [[0,.13],[1,.7]])on(g,bar,i,j,.5,v).bolt(0,0,0,.023)
  // Outer side: the ladder strip, then a door to the rams.
  const strip=[[[.615,1.13,.355],[.615,1.13,-.1]],[[.565,1.85,.285],[.565,1.85,-.1]],[[.54,2.34,.235],[.54,2.34,-.1]]]
  fold(g,'armor',strip,{t:.08,c:.028,cut:[0,0,0,.08]})
  const rung=(rows,i,j,u,v)=>handle(on(g,rows,i,j,u,v),O,.36,{out:.1,r:.02})
  rung(cuff,0,5,.25,.7);rung(cuff,1,5,.25,.64);rung(strip,0,0,.5,.17);rung(strip,0,0,.5,.61);rung(strip,1,0,.5,.08);rung(strip,1,0,.5,.72)
  stencil(on(g,cuff,1,5,.755,.47,.001).flip(side),O,.21,'40')
  const door=[[[.615,1.13,-.145],[.6,1.13,-.6]],[[.565,1.85,-.145],[.55,1.85,-.6]],[[.545,2.2,-.145],[.53,2.2,-.5]]]
  fold(g,'mid',door,{t:.075,c:.024,cut:[0,.12,.16,0]})
  if(!f.lite)for(const v of [.22,.86])hinge(on(g,door,0,0,.02,v).at(O,[0,0,PI/2]),O,.22)
  if(!f.lite)for(const u of [.3,.66])latch(on(g,door,0,0,u,.02).at(O,[0,0,PI]),O,.9)
  handle(on(g,door,0,0,.6,.62),O,.26,{out:.075})
  placard(on(g,door,1,0,.5,.3),O,.2,.12)
  // Inner side: open, with the supply lines for the knee in clips.
  fold(g.flip(-1),'armor',strip,{t:.08,c:.028,cut:[0,0,0,.08]})
  if(!crude(f))for(const [z,r] of [[-.2,.036],[-.31,.036]])cable(g,[[-.5,.96,z],[-.565,1.24,z],[-.51,1.74,z],[-.47,2.22,z],[-.33,2.34,z*.8]],r)
  // Calf: heat exchanger behind an armoured vent, between two recoil dampers.
  g.hull('dark','y',[[.8,0,-.66,.4,.34,.06],[1.02,0,-.72,.46,.46,.08],[1.8,0,-.68,.46,.46,.08],[2.2,0,-.56,.36,.34,.06]],.018)
  vent(g.face([0,1.44,-.94],'z',-1).at(O,[.05,0,0]),.5,.8,5)
  const guard=fold(g,'armor',[
    [[.42,.46,-.74],[.32,.46,-1.1],[-.32,.46,-1.1],[-.42,.46,-.74]],
    [[.51,.82,-.72],[.42,.84,-1.13],[-.42,.84,-1.13],[-.51,.82,-.72]],
    [[.51,1.04,-.7],[.42,1.02,-1.1],[-.42,1.02,-1.1],[-.51,1.04,-.7]]
  ],{t:.1,c:.032})
  // Fingers off: the heel dampers run up behind this plate.
  hazard(on(g,guard,0,1,.5,.2,.002),O,.5,.075)
  for(const u of [.1,.9])on(g,guard,0,1,u,.8).bolt(0,0,0,.034)
  g.pad('frame',[0,2.12,-.76],.6,.13,.22,.03,.012)
  for(const s of [-1,1]){
    const a=g.flip(s)
    a.disk('frame',[.09,2.207,-.57],'y',.07,.024,.004,14);a.disk('nickel',[.09,2.24,-.57],'y',.045,.05,.006,6)
    cable(a,[[.09,2.22,-.57],[.1,2.34,-.55],[.14,2.36,-.44],[.16,2.3,-.28]],.036)
  }
}
export function knee(f){
  f.bone.disk('dark',O,'x',.499,1.085,.028)
  for(let s of [-1,1]){
    const a=f.flip(s)
    a.bone.disk('bronze',[.428,0,0],'x',.513,.168,.02)
    a.bone.hull('frame','y',[[-.552,.411,.162,.305,.894,.127],[-.055,.502,-.05,.371,1.331,.152],[.292,.479,-.16,.309,1.108,.123],[.415,.401,-.18,.239,.756,.091]],.019)
    a.bone.ram([.324,-.796,-.227],[.318,.24,-.626],.071)
    a.bone.disk('mid',[.396,.23,-.601],'x',.12,.267,.011)
    a.bone.face([.528,.23,-.601],'x').bolt(0,0,0,.036)
  }
  f.hull('frame','y',[[-.52,0,.5,.5,.3,.08],[-.3,0,.48,.8,.6,.14],[.06,0,.62,.8,.86,.2],[.42,0,.9,.58,.6,.14],[.52,0,1,.44,.46,.1]],.02)
  // The cap is one forging. The mech kneels on the two rubber pads.
  const cap=fold(f,'mid',[
    [[-.44,-.66,.3],[-.28,-.66,.6],[.28,-.66,.6],[.44,-.66,.3]],
    [[-.52,-.32,.5],[-.34,-.32,.87],[.34,-.32,.87],[.52,-.32,.5]],
    [[-.53,.08,.84],[-.35,.08,1.21],[.35,.08,1.21],[.53,.08,.84]],
    [[-.46,.5,1.04],[-.3,.5,1.37],[.3,.5,1.37],[.46,.5,1.04]],
    [[-.36,.72,1.16],[-.24,.72,1.46],[.24,.72,1.46],[.36,.72,1.16]]
  ],{t:.14,c:.05,e:.022})
  bumper(on(f,cap,2,1,.5,.48),.56,.36,3)
  bumper(on(f,cap,1,1,.5,.5),.58,.46,3)
  for(let s of [-1,1]){
    const a=f.flip(s)
    // Hinge: the arm of the cap turns on a pin through the fork of the thigh.
    a.disk('nickel',[.69,0,0],'x',.4,.04,.008,28)
    a.plate('armor','x',[[.1,-.44],[-.18,-.42],[-.4,-.22],[-.46,.04],[-.36,.29],[-.12,.44],[.16,.44],[.6,.38],[.9,.34],[1,.16],[.9,-.06],[.62,-.24]],.7,.81,.026)
    a.pad('frame',[.6,.13,.82],.26,.26,.26,.05,.014)
    a.disk('armor',[.82,0,0],'x',.37,.05,.016)
    for(const [z,y] of [[.72,.06],[.86,.22],[.9,.02]])a.face([.812,y,z],'x').bolt(0,0,0,.036)
    pin(a.face([.835,0,0],'x'),O,.22,s>0?6:0)
  }
}
export function thigh(f){
  f.bone.hull('dark','y',[[.119,0,0,.701,.704,.175],[.668,0,0,.846,.935,.214],[1.663,0,0,.915,.991,.223],[2.304,0,0,.861,.927,.219]],.025)
  f.bone.disk('frame',[0,2.252,0],'x',.619,.948,.034)
  f.bone.disk('dark',[0,.537,.006],'y',.482,.299,.016,20)
  f.bone.disk('nickel',[0,.613,.006],'y',.499,.066,.011,20)
  for(let i of [-1,1]){
    const b=f.flip(i)
    b.bone.ram([.354,.183,-.285],[.412,1.615,-.591],.083)
    b.bone.link('bronze',[.362,.523,.237],[.447,.931,.385],.044)
    b.bone.disk('dark',[.368,.572,.249],'x',.081,.117,.01)
    b.bone.disk('mid',[.382,1.542,-.562],'x',.136,.235,.012)
    b.bone.face([.499,1.542,-.562],'x').bolt(0,0,0,.042)
    b.bone.hose('rubber',[[.201,.293,-.29],[.218,.863,-.632],[.266,1.332,-.677],[.183,1.954,-.549]],.054)
  }
  // Ribs that carry the armour, open towards the inner side.
  for(const [y,w,z,x] of [[.92,.56,.62,.36],[1.52,.6,.68,.36],[2.12,.62,.72,.02]])f.plate('frame','y',[[-x,-.3],[-x,z-.12],[.1-x,z],[.3,z],[w,z-.26],[w,-.4],[.3,-.56],[.1,-.56]],y-.04,y+.04,.01)
  // Front plate in two halves. The upper one laps over the lower and can be lifted off by its eyes.
  const low=fold(f,'light',[
    [[-.5,.72,.36],[-.31,.7,.62],[.33,.7,.62],[.56,.72,.32]],
    [[-.52,1.04,.48],[-.33,1.04,.77],[.35,1.04,.77],[.6,1.04,.42]],
    [[-.52,1.6,.48],[-.33,1.6,.77],[.35,1.6,.77],[.61,1.6,.42]]
  ],{t:.1,c:.042})
  const high=fold(f,'light',[
    [[-.5,1.64,.54],[-.34,1.64,.81],[.05,1.64,.81],[.36,1.64,.81],[.64,1.64,.44]],
    [[-.44,2.08,.69],[-.31,2.08,.83],[.05,2.2,.83],[.37,2.2,.83],[.66,2.2,.44]],
    [[-.43,2.26,.68],[-.3,2.26,.805],[.05,2.63,.635],[.31,2.68,.612],[.6,2.61,.45]]
  ],{t:.12,c:.046,e:.024,cut:[0,0,.07,0]})
  hatch(on(f,low,1,1,.5,.5),O,.46,.4,{mat:'armor',grab:false,bolts:false})
  eye(on(f,high,1,1,.62,.5).at(O,[0,0,PI/2]),O,.065);eye(on(f,high,1,2,.7,.68).at(O,[0,0,PI/2]),O,.065)
  for(const v of [.13,.85]){on(f,high,0,1,.16,v).bolt(0,0,0,.034);on(f,high,0,2,.8,v).bolt(0,0,0,.034)}
  // Outer plate, with the bearing of the hip axle.
  const outer=fold(f,'armor',[
    [[.625,.82,.3],[.645,.82,-.06],[.6,.82,-.42]],
    [[.665,1.62,.385],[.695,1.62,-.06],[.65,1.62,-.52]],
    [[.7,2.26,.395],[.71,2.26,-.06],[.67,2.26,-.5]],
    [[.67,2.5,.24],[.68,2.52,-.06],[.65,2.5,-.32]]
  ],{t:.1,c:.042,cut:[0,.1,.08,0]})
  seam(f,outer[1])
  f.disk('mid',[.71,2.119,.02],'x',.36,.1,.02)
  pin(f.face([.755,2.119,.02],'x'),O,.2)
  for(const v of [.25,.65])handle(on(f,outer,0,0,.55,v),O,.3,{out:.09})
  for(const v of [.12,.86])on(f,outer,0,1,.8,v).bolt(0,0,0,.034)
  // Rear plate over the lines, cut to the same slope.
  fold(f,'mid',[
    [[.56,1.74,-.46],[.36,1.74,-.68],[.02,1.74,-.68],[-.28,1.74,-.68],[-.4,1.74,-.58]],
    [[.57,2.06,-.54],[.36,2.06,-.7],[.02,2.06,-.7],[-.28,1.94,-.69],[-.4,1.94,-.59]],
    [[.56,2.4,-.56],[.34,2.46,-.7],[.04,2.44,-.7],[-.27,2.12,-.7],[-.38,2.12,-.6]]
  ],{t:.08,c:.034,cut:[.05,.05,0,.1]})
  // The main ram, on the open inner side, below the reach of the hip. A valve block feeds its two ports.
  const [p,q]=[[-.62,1.66,.06],[-.46,.34,-.06]]
  f.pad('frame',[-.5,1.66,.06],.24,.24,.3,.05,.014)
  f.disk('nickel',p,'x',.06,.26,.01,12)
  f.ram(p,q,.105)
  f.pad('frame',[-.46,1.14,.32],.16,.34,.2,.03,.012)
  for(const [y,k] of [[1.24,.1],[1.04,.44]]){
    const end=mix(p,q,k)
    f.disk('frame',[-.55,y,.32],'x',.062,.04,.006,12);f.disk('nickel',[-.58,y,.32],'x',.045,.05,.005,6)
    f.hose('rubber',[[-.57,y,.32],[-.68,y+.03,.31],[-.7,y*.3+end[1]*.7,.2],end],.032)
  }
}
