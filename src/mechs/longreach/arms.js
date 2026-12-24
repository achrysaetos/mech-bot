import {Matrix4, Quaternion, Vector3} from 'three'
import {O, V, mix, shape} from '../../mech/forge.js'
import {shift} from './vector.js'
import {Shell, edges, oct, slab} from '../../mech/plating.js'
import {pin, ridge} from '../../mech/fittings.js'
import {eye, grab, seam} from '../thunderhead/kit.js'
import {insetPoly, recalcNormals, smoothShade} from '../../../geometry-quality-kit/procedural-mesh.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// A thick plate folded along a grid of points on its outer face. Rows run from the top edge down. Along a row the points
// go from the front round to the back, or to +x on a plate that faces forward. Every fold and edge gets a thin facet that
// catches the light. c is the chamfer, t the thickness, and well sinks a bed for a panel into the facet well.at.
export function bent(f,mat,rows,{t=.11,c=.045,b=.011,well}={}){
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

// A pivot cover, much lighter than a hub.
export const boss=(f,r)=>{
  f.disk(D,O,'z',r,r*.6,r*.1,24);f.disk('bronze',[0,0,r*.33],'z',r*.76,r*.12,r*.04,24)
  f.disk(M,[0,0,r*.4],'z',r*.6,r*.14,r*.05,20);f.disk('nickel',[0,0,r*.5],'z',r*.3,r*.12,r*.04,6)
}
// A slim ram for the gaps between plates.
export const jack=(f,p,q,r)=>{
  for(const [m,a,b,k] of [['chrome',.45,.97,.7],['bronze',.02,.55,1],['nickel',.5,.58,1.2],[D,0,.12,1.25],[D,.88,1,1.2]])f.link(m,mix(p,q,a),mix(p,q,b),r*k,r*.12,12)
}
// Dressing of the shoulder drum: a stepped collar towards the chest, and a clamp round the middle with two bolted lugs.
function collar(f,x,r){
  f.turn(A,[x,0,0],'x',[[r-.1,-.06],[r-.01,-.06],[r+.02,-.03],[r+.02,.01],[r-.02,.03],[r-.02,.06],[r-.1,.06]],36);f.hoop('bronze',[x+.085,0,0],'x',r-.03,r-.12,.05,.01,36)
}
function clamp(f,x,r=.66){
  f.hoop(G,[x,0,0],'x',r-.02,r-.12,.3,.016,36);if(!f.lite)f.hoop(M,[x,0,0],'x',r+.005,r-.06,.1,.012,36)
  const g=f.at([x,-.04,r+.02]);for(const k of [-1,1])g.pad(M,[0,k*.09,0],.22,.12,.16,.03,.01)
  g.link(D,[0,-.13,.01],[0,.13,.01],.05,.01,12);for(const u of [-.07,.07])g.link('nickel',[u,-.17,.01],[u,.17,.01],.026,.006,6)
}

// The upper arm: a forged beam between the shoulder drum and a fork that holds the elbow, with the ram that bends the
// arm in front of it and its lines down the back. The origin is the shoulder, and the elbow is n further down.
export function upperarm(f,s,n){
  const e=[0,-n,0]
  f.disk(D,O,'x',.58,1.1,.03,36);for(const x of [-.4,.4])f.disk('bronze',[x,0,0],'x',.6,.05,.012,36)
  f.disk(M,O,'x',.615,.34,.02,36)
  // Beam with two pockets milled into each side, so that a rib is left between them.
  f.hull(F,'y',[[-n+.26,0,0,.32,.36,.07],[-n*.55,0,0,.36,.46,.09],[-.38,0,0,.5,.62,.13]],.022)
  for(const k of [-1,1])for(const [y,h] of [[-n*.42,.3],[-n*.42-.42,.34]]){
    const g=f.face([k*(.2-.045*(-y-.38)),y,0],'x',k)
    g.border(M,shape(.24,h,.05),-.03,.022,.032,.006);g.pad('gap',O,.17,h-.07,.02,.03,.003)
  }
  // Fork and elbow drum.
  for(const k of [-1,1]){
    f.plate(G,'x',[[-.27,-n+.42],[.27,-n+.42],[.34,-n+.05],[.26,-n-.28],[-.26,-n-.28],[-.34,-n+.05]],k*.29-.05,k*.29+.05,.018)
    const h=f.face([k*.43,-n,0],'x',k);h.disk(M,O,'z',.3,.16,.02,32);h.at([0,0,.06]).hub(O,.22,F,6)
  }
  f.disk(D,e,'x',.33,.86,.02,32);for(const x of [-.17,.17])f.disk('bronze',[x,...e.slice(1)],'x',.345,.05,.01,32)
  // The ram that bends the arm, between two lugs, and a pair of thin ones that straighten it.
  const top=[0,-.46,.46],low=[0,-n+.12,.42]
  for(const [x,y,z] of [top,low]){f.hull(G,'z',[[z-.26,x,y,.3,.24,.06],[z,x,y,.3,.18,.07],[z+.09,x,y,.3,.1,.04]],.014);f.disk('nickel',[x,y,z],'x',.055,.38,.01,16)}
  f.ram(top,low,.1)
  for(const x of [-.13,.13])jack(f,[x,-.5,-.36],[x,-n+.16,-.36],.05)
  // Two hoses and a pipe down the back, in clips.
  const clip=[-n*.42,-n*.72]
  ;[['rubber',-.07,.036],['rubber',.02,.036],['bronze',.1,.024]].forEach(([m,x,r])=>f.hose(m,[[x-.05,-.12,-.6],[x,-.5,-.5],[x,-n*.42,-.35],[x,-n*.72,-.32],[x*1.4,-n+.05,-.47]],r))
  for(const y of clip)f.pad(M,[.015,y,-.36+.03*(y===clip[1])],.3,.07,.13,.02,.008)
  // A blue plate stands off the outer side on four posts.
  const w=slabPlate(f.at([.33,-n*.56,0],[0,Math.PI/2,0]),n)
  if(f.lite)return
  w.slash(-.05,.14,0,.034,.13,'ivory',3);w.ticks([0,-.12,0],.09,M);pin(w,[[-.13,.4],[.13,.4],[-.1,-.36],[.1,-.36]],0,.022)
}
function slabPlate(f,n){
  for(const [x,y] of [[-.13,.4],[.13,.4],[-.1,-.36],[.1,-.36]])f.disk(D,[x,y,-.14],'z',.045,.2,.008,14)
  slab(f,L,[[-.21,.38],[-.13,.5],[.13,.5],[.21,.38],[.18,-.36],[.1,-.48],[-.1,-.48],[-.18,-.36]],{t:.07,c:.035,under:null})
  return f
}

// Left shoulder: a marksman's shield of three layers that wraps the front and the outside of the arm.
export function plateL(f){
  // Drum with its dressing, and the yoke behind it.
  f.disk(F,[-.1,0,0],'x',.5,.9,.03,36);collar(f,-.44,.66);clamp(f,-.02)
  f.hull(G,'x',[[-.42,-.5,.3,.2,.4,.06],[.1,-.54,.32,.18,.42,.06],[.98,-.5,.24,.16,.5,.06]],.016)
  f.hull(D,'x',[[-.52,-.36,.38,.3,.14,.04],[-.2,-.38,.56,.3,.15,.04],[.2,-.38,.62,.28,.14,.04],[.84,-.3,.64,.24,.12,.04]],.014)
  f.hull(G,'x',[[.1,.44,.32,.16,.26,.05],[.98,.5,.24,.16,.5,.06]],.016);boss(f.face([-.12,.32,-.66],'z',-1),.17)
  // A cover stands on two blocks over the front upper quarter of the drum.
  const arc=(a,r,...xs)=>xs.map(x=>[x,r*Math.sin(a),r*Math.cos(a)])
  const cover=bent(f,L,[arc(1.86,.8,-.27,.27),arc(1.32,.82,-.29,.28),arc(.8,.82,-.29,.28),arc(.42,.8,-.2,.24)],{t:.08,c:.035})
  for(const t of [.72,1.5])f.at(O,[-t,0,0]).pad(D,[0,0,.67],.37,.16,.18,.04,.012)
  // Spar, brackets and rams inside the shield.
  f.hull(G,'y',[[-1.5,1.03,-.12,.12,.26,.03],[-.6,1.0,-.06,.12,.66,.035],[.7,.95,0,.12,.9,.035]],.01)
  for(const [y,x] of [[.2,0],[-.3,0],[-.76,.08]])
    bent(f,G,[[.7,-.02,.5],[.96,-.1,.26],[.98,0,-.4],[.88,.08,-.62]].map(([u,v,z])=>[u+x,v+y,z]).reduce(([a,b],q)=>[[...a,q],[...b,shift(q,[.02,-.12,0])]],[[],[]]),{t:.12,c:.02,b:.006})
  if(!f.lite)for(const [y,x] of [[-.55,.94],[-1,.952]])f.face([x,y,-.06],'x',-1).pad('gap',O,.3,.2,.02,.06,.004)
  f.ram([.5,.12,-.7],[1.0,-.86,-.5],.085);jack(f,[-.14,-.06,.75],[.4,.1,.75],.055);f.pad(M,[.42,.1,.7],.13,.2,.1,.03,.01)
  f.hull(M,'z',[[-.8,.5,.13,.16,.28,.05],[-.55,.5,.16,.24,.38,.05]],.012);f.disk(F,[.5,.12,-.72],'x',.13,.24,.014)
  for(const y of [-.86,-.2])f.face([.98,y,-.52],'x',-1).pad(F,O,.2,.24,.12,.04,.01)
  if(!f.lite)f.hose('rubber',[[.16,.42,-.6],[.62,.1,-.94],[.92,-.4,-.86],[.98,-.72,-.6]],.04).hose('bronze',[[-.05,.46,-.62],[.5,.36,-.92],[.9,.1,-.86],[1.0,-.1,-.7]],.032)

  // Tip, then the dark plate that steps out below and inside the blue one.
  const tip=bent(f,L,[
    [[.94,-1.06,.46],[1.14,-1.16,.22],[1.15,-1.08,-.44],[1,-.98,-.66]],
    [[.97,-1.42,.34],[1.17,-1.62,.1],[1.18,-1.56,-.42],[1.03,-1.4,-.59]],
    [[1,-1.62,.17],[1.13,-1.89,-.05],[1.13,-1.87,-.31],[1.04,-1.63,-.47]]],{t:.09,c:.035})
  const under=bent(f,A,[
    [[.33,.46,.62],[.74,.46,.62],[1.0,.42,.36],[1.04,.55,-.46],[.9,.55,-.72]],
    [[.36,.0,.66],[.8,-.28,.66],[1.12,-.62,.33],[1.15,-.5,-.5],[.98,-.32,-.85]],
    [[.54,-.27,.63],[.84,-.66,.605],[1.17,-1.17,.25],[1.2,-1.06,-.47],[1.02,-.66,-.85]],
    [[.8,-.86,.56],[.93,-1.16,.5],[1.23,-1.44,.2],[1.25,-1.34,-.45],[1.07,-1.06,-.73]]],{t:.08,c:.035})
  const foot=[[.66,-.2,.78],[.95,-.62,.75],[1.27,-1.08,.29],[1.29,-.96,-.49],[1.12,-.58,-.82]]
  bent(f,W,[foot.map(p=>shift(p,[-.05,.3,-.03])),foot.map(p=>shift(p,[-.045,-.055,-.03]))],{t:.05,c:.016,b:.005})
  const main=bent(f,L,[
    [[.36,.7,.78],[.74,.74,.77],[1.02,.74,.43],[1.05,.96,-.5],[.9,.94,-.8]],
    [[.38,.4,.86],[.88,.44,.84],[1.21,.5,.46],[1.24,.7,-.55],[1.02,.68,-.89]],
    [[.52,0,.85],[.94,-.3,.83],[1.3,-.64,.41],[1.33,-.48,-.53],[1.14,-.3,-.87]],
    foot],{t:.14,c:.06,well:{at:[1,2],edge:.085,cut:.15,deep:.05}})
  if(main.bed){const {f:p,poly}=main.bed;p.plate(A,'z',insetPoly(poly,.018),-.03,.022,.01)}
  else main.on(1,2).plate(A,'z',shape(.76,.94,.15),-.03,.012)
  main.on(1,2,0,0,f.lite?.014:-.028).code(0,0,0,.5,'ivory','44')
  // Bolted strake in the step under the cap.
  const strake=bent(f,A,[
    [[.8,.72,.84],[1.09,.73,.49],[1.12,.94,-.53],[.93,.93,-.87]],
    [[.92,.4,.895],[1.258,.45,.495],[1.292,.65,-.575],[1.045,.64,-.93]]],{t:.06,c:.02,b:.007})
  const cap=bent(f,L,[
    [[.36,.74,.76],[.32,1.02,.36],[.34,1.26,-.5],[.42,1.12,-.9]],
    [[.66,.86,.93],[.75,1.24,.4],[.78,1.57,-.58],[.72,1.3,-1.05]],
    [[1.0,.55,.91],[1.29,.63,.52],[1.33,.91,-.64],[1.09,.93,-1.01]]],{t:.13,c:.055,well:{at:[1,1],edge:.14,cut:.12,deep:.04}})
  if(f.lite)return
  if(cap.bed){const {f:p,poly}=cap.bed;p.plate(A,'z',insetPoly(poly,.014),-.02,.018,.008);p.grille([.1,0,.018],.36,.22,4,M,.045);pin(p,[[-.3,.06],[-.3,-.06]],.018,.02)}
  eye(cap.on(1,2,0,.1),.9);grab(cap.on(0,1),[-.3,-.05,.1],[.3,-.05,.1],{feet:3})
  seam(main.on(0,2),[-.55,-.02],[.1,-.02],[.1,.14]);seam(main.on(2,1),[-.2,.1],[.2,.1]);seam(under.on(2,2),[-.3,.06],[.28,.06])
  for(const u of [-.42,-.14,.14,.42])strake.on(0,1,u,-.24).bolt(0,0,0,.022)
  strake.on(0,0,0,-.24).bolt(0,0,0,.022)
  for(const [u,v] of [[-.42,-.44],[.42,-.44]])main.on(1,2,u,v).bolt(0,0,0,.024)
  main.on(1,1,0,.1).grille(O,.17,.36,5,M,.05);pin(main.on(1,1,0,-.2),[[0,0]],0,.022)
  main.on(1,0,.02,.22,.002).warning(O,1.1)
  // One stroke for every target, the fifth across the other four.
  const tally=main.on(2,2,-.24,.08);for(let i=0;i<4;i++)tally.pad('ivory',[i*.045,0,.001],.014,.13,.006,.003,.001)
  tally.at([.067,0,.004],[0,0,-1.05]).pad('ivory',O,.014,.24,.006,.003,.001)
  // Two gouges where a shot has glanced off.
  for(const [i,j,u,v,k,a] of [[1,1,.14,-.33,1,1.1],[2,2,.3,.14,.75,.5]]){
    const hit=main.on(i,j,u,v).at(O,[0,0,a],[k,k,1]);hit.plate(M,'z',[[-.13,-.008],[-.03,-.024],[.07,-.018],[.12,.008],[.03,.018],[-.05,.01]],-.002,.003,.001)
    hit.plate('gap','z',[[-.05,-.006],[0,-.013],[.055,-.009],[.06,.002],[.01,.007]],0,.006,.001)
  }
  under.on(2,2,.1,-.2,.002).slash(0,0,0,.03,.1,'ivory',3);for(const u of [-.4,.44])under.on(2,2,u,-.24).bolt(0,0,0,.02)
  tip.on(0,1,0,-.16).bolt(0,0,0,.026)
  pin(cover.on(0,0,0,.1),[[-.2,0],[.2,0]],0,.02);cover.on(1,0).slash(-.05,0,0,.034,.13,'ivory',3);boss(cover.on(2,0,0,.05,.012),.1)
}

// Right shoulder: a low fairing swept back over the arm in three steps, with a recoil buffer under its tail.
export function plateR(f){
  f.disk(F,[-.1,0,0],'x',.5,.9,.03,36);collar(f.at(O,[0,0,.24]),-.46,.67);clamp(f,.12)
  f.hull(D,'z',[[-.95,.3,.4,.5,.26,.08],[-.5,.2,.26,.86,.46,.16],[.4,.2,.12,.86,.4,.16],[1.02,.32,.04,.4,.2,.07]],.02)
  // Bracket of the pocket that takes the butt of the gun.
  for(const z of [-.74,-.4])f.hull(G,'x',[[.7,z,.24,.1,.36,.03],[1.12,z,.22,.1,.32,.03],[1.24,z,.2,.09,.26,.03]],.014)
  f.disk(D,[1.2,.2,-.57],'x',.1,.24,.012,20)
  // Recoil buffer.
  for(const x of [.1,.52])f.ram([x,.2,-.5],[x,.34,-1.5],.1)
  f.hull(G,'z',[[-1.74,.31,.4,.56,.2,.05],[-1.62,.31,.38,.72,.3,.07],[-1.44,.31,.36,.7,.3,.07]],.016)
  for(const x of [.1,.52])boss(f.face([x,.4,-1.74],'z',-1),.075)
  // Dark skirts step out below the fairing, before and behind the arm.
  const skirt=bent(f,A,[
    [[.52,.06,1.22],[.88,.1,.62],[.97,.2,.1]],
    [[.56,-.2,1.12],[.95,-.26,.58],[1.02,-.1,.2]]],{t:.08,c:.035})
  const aft=bent(f,A,[
    [[1.04,.2,-.3],[.98,.24,-.72],[.76,.46,-1.3]],
    [[1.06,-.08,-.42],[.98,-.14,-.78],[.8,.2,-1.36]]],{t:.08,c:.035})
  // Fairing: a low nose runs out from under a bolted dark band, and that from under the long rear plate.
  const hood=bent(f,L,[
    [[.06,.12,1.42],[-.34,.33,.62],[-.36,.4,-.05]],
    [[.28,.22,1.46],[.16,.7,.66],[.16,.8,-.05]],
    [[.48,.14,1.42],[.66,.58,.62],[.7,.66,-.05]],
    [[.6,-.06,1.32],[.98,-.02,.54],[1.03,.02,-.05]]],{t:.11,c:.05})
  bent(f,W,[
    [[-.385,.335,.285],[-.4,.35,-.05]],[[.16,.82,.315],[.16,.845,-.05]],[[.715,.68,.305],[.72,.7,-.05]],[[1.05,.02,.285],[1.07,.03,-.05]]],{t:.05,c:.016,b:.005})
  const band=bent(f,A,[
    [[-.42,.33,.22],[-.44,.35,-.2]],[[.16,.865,.25],[.16,.88,-.2]],[[.745,.71,.24],[.755,.72,-.2]],[[1.09,-.02,.22],[1.11,0,-.2]]],{t:.07,c:.03})
  const tail=bent(f,L,[
    [[-.46,.35,-.1],[-.42,.45,-.7],[-.24,.54,-1.2],[.08,.68,-1.98]],
    [[.16,.94,-.07],[.17,.98,-.72],[.2,.94,-1.24],[.27,.82,-2.06]],
    [[.79,.77,-.08],[.77,.81,-.72],[.68,.8,-1.24],[.45,.77,-2.04]],
    [[1.15,-.02,-.1],[1.15,.1,-.7],[.95,.3,-1.24],[.62,.56,-1.94]]],{t:.12,c:.05,well:{at:[2,0],edge:.1,cut:.1,deep:.045}})
  // Dark blade along the crest.
  const line=[[.165,.957,-.3,.12],[.17,.977,-.72,.13],[.2,.937,-1.24,.1],[.25,.848,-1.84,.05]]
  bent(f,A,[[-1,.95],[0,-.25],[1,.3]].map(([k,drop])=>line.map(([x,y,z,w])=>[x+k*w,y-w*drop,z])),{t:.06,c:.018,b:.006})
  if(f.lite)return
  // Lifting eye, a step along the edge and panel lines, all in the size of the people who work on it.
  eye(tail.on(1,1,-.18,.05).at(O,[0,0,.2]),.9);const step=tail.on(0,1,0,.05);grab(step,[-.2,0,.1],[.2,0,.1])
  seam(tail.on(2,1),[-.3,.24],[.17,.24],[.17,-.3]);seam(hood.on(1,0),[-.24,.34],[-.24,-.05],[.2,-.05])
  if(tail.bed){const {f:p,poly}=tail.bed;p.plate(A,'z',insetPoly(poly,.014),-.02,.018,.008);p.grille([0,.04,.018],.3,.3,4,M,.045)}
  for(const u of [-.42,.42])tail.on(2,0,u,-.44).bolt(0,0,0,.022)
  tail.on(2,1).slash(-.05,0,0,.034,.13,'ivory',3)
  for(const v of [.3,-.1])band.on(2,0,-.22,v).bolt(0,0,0,.022)
  for(const v of [.3,-.3])band.on(1,0,-.22,v).bolt(0,0,0,.022)
  hood.on(2,0,.1,-.1).slash(-.06,0,0,.04,.15,'ivory',3);for(const u of [-.36,.3])hood.on(1,0,u,-.36).bolt(0,0,0,.02)
  skirt.on(0,0,0,-.1).bolt(0,0,0,.022);aft.on(0,0,0,0).bolt(0,0,0,.022)
  f.face([.32,.04,1.02],'z').grille(O,.3,.13,3,M,.05)
}

// Elbow spur: a flat blade swept back past the joint, on two rams, with a dark strake let through it.
export function spur(f){
  const blade=(y,w,z0,z1)=>[y,0,0,0,0,[[-w,z0-.03],[-w*.55,z0],[w*.55,z0],[w,z0-.03],[w,z1+w*1.1],[w*.3,z1],[-w*.3,z1],[-w,z1+w*1.1]]]
  f.hull(G,'y',[blade(-.94,.13,-.3,-.56),blade(-.7,.2,-.3,-.68),blade(-.34,.21,-.3,-.8)],.014,14)
  f.hull(G,'y',[blade(-.2,.05,-.5,-.78),blade(.1,.055,-.5,-.985),blade(.55,.045,-.7,-1.045),blade(1.04,.03,-.96,-1.1)],.008,14)
  f.hull(L,'y',[blade(-.3,.24,-.32,-.84),blade(.1,.22,-.36,-.94),blade(.55,.15,-.56,-1),blade(1,.05,-.9,-1.06)],.014,14)
  f.hull(A,'y',[[-.12,0,-.56,.484,.1,.02],[.1,0,-.61,.462,.17,.02],[.55,0,-.76,.322,.1,.02]],.008,14)
  for(const x of [-.11,.11])f.ram([x,-1.62,-.36],[x,-.8,-.56],.055)
}

// Elbow at the origin, wrist at -y. The hard ridge of the forearm faces +z.
export function forearm(f,s,Ln){
  const q=f.at(O,O,[1,Ln/1.93,1])
  q.hull(F,'y',[[-1.82,0,0,.42,.44,.1],[-1.6,0,0,.5,.54,.12],[-.4,0,0,.58,.66,.15],[-.02,0,0,.5,.56,.13]],.02)
  const core=new Shell('y',[[-1.6,ridge(.36,-.36,.42,.12)],[-1.2,ridge(.41,-.44,.46,.17)],[-.6,ridge(.48,-.5,.52,.22)],[-.1,ridge(.4,-.4,.4,.14)]])
  core.piece(q,G,-1.6,-.1,{bevel:.02})
  // Side plates, set back from the front plate. A ram or a cable runs in the channel between them.
  const [inner,outer]=[-1,1].map(k=>{
    const a=k<0?q.flip(-1):q
    if(k>0)a.hose('rubber',[[.44,-.2,.17],[.53,-.45,.17],[.55,-.75,.17],[.5,-1.15,.13],[.42,-1.42,.12]],.035)
    else jack(a,[.5,-1.4,.12],[.545,-.36,.16],.042)
    return bent(a,A,[[[.52,-.18,.08],[.56,-.02,-.26],[.45,.04,-.44]],[[.6,-.66,.09],[.65,-.62,-.35],[.51,-.58,-.56]],[[.49,-1.4,.06],[.5,-1.5,-.26],[.4,-1.4,-.43]]],
      {t:.08,c:.03,well:k>0&&{at:[1,0],edge:.06,cut:.07,deep:.025}})
  })
  // Wrist plate, tucked under the point of the front plate.
  const wrist=bent(q,A,[
    [[-.45,-1.1,.12],[-.27,-1.16,.38],[0,-1.2,.51],[.27,-1.16,.38],[.45,-1.1,.12]],
    [[-.42,-1.46,.08],[-.25,-1.56,.37],[0,-1.61,.49],[.25,-1.56,.37],[.42,-1.46,.08]]],{t:.07,c:.03})
  // Front plate, folded over the ridge and ending in a point.
  const front=bent(q,L,[
    [[-.5,-.24,.2],[-.31,-.14,.5],[0,-.1,.6],[.31,-.14,.5],[.5,-.24,.2]],
    [[-.6,-.66,.23],[-.37,-.58,.63],[0,-.54,.79],[.37,-.58,.63],[.6,-.66,.23]],
    [[-.5,-1.02,.2],[-.32,-1.12,.54],[0,-1.2,.69],[.32,-1.12,.54],[.5,-1.02,.2]],
    [[-.43,-1.12,.2],[-.23,-1.32,.48],[0,-1.42,.6],[.23,-1.32,.48],[.43,-1.12,.2]]],{t:.09,c:.04,well:{at:[1,2],edge:.05,cut:.07,deep:.03}})
  spur(q)
  // Wrist collar.
  const cuff=new Shell('y',[[-1.86,oct(.3,.32,-.28,.1)],[-1.6,oct(.36,.4,-.34,.12)]])
  cuff.piece(q,W,-1.74,-1.65,{bevel:.014});q.hull(G,'y',[[-1.84,0,0,.3,.44,.08],[-1.72,0,0,.34,.5,.09]],.014)
  if(f.lite){front.on(1,2).plate(A,'z',shape(.2,.42,.06),-.03,.012);return}
  if(front.bed){const {f:p,poly}=front.bed;p.plate(A,'z',insetPoly(poly,.012),-.02,.012,.006);p.grille([0,.04,.012],.12,.22,4,M,.03)}
  front.on(1,1,0,.3).bolt(0,0,0,.02);front.on(1,1,0,-.38).bolt(0,0,0,.02);front.on(1,1,.1,.02,.004).warning(O,.8)
  for(const j of [1,2])wrist.on(0,j,0,-.24).bolt(0,0,0,.02)
  if(outer.bed){const {f:p,poly}=outer.bed;p.plate(G,'z',insetPoly(poly,.012),-.02,.01,.006);p.slash(-.035,.14,.01,.026,.1,'ivory',3);p.grille([0,-.1,.01],.17,.22,3,M,.035)}
  for(const u of [-.3,.3])outer.on(0,0,u,.2).bolt(0,0,0,.02)
  inner.on(0,0).bolt(0,0,0,.02)
  q.hose('rubber',[[.3,-1.3,-.36],[.33,-1.56,-.38],[.24,-1.74,-.3],[.12,-1.86,-.2]],.036).hose('bronze',[[-.2,-1.3,-.4],[-.24,-1.56,-.4],[-.18,-1.74,-.3],[-.06,-1.86,-.2]],.03)
}

// One finger: pts are its joints seen along the hinge, which is z. It curls away from the armoured side, +x or -x.
export function finger(g,pts,z,w,k=1,th=.13){
  for(let i=0;i<pts.length-1;i++){
    const [p,q]=[pts[i],pts[i+1]],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),end=i===pts.length-2
    const a=g.at([p[0],p[1],z],[0,0,Math.atan2(dx,-dy)]).flip(k),r=1-.06*i
    a.disk(G,O,'z',th*.44*r,w*.98,.01,16)
    if(!g.lite){a.disk('bronze',O,'z',th*.24*r,w*1.06,.006,12);a.hull(F,'y',[[-len*(end?.9:.96),-.012,0,th*(end?.44:.66)*r,w*.72,.018],[-len*.1,-.012,0,th*.74*r,w*.8,.02]],.006,14)}
    const mid=[[-len*(end?.72:.6),th*.27,0,th*.62*r,w,.028],[-len*.12,th*.31,0,th*.62*r,w,.028]]
    a.hull(L,'y',[[-len*(end?1.02:.84),th*(end?.06:.25),0,th*(end?.46:.5)*r,w*(end?.66:.86),end?.011:.018],...mid.slice(g.lite?1:0),[th*.14,th*.25,0,th*.4*r,w*.8,.018]],.006,14)
  }
}
// Palm and wrist. The back of the hand is +x, the fingers point down and the index side is +z. n is the length to the
// knuckles. The hinge sits in a fork that comes down the line of the forearm, from the elbow at e.
export function palm(h,n,e){
  h.disk(F,O,'x',.17,.32,.02);h.disk('bronze',O,'x',.13,.37,.012)
  const fork=h.at(O,[Math.atan2(e[2],e[1]),0,0])
  for(const k of [-1,1]){
    fork.flip(k).plate(A,'x',[[-.11,-.2],[.11,-.2],[.2,-.1],[.24,.25],[-.24,.25],[-.2,-.1]],.165,.225,.016)
    boss(h.face([k*.225,0,0],'x',k),.105)
  }
  h.hull(D,'y',[[-n-.03,0,0,.2,.56,.06],[-n*.66,0,0,.26,.62,.08],[-.24,0,-.01,.24,.46,.07],[-.08,0,0,.24,.3,.05]],.014)
  // Flared cuff, back plate and knuckle guard.
  h.hull(A,'y',[[-.36,.01,0,.33,.66,.1],[-.27,.015,0,.4,.7,.12],[-.2,.01,0,.34,.56,.1]],.014,14)
  const back=bent(h,L,[
    [[.13,-.31,.27],[.21,-.29,.11],[.21,-.29,-.12],[.13,-.31,-.27]],
    [[.11,-n*.66,.33],[.225,-n*.64,.12],[.225,-n*.64,-.12],[.11,-n*.66,-.33]],
    [[.09,-n*.86,.3],[.19,-n*.92,.11],[.19,-n*.92,-.11],[.09,-n*.86,-.3]]],{t:.06,c:.024,b:.007})
  h.hull(A,'z',[[-.31,.05,-n,.17,.13,.04],[-.12,.085,-n-.01,.2,.17,.05],[.12,.085,-n-.01,.2,.17,.05],[.31,.05,-n,.17,.13,.04]],.012,14)
  if(!h.lite){back.on(0,1,0,-.1).slash(-.03,0,0,.02,.07,'ivory',3);for(const u of [-.3,.3])back.on(1,1,u,-.1).bolt(0,0,0,.016)}
}
// The left hand: relaxed, half closed.
export function hand(f){
  palm(f,.66,f.joint('elbow.L'))
  ;[[.225,.0,.0],[.075,.03,-.02],[-.075,.05,-.02],[-.225,.09,.03]].forEach(([z,c,up])=>finger(f,[[.02,-.68+up*.6],[-.01-c*.4,-.97+up],[-.17-c,-1.16+up],[-.34-c,-1.13+up*1.4]],z,.135))
  finger(f.at([-.06,-.26,.3],[.25,-.9,-.1]),[[0,0],[.05,-.28],[0,-.5],[-.06,-.68]],0,.16,1,.15)
}

