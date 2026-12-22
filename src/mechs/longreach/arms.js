import {Matrix4, Quaternion, Vector3} from 'three'
import {O, V, mix, shape} from '../../mech/forge.js'
import {shift} from './sheet.js'
import {Shell, edges, oct} from '../../mech/plating.js'
import {pin, ridge, barrel, brake} from '../../mech/fittings.js'
import {insetPoly, recalcNormals, smoothShade} from '../../../geometry-quality-kit/procedural-mesh.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// A thick plate folded along a grid of points on its outer face. Rows run from the top edge down. Along a row the points
// go from the front round to the back, or to +x on a plate that faces forward. Every fold and edge gets a thin facet that
// catches the light. c is the chamfer, t the thickness, and well sinks a bed for a panel into the facet well.at.
function bent(f,mat,rows,{t=.11,c=.045,b=.011,well}={}){
  const fold=.013,soft=!f.lite,sub=(a,b)=>shift(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>a.map(n=>n/Math.hypot(...a))
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],turn=g=>g[0].map((_,j)=>g.map(r=>r[j]))
  const split=line=>line.flatMap((p,i)=>i&&i<line.length-1?[line[i-1],line[i+1]].map(q=>mix(p,q,Math.min(.25,fold/Math.hypot(...sub(p,q))))):[p])
  const fine=soft?turn(turn(rows.map(split)).map(split)):rows,at=i=>soft?Math.ceil(i/2):i
  // Which way is out at each point, long enough that a step of d moves every facet around it by d.
  const out=g=>g.map((r,i)=>r.map((_,j)=>{
    const s=[0,0,0];let k=0
    for(const [a,b] of [[i-1,j-1],[i-1,j],[i,j-1],[i,j]])if(g[a]?.[b]&&g[a+1]?.[b+1]){unit(cross(sub(g[a+1][b],g[a][b+1]),sub(g[a+1][b+1],g[a][b]))).forEach((n,x)=>s[x]+=n);k++}
    return s.map(n=>n*k/dot(s,s))
  }))
  // Once round the edge, with the direction that leads inwards along the plate.
  const rim=g=>{
    const n=g.length-1,m=g[0].length-1,N=out(g),way=[]
    for(let j=0;j<m;j++)way.push([0,j]);for(let i=0;i<n;i++)way.push([i,m]);for(let j=m;j;j--)way.push([n,j]);for(let i=n;i;i--)way.push([i,0])
    return way.map(([i,j],k)=>{
      const p=g[i][j],[u,v]=[[way.at(k-1),[i,j]],[[i,j],way[(k+1)%way.length]]].map(([a,b])=>unit(cross(sub(g[b[0]][b[1]],g[a[0]][a[1]]),unit(N[i][j]))))
      const q=shift(u,v).map(n=>n/(1+dot(u,v)))
      return {i,j,put:(across,down)=>shift(shift(p,q,across),N[i][j],-down)}
    })
  }
  const verts=[],faces=[],add=p=>verts.push(p)-1,edge=rim(fine),core=rim(rows),N=out(rows)
  const face=fine.map(r=>r.slice()),back=rows.map((r,i)=>r.map((p,j)=>shift(p,N[i][j],-t)))
  for(const e of edge)face[e.i][e.j]=e.put(c+(soft?b:0),0)
  const grid=(g,skip)=>{const id=g.map(r=>r.map(add));for(let i=0;i<g.length-1;i++)for(let j=0;j<g[0].length-1;j++)if(!skip?.(i,j))faces.push([id[i][j],id[i+1][j],id[i+1][j+1],id[i][j+1]]);return id}
  const big=(i,j)=>[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(([a,b])=>face[soft?2*i+(a-i):a][soft?2*j+(b-j):b])
  // The flat frame of a facet: centre, axes and outline.
  const flat=(i,j)=>{
    const p=big(i,j),o=p.reduce((s,q)=>shift(s,q,.25),[0,0,0]),down=shift(sub(p[3],p[0]),sub(p[2],p[1])),z=unit(cross(down,shift(sub(p[1],p[0]),sub(p[2],p[3]))))
    const y=unit(shift(down,z,-dot(down,z)).map(n=>-n)),x=cross(y,z)
    return {o,x,y,z,poly:p.map(q=>[dot(sub(q,o),x),dot(sub(q,o),y)])}
  }
  const sunk=soft&&well,G0=grid(face,(i,j)=>sunk&&i===2*well.at[0]&&j===2*well.at[1])
  let bed=null
  if(sunk){
    const [i,j]=well.at,{o,x,y,z,poly}=flat(i,j),cut=well.cut??.12,ring=insetPoly(poly.slice().reverse(),well.edge??.1).reverse()
    const hole=ring.flatMap((p,k)=>[ring.at(k-1),ring[(k+1)%4]].map(q=>mix(p,q,Math.min(.45,cut/Math.hypot(q[0]-p[0],q[1]-p[1])))))
    const low=insetPoly(hole.slice().reverse(),well.deep*.5).reverse(),put=(h,d)=>h.map(([u,v])=>add(o.map((n,k)=>n+x[k]*u+y[k]*v-z[k]*d)))
    const a=put(hole,0),d=put(low,well.deep),q=[[0,0],[0,1],[1,1],[1,0]].map(([r,s])=>G0[2*i+r][2*j+s])
    q.forEach((id,k)=>{faces.push([id,a[2*k],a[2*k+1]],[id,a[2*k+1],a[(2*k+2)%8],q[(k+1)%4]])})
    a.forEach((id,k)=>faces.push([id,d[k],d[(k+1)%8],a[(k+1)%8]]));faces.push(d);bed=low
  }
  // Down over the chamfer and the edge to the back.
  let last=edge.map(e=>[G0[e.i][e.j],e.i,e.j])
  const step=next=>{const n=last.length;last.forEach(([p,i,j],k)=>{const [q,u,v]=last[(k+1)%n],a=next(i,j),b=next(u,v);faces.push(a===b?[p,a,q]:[p,a,b,q])});last=last.map(([,i,j])=>[next(i,j),i,j])}
  const ring=(loop,...by)=>{const id=new Map(loop.map(e=>[e.i+','+e.j,add(e.put(...by))]));return (i,j)=>id.get(i+','+j)}
  if(soft){
    step(ring(edge,c-b*.3,b*.45));last=last.map(([p,i,j])=>[p,at(i),at(j)])
    step(ring(core,b*.3,c*.8-b*.45));last=last.filter(([p],k)=>p!==last.at(k-1)[0])
  }
  step(ring(core,0,c*.8+(soft?b*.6:0)));const id=grid(back);step((i,j)=>id[i][j])
  f.add(mat,smoothShade(recalcNormals({verts,faces}),14),'plate')
  // u runs along the row and v up, both from -.5 to .5 of the facet.
  return {
    on(i,j,u=0,v=0,lift=0){
      const {o,x,y,z}=flat(i,j),[a,b,c,d]=big(i,j),p=mix(mix(d,c,u+.5),mix(a,b,u+.5),v+.5)
      return f.at(shift(p,z,lift),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(x),V(y),V(z))))
    },
    get bed(){return bed&&{f:this.on(...well.at,0,0,-well.deep),poly:bed}}
  }
}

