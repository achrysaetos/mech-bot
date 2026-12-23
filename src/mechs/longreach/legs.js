// Long blade legs: dark machinery inside, thin faceted plates outside, and a ground spade on each calf.
import {O, mix} from '../../mech/forge.js'
import {Shell} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {rungs, seam} from '../thunderhead/kit.js'
import {loft, insetPoly, smoothShade, recalcNormals} from '../../../geometry-quality-kit/procedural-mesh.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite',R='rubber',B='bronze',N='nickel'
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
const both=(f,draw)=>{for(const s of [-1,1])draw(f.flip(s),s)}
// A plain joint cover, for the small joints and the sides that face the other leg.
function dial(f,r,n=20){
  const g=f.at(O,O,[r,r,r])
  for(const [mat,z,a,l] of [[M,0,.95,.3],[F,.17,.46,.14],...f.lite?[]:[[D,-.1,1,.3],[B,.12,.62,.1],[N,.24,.2,.08]]])g.disk(mat,[0,0,z],'z',a,l,.04,n)
}
// A slim ram, for places too narrow for a full one.
function strut(f,p,q,r){for(const [m,a,b,k] of [['chrome',.1,.95,.62],[B,0,.52,1],[N,.46,.54,1.2],[F,.9,1,1.1]])f.link(m,mix(p,q,a),mix(p,q,b),r*k,.006,12)}

export function thigh(f,s){
  // Edges 6 and 2 are the sides, 7 and 1 turn to the front, 8 and 0 are the slanted fronts, 9 the narrow front.
  const g=limb([
    [.5,[.08,.42],[.21,.29],[.29,.02],[.26,-.18],[.14,-.28]],[1.05,[.09,.55],[.29,.37],[.4,.03],[.36,-.24],[.18,-.38]],[1.95,[.12,.63],[.37,.42],[.48,.02],[.43,-.3],[.22,-.46]],
    [2.45,[.12,.58],[.36,.38],[.47,0],[.42,-.3],[.22,-.44]],[2.9,[.1,.42],[.27,.25],[.38,-.03],[.34,-.26],[.18,-.36]]
  ])
  // Machinery: hip drum, spar and collars.
  f.disk(F,[-.02,2.956,0],'x',.43,.7,.03,28)
  for(const x of [-.25,.21])f.disk(B,[x,2.956,0],'x',.45,.07,.012,32)
  dial(f.face([.335,2.956,0],'x'),.26,28)
  f.hull(D,'y',[[.52,0,.03,.42,.5,.12],[1.1,0,.03,.52,.62,.15],[2.0,0,.02,.64,.72,.18],[2.7,0,0,.6,.62,.17]],.025)
  f.disk(F,[0,.33,0],'y',.24,.5,.02,24);f.disk(N,[0,.43,0],'y',.27,.05,.01,28);f.disk(D,[0,.5,.01],'y',.32,.07,.012,28)
  // One long front blade that tapers to the knee, under a hip guard.
  skin(f,L,g,vee(.52,.44,1.1),vee(1.92,.63,.75),{from:7.6,to:11.4,grow:.03,t:.09,ch:.035})
  skin(f,G,g,vee(1.7,.63,.75),vee(2.1,.63,.75),{from:7.65,to:11.35,grow:-.01,t:.06,ch:.01})
  skin(f,A,g,vee(1.97,.63,.75),[2.72,-.2],{from:7.2,to:11.8,grow:.055,t:.09,ch:.035})
  both(f,q=>{pin(g.on(q,8,2.5,.7,.055),[[0,0]]);pin(g.on(q,7,2.42,.55,.055),[[0,0]]);pin(g.on(q,8,1.02,.16,.03),[[0,0]],0,.017)})
  g.on(f,9,1.72,.5,.03).ticks([0,0,0],.11,M);seam(g.on(f,0,1.42,.5,.03),[-.13,.3],[.02,.14],[.02,-.34])
  const p=g.on(f,8,1.4,.42,.03);p.panel(L,[[-.07,-.38],[-.1,.2],[-.04,.3],[.1,.3],[.1,-.24],[.04,-.38]],-.03,.018,.013,.016,.006)
  p.slash(-.04,.1,.018,.022,.16,'gap',3);pin(p,[[-.015,-.27]],.018,.015)
  // Side plates that step under the blade, with a bolted strip on the edge and a pipe in the gap.
  both(f,q=>{
    skin(q,A,g,[1.02,-1.1],[2.4,.7],{from:5.45,to:7.26,ch:.03})
    if(f.lite)return
    skin(q,G,g,[1.2,-.9],[1.96,.3],{from:6.9,to:7.2,grow:.028,t:.05,ch:.01,bevel:.006})
    for(const y of [1.26,1.48,1.7,1.92])g.on(q,7,y,.1,.028).bolt(0,0,0,.02)
    q.hose(B,[[.2,.5,.1],[.24,.66,.14],[.295,1.05,.165],[.375,1.95,.185],[.36,2.4,.15]],.03)
    for(const y of [.86,1.4])g.on(q,7,y,.42,-.07).pad(M,O,.13,.07,.09,.02,.008)
  })
  const o=g.on(f,6,1.72,.48)
  if(s>0)rungs(o,4,-.4,{w:.34,pitch:.3,out:.11})
  else{o.panel(G,[[-.12,-.42],[-.12,.3],[-.05,.4],[.12,.4],[.12,-.3],[.05,-.42]],-.03,.02,.014,.018,.006);o.grille([0,.05,.02],.16,.46,6,M,.035);pin(o,[[0,-.33]],.02,.014)}
  // Rams and lines down the open back.
  both(f,q=>{
    q.ram([.17,.36,-.3],[.22,1.95,-.5],.075)
    for(const [x,y,z] of [[.17,.36,-.3],[.22,1.95,-.5]]){q.disk(M,[x,y,z],'x',.115,.2,.012,24);q.face([x+.105,y,z],'x').bolt(0,0,0,.04)}
    q.hose(R,[[.07,.2,-.2],[.08,.9,-.44],[.08,1.6,-.5],[.06,2.4,-.36]],.04)
    if(!f.lite)q.hose(R,[[.29,.14,-.18],[.34,.5,-.42],[.35,.95,-.36],[.34,1.4,-.2]],.034)
  })
  for(const y of [1.0,1.6])f.pad(M,[0,y,-.38],.28,.09,.2,.03,.008)
}

