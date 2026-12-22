// Shoulders, shield arm and legs.
import {O, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, fit, oct, edges} from '../../mech/plating.js'
import {pin, gauntlet} from '../../mech/fittings.js'
import {L, A, B, M, F, D, G, stake, strap, slit, chevrons, number} from './kit.js'

const PI=Math.PI
// Shoulder: a square tower with two raised blocks on top, and stakes that hang down its outer face.
export function pauldron(f,s){
  f.disk(F,[-.2,0,0],'x',.66,1.0,.03,36);f.disk('bronze',[-.62,0,0],'x',.56,.1,.014,36)
  f.hull(D,'z',[[-1.35,.3,-.05,1.5,1.2,.24],[1.35,.3,-.05,1.5,1.2,.24]],.03)
  const P=[[-.74,-.1],[-.8,.7],[-.52,.98],[.92,.9],[1.22,.6],[1.24,-.5],[1.02,-.72],[.15,-.55]]
  const front=new Shell('z',[[.44,P],[1.2,P],[1.56,fit(P,.84,.82,.04,.02)]]),rear=new Shell('z',[[-1.56,fit(P,.84,.82,.04,.02)],[-1.2,P],[-.44,P]]),middle=new Shell('z',[[-.4,fit(P,.95,.9)],[.4,fit(P,.95,.9)]])
  front.piece(f,L,.44,1.56,{bevel:.04});rear.piece(f,L,-1.56,-.44,{bevel:.04});middle.piece(f,G,-.4,.4,{bevel:.02})
  const e=edges(front)
  middle.on(f,e.up,0,.5).grille(O,.62,.94,6,M,.07)
  for(const [sh,z,r] of [[front,.84,1.1],[rear,-.84,-1.1]]){
    const u=sh.on(f,e.up,z,.5);u.panel(A,shape(.92,.5,.1),-.05,.034,.024,.028,.009);pin(u,[[-.36,0],[.36,0]],.034,.028)
    sh.rivets(f,e.upout,z,[.5],.036).rivets(f,e.up,r,[.08,.92],.028)
  }
  // Outer face: three hung stakes behind one strap.
  for(const [i,z] of [-.98,0,.98].entries()){
    const q=f.at([1.4,0,z],[0,PI/2,0]).at(O,[.05,0,0])
    stake(q,i===1?L:A,.92,i===1?-1.34:-1.14,.56,{foot:.28,t:.2,c:.08,line:B});strap(q,.26,.95,.26,.055)
    if(i===1){const t=s<0?q.flip(-1):q;number(t,0,-.3,0,.56)}
    else{q.panel(M,[[-.24,-.5],[-.24,-.12],[.24,-.12],[.24,-.5],[0,-.68]],-.04,.03,.02,.024,.008);pin(q,[[0,-.3]],.03,.03)}
  }
  // Lames over the upper arm, front and back.
  for(let i=0;i<2;i++)for(const k of [1,-1]){const n=f.at([.4,-.66-.34*i,k*(1.12-.08*i)],[k*.16,k>0?.1:PI-.1,0]);slab(n,i?F:G,mirrorX([[.66-.06*i,.2],[.6-.06*i,-.14],[.36,-.22]]),{t:.18,c:.05});pin(n,[[-.42,.02],[.42,.02]],0,.028)}
  // Front: two arrow slits in a sunk plate.
  const h=f.face([.24,.16,1.56],'z');h.panel(A,shape(1.04,.84,.16),-.05,.036,.026,.03,.01);slit(h,-.2,0,.04,.34,.06);slit(h,.2,0,.04,.34,.06);pin(h,[[-.42,.3],[.42,.3],[-.42,-.3],[.42,-.3]],.036,.028)
  f.face([.28,.1,-1.54],'z',-1).grille(O,1.0,.76,5,M,.08)
}
// Shield arm. The elbow is the origin and the wrist is at y=-l.
export function forearm(f,s,l){
  const R=(w,z1,z0,c)=>oct(w,z1,z0,c),h=new Shell('y',[[-l+.16,R(.6,.62,-.62,.2)],[-l+.44,R(.74,.76,-.76,.24)],[-.62,R(.7,.72,-.72,.24)],[-.12,R(.54,.54,-.54,.2)]])
  h.piece(f,G,-l+.16,-l+.4,{bevel:.024}).piece(f,L,-l+.44,-.68,{bevel:.036}).piece(f,G,-.63,-.12,{bevel:.028});h.band(f,B,-l+.46,-l+.54,.012,.004)
  const e=edges(h),m=-(l+.24)/2
  for(const k of [e.out,e.in]){const q=h.on(f,k,m,.5);q.panel(A,shape(.7,.8,.12),-.05,.034,.024,.028,.009);q.grille([0,.1,.034],.48,.4,5,M,.055);pin(q,[[-.26,-.3],[.26,-.3]],.034,.024);h.rivets(f,k,-.38,[.25,.75],.03)}
  h.on(f,e.up,m,.5).grille(O,.6,.7,6,F,.07)
  const sp=f.at([0,-.2,-.72],[.2,PI,0]);stake(sp,L,.72,-.66,.72,{t:.24,c:.08,tip:.26,line:B});strap(sp,-.1,.74,.2,.042)
}
export function hand(f){gauntlet(f,1.32)}