// Left shoulder: a marksman's shield plate that wraps the front and the outside of the arm.
export function plateL(f){
  // Drum, yoke, spar and rams that carry the plate.
  f.disk(F,[-.1,0,0],'x',.5,.9,.03,36)
  for(const k of [-1,1]){
    f.hull(G,'x',[[-.42,k*.5,.3,.2,.4,.06],[.1,k*.54,.32,.18,.42,.06],[.98,k*.5,.24,.16,.5,.06]],.016)
    f.hull(D,'x',[[-.52,k*.36,.38,.3,.14,.04],[-.2,k*.38,.56,.3,.15,.04],[.2,k*.38,.62,.28,.14,.04],[.84,k*.3,.64,.24,.12,.04]],.014)
  }
  f.hull(G,'y',[[-1.5,1.05,-.12,.12,.26,.03],[-.6,1.1,-.06,.12,.66,.035],[.7,1.05,0,.12,.9,.035]],.01)
  f.face([-.12,.32,.66],'z').hub(O,.17,M,6);f.face([-.12,.32,-.66],'z',-1).hub(O,.17,M,6)
  f.ram([.5,.12,-.7],[1.03,-.86,-.5],.085);f.ram([.66,.1,.62],[1.03,-.62,.38],.065)
  f.hull(M,'z',[[-.8,.5,.13,.16,.28,.05],[-.55,.5,.16,.24,.38,.05]],.012);f.disk(F,[.5,.12,-.72],'x',.13,.24,.014)
  for(const y of [-.86,-.2])f.face([1.02,y,-.52],'x',-1).pad(F,O,.2,.24,.12,.04,.01)
  if(!f.lite)f.hose('rubber',[[.16,.42,-.6],[.62,.1,-.94],[.96,-.4,-.86],[1.02,-.72,-.6]],.04).hose('bronze',[[-.05,.46,-.62],[.5,.36,-.92],[.92,.1,-.9],[1.06,-.1,-.76]],.032)

  // Two lames below, each tucked under the plate above it.
  const tip=bent(f,L,[
    [[.94,-1.06,.46],[1.14,-1.16,.22],[1.15,-1.08,-.44],[1,-.98,-.66]],
    [[.97,-1.42,.34],[1.17,-1.62,.1],[1.18,-1.56,-.42],[1.03,-1.4,-.59]],
    [[1,-1.62,.17],[1.13,-1.89,-.05],[1.13,-1.87,-.31],[1.04,-1.63,-.47]]],{t:.09,c:.035})
  const lame=bent(f,A,[
    [[.9,-.56,.66],[1.21,-.78,.32],[1.23,-.68,-.48],[1.04,-.44,-.8]],
    [[.94,-1.1,.52],[1.23,-1.42,.2],[1.25,-1.32,-.45],[1.07,-1.04,-.72]]],{t:.1,c:.04})
  const foot=[[.66,-.2,.78],[.95,-.62,.75],[1.27,-1.08,.29],[1.29,-.96,-.49],[1.12,-.58,-.82]]
  bent(f,W,[foot.map(p=>shift(p,[-.05,.3,-.03])),foot.map(p=>shift(p,[-.045,-.055,-.03]))],{t:.05,c:.016,b:.005})
  const main=bent(f,L,[
    [[.36,.7,.78],[.74,.74,.77],[1.02,.74,.43],[1.05,.96,-.5],[.9,.94,-.8]],
    [[.38,.4,.86],[.88,.44,.84],[1.21,.5,.46],[1.24,.7,-.55],[1.02,.68,-.89]],
    [[.52,0,.85],[.94,-.3,.83],[1.3,-.64,.41],[1.33,-.48,-.53],[1.14,-.3,-.87]],
    foot],{t:.14,c:.06,well:{at:[1,2],edge:.085,cut:.15,deep:.05}})
  if(main.bed){const {f:p,poly}=main.bed;p.plate(A,'z',insetPoly(poly,.018),-.03,.022,.01)}
  main.on(1,2,0,.03,f.lite?.004:-.028).code(0,0,0,.5,'ivory','44')
  const cap=bent(f,L,[
    [[.36,.74,.76],[.32,1.02,.36],[.34,1.26,-.5],[.42,1.12,-.9]],
    [[.66,.82,.92],[.75,1.22,.4],[.78,1.55,-.58],[.72,1.27,-1.04]],
    [[1.02,.42,.89],[1.3,.5,.5],[1.34,.78,-.62],[1.1,.8,-.99]]],{t:.13,c:.055})
  if(f.lite)return
  cap.on(1,1,.1,.02,.01).grille(O,.42,.26,4,M,.05)
  pin(cap.on(1,1,-.36,-.32),[[0,0]],0,.024);pin(cap.on(1,1,.38,-.32),[[0,0]],0,.024)
  for(const [u,v] of [[-.42,-.43],[.42,-.43]])main.on(1,2,u,v).bolt(0,0,0,.024)
  main.on(1,0,.02,.22,.002).warning(O,1.1);main.on(1,1,0,-.4).bolt(0,0,0,.022)
  lame.on(0,1,.06,-.27,.002).slash(0,0,0,.03,.1,'ivory',3);for(const u of [-.4,.44])lame.on(0,1,u,-.3).bolt(0,0,0,.02)
  tip.on(0,1,0,-.16).bolt(0,0,0,.026)
}