export function knee(f,s){
  f.disk(D,O,'x',.34,.76,.02,28)
  // Edge 2 is the back of the blade, 1 and 3 its narrow sides, 0 and 4 its two faces.
  const cap=limb([
    [-1.02,[0,.64],[.05,.56],[.05,.47]],[-.5,[0,.88],[.22,.58],[.21,.42]],[.08,[0,.96],[.3,.55],[.29,.4]],
    [.5,[0,.76],[.24,.42],[.23,.27]],[.98,[0,.42],[.05,.33],[.05,.24]]
  ])
  skin(f,G,cap,-.6,.72,{grow:-.05,ch:.02})
  // The right one kneels, so a steel shoe takes the place of the point.
  skin(f,A,cap,s<0?-.8:-1.0,vee(-.46,.86,-.55),{ch:.025})
  skin(f,L,cap,vee(-.42,.86,-.55),.95,{ch:.03})
  // Dark crest down the ridge.
  skin(f,A,cap,vee(.0,.95,-1.2),vee(.7,.62,-.6),{from:4.68,to:5.32,grow:.02,t:.045,ch:.02})
  both(f,(q,s)=>{
    // Pale lining behind the blade.
    skin(q,W,cap,[-.62,.55],.84,{from:3.02,to:3.4,grow:.016,t:.06,ch:.008,bevel:.006})
    pin(cap.on(q,4,-.24,.3),[[0,0]]);pin(cap.on(q,4,.66,.4),[[0,0]],0,.017)
    // Rings and hub beside the blade, on a slim arm, with a small ram in front of them.
    q.plate(G,'x',[[-.12,.14],[.2,.2],[.32,.42],[.44,.42],[.48,.3],[.48,-.4],[.44,-.54],[.34,-.52],[.24,-.24],[-.12,-.14]],.19,.255,.016)
    q.disk(B,[.415,0,0],'x',.365,.07,.012,32);q.disk(D,[.45,0,0],'x',.3,.06,.008,28);q.disk(F,[.51,0,0],'x',.35,.08,.02,32)
    const h=q.face([.56,0,0],'x');s>0?h.hub(O,.21,M,6):dial(h,.21,24)
    if(f.lite)return
    strut(q,[.31,-.46,.4],[.34,.33,.4],.05)
    for(const [x,y] of [[.29,-.47],[.31,.34]])q.disk(M,[x,y,.4],'x',.066,.13,.01,16)
  })
}

