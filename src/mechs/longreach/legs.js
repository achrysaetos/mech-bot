// Long blade legs: dark machinery inside, thin faceted plates outside, and a ground spade on each calf.
import {O} from '../../mech/forge.js'
import {Shell} from '../../mech/plating.js'
import {loft, insetPoly, smoothShade, recalcNormals} from '../../../geometry-quality-kit/procedural-mesh.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite',R='rubber',B='bronze',N='nickel'
const mix=(a,b,k)=>a.map((n,i)=>n+(b[i]-n)*k)
const SPACE={y:(u,v,t)=>[u,t,v],z:(u,v,t)=>[u,v,t]}

// A limb shell from half outlines [y,[x,z],...] that run from the front ridge to the back. Edges are
// numbered from the ridge round the inner side to the back and home along the outer side.
const limb=(rows,axis='y')=>new Shell(axis,rows.map(([t,...half])=>{
  const side=half.filter(p=>p[0]>0)
  return [t,[...half.filter(p=>!p[0]),...side.map(([x,z])=>[-x,z]),...side.reverse()]]
}))
// A plate that lies on a shell. lo and hi are its ends: a height, or [height at v=0, slope along v, slope
// along u] for a swept cut. from and to say how far round it goes, in edges. Without them it is solid.
function skin(f,mat,sh,lo,hi,{from,to,t=.08,grow=0,ch=.03,bevel=.012}={}){
  if(f.lite)ch=bevel=0
  const n=sh.secs[0][1].length,a=[].concat(lo,0,0),b=[].concat(hi,0,0),cut=(c,[u,v])=>c[0]+c[1]*v+c[2]*u
  // A point on the outline at s edges from the ridge, `slide` metres further on and `out` metres off the face.
  const spot=(p,s,slide,out)=>{
    const i=Math.floor(s),[q,r]=[p[(i+n)%n],p[(i+1+n)%n]],l=Math.hypot(r[0]-q[0],r[1]-q[1]),x=(r[0]-q[0])/l,y=(r[1]-q[1])/l,d=(s-i)*l+slide
    return [q[0]+x*d+y*out,q[1]+y*d-x*out]
  }
  const turn=[];for(let i=Math.floor(from)+1;i<to-1e-6;i++)turn.push(i%n)
  // The outline of the plate at height y, with its face pressed in by k.
  const outline=(y,k)=>{
    const face=sh.cut(y,grow-k)
    if(from===undefined)return face
    const p=sh.cut(y),back=sh.cut(y,grow-t),end=to-1e-6
    return [...ch?[spot(p,from,0,grow-ch)]:[],spot(p,from,.8*ch,grow-k),...turn.map(i=>face[i]),spot(p,end,-.8*ch,grow-k),...ch?[spot(p,end,0,grow-ch)]:[],
      spot(p,end,0,grow-t),...turn.toReversed().map(i=>back[i]),spot(p,from,0,grow-t)]
  }
  // Every corner becomes a narrow facet that catches the light.
  const ring=(y,k)=>{
    const p=outline(y,k),m=p.length
    return bevel?p.flatMap((q,i)=>[m-1,1].map(j=>{const r=p[(i+j)%m];return mix(q,r,Math.min(.24,bevel/Math.hypot(r[0]-q[0],r[1]-q[1])))})):p
  }
  // Where each line of the shell meets a cut.
  const meet=(c,k)=>ring(c[0],k).map((_,i)=>{let y=c[0];for(let j=0;j<14;j++)y=cut(c,ring(y,k)[i]);return y})
  const row=(ys,k)=>ys.map((y,i)=>[...ring(y,k)[i],y])
  const cap=(c,s)=>{const p=row(meet(c,.8*ch),.8*ch);return [insetPoly(p,bevel*.5).map(q=>[...q,cut(c,q)]),p.map(([u,v,y])=>[u,v,y+s*bevel*.5])]}
  const l=meet(a,0).map(y=>y+ch*1.1),h=meet(b,0).map(y=>y-ch*1.1),inner=sh.secs.map(s=>s[0]).filter(y=>y>Math.min(...l)+.05&&y<Math.max(...h)-.05)
  const rows=[row(l,0),...inner.map((y,j)=>row(l.map((v,i)=>Math.min(h[i]-.02*(inner.length-j),Math.max(v+.02*(j+1),y))),0)),row(h,0)]
  if(bevel)rows.unshift(...cap(a,1)),rows.push(...cap(b,-1).reverse())
  const m=loft(rows.map(r=>r.map(p=>SPACE[sh.axis](...p))),{closeV:true}),k=rows[0].length,all=rows[0].map((_,i)=>i)
  m.faces.push([...all].reverse(),all.map(i=>i+m.verts.length-k))
  recalcNormals(m)
  f.add(mat,smoothShade(m,14),'skin')
}
// A chevron end that crosses the ridge (at depth z) at y, and climbs by `rise` for each metre back.
const vee=(y,z,rise)=>[y+rise*z,-rise]
const pins=(f,pts,z=0,r=.02)=>{for(const [x,y] of pts)f.bolt(x,y,z,r)}
const both=(f,draw)=>{for(const s of [-1,1])draw(f.flip(s),s)}