// Right shoulder: a low fairing swept back over the arm, with a recoil buffer under its tail.
export function plateR(f){
  f.disk(F,[-.1,0,0],'x',.5,.9,.03,36)
  f.hull(D,'z',[[-.95,.3,.4,.5,.26,.08],[-.5,.2,.26,.86,.46,.16],[.4,.2,.12,.86,.4,.16],[1.02,.32,.04,.4,.2,.07]],.02)
  // Recoil buffer.
  for(const x of [.1,.52])f.ram([x,.2,-.5],[x,.34,-1.5],.1)
  f.hull(G,'z',[[-1.74,.31,.4,.56,.2,.05],[-1.62,.31,.38,.72,.3,.07],[-1.44,.31,.36,.7,.3,.07]],.016)
  for(const x of [.1,.52])f.face([x,.4,-1.74],'z',-1).hub(O,.075,M,5)
  // Side skirt below the fairing.
  const skirt=bent(f,A,[
    [[.6,.0,1.0],[.86,.06,.5],[.95,.16,-.5],[.8,.36,-1.12]],
    [[.58,-.18,.84],[.88,-.27,.38],[.95,-.18,-.44],[.82,.06,-.96]]],{t:.09,c:.035})
  // Fairing: a low nose runs out from under the long rear plate.
  const hood=bent(f,L,[
    [[.06,.12,1.42],[-.34,.33,.62],[-.36,.4,-.05]],
    [[.28,.22,1.46],[.16,.7,.66],[.16,.8,-.05]],
    [[.48,.14,1.42],[.66,.58,.62],[.7,.66,-.05]],
    [[.6,-.06,1.32],[.98,-.02,.54],[1.03,.02,-.05]]],{t:.11,c:.05})
  bent(f,W,[
    [[-.39,.335,.145],[-.4,.35,-.1]],[[.16,.83,.175],[.16,.845,-.1]],[[.72,.69,.165],[.72,.7,-.1]],[[1.055,.02,.145],[1.07,.03,-.1]]],{t:.05,c:.016,b:.005})
  const tail=bent(f,L,[
    [[-.44,.35,.1],[-.42,.44,-.5],[-.24,.54,-1.2],[.08,.68,-1.98]],
    [[.16,.9,.13],[.17,.95,-.52],[.2,.93,-1.24],[.27,.82,-2.06]],
    [[.76,.74,.12],[.77,.79,-.52],[.68,.8,-1.24],[.45,.77,-2.04]],
    [[1.12,-.02,.1],[1.16,.05,-.5],[1.02,.3,-1.24],[.62,.56,-1.94]]],{t:.12,c:.05})
  if(f.lite)return
  tail.on(2,0,.05,.02,.014).grille(O,.42,.3,4,M,.05)
  for(const [u,v] of [[-.42,-.36],[.42,-.36]])tail.on(2,0,u,v).bolt(0,0,0,.024)
  hood.on(2,0,.1,-.1).slash(-.06,0,0,.04,.15,'ivory',3)
  for(const u of [-.4,.44])skirt.on(0,1,u,0).bolt(0,0,0,.022)
  f.face([.32,.05,1.03],'z').hub(O,.1,M,5)
}