export function shin(f,s){
  // Edges 6 and 2 are the sides, 7 and 1 turn to the front, 8 and 0 are the two faces of the greave.
  const g=limb([
    [.3,[0,.4],[.19,.25],[.27,.02],[.25,-.2],[.13,-.32]],[.95,[0,.52],[.25,.32],[.34,.04],[.31,-.26],[.16,-.42]],[2.15,[0,.72],[.35,.42],[.5,.04],[.45,-.36],[.22,-.58]],
    [2.7,[0,.7],[.34,.4],[.49,.02],[.44,-.36],[.22,-.56]],[3.25,[0,.52],[.26,.28],[.39,-.02],[.34,-.3],[.18,-.42]]
  ])
  // Spar between the ankle and the knee, with a fork round the knee drum.
  f.hull(F,'y',[[-.05,0,0,.34,.36,.1],[.3,0,.02,.4,.44,.12],[.7,0,.03,.46,.52,.13]],.02)
  f.hull(D,'y',[[.6,0,.03,.4,.5,.12],[1.2,0,0,.56,.7,.16],[2.2,0,-.02,.7,.86,.2],[3.1,0,-.02,.56,.62,.16]],.025)
  f.hull(F,'y',[[2.5,0,.26,.5,.5,.14],[3.0,0,.2,.46,.42,.12]],.02);f.at([0,3.0,.2],[-Math.PI/2,0,0]).grille(O,.34,.26,4,M,.03)
  f.hull(D,'y',[[3.0,0,0,.4,.44,.1],[3.42,0,0,.36,.34,.09]],.015);f.hull(M,'y',[[.33,0,.02,.43,.47,.125],[.4,0,.02,.44,.48,.125]],.01)
  both(f,q=>q.plate(F,'x',[[-.3,2.95],[.3,2.95],[.24,3.6],[.12,3.8],[-.12,3.8],[-.24,3.6]],.16,.21,.012))
  // Greave: two plates split by a pale chevron, under a wide collar below the knee.
  const face={from:7.76,to:10.24}
  skin(f,A,g,vee(.5,.42,1.15),vee(1.2,.57,1.15),{...face,grow:.02,t:.09})
  skin(f,W,g,vee(1.225,.57,1.15),vee(1.27,.57,1.15),{...face,grow:.032,t:.08,ch:.008,bevel:.006})
  skin(f,L,g,vee(1.295,.58,1.15),vee(2.6,.66,.5),{...face,grow:.045,t:.11,ch:.035})
  skin(f,L,g,vee(2.24,.72,.9),vee(2.84,.66,.5),{from:7.25,to:10.75,grow:.115,t:.11,ch:.04})
  g.on(f,8,1.0,.5,.02).ticks([0,0,0],.12,M);seam(g.on(f,0,1.95,.5,.045),[-.2,.2],[.08,.05],[.08,-.4]);if(s>0)g.on(f,8,2.5,.36,.115).warning(O,1.1)
  both(f,q=>{pin(g.on(q,8,2.72,.42,.115),[[0,0]]);pin(g.on(q,8,1.72,.2,.045),[[0,0]]);pin(g.on(q,8,.86,.3,.02),[[0,0]],0,.017)})
  // A dark crest runs out from under the collar, with a slot that a spanner fits.
  skin(f,A,g,vee(1.5,.6,1.15),vee(2.36,.72,.9),{from:8.8,to:9.2,grow:.068,t:.05,ch:.014,bevel:.006})
  f.at([0,1.94,.772],[.165,0,0]).pad('gap',O,.026,.3,.05,.008,.003)
  // Calf plates, swept back, with louvres.
  both(f,q=>{
    skin(q,A,g,[1.05,-1.1],[2.96,.6],{from:5.5,to:7.62,ch:.03})
    g.on(q,7,1.86,.33).grille(O,.17,.78,6,M,.04)
  })
  const o=g.on(f,6,2.0,.5)
  // The crew climbs up the outer side of the left leg.
  if(s>0)rungs(g.on(f,6,1.95,.5),6,-.8,{w:.34,pitch:.3,out:.11})
  else{
    o.panel(L,[[-.13,-.3],[-.13,.42],[-.02,.62],[.14,.62],[.14,-.12],[.04,-.3]],-.03,.022,.014,.018,.008)
    pin(o,[[.06,.5],[-.04,-.18]],.022,.018);pin(g.on(f,6,1.24,.5),[[0,0]])
  }
  o.slash(-.05,s>0?-.98:-.5,0,.04,.16,'ivory',3)
  // Open back: slim rams on pins, and lines.
  both(f,q=>{
    q.ram([.2,.62,-.3],[.27,2.45,-.5],.055)
    for(const [x,y,z] of [[.2,.62,-.3],[.27,2.45,-.5]])q.disk(M,[x,y,z],'x',.09,.15,.012,20)
    q.hose(B,[[.1,.4,-.14],[.13,1.0,-.4],[.14,1.9,-.5],[.12,2.9,-.3]],.03)
    if(!f.lite)q.hose(R,[[.3,3.46,-.16],[.36,3.22,-.45],[.36,2.95,-.42],[.34,2.6,-.3]],.034)
  })
  for(const y of [1.35,2.05])f.pad(M,[0,y,-.4],.34,.08,.16,.03,.008)
  // Ribbed damper down to the ankle.
  if(f.lite)f.disk(R,[0,.64,-.27],'y',.11,.46)
  else f.turn(R,[0,.64,-.27],'y',[[.07,-.24],...[0,1,2,3,4].flatMap(k=>[[.12,-.2+k*.09],[.12,-.16+k*.09],[.085,-.14+k*.09]]),[.07,.26]],20)
  // Two rods and a screw down the calf, for the ground spade to run on.
  for(const y of [1.12,2.98])f.hull(G,'x',[[-.24,-.62,y,.34,.1,.03],[.24,-.62,y,.34,.1,.03]],.014)
  for(const x of [-.15,.15])f.link('chrome',[x,1.1,-.72],[x,3.0,-.72],.042,.006,16)
  f.link(N,[0,1.1,-.72],[0,3.04,-.72],.05,.006,14);if(!f.lite)for(let k=0;k<22;k++)f.disk(D,[0,1.2+k*.08,-.72],'y',.058,.018,.004,14)
  f.disk(M,[0,3.08,-.72],'y',.13,.16,.02,24);f.disk(B,[0,3.18,-.72],'y',.09,.05,.01,20)
}