export function thigh(f){
  // Edges 6 and 2 are the sides, 8 and 0 the slanted fronts, 9 the narrow front.
  const g=limb([
    [.5,[.08,.42],[.21,.29],[.29,.02],[.26,-.18],[.14,-.28]],[1.05,[.09,.55],[.29,.37],[.4,.03],[.36,-.24],[.18,-.38]],[1.95,[.12,.63],[.37,.42],[.48,.02],[.43,-.3],[.22,-.46]],
    [2.45,[.12,.58],[.36,.38],[.47,0],[.42,-.3],[.22,-.44]],[2.9,[.1,.42],[.27,.25],[.38,-.03],[.34,-.26],[.18,-.36]]
  ])
  // Machinery: hip drum, spar and collars.
  f.disk(F,[-.02,2.956,0],'x',.43,.7,.03,36)
  for(const x of [-.25,.21])f.disk(B,[x,2.956,0],'x',.45,.07,.012,36)
  f.face([.335,2.956,0],'x').hub(O,.26,M,6)
  f.hull(D,'y',[[.52,0,.03,.42,.5,.12],[1.1,0,.03,.52,.62,.15],[2.0,0,.02,.64,.72,.18],[2.7,0,0,.6,.62,.17]],.025)
  f.disk(F,[0,.33,0],'y',.24,.5,.02,28);f.disk(N,[0,.43,0],'y',.27,.05,.01,28);f.disk(D,[0,.5,.01],'y',.32,.07,.012,28)
  // One long front blade that tapers to the knee, under a hip guard.
  skin(f,L,g,vee(.52,.44,1.1),vee(1.92,.63,.75),{from:7.12,to:11.88,ch:.035})
  skin(f,G,g,vee(1.7,.63,.75),vee(2.1,.63,.75),{from:7.2,to:11.8,grow:-.02,t:.05,ch:.01})
  skin(f,L,g,vee(1.97,.63,.75),[2.72,-.2],{from:7.1,to:11.9,grow:.035,t:.09,ch:.035})
  both(f,q=>{pins(g.on(q,8,2.5,.7,.035),[[0,0]]);pins(g.on(q,7,2.42,.55,.035),[[0,0]]);pins(g.on(q,8,1.02,.16),[[0,0]],0,.017)})
  g.on(f,9,1.72,.5).ticks([0,0,0],.11,M)
  // Swept side plates.
  both(f,q=>skin(q,A,g,[1.02,-1.1],[2.4,.7],{from:5.45,to:6.94,grow:.02,ch:.03}))
  const o=g.on(f,6,1.72,.48,.02)
  o.panel(G,[[-.12,-.42],[-.12,.3],[-.05,.4],[.12,.4],[.12,-.3],[.05,-.42]],-.03,.02,.014,.018,.006);o.grille([0,.05,.02],.16,.46,6,M,.035);pins(o,[[0,-.33]],.02,.014)
  const p=g.on(f,8,1.3,.5);p.panel(A,[[-.07,-.4],[-.1,.26],[-.04,.36],[.1,.36],[.1,-.26],[.05,-.4]],-.03,.016,.013,.016,.005);pins(p,[[-.02,-.3],[.03,.27]],.016,.014)
  // Rams and lines down the open back.
  both(f,q=>{
    q.ram([.17,.36,-.3],[.22,1.95,-.5],.075)
    for(const [x,y,z] of [[.17,.36,-.3],[.22,1.95,-.5]]){q.disk(M,[x,y,z],'x',.115,.2,.012,24);q.face([x+.105,y,z],'x').bolt(0,0,0,.04)}
    q.hose(R,[[.07,.3,-.26],[.08,.9,-.44],[.08,1.6,-.5],[.06,2.4,-.36]],.04)
  })
  for(const y of [1.0,1.6])f.pad(M,[0,y,-.38],.28,.09,.2,.03,.008)
}