// Elbow at the origin, wrist at -y. The hard ridge of the forearm faces +z.
export function forearm(f,s,Ln){
  const q=f.at(O,O,[1,Ln/1.93,1]),R=s<0
  // The arm on the rifle side has a flat inside, so that it clears the receiver.
  const wide=x=>R&&x<0?x*.62:x,row=pts=>pts.map(([x,y,z])=>[wide(x),y,z]),flat=p=>p.map(([x,z])=>[wide(x),z])
  q.hull(F,'y',[[-1.82,0,0,.42,.44,.1],[-1.6,0,0,.5,.54,.12],[-.4,0,0,.58,.66,.15],[-.02,0,0,.5,.56,.13]],.02)
  const core=new Shell('y',[[-1.6,flat(ridge(.36,-.36,.42,.12))],[-1.2,flat(ridge(.41,-.44,.46,.17))],[-.6,flat(ridge(.48,-.5,.52,.22))],[-.1,flat(ridge(.4,-.4,.4,.14))]])
  core.piece(q,G,-1.6,-.1,{bevel:.02})
  // Side plates.
  const [inner,outer]=[-1,1].map(k=>{
    const a=k<0?q.flip(-1):q,w=k<0&&R?.62:1,g=pts=>pts.map(([x,y,z])=>[x*w,y,z])
    return bent(a,A,[g([[.52,-.18,.24],[.56,-.02,-.24],[.45,.04,-.44]]),g([[.6,-.68,.28],[.65,-.62,-.32],[.51,-.58,-.56]]),g([[.48,-1.38,.2],[.5,-1.5,-.18],[.39,-1.4,-.42]])],
      {t:.08,c:.035,well:k>0&&{at:[1,0],edge:.08,cut:.1,deep:.025}})
  })
  // Front plate, folded over the ridge and ending in a point.
  const front=bent(q,L,[
    row([[-.5,-.24,.2],[-.31,-.14,.5],[0,-.1,.6],[.31,-.14,.5],[.5,-.24,.2]]),
    row([[-.6,-.7,.22],[-.37,-.62,.62],[0,-.58,.78],[.37,-.62,.62],[.6,-.7,.22]]),
    row([[-.46,-1.2,.16],[-.29,-1.3,.46],[0,-1.38,.6],[.29,-1.3,.46],[.46,-1.2,.16]]),
    row([[-.36,-1.3,.1],[-.2,-1.5,.36],[0,-1.6,.47],[.2,-1.5,.36],[.36,-1.3,.1]])],{t:.09,c:.04,well:{at:[1,2],edge:.05,cut:.08,deep:.03}})
  // Elbow spur: a flat blade swept back past the joint, on two rams.
  const blade=(y,w,z0,z1)=>[y,wide(0),0,0,0,[[-w,z0-.03],[-w*.55,z0],[w*.55,z0],[w,z0-.03],[w,z1+w*1.1],[w*.3,z1],[-w*.3,z1],[-w,z1+w*1.1]]]
  q.hull(G,'y',[blade(-.94,.13,-.3,-.56),blade(-.7,.2,-.3,-.68),blade(-.34,.21,-.3,-.8)],.014,14)
  q.hull(G,'y',[blade(-.2,.05,-.5,-.78),blade(.1,.055,-.5,-.985),blade(.55,.045,-.7,-1.045),blade(1.04,.03,-.96,-1.1)],.008,14)
  q.hull(L,'y',[blade(-.3,.24,-.32,-.84),blade(.1,.22,-.36,-.94),blade(.55,.15,-.56,-1),blade(1,.05,-.9,-1.06)],.014,14)
  for(const x of [-.11,.11])q.ram([x,-1.62,-.36],[x,-.8,-.56],.055)
  // Wrist collar.
  const cuff=new Shell('y',[[-1.86,flat(oct(.3,.32,-.28,.1))],[-1.6,flat(oct(.36,.4,-.34,.12))]])
  cuff.piece(q,W,-1.74,-1.65,{bevel:.014});q.disk(G,[0,-1.78,0],'y',.28,.1,.016);q.disk('bronze',[0,-1.84,0],'y',.245,.05,.01)
  if(f.lite)return
  if(front.bed){const {f:p,poly}=front.bed;p.plate(A,'z',insetPoly(poly,.012),-.02,.012,.006);p.grille([0,.04,.012],.12,.24,4,M,.03)}
  front.on(1,1,0,.3).bolt(0,0,0,.02);front.on(1,1,0,-.38).bolt(0,0,0,.02);if(!R)front.on(1,1,.1,.02,.004).warning(O,.8)
  {const {f:p,poly}=outer.bed;p.plate(G,'z',insetPoly(poly,.012),-.02,.01,.006);p.slash(-.05,.12,.01,.034,.13,'ivory',3);p.grille([0,-.13,.01],.2,.2,3,M,.035)}
  for(const u of [-.3,.3])outer.on(0,0,u,.2).bolt(0,0,0,.02)
  if(!R)inner.on(0,0).bolt(0,0,0,.02)
  q.hose('rubber',[[.3,-1.3,-.36],[.33,-1.56,-.38],[.24,-1.74,-.3],[.12,-1.86,-.2]],.036).hose('bronze',[[-.2,-1.3,-.4],[-.24,-1.56,-.4],[-.18,-1.74,-.3],[-.06,-1.86,-.2]],.03)
}