// Ground spade of a calf: it runs down behind the heel and bites when the mech has knelt, so that the kick goes into the
// floor. The origin is its hinge.
export const HINGE=[0,2.74,-.74]
export function spade(f){
  const q=f.at(HINGE,[.12,Math.PI,0]),z=limb([
    [-2.5,[0,.12],[.05,.07],[.04,0]],[-1.9,[0,.2],[.3,.06],[.28,-.01]],[-1.45,[0,.22],[.36,.06],[.34,-.01]],[-.7,[0,.18],[.22,.05],[.2,-.02]],[-.05,[0,.13],[.14,.05],[.12,-.03]]
  ])
  skin(q,G,z,-2.47,vee(-1.86,.2,1.2),{ch:.014});skin(q,L,z,vee(-1.82,.2,1.2),-.08,{ch:.022})
  skin(q,F,limb([[-1.74,[.012,.24],[.03,.21],[.03,.1]],[-1.3,[.024,.31],[.065,.24],[.065,.1]],[-.5,[.03,.27],[.08,.2],[.08,.05]],[.1,[.03,.2],[.085,.14],[.085,-.02]]]),[-1.62,-.5],.06,{ch:.012})
  // Carriage: a block on the rods, with the nut of the screw and the pin of the hinge.
  const c=f.at(HINGE);c.hull(G,'y',[[-.2,0,.03,.44,.16,.04],[.2,0,.03,.44,.16,.04]],.016)
  for(const x of [-.15,.15])for(const y of [-.2,.2])c.disk(B,[x,y,.02],'y',.066,.04,.008,18)
  q.disk(F,O,'x',.13,.4,.016,24)
  both(q,(p,s)=>{
    p.disk(B,[.26,0,0],'x',.09,.08,.01,20)
    const e=z.on(p,4,-1.42,.45);e.pad('gap',O,.05,.5,.012,.02,.003);if(s>0)z.on(p,4,-2.0,.5).slash(-.05,.04,0,.03,.1,'amber',3)
    // Folded wings.
    p.at([.35,-1.5,0],[0,1.15,0]).plate(G,'z',[[0,.42],[.2,.3],[.24,-.1],[.1,-.42],[0,-.46]],-.02,.02,.01)
    for(const y of [-1.25,-1.75])p.link(N,[.34,y-.08,.03],[.34,y+.08,.03],.03,.006,12)
  })
}

