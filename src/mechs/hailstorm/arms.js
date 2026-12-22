import {O, PI} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {comb, hexagon, tubes} from './missiles.js'

const L='light',A='armor',M='mid',F='frame',D='dark',G='graphite'

// ---------------------------------------------------------------- shoulder magazine, on the shoulder joint, +X outwards
// Its outline at the thickest part, and at the mouth, where the brow has come down and the corner under
// the arm is cut away.
const BOX=[[-.64,-.34],[-.76,.36],[-.38,1.0],[1.0,1.2],[1.62,.78],[1.62,-.26],[1.2,-.76],[-.08,-.76]]
const FRONT=[[-.58,-.24],[-.66,.26],[-.34,.78],[.88,.92],[1.4,.56],[1.4,-.16],[.98,-.66],[-.06,-.66]]
const MOUTH_Z=1.5
export const HINGE=[.27,.86,1.5]
export const SLOT=[.37,.1,1.3]
// The missiles at the bottom of the slot.
export function rack(f){
  f.plate(M,'z',fit(FRONT,.8,.78,.075,.02),1.0,1.16,.02)
  tubes(f.at([SLOT[0],SLOT[1],1.24]),[3,4,3],.415,.19)
  for(const [x,y] of [[-.28,.34],[1.06,.4],[1.02,-.26],[-.26,-.24]])f.bolt(x,y,1.16,.034)
}
export function pauldron(f,s){
  f.disk(F,[-.35,0,0],'x',.62,.9,.03,40);f.disk('bronze',[-.76,0,0],'x',.55,.1,.014,40);f.disk('nickel',[-.66,0,0],'x',.64,.05,.01,40)
  f.hull(D,'z',[[-1.2,.42,.22,1.2,.9,.24],[.7,.42,.12,1.6,1.3,.3]],.03)
  const box=new Shell('z',[[-1.62,fit(BOX,.56,.52,.2,.2)],[-1.05,fit(BOX,.86,.84,.07,.12)],[-.25,BOX],[.98,fit(BOX,.955,.94,.0,-.01)],[MOUTH_Z,FRONT]]),e=edges(box)
  box.piece(f,G,-1.62,-1.02,{bevel:.03}).piece(f,L,-.97,1.02,{bevel:.045}).piece(f,G,.98,1.1,{bevel:.012,grow:-.05})
  // The mouth is a hollow frame round the slot.
  f.border(A,FRONT,1.06,MOUTH_Z,.15,.03);f.plate('gap','z',fit(FRONT,.87,.86,.05,.015),.92,1.06,.01)
  for(const x of [-.32,.86])f.disk(F,[HINGE[0]+x*.9-.24,HINGE[1]+x*.1-.04,MOUTH_Z-.02],'x',.075,.2,.012,18)

  const out=box.on(f,e.out,-.05,.5)
  out.panel(L,[[-.7,-.34],[-.7,.2],[-.54,.36],[.62,.36],[.62,-.2],[.46,-.34]],-.05,.035,.026,.03,.01)
  if(s>0){out.code(-.04,.01,.035,.5,A,'27');pin(out,[[-.6,-.24],[.5,.26]],.035,.028)}
  else{const vent=out.at([.06,.02,.035]);vent.grille(O,.8,.4,4,M,.07);pin(out,[[-.58,.14],[-.58,-.22],[.52,-.2],[.52,.24]],.035,.028)}
  const top=box.on(f,e.up,-.1,.5);top.panel(M,[[-.46,-.5],[-.46,.36],[-.34,.46],[.46,.46],[.46,-.36],[.34,-.5]],-.06,.04,.026,.03,.01);top.grille([0,.1,.04],.66,.44,5,F,.06);top.pad(G,[0,-.34,.04],.6,.1,.05,.03,.01);pin(top,[[-.38,.38],[.38,.38],[-.38,-.42],[.36,-.4]],.04,.026)
  const lamp=box.on(f,e.upout,.3,.5);lamp.pad(G,O,.5,.18,.05,.05,.012);lamp.pad('glow',[0,0,.028],.38,.06,.02,.016,.005)
  for(const k of [e.up,e.upout,e.out,e.downout])box.rivets(f,k,-.84,[.12,.88],.028).rivets(f,k,.88,[.12,.88],.028)
  const aft=f.at([.44,.31,-1.62],[0,PI,0]);aft.grille(O,.7,.42,4,M,.08);pin(aft,[[-.44,.22],[.44,.22],[-.44,-.2],[.44,-.2]],0,.03)
  // Skirt plates over the upper arm.
  const q=f.at([1.4,-.86,-.2],[0,PI/2,-.06]);slab(q,G,[[-.8,.22],[.8,.22],[.72,-.04],[.5,-.22],[-.5,-.22],[-.72,-.04]],{t:.18,c:.07});pin(q,[[-.6,.04],[.6,.04],[-.36,-.12],[.36,-.12]],0,.03)
  for(const [z,k] of [[.66,1],[-.74,-1]]){const n=f.at([.5,-.84,z],[.16*k,k>0?0:PI,0]);slab(n,G,[[-.6,.2],[.6,.2],[.5,-.16],[.32,-.3],[-.36,-.3],[-.54,-.12]],{t:.16,c:.05});pin(n,[[-.4,.03],[.4,.03]],0,.026)}
}
// The door over the slot folds in two. The upper leaf swings up on its hinge, and the lower leaf hangs from
// its edge and folds back under it, out of the way of the raised forearm. Both are drawn standing open, and
// their joints shut them.
export const OPEN={door:-2.2,flap:3.08}
const SEAM=[-.025,-.815,-.06]
export const FOLD=[SEAM[0],SEAM[1]*Math.cos(OPEN.door)-SEAM[2]*Math.sin(OPEN.door),SEAM[1]*Math.sin(OPEN.door)+SEAM[2]*Math.cos(OPEN.door)]
const DOOR=[[-.6,-.03],[.6,-.05],[1.05,-.46],[1.0,-.8],[-.97,-.8],[-.98,-.47]]
export function door(f){
  const leaf=f.at(O,[OPEN.door,0,0]).at([0,0,.09]);slab(leaf,L,DOOR,{t:.11,c:.05,back:.02});pin(leaf,[[-.5,-.14],[.52,-.16],[-.84,-.69],[.88,-.69]],0,.03)
  leaf.panel(L,[[-.54,-.34],[.62,-.34],[.8,-.48],[.78,-.62],[-.74,-.62],[-.74,-.5]],-.04,.03,.022,.026,.009)
  for(const x of [-.4,.42]){f.disk(M,[x,0,0],'x',.105,.2,.014,24);f.disk('bronze',[x+.12,0,0],'x',.08,.05,.008,20);f.at([x,0,0],[OPEN.door,0,0]).pad(F,[0,-.14,.03],.18,.3,.13,.03,.012)}
}
const FLAP=[[-.94,-.015],[1.02,-.015],[.96,-.34],[.52,-.68],[-.48,-.6],[-.94,-.2]]
export function flap(f){
  const g=f.at(O,[OPEN.door+OPEN.flap,0,0]),leaf=g.at([0,0,.15]);slab(leaf,L,FLAP,{t:.11,c:.05,back:.02});leaf.slash(-.3,-.34,0,.07,.26,A,5);pin(leaf,[[-.8,-.12],[.88,-.12],[-.42,-.5],[.46,-.56]],0,.03)
  for(const x of [-.62,0,.66]){f.disk(M,[x,0,0],'x',.05,.22,.01,20);g.pad(F,[x,-.06,.02],.14,.14,.05,.014,.006)}
}