// One finger: pts are its joints seen along the hinge, which is z. It curls away from the armoured side, +x or -x.
function finger(g,pts,z,w,k=1,th=.13){
  for(let i=0;i<pts.length-1;i++){
    const [p,q]=[pts[i],pts[i+1]],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),end=i===pts.length-2
    const a=g.at([p[0],p[1],z],[0,0,Math.atan2(dx,-dy)]).flip(k),r=1-.06*i
    a.disk(G,O,'z',th*.44*r,w*.98,.01,16);if(!g.lite)a.disk('bronze',O,'z',th*.24*r,w*1.06,.006,12)
    a.hull(F,'y',[[-len*(end?.9:.96),-.012,0,th*(end?.44:.66)*r,w*.72,.018],[-len*.1,-.012,0,th*.74*r,w*.8,.02]],.006,14)
    a.hull(end?G:i?A:L,'y',[[-len*(end?1.02:.84),th*(end?.06:.25),0,th*(end?.46:.5)*r,w*(end?.66:.86),end?.011:.018],[-len*(end?.72:.6),th*.27,0,th*.62*r,w,.028],
      [-len*.12,th*.31,0,th*.62*r,w,.028],[th*.14,th*.25,0,th*.4*r,w*.8,.018]],.006,14)
  }
}
// Palm and wrist. The back of the hand is +x, the fingers point down and the index side is +z.
function palm(h,n){
  h.disk(F,O,'x',.2,.34,.02);h.face([.17,0,0],'x').hub(O,.15,M,5);h.disk(G,[-.17,0,0],'x',.15,.05,.014);h.disk('bronze',[-.19,0,0],'x',.07,.04,.01)
  h.hull(D,'y',[[-n-.03,0,0,.2,.56,.06],[-n*.66,0,0,.26,.62,.08],[-.24,0,-.01,.24,.46,.07],[-.08,0,0,.24,.3,.05]],.014)
  const back=bent(h,L,[
    [[.1,-.23,.22],[.17,-.21,.09],[.17,-.21,-.1],[.1,-.23,-.22]],
    [[.1,-n*.6,.32],[.21,-n*.58,.12],[.21,-n*.58,-.12],[.1,-n*.6,-.32]],
    [[.08,-n*.94,.29],[.17,-n*1.02,.11],[.17,-n*1.02,-.11],[.08,-n*.94,-.29]]],{t:.05,c:.024,b:.007})
  if(!h.lite){back.on(0,1,0,-.05).slash(-.03,0,0,.02,.07,'ivory',3);for(const u of [-.3,.3])back.on(1,1,u,-.1).bolt(0,0,0,.016)}
}
export function hand(f,s){
  if(s>0){
    // Left: relaxed, half closed.
    palm(f,.66)
    ;[[.225,.0,.0],[.075,.03,-.02],[-.075,.05,-.02],[-.225,.09,.03]].forEach(([z,c,up])=>finger(f,[[.02,-.68+up*.6],[-.01-c*.4,-.97+up],[-.17-c,-1.16+up],[-.34-c,-1.13+up*1.4]],z,.135))
    finger(f.at([-.06,-.26,.3],[.25,-.9,-.1]),[[0,0],[.05,-.28],[0,-.5],[-.06,-.68]],0,.16,1,.15)
    return
  }
  // Right: closed round the pistol grip. Drawn in the rifle's frame, with x to the outside, so it follows the rifle.
  const r=f.part('rifle').with({unit:f.unit}).flip(-1),wrist=r.joint('wrist.R'),knuckle=[.33,-.33,.02]
  const y=V(shift(wrist,knuckle,-1)).normalize(),z=new Vector3(0,1,0).addScaledVector(y,-y.y).normalize(),x=new Vector3().crossVectors(y,z)
  palm(r.at(wrist,new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z))),Math.hypot(...shift(wrist,knuckle,-1)))
  const g=r.at(O,[-Math.PI/2,0,0])
  for(const y of [-.27,-.4,-.53])finger(g,[[.33,-.02],[.2,-.3],[-.16,-.3],[-.21,-.05]],y,.125)
  finger(g,[[.33,-.04],[.24,-.34],[.2,-.6],[.17,-.8]],-.12,.13)
  finger(g,[[.5,.3],[.12,.29],[-.17,.26],[-.215,.02]],-.115,.14,-1)
}