export function foot(f){
  // Ankle drum, keel and toe hinge.
  f.disk(D,[0,.86,0],'x',.31,.72,.03,28);for(const x of [-.24,.24])f.disk(B,[x,.86,0],'x',.325,.06,.012,32)
  f.hull(F,'z',[[-.7,0,.3,.36,.3,.09],[-.2,0,.4,.5,.52,.14],[.3,0,.4,.54,.5,.14],[.86,0,.3,.5,.3,.09]],.02)
  for(const x of [-.4,.4])f.disk(D,[x,.3,.66],'x',.19,.09,.014,24)
  f.disk(F,[0,.3,.66],'x',.12,.9,.02,20)
  // Instep: a pointed tongue over the ankle, with a second plate under its tip.
  const i=limb([[.2,[0,1.12],[.17,.96],[.32,.62],[.3,.4]],[1.45,[0,.55],[.12,.47],[.25,.35],[.21,.27]]],'z')
  skin(f,L,i,.3,[.78,.4],{grow:-.035,ch:.025});skin(f,A,i,[.18,.2],[.66,.62],{grow:.01,ch:.035})
  // Edges 4 and 5 are the flank of the boot.
  const boot=limb([[-.8,[0,.56],[.22,.46],[.3,.28],[.26,.09]],[.2,[0,.7],[.29,.56],[.36,.32],[.32,.11]],[.7,[0,.5],[.28,.42],[.35,.3],[.31,.14]]],'z')
  both(f,(q,s)=>{
    skin(q,A,boot,[-.66,.5],[.5,.3],{from:4,to:5.9,t:.07,ch:.025})
    i.on(q,5,.42,.46,.01).grille(O,.24,.16,3,M,.03);i.on(q,5,.82,.35,-.035).bolt(0,0,0,.02)
    // Ankle guard with its hub, lapped over the flank.
    if(!f.lite)q.plate(A,'x',[[-.54,.5],[-.37,1.03],[-.05,1.24],[.22,1.09],[.7,.6],[.6,.34],[.1,.25],[-.3,.32]],.375,.42,.016)
    q.plate(L,'x',[[-.45,.56],[-.31,.99],[-.03,1.17],[.19,1.03],[.62,.58],[.53,.46],[.08,.4],[-.27,.44]],.4,.48,.034)
    const h=q.face([.49,.86,0],'x');s>0?h.hub(O,.19,M,6):dial(h,.19,24)
    pin(q.face([.48,.6,.2],'x'),[[-.3,-.06],[.32,-.03]],0,.022);pin(q.face([.42,.6,.2],'x'),[[-.07,-.28]],0,.018)
    q.disk(F,[.47,.3,.66],'x',.13,.08,.014,20);if(!f.lite)dial(q.face([.53,.3,.66],'x'),.095,16)
    q.ram([.24,.42,-.66],[.24,.84,-.28],.05);q.disk(M,[.24,.42,-.66],'x',.075,.12,.01,20)
  })
  // Heel shoe and a tall Achilles blade.
  const h=limb([[-1.36,[0,.28],[.1,.24],[.16,.15],[.14,.1]],[-.45,[0,.6],[.18,.5],[.3,.24],[.27,.1]]],'z')
  skin(f,G,h,[-1.36,.3],-.45,{ch:.025})
  if(f.lite)f.pad(R,[0,.055,-.9],.4,.11,.76,.015)
  else for(let k=0;k<4;k++)f.pad(R,[0,.055,-1.2+k*.2],.3+k*.06,.11,.13,.015,.006)
  f.link(F,[0,.42,-.52],[0,.73,-.84],.07,.012,16)
  const b=f.at(O,[0,Math.PI,0]),c=limb([[.2,[0,1.36],[.17,1.16],[.3,.7]],[1.3,[0,.58],[.13,.46],[.24,.2]]])
  skin(b,L,c,[.92,-.42],[.62,.72],{from:4.1,to:5.9,grow:.02,t:.07,ch:.03})
  both(b,q=>{
    skin(q,A,c,[1.0,-.42],[.7,.72],{from:3.05,to:4.0,grow:-.02,t:.06,ch:.02,bevel:.006})
    for(const [y,u] of [[.98,.32],[.56,.45]])pin(c.on(q,4,y,u,.02),[[0,0]])
  })
  both(f,q=>pin(h.on(q,5,-.74,.4),[[0,0]]))
}

