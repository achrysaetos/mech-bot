import {O, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, fit, edges} from '../../mech/plating.js'
import {pin, nozzle, ridge, barrel, receiver, gauntlet} from '../../mech/fittings.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

export function shin(root,s,l){
  // Drawn for a bone 3.63 m long.
  const f=root.at(O,O,[1,l/3.63,1])
  // Slim greave with a blade edge. A folded ground spade runs down the calf.
  const b=new Shell('y',[[.2,ridge(.42,-.46,.56,.14)],[.7,ridge(.44,-.5,.62,.15)],[1.9,ridge(.54,-.66,.7,.18)],[2.7,ridge(.5,-.52,.66,.17)],[3.1,ridge(.4,-.36,.52,.14)]])
  b.piece(f,W,.2,.36,{bevel:.018}).piece(f,L,.4,1.6,{bevel:.028}).piece(f,G,1.64,3.1,{bevel:.026});const e=edges(b)
  const g=f.at([0,2.5,.76],[-.04,0,0]);slab(g,L,mirrorX([[.1,1.55],[.36,.75],[.32,-.2],[.08,-1.1]]),{t:.3,c:.1});g.panel(A,mirrorX([[.05,1.0],[.2,.55],[.17,-.12],[.04,-.65]]),-.04,.028,.018,.022,.007);g.pad('glow',[0,.35,.03],.05,.3,.02,.016,.004);pin(g,[[0,.82],[0,-.4]],.028,.018)
  for(const k of [e.upout,e.upin]){const p=b.on(f,k,1.0,.5);p.panel(A,[[-.15,-.42],[-.17,.32],[-.08,.42],[.17,.42],[.17,-.3],[.08,-.42]],-.04,.026,.016,.02,.007);p.grille([0,.08,.026],.2,.4,6,M,.04);pin(p,[[-.1,-.32],[.1,.32]],.026,.016);b.rivets(f,k,1.45,[.2,.8],.02).rivets(f,k,1.8,[.2],.02)}
  const o=b.on(f,e.out,1.1,.5);o.slash(-.12,0,0,.05,.22,W,3);b.on(f,e.out,2.2,.5).grille(O,.44,.7,6,M,.06);b.on(f,e.in,1.6,.5).grille(O,.4,1.0,8,M,.06)
  const c=f.at([0,1.35,-.74],[.05,Math.PI,0]);slab(c,F,[[-.26,1.3],[.26,1.3],[.3,-.4],[.12,-1.1],[-.12,-1.1],[-.3,-.4]],{t:.18,c:.05});c.pad(M,[0,.3,.0],.24,1.2,.05,.05,.01);for(let i=0;i<4;i++)c.pad(D,[0,-.05+i*.26,.03],.16,.1,.04,.02,.005);c.hub([0,1.05,0],.18,M,6);c.slash(-.06,-.62,0,.04,.14,'amber',3)
  for(const z of [-1,1])f.ram([z*.34,.35,-.5],[z*.34,1.7,-.72],.06)
}
export const thigh=null,knee=null,foot=null
