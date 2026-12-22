import {O} from '../../mech/forge.js'
import {Shell, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {hatch} from './fittings.js'

const L='light',A='armor',B='bone',M='mid',F='frame',D='dark',G='graphite',PI=Math.PI
const box=(w,h,c,y=0,d=c)=>[[-w/2,y-h/2+c],[-w/2+c,y-h/2],[w/2-c,y-h/2],[w/2,y-h/2+c],[w/2,y+h/2-d],[w/2-d,y+h/2],[-w/2+d,y+h/2],[-w/2,y+h/2-d]]
export const BORE=.42,LINE=.32,REACH=4.78,DRUM=[0,-1.06,1.28],REEL=[0,-.04,-.42]

// Scatter cannon in place of the right forearm. The elbow is the origin, the barrels point along +Z and +X is outboard.
export function scatter(f){
  // Yoke around the elbow.
  for(const s of [-1,1]){const a=f.flip(s);a.plate(G,'x',[[-.62,-.5],[-.66,.22],[-.3,.62],[.5,.62],[1.0,.5],[1.0,-.62],[-.3,-.66]],.6,.78,.03);a.face([.78,0,0],'x').hub(O,.42,M,8);pin(a.face([.78,0,0],'x'),[[-.78,.3],[-.78,-.34]],0,.034)}
  f.disk(F,O,'x',.4,1.3,.03,36)
  // Receiver.
  const r=new Shell('z',[[.42,box(1.3,1.24,.18,.04)],[.62,box(1.6,1.56,.22,.06,.3)],[1.86,box(1.6,1.56,.22,.06,.3)],[2.12,box(1.42,1.3,.2,.08,.26)]])
  r.piece(f,G,.42,.86,{bevel:.028}).piece(f,L,.9,2.12,{bevel:.036});const e=edges(r)
  for(const [k,s] of [[e.out,1],[e.in,-1]]){
    const q=r.on(f,k,1.42,.62);hatch(q,.82,.5,{bolts:.024}).grille([0,0,0],.5,.28,4,M,.055);r.rivets(f,k,1.0,[.12,.9],.026).rivets(f,k,2.0,[.2,.8],.024)
  }
  const top=r.on(f,e.up,1.42,.5);top.pad(D,O,.7,.86,.08,.1,.016);for(let i=0;i<4;i++)top.pad(M,[0,-.28+i*.19,.05],.5,.09,.05,.02,.006)
  for(const k of [e.upout,e.upin])r.on(f,k,1.42,.5).pad(B,O,.9,.12,.04,.03,.008)
  // Recoil buffer behind the elbow.
  f.disk(D,[0,.06,-.72],'z',.52,.5,.03,40);f.disk('bronze',[0,.06,-1.0],'z',.46,.1,.016,40);f.disk(F,[0,.06,-1.25],'z',.5,.42,.04,40);f.disk(B,[0,.06,-1.28],'z',.52,.12,.014,40);f.face([0,.06,-1.46],'z',-1).hub(O,.36,M,8)
  for(let i=0;i<10;i++){const a=i*PI/5;f.at([.5*Math.cos(a),.06+.5*Math.sin(a),-.72],[0,0,a]).pad(G,O,.08,.12,.4,.02,.008)}
  for(const s of [-1,1])f.link('chrome',[s*.42,.44,-1.1],[s*.42,.44,.5],.07);f.link(F,[0,-.4,-1.1],[0,-.42,.5],.09)
  // Drum housing: a strap round the back, a hanger and the axle that the drum turns on.
  const d=f.at(DRUM)
  d.hull(F,'y',[[.5,0,0,.86,1.1,.12],[.95,0,0,.8,.96,.1]],.02);d.disk(F,O,'x',.3,1.0,.02,28)
  for(const s of [-1,1])d.face([s*.48,0,0],'x',s).hub(O,.3,M,6)
  for(let i=0;i<12;i++){const a=-PI*.95+i*.17;d.at([0,.99*Math.sin(a),.99*Math.cos(a)],[-a,0,0]).pad(i%2?M:D,O,.5,.12,.1,.03,.01)}
  // Barrels and the block that joins them.
  f.hull(F,'z',[[1.95,0,LINE-.02,1.66,.86,.2],[2.42,0,LINE-.02,1.6,.8,.2]],.03)
  for(const s of [-1,1]){
    const b=f.at([s*BORE,LINE,0])
    b.turn(F,O,'z',[[.2,2.3],[.4,2.33],[.4,2.62],[.355,2.68],[.355,4.3],[.24,4.32],[.24,4.0]],40)
    for(const [z,q,l,m] of [[2.5,.415,.1,'bronze'],[2.86,.372,.05,'nickel'],[3.9,.38,.14,D]])b.disk(m,[0,0,z],'z',q,l,.014,40)
  }
  // Vented rib and a front bead.
  f.pad(G,[0,LINE+.44,3.2],.3,.1,1.9,.03,.012);for(let i=0;i<6;i++){f.pad('gap',[0,LINE+.495,2.48+i*.29],.17,.012,.15,.004,.003);f.pad(F,[0,LINE+.34,2.36+i*.29],.16,.14,.08,.02,.006)}
  // Magazine tube under the barrels, for the pump to ride on.
  f.link('chrome',[0,-.34,1.9],[0,-.34,4.12],.17,.012,32);for(const s of [-1,1])f.link('nickel',[s*.44,-.3,1.95],[s*.44,-.3,4.1],.055)
  // Breaching muzzle: a bone collar with a crown of steel teeth.
  const m=new Shell('z',[[3.98,box(1.5,1.08,.24,LINE-.06)],[4.14,box(1.84,1.26,.28,LINE-.06)],[4.56,box(1.84,1.26,.28,LINE-.06)],[4.66,box(1.74,1.16,.26,LINE-.06)]])
  m.piece(f,G,3.98,4.18,{bevel:.022}).piece(f,B,4.21,4.66,{bevel:.03});const u=edges(m)
  for(const k of [u.out,u.in,u.up])m.rivets(f,k,4.44,k===u.up?[.12,.5,.88]:[.2,.8],.03);for(const k of [u.out,u.in])m.on(f,k,4.43,.5).slash(-.09,0,0,.05,.4,D,3)
  f.pad('gap',[0,LINE-.02,4.66],1.62,.86,.05,.2,.008)
  for(const s of [-1,1]){const b=f.at([s*BORE,LINE-.02,4.68]);b.hoop(F,O,'z',.385,.27,.16,.02,40);b.hoop('nickel',[0,0,.085],'z',.33,.275,.02,.006,40);b.disk('gap',[0,0,-.01],'z',.274,.05,.006,32);b.hoop('glow',[0,0,.03],'z',.268,.25,.02,.004,32)}
  const teeth=[[-.57,.6,0],[-.19,.6,0],[.19,.6,0],[.57,.6,0],[-.57,-.64,PI],[-.19,-.64,PI],[.19,-.64,PI],[.57,-.64,PI],[-.92,.2,PI/2],[-.92,-.22,PI/2],[.92,.2,-PI/2],[.92,-.22,-PI/2]]
  for(const [x,y,a] of teeth){const t=f.at([x*.97,LINE-.06+y*.94,4.6],[0,0,a]);t.hull('nickel','z',[[-.1,0,0,.3,.13,.03],[.12,0,0,.29,.13,.03],[.4,0,.01,.1,.06,.014]],.01)}
  // Feed hoses from the buffer to the receiver.
  f.hose('rubber',[[.5,.1,-1.05],[.95,.3,-.8],[1.02,.5,.0],[.84,.4,.7]],.07);f.hose('bronze',[[-.5,.0,-1.05],[-.94,.05,-.7],[-1.0,.35,.1],[-.8,.4,.72]],.055)
}
// The drum turns by one chamber with each shot. Its eight chambers are alike, so it never jumps.
export function drum(f){
  f.disk(G,O,'x',.98,.92,.06,48);f.disk(A,O,'x',1.0,.34,.03,48)
  for(const s of [-1,1]){
    const q=f.face([s*.46,0,0],'x',s);q.hoop(B,[0,0,.01],'z',.95,.87,.07,.014,48)
    for(let i=0;i<8;i++){const a=i*PI/4+PI/8,c=q.at([.6*Math.cos(a),.6*Math.sin(a),0]);c.disk('gap',[0,0,.004],'z',.2,.02,.004,28);c.disk('brass',[0,0,.03],'z',.165,.06,.014,28);c.disk('nickel',[0,0,.064],'z',.05,.014,.004,14)}
  }
}
// The fore-end. It rides on its own joint and slides when the gun fires.
export function pump(f){
  const p=new Shell('z',[[2.62,box(1.28,.52,.14,-.36)],[2.76,box(1.44,.64,.17,-.36)],[3.62,box(1.44,.64,.17,-.36)],[3.78,box(1.24,.5,.13,-.36)]]);p.piece(f,A,2.62,3.78,{bevel:.026})
  for(let i=0;i<6;i++)f.hull(i%2?G:M,'z',[[2.84+i*.14,0,-.37,1.52,.7,.18],[2.91+i*.14,0,-.37,1.52,.7,.18]],.014)
  const e=edges(p);p.on(f,e.down,3.2,.5).pad(D,O,.5,.7,.06,.06,.012);p.band(f,B,3.66,3.73,.012,.004)
}
// Harpoon gun beside the left forearm. The breech is the origin and the barb points along +Z.
export function harpoon(f){
  // The line, wound on its reel, and the axle.
  const r=f.at(REEL);for(let i=0;i<7;i++)r.disk(i%2?'bronze':'brass',[-.24+i*.08,0,0],'x',.52-.01*(i%2),.074,.03,32)
  r.disk(F,O,'x',.24,.8,.02,28);for(const s of [-1,1])r.face([s*.385,0,0],'x',s).hub(O,.26,M,6)
  const b=new Shell('z',[[.0,box(.66,.7,.12)],[.14,box(.8,.86,.15)],[1.16,box(.8,.86,.15)],[1.34,box(.62,.68,.12)]]);b.piece(f,G,0,.42,{bevel:.022}).piece(f,L,.46,1.34,{bevel:.026});const e=edges(b)
  for(const k of [e.out,e.in]){hatch(b.on(f,k,.88,.5),.56,.46,{bolts:.018}).slash(-.1,0,0,.045,.2,B,3)}
  hatch(b.on(f,e.up,.86,.5),.4,.5,{mat:M,bolts:0}).grille(O,.26,.34,4,F,.045)
  // Launch rails, one above and one below the shaft.
  for(const y of [-1,1]){f.pad(F,[0,y*.27,1.86],.2,.13,1.2,.03,.012);f.pad(D,[0,y*.27,2.42],.3,.2,.16,.05,.012);for(let i=0;i<3;i++)f.pad(M,[0,y*.345,1.5+i*.28],.13,.03,.14,.01,.005)}
  f.pad('glow',[0,.0,1.38],.5,.08,.05,.02,.006)
  f.hose('brass',[[0,.48,-.4],[.0,.52,.1],[0,.3,.0]],.03)
}
// Side plates of the reel. They spin while the line pays out.
export function reel(f){
  for(const s of [-1,1]){f.disk(L,[s*.32,0,0],'x',.66,.1,.03,40);const q=f.face([s*.37,0,0],'x',s);for(let i=0;i<6;i++){const a=i*PI/3;q.bolt(.5*Math.cos(a),.5*Math.sin(a),0,.03);q.at(O,[0,0,a+PI/6]).pad(D,[.46,0,0],.22,.1,.03,.03,.008)}}
}
// The harpoon: a shaft, a bone point and three folded flukes. After a shot the next one runs forward from the breech.
export function barb(f){
  f.link('chrome',[0,0,1.2],[0,0,2.75],.085,.01,24);f.disk('bronze',[0,0,2.05],'z',.13,.12,.014,24)
  f.turn(B,O,'z',[[.06,2.68],[.17,2.72],[.19,2.86],[.13,3.1],[.02,3.42]],12)
  for(let i=0;i<3;i++){const q=f.at([0,0,2.8+i*.004],[0,0,i*2*PI/3+PI/2]);q.plate('nickel','x',[[-.42,.36],[-.3,.36],[.24,.12],[.24,.0],[-.02,.05]],-.035,.035,.008)}
}