export function knee(f){
  f.disk(D,O,'x',.34,.8,.03,36)
  // Edge 2 is the back of the blade, 1 and 3 its narrow sides, 0 and 4 its two faces.
  const cap=limb([
    [-1.02,[0,.64],[.05,.56],[.05,.47]],[-.5,[0,.88],[.23,.58],[.22,.42]],[.08,[0,.96],[.32,.55],[.31,.37]],
    [.5,[0,.76],[.25,.42],[.24,.27]],[.98,[0,.42],[.05,.33],[.05,.24]]
  ])
  skin(f,G,cap,-.6,.72,{grow:-.05,ch:.02})
  skin(f,A,cap,-1.0,vee(-.46,.86,-.55),{ch:.025})
  skin(f,L,cap,vee(-.42,.86,-.55),.95,{ch:.03})
  // Dark crest down the ridge.
  skin(f,A,cap,vee(.0,.95,-1.2),vee(.7,.62,-.6),{from:4.68,to:5.32,grow:.02,t:.045,ch:.02})
  both(f,q=>{
    // Pale lining behind the blade.
    skin(q,W,cap,[-.62,.55],.84,{from:3.02,to:3.4,grow:.016,t:.06,ch:.008,bevel:.006})
    pins(cap.on(q,4,-.24,.3),[[0,0]]);pins(cap.on(q,4,.66,.4),[[0,0]],0,.017)
    q.disk(B,[.33,0,0],'x',.37,.06,.012,36);q.disk(F,[.43,0,0],'x',.34,.12,.02,36);q.face([.5,0,0],'x').hub(O,.21,M,6)
    q.plate(G,'x',[[-.1,.2],[.24,.3],[.46,.2],[.5,-.28],[.3,-.36],[-.1,-.2]],.25,.38,.02)
  })
}