// Twin guns on the outside of the left forearm. The elbow is the origin and the muzzles point along -y.
export function wristguns(f){
  const box=new Shell('y',[[-1.5,oct(.13,.27,-.17,.05,.73)],[-1.2,oct(.17,.33,-.23,.07,.74)],[-.62,oct(.18,.33,-.25,.08,.75)],[-.3,oct(.12,.22,-.16,.05,.74)]]),e=edges(box)
  box.piece(f,A,-1.5,-1.24,{bevel:.014}).piece(f,L,-1.2,-.62,{bevel:.018}).piece(f,G,-.58,-.3,{bevel:.016})
  for(const y of [-1.3,-.66])f.pad(D,[.56,y,.04],.16,.18,.34,.04,.012)
  // Ammunition box behind, with the belt curling out of it and into the receiver.
  f.hull(G,'y',[[-1.02,.75,-.5,.3,.34,.06],[-.94,.75,-.5,.36,.42,.07],[-.5,.75,-.52,.36,.42,.07],[-.42,.75,-.52,.3,.34,.06]],.014,14)
  f.hull(M,'y',[[-.66,.75,-.51,.38,.44,.075],[-.58,.75,-.51,.38,.44,.075]],.006,14)
  for(let i=0;i<8;i++){const a=.1+i*.36,p=[-1.02-.16*Math.sin(a),-.33-.17*Math.cos(a)];f.disk('bronze',[.75,...p],'x',.034,.26,.008,10);if(i%2)f.at([.75,...p],[a,0,0]).pad(D,O,.12,.1,.09,.02,.006)}
  if(f.lite)return
  const o=box.on(f,e.out,-.9,.5);o.panel(A,shape(.3,.38,.06),-.03,.024,.014,.018,.006);o.grille([0,.05,.024],.18,.18,4,M,.03);o.slash(-.05,-.11,.024,.02,.07,'amber',3)
  box.rivets(f,e.out,-.46,[.25,.75],.018);f.face([.93,-.8,-.5],'x').warning(O,.9)
}
// Their barrels in a slotted blue shroud, tied together by a clamp near the muzzles. The pair is turned, so that both
// show from the front and from the side.
export const FRONT=[.735,-1.5,.05]
export function front(f){
  const pair=f.at([.735,0,.05],[0,-.52,0])
  for(const k of [-1,1]){
    const b=pair.at([0,0,k*.145],[Math.PI/2,0,0])
    b.turn(F,O,'z',[[.05,1.47],[.066,1.5],[.066,2.66],[.05,2.66]],20);b.disk('gap',[0,0,2.96],'z',.052,.03,.004,16)
    b.turn(D,O,'z',[[.05,2.62],[.082,2.62],[.092,2.65],[.092,3.02],[.08,3.05],[.052,3.05],[.052,2.93]],20)
    if(!f.lite)for(let i=0;i<6;i++)b.at(O,[0,0,i*Math.PI/3]).pad('gap',[.092,0,2.83],.02,.036,.2,.01,.003)
    for(const [m,z,r,l] of [['bronze',2.1,.082,.04],['nickel',2.6,.078,.03]])b.disk(m,[0,0,z],'z',r,l,.008,20)
  }
  pair.hull(L,'y',[[-1.98,0,0,.17,.45,.05],[-1.9,0,0,.21,.53,.07],[-1.62,0,0,.22,.55,.07],[-1.54,0,0,.18,.47,.05]],.012,14)
  pair.hull(D,'y',[[-2.36,0,0,.16,.42,.05],[-2.33,0,0,.2,.47,.06],[-2.26,0,0,.2,.47,.06],[-2.23,0,0,.16,.42,.05]],.008,14);boss(pair.face([.1,-2.295,0],'x'),.05)
  if(!f.lite)for(const i of [-1,0,1])pair.at([.11,-1.76,i*.13],[.35,0,0]).pad('gap',O,.012,.2,.045,.01,.003)
}
