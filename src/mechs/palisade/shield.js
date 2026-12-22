// The tower shield. Drawn round its own middle with the face towards +z. Five stakes stand side by
// side on a shallow curve, lower towards the gun arm so that the helm can see over it.
import {O, shape} from '../../mech/forge.js'
import {slab, mirrorX} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {L, A, B, M, F, D, G, stake, strap, slit, number} from './kit.js'

const PI=Math.PI
// x, bottom, top and finish of each stake. The gun arm is on the -x side.
const STAKES=[[-1.42,-2.62,2.32,A],[-.71,-3.0,2.62,L],[0,-3.2,3.2,L],[.71,-3.02,2.9,L],[1.42,-2.66,2.4,A]]
const bow=x=>[x,-.105*x*x,x*.21]
export const PORT=[.38,.68,.44]

export function shield(f){
  for(const [i,[x,y0,y1,mat]] of STAKES.entries()){
    const [,z,turn]=bow(x),q=f.at([x,0,z],[0,turn,0])
    stake(q,mat,.68,y0,y1,{t:.24,c:.075,tip:.3,foot:.2,shoe:F,shod:.26,rib:false,line:B})
    strap(q,1.72,.7,.36,.062);strap(q,-1.78,.7,.36,.062)
    pin(q,[[-.22,y0+.36],[.22,y0+.36]],0,.034);pin(q,[[-.24,y1-.62],[.24,y1-.62]],0,.026)
    // Backing, ribs and bolts on the inside.
    stake(q.at([0,0,-.37],[0,PI,0]),A,.64,y0+.05,y1-.06,{t:.12,c:.05,tip:.3,foot:.2,rib:false})
    for(const y of [-1.78,1.72,-.2]){q.pad(M,[0,y,-.42],.7,.28,.14,.05,.014);q.face([0,y,-.49],'z',-1).bolt(0,0,0,.045)}
    if(i%4===0){const o=q.at([0,-.2,0]);o.panel(L,[[-.2,-1.3],[-.2,1.18],[-.1,1.3],[.2,1.3],[.2,-1.18],[.1,-1.3]],-.05,.036,.026,.03,.01);o.grille([0,.86,.036],.24,.5,5,M,.05);o.slash(-.05,-.9,.036,.05,.2,'ivory',2);pin(o,[[0,-1.18],[0,.44]],.036,.026)}
  }
  // Boss: a thick plate over the middle, with the number and the port of the launcher.
  const b=f.at([0,-.12,.2]);slab(b,A,mirrorX([[.66,1.5],[1.0,1.12],[1.0,-.86],[.0,-1.42]]),{t:.26,c:.11})
  b.border(B,mirrorX([[.6,1.36],[.88,1.06],[.88,-.8],[.0,-1.26]]),-.02,.022,.05,.006)
  number(b,.02,-.44,0,.8);b.warning([0,-1.0,0],1.8,'ivory');pin(b,[[-.76,-.74],[.76,-.74],[-.52,1.2],[.52,1.2]],0,.04)
  // The gunport and the short barrel that looks through it.
  const [px,py]=PORT,p=f.at([px,py,.2]);p.pad(F,O,.78,.6,.14,.13,.022);p.border(M,shape(.7,.52,.11),.05,.12,.07,.012);p.pad('gap',[0,0,.066],.58,.4,.02,.08,.005)
  p.disk(D,[0,0,.08],'z',.19,.2,.02,32);p.hoop(M,[0,0,.19],'z',.2,.125,.09,.012,32);p.disk('gap',[0,0,.172],'z',.13,.03,.004,28);pin(p,[[-.32,.23],[.32,.23],[-.32,-.23],[.32,-.23]],.1,.026)
  // Vision block beside the port.
  const v=f.at([-.46,py,.2]);v.pad(F,O,.62,.34,.12,.08,.016);v.pad('gap',[0,0,.055],.5,.2,.03,.05,.006);v.pad('glow',[0,0,.07],.4,.07,.025,.02,.005);v.pad(F,[0,.17,.09],.66,.06,.16,.02,.008)
  slit(f.at([.0,2.36,.0]),0,0,0,.52,.055)
  back(f);hinge(f)
}
function back(f){
  // Two uprights, the launcher, and the arms that hold the shield.
  for(const s of [-1,1]){
    f.hull(F,'y',[[-2.3,s*.78,-.5,.22,.2,.05],[2.0,s*.78,-.5,.22,.2,.05]],.014);for(const y of [-2.1,-1.2,.7,1.9])f.face([s*.78,y,-.6],'z',-1).bolt(0,0,0,.05)
    f.link('chrome',[s*.42,-1.5,-.62],[s*.42,.0,-.66],.07,.01,20);f.link(F,[s*.42,-.6,-.64],[s*.42,.4,-.66],.11,.014,24);f.link('bronze',[s*.42,-1.62,-.62],[s*.42,-1.4,-.62],.13,.014,24)
  }
  f.pad(G,[0,-1.72,-.63],1.5,.34,.44,.07,.018);f.pad(G,[0,.42,-.62],1.5,.4,.36,.08,.018)
  const [px,py]=PORT,g=f.at([px,py,-.3]);g.disk(F,[0,0,-.1],'z',.24,.5,.02,32);g.pad(M,[.2,0,-.42],.7,.6,.4,.1,.02);g.disk(G,[.34,0,-.52],'x',.42,.56,.03,36);g.disk('bronze',[.34,0,-.52],'x',.43,.07,.01,36);g.face([.62,0,-.52],'x').hub(O,.2,M,6)
  for(let i=0;i<6;i++){const a=i*PI/3;g.at([.63,.3*Math.sin(a),-.52+.3*Math.cos(a)]).disk('brass',O,'x',.085,.07,.008,16)}
  const w=f.face([-.46,1.24,-.44],'z',-1);w.pad(M,O,.62,.7,.3,.09,.018);w.grille([0,-.06,.15],.44,.4,4,F,.06);w.pad('signal',[0,.25,.155],.3,.05,.03,.014,.004)
  f.hose('rubber',[[.6,.3,-.72],[.68,.1,-.92],[.3,-.3,-.92],[-.1,.1,-.9],[-.3,.62,-.8]],.06);f.hose('bronze',[[.7,.7,-.55],[.95,-.2,-.7],[.72,-1.2,-.66],[.5,-1.6,-.6]],.045)
}
// The hinge between the forearm and the shield.
function hinge(f){
  const [x,y,z]=f.joint('wrist.L')
  f.disk(F,[x,y,z],'y',.36,.6,.03,36);f.disk('bronze',[x,y,z],'y',.4,.12,.014,36);for(const s of [-1,1])f.disk(M,[x,y+s*.36,z],'y',.28,.14,.02,32)
  for(const s of [-1,1])f.link(G,[x,y+s*.2,z],[s*.12,s*.36,-.6],.13,.016,24)
  f.hull(G,'z',[[z,x,y,.4,.4,.08],[-.55,0,.1,.7,.9,.12]],.02)
}
