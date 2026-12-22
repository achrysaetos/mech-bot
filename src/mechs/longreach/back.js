import {O, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, fit, edges} from '../../mech/plating.js'
import {pin, nozzle, ridge, barrel, receiver, gauntlet} from '../../mech/fittings.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// The cloak hangs from five hinges behind the shoulders: where each one sits, how the vane is turned at
// rest, and which way it fans out.
export const FOLDS=[0,1,2,3,4].map(i=>({at:[-1.15+i*.575,10.2-.1*Math.abs(i-2),-1.6+.09*Math.abs(i-2)],turn:[.1,Math.PI+(2-i)*.14,(2-i)*-.05],fan:(i-2)*.5}))
export function vane(f,i){
  const h=3.6-.32*Math.abs(i-2),q=f.at([0,-1.1,0])
  slab(q,i%2?A:L,[[-.25,1.15],[-.1,1.35],[.1,1.35],[.25,1.15],[.25,-h*.45],[.0,-h*.62],[-.25,-h*.45]],{t:.12,c:.05})
  q.panel(M,[[-.14,.9],[.14,.9],[.14,-h*.32],[0,-h*.4],[-.14,-h*.32]],-.03,.03,.02,.024,.008);q.grille([0,.3,.03],.18,.9,10,F,.04);q.pad('glow',[0,-h*.26,.035],.05,.34,.02,.02,.004);q.bolt(0,1.1,0,.026)
}
export function back(f){
  f.hull(F,'y',[[8.1,0,-.8,1.2,.8,.26],[8.6,0,-1.0,1.9,.9,.3],[9.7,0,-1.05,2.2,.9,.3],[10.2,0,-.85,1.6,.7,.24]],.036)
  // Slug rack over the left shoulder blade.
  const r=f.at([.95,10.5,-1.35],[-.25,0,-.3]);r.pad(G,O,1.0,.62,.7,.1,.02);for(let i=0;i<4;i++){const b=r.at([-.36+i*.24,.1,0]);b.disk('bronze',[0,.42,0],'y',.095,.6,.012,20);b.disk('nickel',[0,.78,0],'y',.075,.16,.03,20);b.disk('glow',[0,.62,0],'y',.1,.04,.006,20)}
  r.pad(M,[0,.18,.0],1.08,.1,.78,.06,.014);r.face([0,0,.36],'z').slash(-.12,-.1,0,.045,.14,W,4)
  for(const s of [-1,1]){const a=f.flip(s);nozzle(a.face([.42,8.2,-1.35],'z',-1).at(O,[.5,0,0]),.62);a.hose('rubber',[[.95,9.9,-1.2],[1.35,9.4,-1.35],[1.25,8.7,-1.3],[.8,8.3,-1.2]],.06)}
}