// Legs: local y runs up the bone from its lower joint.
export function thigh(f,s,l){
  const t=new Shell('y',[[.62,oct(.66,.7,-.62,.26)],[.86,oct(.82,.88,-.78,.34)],[1.66,oct(.86,.9,-.8,.36)],[l-.12,oct(.72,.72,-.62,.22)]])
  t.piece(f,L,.62,1.42,{bevel:.036}).piece(f,G,1.47,l-.12,{bevel:.03})
  const e=edges(t),q=t.on(f,e.down,1.0,.5),p=t.on(f,e.up,1.0,.5),o=t.on(f,e.out,1.0,.5)
  p.panel(A,[[-.36,-.22],[-.42,.16],[-.28,.3],[.28,.3],[.42,.16],[.36,-.22]],-.05,.034,.022,.026,.009);pin(p,[[-.26,.16],[.26,.16]],.034,.026)
  q.grille(O,.7,.5,4,F,.07);o.grille(O,.62,.46,4,M,.07)
  const n=t.on(f,e.in,1.02,.5);n.panel(A,shape(.86,.5,.1),-.05,.034,.024,.028,.009);n.grille([0,0,.034],.5,.3,4,M,.05);pin(n,[[-.35,0],[.35,0]],.034,.026)
  t.rivets(f,e.upout,1.32,[.5],.03).rivets(f,e.upin,1.32,[.5],.03)
}
export function knee(f){
  f.hull(D,'y',[[-.62,0,.12,1.0,.8,.18],[-.2,0,.3,1.3,1.1,.24],[.42,0,.2,1.2,.9,.22]],.026)
  // One tall stake that stands over the joint.
  const p=f.at([0,.06,1.08],[-.16,0,0]);stake(p,L,1.2,-.9,1.04,{t:.46,c:.13,tip:.4,foot:.3,line:B});p.panel(A,[[-.34,-.44],[-.34,.3],[0,.46],[.34,.3],[.34,-.44],[0,-.6]],-.05,.034,.024,.028,.009);chevrons(p,0,-.06,.034,.36);pin(p,[[-.44,.44],[.44,.44],[-.44,-.46],[.44,-.46]],0,.034)
  for(const a of [-1,1]){const q=f.flip(a);q.panel(A,[[-.6,-.26],[-.46,.4],[0,.56],[.46,.42],[.66,.06],[.5,-.4],[0,-.58],[-.44,-.48]],.72,.92,.04,.055,.016,'x');q.face([.92,0,.02],'x').hub(O,.32,M,8)
    const w=q.at([.78,-.02,.82],[-.1,.72,0]);slab(w,G,[[-.2,-.5],[-.26,.34],[-.04,.56],[.24,.4],[.24,-.36]],{t:.2,c:.06});pin(w,[[-.02,.26],[0,-.28]],0,.03)}
}
export function shin(f,s,l){
  // A tower that widens to its base.
  const b=new Shell('y',[[.06,oct(.84,.92,-.94,.28)],[.42,oct(1.02,1.1,-1.02,.32)],[1.6,oct(.84,.9,-.92,.28)],[l-.42,oct(.7,.7,-.72,.22)]])
  b.piece(f,G,.06,.38,{bevel:.028}).piece(f,L,.43,1.52,{bevel:.04}).piece(f,G,1.57,l-.42,{bevel:.034});b.band(f,B,.46,.53,.014,.004)
  const e=edges(b)
  // One broad stake up the front, and plain plates on the corners.
  const p=b.on(f,e.up,1.0,.5,.2);stake(p,L,1.24,-.52,1.02,{t:.34,c:.12,tip:.34,foot:.16,rib:false});p.panel(A,[[-.36,-.36],[-.36,.4],[-.2,.54],[.2,.54],[.36,.4],[.36,-.36]],-.05,.036,.026,.03,.01);p.grille([0,.18,.036],.46,.4,4,M,.055);p.slash(-.13,-.18,.036,.07,.2,'ivory',3);pin(p,[[-.48,-.28],[.48,-.28],[-.48,.56],[.48,.56]],0,.034)
  for(const k of [e.upout,e.upin]){const q=b.on(f,k,.98,.5);q.panel(A,shape(.34,.72,.1),-.05,.034,.022,.026,.009);pin(q,[[0,-.24],[0,.24]],.034,.028)}
  const o=b.on(f,e.out,.95,.5);o.panel(A,[[-.52,-.36],[-.52,.22],[-.36,.42],[.36,.42],[.52,.22],[.52,-.36]],-.07,.045,.026,.035,.011);slit(o,-.28,.02,.05,.4,.05);o.hub([.16,.06,.045],.2,M,6);pin(o,[[-.4,.28],[.4,.28],[.4,-.24]],.045,.026)
  b.on(f,e.in,.95,.5).grille(O,.9,.64,5,M,.07)
  // Calf: a folded ground spade between two rams.
  const c=b.on(f,e.down,1.3,.5);c.pad(F,[0,.2,0],1.0,1.1,.22,.14,.03);c.grille([0,.42,.11],.74,.46,5,M,.08)
  const sp=c.at([0,-.42,.2],[.1,0,0]);slab(sp,A,mirrorX([[.4,.42],[.52,.24],[.52,-.3],[.3,-.5]]),{t:.16,c:.06});for(const x of [-.26,0,.26])sp.pad(F,[x,-.44,.0],.13,.3,.09,.03,.01);strap(sp,.2,.84,.18,.04)
  for(const x of [-1,1])f.ram([x*.62,.26,-1.02],[x*.56,1.42,-1.06],.09)
}
export function foot(f){
  const z=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+.02],[-w+.04,y0],[w-.04,y0],[w,y0+.02],[w,y1-c],[w-c,y1]]
  f.disk(D,[0,.82,0],'x',.5,1.36,.035,36);f.disk('bronze',[0,.84,0],'x',.36,1.52,.022,32)
  const sole=new Shell('z',[[-1.3,z(.74,0,.22,.06)],[-.95,z(.94,0,.24,.06)],[.7,z(.9,0,.24,.06)],[1.3,z(.98,0,.24,.06)]]);sole.stack(f,'rubber',[-.4,.5],{gap:.08,bevel:.02})
  const body=new Shell('z',[[-1.24,z(.7,.2,.62,.18)],[-.86,z(.88,.2,.92,.22)],[-.1,z(.88,.2,.94,.24)],[.7,z(.84,.2,.84,.26)],[1.24,z(.92,.2,.6,.18)]]);body.piece(f,G,-1.24,-.36,{bevel:.032}).piece(f,F,-.31,1.24,{bevel:.03})
  // A sabaton: two blunt toes, each a steel shoe under a stepped cap, and a heavy bar over both.
  for(const s of [-1,1]){
    const q=f.flip(s).at([0,0,1.27]),plan=(w,d,c)=>[[.05,0],[w,0],[w,d-c],[w-c,d],[.05,d]]
    q.at([.03,0,.02]).plate('rubber','y',plan(.82,.74,.28),0,.1,.01)
    const shoe=new Shell('y',[[.05,plan(.97,.86,.3)],[.18,plan(1.02,.94,.32)],[.4,plan(1.0,.88,.3)]]),cap=new Shell('y',[[.44,plan(.96,.8,.28)],[.56,plan(.94,.74,.26)],[.76,plan(.84,.34,.1)]])
    shoe.piece(q,G,.05,.4,{bevel:.026});cap.piece(q,L,.44,.76,{bevel:.03})
    const nose=shoe.on(q,2,.27,.5);nose.pad(F,O,.5,.16,.06,.04,.01);pin(nose,[[-.17,0],[.17,0]],.03,.03)
    const lid=cap.on(q,3,.66,.5);lid.panel(A,shape(.44,.26,.07),-.05,.03,.02,.024,.008);lid.slash(-.04,0,.03,.05,.13,'ivory',2);pin(lid,[[-.27,-.14],[.27,-.14]],0,.024)
  }
  f.hull(F,'x',[[-.98,1.36,.76,.26,.26,.06],[.98,1.36,.76,.26,.26,.06]],.022);for(const x of [-.54,0,.54])f.hull(G,'x',[[x-.1,1.36,.75,.36,.36,.1],[x+.1,1.36,.75,.36,.36,.1]],.02);for(const x of [-.8,-.27,.27,.8])f.face([x,.89,1.36],'y').bolt(0,0,0,.05)
  for(const s of [-1,1]){const q=f.flip(s)
    q.panel(A,[[-.92,.34],[-.78,.78],[-.4,.86],[.5,.76],[.96,.52],[.96,.34]],.84,.98,.03,.045,.013,'x');q.face([.98,.56,-.24],'x').hub(O,.21,M,6);q.face([.98,.53,.42],'x').grille(O,.4,.2,3,M,.05)
    q.ram([.5,.6,-1.0],[.46,1.34,-.72],.085);q.hose('nickel',[[.4,.62,.4],[.46,.96,.62],[.4,1.0,.9],[.34,.84,1.12]],.045)}
  const ins=f.at([0,1.0,.86],[-.86,0,0]);slab(ins,L,mirrorX([[.5,.42],[.68,.05],[.56,-.42]]),{t:.32,c:.1});ins.grille([0,.08,0],.58,.28,3,M,.05);ins.slash(-.12,-.24,0,.05,.14,'ivory',3)
  f.face([0,.42,-1.24],'z',-1).grille(O,.9,.26,3,D,.06)
}
