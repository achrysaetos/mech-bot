import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {comb, hexagon, tubes} from './missiles.js'

const L='light',A='armor',W='ivory',M='mid',F='frame',D='dark',G='graphite'

// ---------------------------------------------------------------- shoulder magazine, on the shoulder joint, +X outwards
const BOX=[[-.62,-.3],[-.74,.36],[-.36,.98],[1.0,1.19],[1.6,.78],[1.6,-.28],[1.24,-.72],[-.1,-.72]]
export const HINGE=[.36,1.13,1.5]
export const SLOT=[.45,.2,1.12]
// The missile rack at the bottom of the slot.
export function rack(f){
  f.plate(M,'z',fit(BOX,.8,.78,.09,.05),.84,1.0,.02)
  tubes(f.at([SLOT[0],SLOT[1],1.06]),[4,5,4],.37,.155)
  for(const [x,y] of [[-.33,.42],[1.24,.62],[1.24,-.2],[-.3,-.16]])f.bolt(x,y,1.0,.032)
}
export function pauldron(f,s){
  f.disk(F,[-.35,0,0],'x',.62,.9,.03,40);f.disk('bronze',[-.76,0,0],'x',.55,.1,.014,40);f.disk('nickel',[-.66,0,0],'x',.64,.05,.01,40)
  f.hull(D,'z',[[-1.2,.42,.18,1.3,1.1,.24],[.8,.42,.18,1.7,1.4,.3]],.03)
  const box=new Shell('z',[[-1.55,fit(BOX,.7,.66,.14,.08)],[-1.1,fit(BOX,.97,.97,.01,.01)],[-.7,BOX],[1.46,BOX]]),e=edges(box)
  box.piece(f,A,-1.55,-.92,{bevel:.03}).piece(f,L,-.87,.5,{bevel:.045}).piece(f,G,.54,.64,{bevel:.012,grow:-.03})
  // The front is a hollow frame round the missile slot.
  f.border(A,BOX,.68,1.46,.17,.03);f.border(W,fit(BOX,.965,.955,.018,.012),1.4,1.485,.05,.012)
  f.plate('gap','z',fit(BOX,.86,.84,.06,.035),.6,.86,.01)
  // A lip hangs open below the slot.
  const lip=f.at([.55,-.68,1.44],[-1.02,0,0]);slab(lip,A,[[-.62,.02],[.66,.02],[.5,-.34],[-.46,-.34]],{t:.12,c:.04});lip.at([0,-.16,.0]).slash(-.18,0,0,.05,.16,W,5)
  for(const x of [-.3,.95])f.disk(F,[x,-.68,1.44],'x',.07,.26,.012,18)

  // Outer face: number, white field, one panel.
  const out=box.on(f,e.out,-.2,.52),read=s<0?out.flip(-1):out
  out.panel(A,[[-.56,-.4],[-.56,.26],[-.42,.4],[.56,.4],[.56,-.26],[.42,-.4]],-.05,.035,.026,.03,.01)
  read.code(0,.0,.035,.5,W,'27');pin(out,[[-.48,-.32],[.48,.32]],.035,.028)
  const up=box.on(f,e.up,-.2,.5);up.panel(M,shape(1.0,.74,.12),-.06,.04,.026,.03,.01);up.grille([0,0,.04],.74,.48,5,F,.06);pin(up,[[-.43,.3],[.43,.3],[-.43,-.3],[.43,-.3]],.04,.026)
  const slope=box.on(f,e.upout,-.2,.5);slope.slash(-.52,-.02,0,.08,.3,A,3);slope.pad('glow',[.32,0,.004],.34,.07,.03,.02,.006);slope.border(G,shape(.46,.17,.04),-.02,.03,.04,.006).at([.32,0,0])
  for(const k of [e.up,e.upout,e.out,e.downout])box.rivets(f,k,-.72,[.1,.9],.028).rivets(f,k,.36,[.1,.9],.028)
  const aft=f.at([.5,.2,-1.55],[0,PI,0]);aft.grille(O,.9,.6,5,M,.08);pin(aft,[[-.56,.3],[.56,.3]],-.02,.03)
  // Skirt plates over the upper arm.
  const q=f.at([1.38,-.86,-.14],[0,PI/2,0]).at(O,[.2,0,0]);slab(q,L,[[-.86,.24],[.86,.24],[.78,-.2],[.5,-.42],[-.5,-.42],[-.78,-.2]],{t:.18,c:.07})
  q.panel(A,[[-.42,.08],[.42,.08],[.36,-.16],[.24,-.27],[-.24,-.27],[-.36,-.16]],-.04,.028,.02,.022,.008);pin(q,[[-.64,.08],[.64,.08]],0,.03)
  for(const [z,k] of [[.72,1],[-1.02,-1]]){const n=f.at([.52,-.86,z],[.16*k,k>0?0:PI,0]);slab(n,G,[[-.6,.2],[.6,.2],[.5,-.16],[.32,-.3],[-.36,-.3],[-.54,-.12]],{t:.16,c:.05});pin(n,[[-.4,.03],[.4,.03]],0,.026)}
}
// The door over the slot. It is drawn standing open, and its joint shuts it.
export function door(f){
  const panel=f.at([0,-.03,.06],[-2.12,0,0])
  const P=[[-.86,-.02],[.92,-.02],[1.04,-.2],[1.04,-.92],[.72,-1.3],[-.5,-1.3],[-.86,-.98]]
  const outer=panel.at([0,0,.0]);slab(outer,L,P,{t:.14,c:.07,back:.04})
  outer.panel(A,[[-.6,-.24],[.74,-.24],[.74,-.84],[.54,-1.06],[-.36,-1.06],[-.6,-.84]],-.04,.03,.024,.026,.009);outer.slash(-.2,-.66,.03,.09,.34,W,4);pin(outer,[[-.52,-.32],[.66,-.32]],.03,.028)
  // Inner face: ribs, a seal and two latches.
  const inner=panel.at([.08,-.66,-.185],[0,PI,0])
  inner.border(G,shape(1.6,1.04,.22),-.02,.035,.07,.01);for(const x of [-.42,.42])inner.pad('glow',[x,.44,.03],.3,.045,.03,.014,.004)
  for(const x of [-.44,0,.44])inner.pad(M,[x,0,.02],.1,.72,.07,.02,.01);inner.pad(M,[0,0,.03],1.24,.1,.06,.02,.01)
  for(const x of [-.6,.6]){inner.pad(F,[x,-.4,.04],.16,.12,.1,.03,.01);inner.bolt(x,.34,.03,.03)}
  for(const x of [-.62,.1,.8]){f.disk(F,[x,-.02,0],'x',.1,.26,.014,24);f.disk('bronze',[x+.15,-.02,0],'x',.075,.05,.008,20)}
  for(const x of [-.62,.8])f.at([x,-.02,.02],[-2.12,0,0]).pad(F,[0,-.16,-.02],.2,.32,.12,.03,.012)
}