export function shin(f){
  // Edges 6 and 2 are the sides, 8 and 0 the two faces of the greave.
  const g=limb([
    [.3,[0,.4],[.19,.25],[.27,.02],[.25,-.2],[.13,-.32]],[.95,[0,.52],[.25,.32],[.34,.04],[.31,-.26],[.16,-.42]],[2.15,[0,.72],[.35,.42],[.5,.04],[.45,-.36],[.22,-.58]],
    [2.7,[0,.7],[.34,.4],[.49,.02],[.44,-.36],[.22,-.56]],[3.25,[0,.52],[.26,.28],[.39,-.02],[.34,-.3],[.18,-.42]]
  ])
  // Spar between the ankle and the knee, with a fork round the knee drum.
  f.hull(F,'y',[[-.05,0,0,.34,.36,.1],[.3,0,.02,.4,.44,.12],[.7,0,.03,.46,.52,.13]],.02)
  f.hull(D,'y',[[.6,0,.03,.4,.5,.12],[1.2,0,0,.56,.7,.16],[2.2,0,-.02,.7,.86,.2],[3.1,0,-.02,.56,.62,.16]],.025)
  f.hull(F,'y',[[2.5,0,.26,.5,.5,.14],[3.0,0,.2,.46,.42,.12]],.02);f.at([0,3.0,.2],[-Math.PI/2,0,0]).grille(O,.34,.26,4,M,.03)
  f.hull(D,'y',[[3.0,0,0,.4,.44,.1],[3.42,0,0,.36,.34,.09]],.015);f.hull(M,'y',[[.33,0,.02,.43,.47,.125],[.4,0,.02,.44,.48,.125]],.01)
  both(f,q=>q.plate(F,'x',[[-.3,2.95],[.3,2.95],[.24,3.6],[.12,3.8],[-.12,3.8],[-.24,3.6]],.2,.245,.012))
  // Greave in two plates, split by a pale chevron.
  const wide={from:7.12,to:10.88}
  skin(f,L,g,vee(.5,.42,1.15),vee(1.2,.57,1.15),wide)
  skin(f,W,g,vee(1.225,.57,1.15),vee(1.27,.57,1.15),{...wide,grow:.012,t:.07,ch:.008,bevel:.006})
  skin(f,L,g,vee(1.295,.58,1.15),vee(2.86,.66,.5),{...wide,grow:.035,t:.11,ch:.04})
  g.on(f,8,1.0,.5).ticks([0,0,0],.12,M)
  both(f,q=>{for(const [y,u] of [[2.86,.5],[1.72,.25]])pins(g.on(q,8,y,u,.035),[[0,0]]);pins(g.on(q,8,.86,.3),[[0,0]],0,.017)})
  // Calf plates, swept back.
  both(f,q=>skin(q,A,g,[1.05,-1.1],[3.0,.8],{from:5.5,to:6.94,grow:.035,ch:.03}))
  const o=g.on(f,6,2.0,.5,.035)
  o.grille([0,.3,0],.2,.62,8,M,.04);o.slash(-.06,-.42,0,.04,.16,'ivory',3)
  for(const [y,u] of [[2.74,.7],[1.36,.5]])g.on(f,6,y,u,.035).bolt(0,0,0,.02)
  both(f,q=>{const p=g.on(q,8,2.3,.5,.035);p.panel(A,[[-.1,-.42],[-.13,.3],[-.05,.42],[.13,.42],[.13,-.28],[.04,-.42]],-.03,.018,.014,.018,.006);pins(p,[[-.05,-.32],[.07,.32]],.018,.016)})
  // Open back: slim rams on pins, and lines.
  both(f,q=>{
    q.ram([.2,.62,-.3],[.27,2.45,-.5],.055)
    for(const [x,y,z] of [[.2,.62,-.3],[.27,2.45,-.5]])q.disk(M,[x,y,z],'x',.09,.15,.012,20)
    q.hose(R,[[.1,.4,-.14],[.13,1.0,-.4],[.14,1.9,-.5],[.12,2.9,-.3]],.035)
  })
  for(const y of [1.35,2.05])f.pad(M,[0,y,-.4],.34,.08,.16,.03,.008)
  // Ground spade: hinged behind the knee, driven down by a ram.
  const q=f.at([0,2.74,-.74],[.12,Math.PI,0]),z=limb([
    [-2.5,[0,.12],[.05,.07],[.04,0]],[-1.9,[0,.2],[.3,.06],[.28,-.01]],[-1.45,[0,.22],[.36,.06],[.34,-.01]],[-.7,[0,.18],[.22,.05],[.2,-.02]],[-.05,[0,.13],[.14,.05],[.12,-.03]]
  ])
  skin(q,G,z,-2.47,vee(-1.86,.2,1.2),{ch:.014});skin(q,A,z,vee(-1.82,.2,1.2),-.08,{ch:.022})
  skin(q,F,limb([[-1.74,[.012,.24],[.03,.21],[.03,.1]],[-1.3,[.024,.31],[.065,.24],[.065,.1]],[-.5,[.03,.27],[.08,.2],[.08,.05]],[.1,[.03,.2],[.085,.14],[.085,-.02]]]),[-1.62,-.5],.06,{ch:.012})
  q.disk(F,O,'x',.13,.4,.016,24)
  both(q,(p,s)=>{
    p.disk(B,[.26,0,0],'x',.09,.08,.01,20)
    const e=z.on(p,4,-1.42,.45);e.pad('gap',O,.05,.5,.012,.02,.003);if(s>0)z.on(p,4,-2.0,.5).slash(-.05,.04,0,.03,.1,'amber',3)
    // Folded wings.
    p.at([.35,-1.5,0],[0,1.15,0]).plate(G,'z',[[0,.42],[.2,.3],[.24,-.1],[.1,-.42],[0,-.46]],-.02,.02,.01)
    for(const y of [-1.25,-1.75])p.link(N,[.34,y-.08,.03],[.34,y+.08,.03],.03,.006,12)
  })
  both(f,p=>p.plate(F,'x',[[-.84,2.68],[-.8,2.84],[-.68,2.86],[-.3,2.72],[-.3,2.3],[-.44,2.36],[-.72,2.62]],.2,.255,.014))
  f.ram([0,.95,-.24],[0,1.8,-.84],.07);f.disk(M,[0,.95,-.26],'x',.11,.24,.012,20)
}

