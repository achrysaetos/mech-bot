// The tower shield. Drawn round its own middle with the face towards +z. Five stakes stand side by
// side on a shallow curve, lower towards the gun arm so that the helm can see over it.
import {O, shape} from '../../mech/forge.js'
import {slab, mirrorX, Shell} from '../../mech/plating.js'
import {pin, barrel} from '../../mech/fittings.js'
import {L, A, B, M, F, D, G, stake, strap, slit, number} from './kit.js'

const PI=Math.PI
// x, bottom, top and finish of each stake. The gun arm is on the -x side.
export const STAKES=[[-1.42,-2.62,2.02,A],[-.71,-3.0,2.62,L],[0,-3.2,3.2,L],[.71,-3.02,2.9,L],[1.42,-2.66,2.4,A]]
const bow=x=>[x,-.105*x*x,x*.21]
export const PORT=[-.36,.92,.42]

export function shield(f){
  for(const [i,[x,y0,y1,mat]] of STAKES.entries()){
    const [,z,turn]=bow(x),q=f.at([x,0,z],[0,turn,0])
    stake(q,mat,.68,y0,y1,{t:.24,c:.075,tip:.3,foot:.2,shoe:F,shod:.26,rib:false,line:B})
    strap(q,1.72,.7,.36,0,.062);strap(q,-1.78,.7,.36,0,.062)
    pin(q,[[-.22,y0+.36],[.22,y0+.36]],0,.034);pin(q,[[-.24,y1-.62],[.24,y1-.62]],0,.026)
    // Backing, ribs and bolts on the inside.
    q.pad(G,[0,(y0+y1)/2-.04,-.29],.66,y1-y0-.72,.14,.05,.014)
    for(const y of [-1.78,1.72,-.2])q.pad(F,[0,y,-.4],.7,.3,.16,.05,.014)
    if(i%4===0)q.pad(D,[0,-.2,-.42],.3,(y1-y0)*.7,.14,.05,.014)
  }
  // Boss: a thick plate over the middle, with the number and the port of the launcher.
  const b=f.at([0,-.12,.2]);slab(b,A,mirrorX([[.66,1.5],[1.0,1.12],[1.0,-.86],[.0,-1.42]]),{t:.26,c:.11})
  b.border(B,mirrorX([[.6,1.36],[.88,1.06],[.88,-.8],[.0,-1.26]]),-.02,.022,.05,.006)
  number(b,.02,-.3,0,.86);pin(b,[[-.78,.98],[.78,.98],[-.78,-.7],[.78,-.7],[.62,1.22]],0,.04)
  // The gunport and the short barrel that looks through it.
  const [px,py]=PORT,p=f.at([px,py,.2]);p.pad(F,O,.78,.6,.14,.13,.022);p.border(M,shape(.7,.52,.11),.05,.12,.07,.012);p.pad('gap',[0,0,.066],.58,.4,.02,.08,.005)
  p.disk(D,[0,0,.08],'z',.19,.2,.02,32);p.hoop(M,[0,0,.19],'z',.19,.125,.09,.012,32);p.disk('gap',[0,0,.165],'z',.13,.03,.004,28);pin(p,[[-.32,.23],[.32,.23],[-.32,-.23],[.32,-.23]],.1,.026)
  // Vision block beside the port.
  const v=f.at([.46,py,.2]);v.pad(F,O,.62,.34,.12,.08,.016);v.pad('gap',[0,0,.055],.5,.2,.03,.05,.006);v.pad('glow',[0,0,.07],.4,.07,.025,.02,.005);v.pad(F,[0,.17,.09],.66,.06,.16,.02,.008)
  slit(f.at([.0,2.36,.0]),0,0,0,.52,.055)
  // Bright gouges where shots have struck.
  for(const [x,y,r,w] of [[-.72,-.9,.6,.44],[-.62,-1.04,.5,.26],[.8,2.3,-.7,.36],[.72,-2.4,.4,.4],[.12,-2.3,.9,.3],[-.8,2.1,.3,.24]]){const [,z,t]=bow(x);f.at([x,y,z],[0,t,0]).at(O,[0,0,r]).plate('nickel','z',[[-w/2,0],[-w*.1,-.022],[w/2,-.004],[w*.1,.016]],-.004,.004,.0008,'inlay')}
  back(f)
}
function back(f){
  // Two uprights, the launcher, and the arms that hold the shield.
  for(const s of [-1,1]){
    f.hull(F,'y',[[-2.3,s*.78,-.5,.22,.2,.05],[2.0,s*.78,-.5,.22,.2,.05]],.014);for(const y of [-2.1,-1.2,.7,1.9])f.face([s*.78,y,-.6],'z',-1).bolt(0,0,0,.05)
    f.link('chrome',[s*.42,-1.5,-.62],[s*.42,.0,-.66],.07,.01,20);f.link(F,[s*.42,-.6,-.64],[s*.42,.4,-.66],.11,.014,24);f.link('bronze',[s*.42,-1.62,-.62],[s*.42,-1.4,-.62],.13,.014,24)
  }
  f.pad(G,[0,-1.72,-.56],1.5,.34,.3,.07,.018);f.pad(G,[0,.42,-.62],1.5,.4,.36,.08,.018)
  const [px,py]=PORT,g=f.at([px,py,-.3]);g.disk(F,[0,0,-.1],'z',.24,.6,.02,32);g.pad(M,[0,0,-.7],.62,.52,.7,.1,.02);g.disk(G,[.0,-.02,-.72],'x',.4,.5,.03,36)
  for(let i=0;i<6;i++){const a=i*PI/3;g.at([.26,-.02+.24*Math.sin(a),-.72+.24*Math.cos(a)]).disk('brass',O,'x',.085,.05,.008,16)}
  const w=f.face([.52,1.02,-.44],'z',-1);w.pad(M,O,.62,.7,.3,.09,.018);w.grille([0,-.06,.15],.44,.4,4,F,.06);w.pad('signal',[0,.25,.155],.3,.05,.03,.014,.004)
  f.hose('rubber',[[.5,.72,-.62],[.66,.2,-.86],[.3,-.3,-.92],[-.1,.1,-.9],[-.3,.62,-.8]],.06);f.hose('bronze',[[.7,.7,-.55],[.95,-.2,-.7],[.72,-1.2,-.66],[.5,-1.6,-.6]],.045)
}
// The hinge between the forearm and the shield, drawn in the frame of the shield. q is the wrist.
export function hinge(f,q){
  const [x,y,z]=q
  f.disk(F,[x,y,z],'y',.36,.6,.03,36);f.disk('bronze',[x,y,z],'y',.4,.14,.014,36);for(const s of [-1,1])f.disk(M,[x,y+s*.36,z],'y',.28,.14,.02,32)
  for(const s of [-1,1])f.link(G,[x,y+s*.2,z],[s*.12,s*.36+.0,-.6],.13,.016,24)
  f.hull(G,'z',[[z,x,y,.4,.4,.08],[-.55,0,.1,.7,.9,.12]],.02)
}