// The two long toes, on their own hinge at the ball of the foot. They stay flat when the heel comes up.
export function toes(f){
  f.disk(D,[0,.3,.66],'x',.17,.72,.02,24)
  both(f,(q,s)=>{
    const t=q.at([.23,0,.62],[0,.05,0]),toe=new Shell('z',[
      [0,[[-.17,.13],[.21,.13],[.23,.3],[.11,.5],[-.11,.5],[-.17,.42]]],
      [1.62,[[-.15,.09],[.09,.09],[.1,.15],[.05,.23],[-.11,.23],[-.15,.19]]]
    ])
    skin(t,L,toe,[.24,-.5],[1.26,-.5],{ch:.028});skin(t,G,toe,[1.2,-.5],[1.66,-.7],{grow:.022,ch:.025})
    skin(t,A,toe,[.3,-.3],[1.1,-.3],{from:2.8,to:4.2,grow:.03,t:.05,ch:.014,bevel:.006})
    skin(t,G,toe,[-.04,-.3],[.4,-.7],{from:1.3,to:5.5,grow:.055,t:.1,ch:.025})
    toe.on(t,3,.92,.5,.03).slash(-.03,0,0,.028,.1,'ivory',2)
    for(const k of [2,4])toe.on(t,k,1.36,.5,.022).bolt(0,0,0,.018)
    if(!f.lite)for(const x of [-.05,0,.05])t.at([x-.03,.165,1.572],[-.61,0,0]).pad('gap',O,.022,.075,.02,.008,.003)
    t.hull(D,'z',[[0,.02,.1,.33,.1,.02],[1.5,-.035,.09,.17,.08,.02]],.01)
    if(f.lite)t.hull(R,'z',[[0,.015,.035,.34,.07,.01],[1.45,-.03,.035,.18,.07,.01]])
    else for(let k=0;k<6;k++)t.pad(R,[.015-.009*k,.035,.1+k*.255],.35-.033*k,.07,.16,.015,.006)
  })
}

// The knee lock: a steel shoe on a buffer in front of the right knee. All the weight and the kick of the charged shot go
// through it. The origin is the middle of the sole, +y points up into the knee when it kneels, +z ahead.
export function lock(f){
  // Sole: a thick plate with its ends turned up, and worn cross bars.
  f.hull(F,'x',[[-.44,.06,.13,.86,.1,.03],[-.4,.06,.13,.98,.15,.05],[.4,.06,.13,.98,.15,.05],[.44,.06,.13,.86,.1,.03]],.016)
  if(f.lite)f.pad(D,[0,.03,.06],.74,.07,.84,.02)
  else for(let i=0;i<6;i++)f.hull(D,'x',[[-.38,.06-.4+i*.16,.03,.09,.07,.016],[.38,.06-.4+i*.16,.03,.09,.07,.016]],.008)
  f.at([0,.13,.55],[-.6,0,0]).hull(F,'x',[[-.36,.02,0,.24,.1,.03],[.36,.02,0,.24,.1,.03]],.014)
  // Saddle, buffer and the yoke that hangs from the knee.
  f.hull(G,'y',[[.19,0,.04,.7,.72,.12],[.27,0,.04,.62,.62,.12],[.36,0,.02,.44,.46,.1]],.018)
  f.disk('chrome',[0,.46,.02],'y',.13,.3,.01,24);f.disk(D,[0,.62,.02],'y',.21,.26,.03,28);f.disk(B,[0,.51,.02],'y',.225,.05,.012,28);f.disk(N,[0,.38,.02],'y',.17,.04,.01,24)
  both(f,(q,s)=>{
    q.plate(A,'x',[[-.36,.2],[-.3,.5],[-.12,.62],[.14,.62],[.36,.44],[.44,.2]],.34,.41,.018)
    q.ram([.28,.27,-.3],[.3,.72,-.02],.06);for(const [y,z] of [[.27,-.3],[.72,-.02]])q.disk(M,[.29,y,z],'x',.085,.15,.012,18)
    if(f.lite)return
    const o=q.face([.41,.0,0],'x');pin(o,s>0?[[.24,.28],[-.3,.28],[-.1,.54]]:[[-.24,.28],[.3,.28],[.1,.54]],0,.024)
    o.grille([0,.36,.004],.22,.12,3,M,.03)
    for(const z of [-.32,.46])q.at([.38,.21,z],[-Math.PI/2,0,0]).bolt(0,0,0,.028)
  })
  f.at([0,.22,.6],[-.6,0,0]).warning([0,.02,.05],.9,'amber')
}