// ---------------------------------------------------------------- forearm launcher. Elbow at the origin, line of fire along -Y
export const MOUTH=-3.02
export function launcher(f,s){
  f.link(F,[0,.1,0],[0,-1.2,0],.36,.02,32);for(const [y,r,m] of [[-.3,.44,'bronze'],[-.42,.47,D],[-.54,.44,'nickel']])f.disk(m,[0,y,0],'y',r,.1,.014,36)
  const box=new Shell('y',[[-2.36,hexagon(.88)],[-1.5,hexagon(.8)],[-.92,hexagon(.7)],[-.58,hexagon(.54)]]),e=edges(box)
  box.piece(f,G,-.96,-.58,{bevel:.03}).piece(f,L,-2.36,-1.0,{bevel:.045})
  // Recoil gap, a clamp, and the seven barrels standing clear of the casing.
  f.plate(D,'y',hexagon(.72),-2.5,-2.3,.02);f.plate(A,'y',hexagon(.84),-2.66,-2.46,.03)
  comb(f.at([0,MOUTH,0],[PI/2,0,0]),.49,.5)
  for(let i=0;i<6;i++){const a=i*PI/3,p=f.at([.72*Math.cos(a),-2.56,.72*Math.sin(a)],[0,PI/2-a,0]);p.pad(G,O,.24,.3,.12,.04,.014);p.bolt(0,0,.06,.036)}
  for(const k of [e.upout,e.upin,e.downout,e.downin,e.in])box.rivets(f,k,-2.22,[.14,.86],.028).rivets(f,k,-1.14,[.16,.84],.026)
  // Upper faces: a vent and a light on the outer one, a plain hatch on the inner one.
  const v=box.on(f,e.upout,-1.66,.5);v.panel(M,[[-.27,-.38],[-.27,.3],[-.17,.4],[.27,.4],[.27,-.3],[.17,-.38]],-.05,.035,.022,.026,.009);v.grille([0,.1,.035],.36,.4,4,F,.05);v.pad('glow',[0,-.24,.036],.3,.05,.026,.014,.004)
  const h=box.on(f,e.upin,-1.66,.5);h.panel(L,[[-.27,-.38],[-.27,.3],[-.17,.4],[.27,.4],[.27,-.3],[.17,-.38]],-.05,.035,.022,.026,.009);pin(h,[[-.19,.3],[.19,.3],[-.17,-.3],[.17,-.28]],.035,.022)
  for(const k of [e.downout,e.downin])box.on(f,k,-1.66,.5).grille(O,.56,.7,5,M,.07)
  // Magazine on the outer face, fed by a chute from the elbow.
  const mag=f.at([.7,-1.62,0]);mag.hull(A,'y',[[-.62,.02,0,.3,.62,.1],[-.46,.12,0,.5,.86,.12],[.36,.1,0,.46,.86,.12],[.6,0,0,.28,.56,.09]],.024)
  const lid=mag.face([.365,-.05,0],'x');lid.panel(G,[[-.28,-.3],[-.28,.24],[-.2,.32],[.28,.32],[.28,-.22],[.2,-.3]],-.05,.03,.022,.026,.009);lid.at([0,.0,.03]).grille(O,.34,.36,4,F,.05)
  for(const y of [-.42,.32])mag.pad(M,[.1,y,0],.53,.09,.9,.04,.014)
  for(let i=0;i<4;i++)f.at([.65-.02*i,-1.02+.2*i,-.1-.1*i],[.42,0,.1*i]).pad(i%2?M:F,O,.3,.17,.42,.05,.014)
  // Sight along the top edge.
  const rail=f.at([0,-1.56,.76],[-.1,0,0]);rail.hull(A,'y',[[-.62,0,-.02,.18,.16,.04],[-.46,0,.01,.24,.24,.06],[.3,0,.04,.28,.3,.08],[.58,0,.0,.2,.2,.05]],.018)
  rail.at([0,-.12,.15]).pad('glow',O,.08,.3,.05,.02,.006);for(const y of [.14,.28])rail.pad(D,[0,y,.19],.2,.07,.06,.02,.006)
  // Yoke from the elbow to the casing, with recoil rams.
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.plate(A,'x',[[-.26,.3],[.24,.32],[.42,.1],[.46,-.5],[.36,-1.16],[-.32,-1.16],[-.44,-.5],[-.42,.06]],.47,.62,.026)
    a.face([.62,0,0],'x').hub(O,.29,M,8)
    a.ram([.3,-.2,-.42],[.36,-1.24,-.66],.075);a.hose('bronze',[[.26,.05,-.36],[.44,-.3,-.62],[.44,-.8,-.72],[.3,-1.2,-.7]],.045)
  }
  // Breech block above the elbow.
  const spur=f.at([0,.16,-.46],[.32,PI,0]);slab(spur,L,[[-.36,-.62],[-.44,.06],[-.2,.74],[.2,.74],[.44,.06],[.36,-.62]],{t:.34,c:.1});spur.grille([0,-.1,0],.4,.42,4,M,.06);pin(spur,[[-.22,-.48],[.22,-.48],[0,.5]],0,.028)
}