// Twin guns on the outside of the left forearm. The elbow is the origin and the muzzles point along -y.
export function wristguns(f){
  const box=new Shell('y',[[-1.46,oct(.12,.24,-.14,.05,.73)],[-1.2,oct(.17,.31,-.21,.07,.74)],[-.62,oct(.18,.33,-.25,.08,.75)],[-.3,oct(.12,.22,-.16,.05,.74)]]),e=edges(box)
  box.piece(f,A,-1.46,-1.24,{bevel:.014}).piece(f,L,-1.2,-.62,{bevel:.018}).piece(f,G,-.58,-.3,{bevel:.016})
  for(const y of [-1.3,-.66])f.pad(D,[.56,y,.04],.16,.18,.34,.04,.012)
  for(const k of [-1,1]){
    const b=f.at([.72,0,.05+k*.105],[Math.PI/2,0,0])
    barrel(b,1.42,2.36,.064,{bore:.6,rings:[[1.52,.088,.12,D],[1.64,.08,.04,'bronze'],[2.12,.077,.03,'nickel']],n:20});brake(b.at([0,0,2.34],O,[.27,.27,.27]),0,.3,1)
  }
  f.hull(D,'y',[[-1.95,.72,.05,.16,.36,.05],[-1.92,.72,.05,.2,.4,.06],[-1.85,.72,.05,.2,.4,.06],[-1.82,.72,.05,.16,.36,.05]],.008,14);f.face([.82,-1.885,.05],'x').hub(O,.05,M,4)
  // Ammunition box behind, with the belt curling out of it and into the receiver.
  f.hull(G,'y',[[-1.02,.75,-.5,.3,.34,.06],[-.94,.75,-.5,.36,.42,.07],[-.5,.75,-.52,.36,.42,.07],[-.42,.75,-.52,.3,.34,.06]],.014,14)
  f.hull(M,'y',[[-.66,.75,-.51,.38,.44,.075],[-.58,.75,-.51,.38,.44,.075]],.006,14)
  for(let i=0;i<8;i++){const a=.1+i*.36,p=[-1.02-.16*Math.sin(a),-.33-.17*Math.cos(a)];f.disk('bronze',[.75,...p],'x',.034,.26,.008,10);if(i%2)f.at([.75,...p],[a,0,0]).pad(D,O,.12,.1,.09,.02,.006)}
  if(f.lite)return
  const o=box.on(f,e.out,-.9,.5);o.panel(A,shape(.3,.38,.06),-.03,.024,.014,.018,.006);o.grille([0,.05,.024],.18,.18,4,M,.03);o.slash(-.05,-.11,.024,.02,.07,'amber',3)
  box.rivets(f,e.out,-.46,[.25,.75],.018);f.face([.93,-.8,-.5],'x').warning(O,.9)
}