// ---------------------------------------------------------------- forearm launcher. Elbow at the origin, line of fire along -Y
export const MOUTH=-3.02
const CASE=.88
export function launcher(f,s){
  const six=(r,z=0)=>hexagon(r).map(([x,y])=>[x,y+z])
  f.link(F,[0,.1,0],[0,-1.2,0],.36,.02,32);for(const [y,r,m] of [[-.3,.44,'bronze'],[-.42,.47,D],[-.56,.44,'nickel']])f.disk(m,[0,y,0],'y',r,.1,.014,36)
  const box=new Shell('y',[[-3.02,six(CASE)],[-1.3,six(CASE)],[-.98,six(CASE*.96)],[-.6,six(CASE*.7)]]),e=edges(box)
  box.piece(f,G,-.98,-.6,{bevel:.03}).piece(f,L,-2.12,-1.03,{bevel:.04}).piece(f,D,-2.2,-2.1,{bevel:.012,grow:-.04}).piece(f,A,-2.46,-2.17,{bevel:.022})
  // Open muzzle with the honeycomb inside.
  f.border(L,six(CASE),-3.02,-2.5,.1,.024,'y');f.border(A,six(CASE*1.035),-2.98,-2.84,.05,.012,'y')
  f.plate('gap','y',six(CASE*.9),-2.75,-2.44,.01)
  comb(f.at([0,-2.93,0],[PI/2,0,0]),.425)
  for(const k of [e.upout,e.upin,e.downout,e.downin,e.out,e.in])box.rivets(f,k,-2.31,[.16,.84],.028).rivets(f,k,-2.64,[.5],.03)
  // Flats: a panel with the number, which stands upright when the arm aims, and vents towards the body.
  const out=box.on(f,e.out,-1.6,.5),read=(s<0?out.flip(-1):out).at(O,[0,0,s*PI/2])
  out.panel(A,[[-.3,-.4],[-.3,.28],[-.2,.4],[.3,.4],[.3,-.28],[.2,-.4]],-.05,.035,.024,.028,.009);read.code(s*.09,0,.035,.32,W,'27');out.slash(-.11,-.26,.035,.045,.12,W,3);pin(out,[[-.23,-.32],[.23,.32]],.035,.024)
  const inn=box.on(f,e.in,-1.6,.5);inn.pad(M,O,.6,.8,.08,.1,.014);inn.grille([0,0,.041],.46,.62,6,F,.06)
  for(const k of [e.upout,e.upin]){const p=box.on(f,k,-1.58,.5);p.panel(M,shape(.5,.74,.1),-.05,.035,.022,.026,.009);p.grille([0,.12,.035],.34,.36,4,F,.05);p.pad('glow',[0,-.24,.036],.28,.05,.026,.014,.004);pin(p,[[-.19,.3],[.19,.3],[-.19,-.31],[.19,-.31]],.035,.02);box.rivets(f,k,-1.12,[.14,.86],.026)}
  for(const k of [e.downout,e.downin]){const p=box.on(f,k,-1.58,.5);p.grille(O,.52,.8,6,M,.07)}
  // Sight rail along the top edge.
  const rail=f.at([0,-1.62,CASE+.02],[0,0,0]);rail.hull(A,'y',[[-.78,0,.0,.2,.2,.04],[-.6,0,.05,.26,.32,.06],[.3,0,.09,.3,.4,.08],[.62,0,.0,.2,.24,.05]],.018)
  rail.at([0,-.18,.23]).pad('glow',O,.09,.34,.05,.02,.006);for(const y of [.14,.3])rail.pad(D,[0,y,.28],.2,.07,.06,.02,.006)
  // Yoke from the elbow to the casing, with recoil rams.
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.plate(A,'x',[[-.26,.3],[.24,.32],[.42,.1],[.5,-.5],[.42,-1.24],[-.36,-1.24],[-.48,-.5],[-.42,.06]],.47,.62,.026)
    a.face([.62,0,0],'x').hub(O,.29,M,8);a.face([.62,-.6,0],'x').slash(-.08,0,0,.05,.18,W,3)
    a.ram([.3,-.2,-.42],[.38,-1.3,-.74],.075);a.hose('bronze',[[.26,.05,-.36],[.44,-.3,-.62],[.44,-.8,-.74],[.3,-1.2,-.78]],.045)
  }
  // Breech block above the elbow.
  const spur=f.at([0,.16,-.46],[.32,PI,0]);slab(spur,L,[[-.36,-.62],[-.44,.06],[-.2,.74],[.2,.74],[.44,.06],[.36,-.62]],{t:.34,c:.1});spur.grille([0,-.1,0],.4,.42,4,M,.06);spur.slash(-.09,.34,0,.05,.2,A,3);pin(spur,[[-.22,-.48],[.22,-.48]],0,.028)
}
