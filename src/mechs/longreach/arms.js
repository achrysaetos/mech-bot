import {O, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, fit, edges} from '../../mech/plating.js'
import {pin, nozzle, ridge, barrel, receiver, gauntlet} from '../../mech/fittings.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// Left shoulder: a tall archer's plate. Right shoulder: a low pad that leaves room for the rifle.
export function plateL(f){
  f.disk(F,[-.1,0,0],'x',.5,.9,.03,36);f.hull(D,'z',[[-.7,.2,.05,.9,.9,.2],[.7,.2,.0,.9,.8,.2]],.03)
  const p=f.at([.82,.02,.05],[0,Math.PI/2,0]).at(O,[-.1,0,0])
  slab(p,L,[[-.92,.62],[-.6,1.15],[.35,1.3],[.98,.9],[.98,-.35],[.55,-1.35],[-.35,-1.55],[-.92,-.7]],{t:.26,c:.12})
  p.panel(A,[[-.62,.42],[-.4,.78],[.22,.88],[.66,.6],[.66,-.18],[.36,-.8],[-.62,-.45]],-.06,.04,.024,.03,.01);p.code(.02,.12,.04,.5,'ivory','44');p.grille([-.02,-1.0,0],.6,.36,4,M,.05);pin(p,[[-.5,.36],[.54,.5],[.32,-.66],[-.5,-.4]],.04,.026);pin(p,[[-.74,.6],[.1,1.12],[.82,.72],[.82,-.32],[-.2,-1.38]],0,.028)
  p.at([0,0,.0]).pad(W,[-.02,-.72,.005],1.1,.07,.03,.015,.005)
  const u=f.at([.32,.68,0],[-Math.PI/2,0,0]).at(O,[0,.18,0]);slab(u,L,[[-.42,-.7],[-.42,.66],[-.2,.86],[.4,.86],[.5,.6],[.5,-.7]],{t:.2,c:.07});u.grille([0,.05,0],.5,.7,6,M,.06)
  const n=f.at([.3,.0,.78],[-.1,.1,0]);slab(n,G,[[-.42,-.42],[-.42,.36],[-.2,.52],[.36,.52],[.42,-.2],[.2,-.5]],{t:.2,c:.07});n.hub([0,.02,0],.22,M,6)
}

export function plateR(f){
  f.disk(F,[-.1,0,0],'x',.5,.9,.03,36);f.hull(D,'z',[[-.7,.15,.0,.9,.9,.2],[.7,.15,.0,.9,.8,.2]],.03)
  const P=[[-.45,-.1],[-.5,.4],[-.2,.66],[.55,.6],[.82,.3],[.84,-.3],[.6,-.6],[.1,-.4]],sh=new Shell('z',[[-1.0,fit(P,.72)],[-.7,P],[.6,P],[1.1,fit(P,.66,.6,.05,-.02)]])
  sh.piece(f,L,-1.0,.3,{bevel:.028}).piece(f,A,.34,1.1,{bevel:.026});const e=edges(sh),o=sh.on(f,e.out,-.25,.5);o.grille(O,.6,.32,4,M,.05);sh.rivets(f,e.up,-.55,[.2,.8],.024).rivets(f,e.up,.15,[.2,.8],.024);sh.on(f,e.up,-.2,.5).slash(-.1,0,0,.06,.2,W,3);f.face([.18,.06,1.1],'z').hub(O,.24,M,6)
  const w=f.at([.72,-.5,0],[0,Math.PI/2,0]).at(O,[.12,0,0]);slab(w,G,[[-.62,.2],[.62,.2],[.54,-.18],[.3,-.36],[-.3,-.36],[-.54,-.18]],{t:.14,c:.045})
}

export function forearm(f,s,Ln){
  const q=f.at(O,O,[1,Ln/1.9,1])
  f.hull(F,'y',[[-Ln-.05,0,0,.5,.52,.12],[-Ln*.5,0,0,.66,.72,.16],[.05,0,0,.56,.6,.14]],.02)
  const h=new Shell('y',[[-1.72,ridge(.36,-.38,.5,.12)],[-1.3,ridge(.46,-.46,.62,.14)],[-.45,ridge(.42,-.44,.56,.14)],[-.12,ridge(.32,-.34,.4,.12)]])
  h.piece(q,W,-1.72,-1.56,{bevel:.016}).piece(q,L,-1.52,-.52,{bevel:.026}).piece(q,A,-.48,-.12,{bevel:.02});const e=edges(h)
  for(const k of [e.upout,e.upin]){const p=h.on(q,k,-1.02,.5);p.panel(A,[[-.16,-.3],[-.16,.2],[-.08,.3],[.16,.3],[.16,-.2],[.08,-.3]],-.04,.026,.016,.02,.007);p.grille([0,.04,.026],.2,.34,5,M,.04);pin(p,[[-.11,.22],[.11,-.22]],.026,.015);h.rivets(q,k,-.62,[.3,.7],.02)}
  h.on(q,e.down,-1.0,.5).grille(O,.4,.6,6,F,.06);const i=h.on(q,e.in,-1.0,.5);i.panel(A,shape(.5,.6,.1),-.04,.026,.016,.02,.007)
  const sp=f.at([0,-.15,-.52],[.2,Math.PI,0]);slab(sp,L,[[-.2,-.5],[-.26,.1],[-.06,.8],[.06,.8],[.26,.1],[.2,-.5]],{t:.16,c:.055});pin(sp,[[-.12,-.34],[.12,-.34]],0,.02)
}
export const hand=(f,s)=>{gauntlet(f,1.0);const b=f.at([.36,-.34,0],[0,Math.PI/2,0]);slab(b,L,[[-.28,-.22],[-.32,.14],[-.2,.27],[.2,.27],[.32,.14],[.28,-.22]],{t:.1,c:.04})}
// Twin guns on the outside of the left forearm. The elbow is the origin and the muzzles point along -Y.
export function wristguns(f){
  const g=f.at([.72,-.55,.05],[Math.PI/2,0,0]);receiver(g,.44,.5,-.5,.62,{mark:false})
  for(const x of [-.1,.1])barrel(g.at([x,.02,0]),.5,2.1,.072,{bore:.55,rings:[[.72,.1,.12,D],[1.2,.085,.05,'bronze'],[1.95,.095,.24,D]],n:20});g.pad(M,[0,.02,1.35],.36,.2,.14,.04,.012)
  g.pad(G,[0,-.42,.0],.3,.5,.5,.06,.016);f.pad(D,[.45,-.5,0],.26,.7,.4,.06,.016)
}