export function foot(f){
  // Ankle drum, keel and toe hinge.
  f.disk(D,[0,.86,0],'x',.31,.66,.03,36);for(const x of [-.24,.24])f.disk(B,[x,.86,0],'x',.325,.06,.012,36)
  f.hull(F,'z',[[-.7,0,.3,.36,.3,.09],[-.2,0,.4,.5,.52,.14],[.3,0,.4,.54,.5,.14],[.86,0,.3,.5,.3,.09]],.02)
  f.disk(D,[0,.3,.66],'x',.17,.9,.02,28)
  // Instep: a pointed tongue over the ankle, with a second plate under its tip.
  const i=limb([[.2,[0,1.12],[.17,.96],[.32,.62],[.3,.4]],[1.45,[0,.55],[.12,.47],[.25,.35],[.21,.27]]],'z')
  skin(f,A,i,.3,[1.12,.55],{grow:-.035,ch:.025});skin(f,L,i,[.18,.2],[.62,.62],{ch:.035})
  both(f,q=>{
    for(const z of [.42,.72])i.on(q,5,z,.3).bolt(0,0,0,.022)
    // Two long toes with chisel tips.
    const t=q.at([.23,0,.62],[0,.05,0]),toe=new Shell('z',[
      [0,[[-.17,.13],[.21,.13],[.23,.3],[.11,.5],[-.11,.5],[-.17,.42]]],
      [1.62,[[-.14,.09],[.07,.09],[.08,.14],[.03,.19],[-.11,.19],[-.14,.16]]]
    ])
    skin(t,L,toe,[.24,-.5],[1.22,-.5],{ch:.028});skin(t,G,toe,[1.26,-.5],[1.66,-.7],{ch:.02})
    toe.on(t,3,.98,.5).slash(-.03,0,0,.028,.1,'ivory',2);toe.on(t,3,1.42,.5).bolt(0,0,0,.022);toe.on(t,2,.62,.5).bolt(0,0,0,.02)
    skin(t,A,toe,[-.04,-.3],[.46,-.7],{from:1.3,to:5.5,grow:.035,t:.1,ch:.03})
    t.hull(D,'z',[[0,.02,.1,.33,.1,.02],[1.5,-.035,.09,.17,.08,.02]],.01)
    if(f.lite)t.hull(R,'z',[[0,.015,.035,.34,.07,.01],[1.45,-.03,.035,.18,.07,.01]])
    else for(let k=0;k<6;k++)t.pad(R,[.015-.009*k,.035,.1+k*.255],.35-.033*k,.07,.16,.015,.006)
    // Ankle guard with its hub, and a folded claw.
    q.plate(A,'x',[[-.4,.46],[-.3,1.0],[-.02,1.2],[.22,1.04],[.6,.62],[.56,.4],[.1,.32]],.35,.44,.03)
    q.face([.45,.86,0],'x').hub(O,.19,M,6);pins(q.face([.44,.6,.2],'x'),[[-.24,-.04],[.32,.0]],0,.022)
    q.disk(F,[.47,.3,.66],'x',.13,.08,.014,24);q.face([.53,.3,.66],'x').hub(O,.095,M,0)
    q.disk(M,[.46,.38,-.04],'x',.085,.14,.012,20);q.plate(G,'x',[[.12,.4],[.02,.5],[-.14,.48],[-.4,.26],[-.56,.02],[-.46,.02],[-.24,.16],[.06,.27]],.47,.57,.018)
    q.face([.575,.38,-.04],'x').bolt(0,0,0,.05,B)
    q.ram([.24,.42,-.66],[.24,.84,-.28],.05);q.disk(M,[.24,.42,-.66],'x',.075,.12,.01,20)
  })
  // Heel shoe and a tall Achilles blade.
  const h=limb([[-1.36,[0,.28],[.1,.24],[.16,.15],[.14,.1]],[-.45,[0,.6],[.18,.5],[.3,.24],[.27,.1]]],'z')
  skin(f,G,h,[-1.36,.3],-.45,{ch:.025})
  if(f.lite)f.pad(R,[0,.055,-.9],.4,.11,.76,.015)
  else for(let k=0;k<4;k++)f.pad(R,[0,.055,-1.2+k*.2],.3+k*.06,.11,.13,.015,.006)
  f.link(F,[0,.42,-.52],[0,.73,-.84],.07,.012,16)
  const b=f.at(O,[0,Math.PI,0]),c=limb([[.2,[0,1.36],[.17,1.16],[.3,.7]],[1.3,[0,.58],[.13,.46],[.24,.2]]])
  skin(b,L,c,[.92,-.42],[.62,.72],{from:3.1,to:6.9,t:.07,ch:.03})
  skin(b,A,c,[1.0,-.42],[.7,.72],{from:3.4,to:6.6,grow:-.03,t:.05,ch:.012,bevel:.006})
}
