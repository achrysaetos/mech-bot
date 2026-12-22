// The autocannon that replaces the right forearm, and the flak gun on the back. Both point along +z.
import {O, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, fit, edges} from '../../mech/plating.js'
import {pin, barrel} from '../../mech/fittings.js'
import {L, A, B, M, F, D, G, stake, strap, slit, chevrons} from './kit.js'

const PI=Math.PI
export const MUZZLE=6.3
export function autocannon(f){
  // Elbow drum and breech.
  f.disk(F,O,'x',.6,1.3,.035,40);for(const k of [-1,1])f.face([k*.66,0,0],'x',k).hub(O,.44,M,8)
  const P=[[-.62,-.5],[-.44,-.68],[.44,-.68],[.62,-.5],[.62,.42],[.4,.66],[-.4,.66],[-.62,.42]]
  const r=new Shell('z',[[-1.0,fit(P,.7,.72)],[-.74,fit(P,.92)],[.2,P],[2.05,P],[2.3,fit(P,.86,.86)]]);r.piece(f,G,-1.0,.34,{bevel:.034}).piece(f,L,.39,2.3,{bevel:.036})
  const e=edges(r)
  for(const k of [e.out,e.in]){
    // The side plate is a stake that lies along the gun and points at the enemy.
    const o=r.on(f,k,1.3,.5,.12),t=k===e.out?1:-1,q=o.at(O,[0,0,-t*PI/2]);stake(q,L,.82,-.86,1.16,{t:.18,c:.07,tip:.34,line:B,rib:false});strap(q,-.56,.84,.22,.045);strap(q,.44,.84,.2,.04)
    q.grille([0,-.06,0],.4,.56,5,M,.05);r.on(f,k,-.3,.5).grille(O,.62,.6,5,M,.07)
    if(k===e.out)o.flip(-1).warning([0,.27,0],1.2,'ivory')
  }
  const u=r.on(f,e.up,1.0,.5);u.panel(A,shape(.62,1.5,.12),-.05,.034,.024,.028,.009);u.grille([0,.34,.034],.4,.5,5,F,.05);u.grille([0,-.34,.034],.4,.5,5,F,.05)
  f.face([0,-.02,-1.0],'z',-1).hub(O,.34,M,8);f.at([0,.44,-1.0]).pad(M,O,.5,.16,.3,.05,.014)
  // Drum under the breech, axis along the gun, with a feed throat.
  const d=f.at([.2,-1.2,.92],O,[.92,.92,1]);d.disk(G,O,'z',.86,.92,.05,48);d.disk(L,[0,0,.0],'z',.89,.4,.04,48);for(const z of [-.3,.3])d.disk('bronze',[0,0,z],'z',.875,.05,.01,48)
  for(const k of [-1,1]){const c=d.face([0,0,k*.46],'z',k);c.hoop(M,[0,0,.02],'z',.82,.7,.08,.014,48);c.hub([0,0,.02],.3,M,8);for(let i=0;i<8;i++){const a=i*PI/4+PI/8;c.at([.52*Math.cos(a),.52*Math.sin(a),.02],[0,0,a]).pad(F,O,.3,.12,.07,.03,.01);c.bolt(.76*Math.cos(a),.76*Math.sin(a),.05,.034)}}
  f.hull(M,'y',[[-.98,.12,.92,.7,.76,.1],[-.6,.04,.92,.8,.84,.1]],.02)
  // Mantlet: a square blast plate round the barrel.
  const m=f.at([0,-.02,2.62]);slab(m,L,mirrorX([[.6,.92],[.86,.62],[.86,-.62],[.6,-.92]]),{t:.3,c:.11});slab(m.at([0,0,-.395],[0,PI,0]),G,mirrorX([[.55,.86],[.8,.58],[.8,-.58],[.55,-.86]]),{t:.07,c:.03});for(const x of [-.71,.71])for(const y of [-.36,0,.36])m.face([x,y,-.395],'z',-1).bolt(0,0,0,.035);m.pad(F,[0,0,-.32],1.0,1.1,.16,.12,.02);pin(m,[[-.66,.58],[.66,.58],[-.66,-.58],[.66,-.58]],0,.05);m.hoop(M,[0,0,.0],'z',.5,.36,.16,.02,40)
  slit(m,.62,0,0,.5,.05);chevrons(m,-.62,-.02,0,.22)
  // Barrel in its jacket, with recoil cylinders above and below.
  barrel(f,2.4,5.5,.29,{bore:.62,taper:.86,rings:[[2.78,.36,.2,D],[2.95,.345,.08,'bronze'],[3.5,.31,.86,D],[3.12,.35,.12,G],[3.88,.35,.12,G],[4.0,.365,.09,D],[4.12,.335,.05,'nickel'],[5.0,.29,.07,'bronze']],n:36})
  for(let i=0;i<6;i++){const a=i*PI/3;f.at([.322*Math.cos(a),.322*Math.sin(a),3.5],[0,0,a]).pad(G,O,.07,.2,.72,.02,.01)}
  for(const y of [-1,1]){f.link(M,[0,y*.56,2.5],[0,y*.56,3.5],.12,.018,24);f.link('chrome',[0,y*.56,3.45],[0,y*.5,4.3],.07,.01,20);f.pad(F,[0,y*.42,4.32],.24,.36,.16,.06,.014);f.disk('bronze',[0,y*.56,3.42],'z',.14,.09,.012,24)}
  f.hoop(F,[0,0,4.32],'z',.345,.24,.2,.02,36);for(const x of [-1,1])f.face([x*.34,0,4.32],'x',x).bolt(0,0,0,.05)
  // Square double-baffle muzzle brake.
  const z=5.42,W=mirrorX([[.24,.31],[.36,.2],[.36,-.2],[.24,-.31]])
  for(const [a,b] of [[0,.2],[.34,.5],[.64,MUZZLE-z]])f.hull(a?F:G,'z',[[z+a,0,0,0,0,W],[z+b,0,0,0,0,a>.6?fit(W,.94):W]],.018)
  f.disk(D,[0,0,z+.45],'z',.21,.84,.012,28);for(const x of [-1,1])for(const a of [.27,.57])f.pad(G,[0,x*.262,z+a],.4,.08,.2,.02,.008)
  f.hoop(B,[0,0,5.28],'z',.31,.24,.1,.012,36);f.hoop(M,[0,0,MUZZLE],'z',.235,.17,.05,.01,32);f.disk('gap',[0,0,MUZZLE-.006],'z',.172,.03,.004,28)
}
// The flak gun: twin short barrels on a pintle, with a clip of shells on each side. The trunnion is the origin.
export const FLAK=[[.17,.05,1.86],[-.17,.05,1.86]]
export function flak(f){
  f.disk(F,O,'x',.26,1.0,.024,32);for(const k of [-1,1]){const c=f.face([k*.52,0,0],'x',k);c.hub(O,.24,M,6)}
  const P=[[-.36,-.24],[-.26,-.34],[.26,-.34],[.36,-.24],[.36,.26],[.24,.36],[-.24,.36],[-.36,.26]],r=new Shell('z',[[-.82,fit(P,.8)],[-.68,P],[.5,P],[.66,fit(P,.84)]]);r.piece(f,G,-.82,-.16,{bevel:.022}).piece(f,L,-.12,.66,{bevel:.026})
  const e=edges(r);r.on(f,e.up,.24,.5).grille(O,.34,.4,4,M,.05);for(const k of [e.out,e.in]){r.on(f,k,.32,.5).slash(-.06,0,0,.035,.13,'ivory',3);}
  for(const [x,y,z] of FLAK){
    barrel(f.at([x,y,0]),.55,z,.115,{bore:.58,rings:[[.78,.155,.2,D],[.95,.145,.06,'bronze'],[1.2,.14,.26,M],[1.38,.135,.05,'nickel']],n:24})
    const b=f.at([x,y,z-.2]);b.disk(D,O,'z',.155,.3,.014,24);for(const w of [-.07,.05])b.disk('gap',[0,0,w],'z',.158,.04,.004,24);b.hoop(M,[0,0,.19],'z',.12,.07,.04,.008,24)
  }
  f.pad(F,[0,.05,1.02],.62,.12,.1,.04,.01)
  // Clips.
  for(const k of [-1,1]){const c=f.at([k*.46,.26,-.36]);c.pad(M,[0,-.1,0],.24,.3,.44,.05,.012);c.pad(F,[-k*.03,-.32,0],.16,.16,.34,.04,.01);for(const z of [-.215,.215])c.pad(G,[0,.06,z],.2,.22,.03,.04,.008);c.pad(F,[k*.085,.13,0],.025,.06,.5,.01,.006);for(let i=0;i<3;i++){c.disk('brass',[0,.12,-.13+i*.13],'y',.05,.26,.008,14);c.turn(B,[0,.25,-.13+i*.13],'y',[[.02,-.01],[.045,0],[.03,.09],[.008,.13]],14)}}
  f.face([0,0,-.82],'z',-1).grille(O,.4,.36,4,F,.05);f.pad('signal',[0,.27,-.83],.2,.04,.03,.012,.004)
}
// The post it stands on, drawn from the trunnion down.
export function pintle(f){
  f.hull(D,'y',[[-1.36,0,0,.92,.92,.18],[-1.0,0,0,.84,.84,.16],[-.66,0,0,.6,.6,.12]],.022);for(const a of [0,1,2,3])f.at(O,[0,a*PI/2,0]).pad(F,[0,-1.06,.42],.26,.44,.1,.04,.012);f.disk(M,[0,-.6,0],'y',.42,.16,.02,36);f.disk('bronze',[0,-.5,0],'y',.38,.06,.012,36);f.pad(F,[0,-.42,0],.9,.14,.5,.06,.014)
  for(const k of [-1,1]){f.at([k*.42,-.18,0],[0,PI/2,0]).pad(G,O,.4,.56,.12,.08,.014);f.bolt(k*.3,-.42,.26,.03)}
}
