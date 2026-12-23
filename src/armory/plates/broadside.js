// Heavy armor for Broadside: a warship's bow in dockyard grey. Strakes that overlap like the planks of a hull run back from a
// stem which ends in a ram, a collar stands up on both sides of the head, the shoulders carry a deck, and each shin has a bow.
import {shell, across, flat, seam, boss, lug, bead, hold, plug, patch, scar, tally, CUT} from './shop.js'

// One strake on the left of a stem at x: from height t to b, the stem at z [top, bottom], and the plate runs back to `to`,
// where it ends at x [top, bottom]. Its top edge falls by `fall` on the way back, and its lower edge rises by `rise`.
const strake=(x,[t,b],[z0,z1],to,[u,v],fall=0,rise=0)=>{const P=flat([x,t,z0],[x,b,z1],to);return [[x,t,z0],[x,b,z1],P(v,b+rise),P(v+(u-v)*.55,b+rise+(t-b-rise-fall)*.4),P(u,t-fall)]}

// ---- The bow ----
const A=strake(0,[9.42,8.7],[2.16,2.42],[2.5,9.42,1.3],[2.46,2.28]),B=strake(0,[8.84,8.06],[2.66,2.86],[2.3,8.84,1.72],[2.36,1.86]),C=strake(0,[8.2,7.42],[3.04,3.26],[1.7,8.2,2.3],[1.78,1.0])
const bow=shell([0,8,-.6],{aL:A,aR:across(A),bL:B,bR:across(B),cL:C,cR:across(C)},.3)
const guard=flat([.74,9.4,1.92],[1.62,9.4,1.12],[.9,10.2,1.66]),COLLAR=[guard(.72,9.4),guard(1.66,9.4),guard(1.7,10.0),guard(1.5,10.34),guard(.94,10.02)],collar=shell([0,9.7,-.2],{l:COLLAR,r:across(COLLAR)},.24)
function chest(f){
  const {aL,aR,bL,bR,cL,cR}=bow.draw(f),{l,r}=collar.draw(f)
  for(const g of [aL,aR])boss(g,[[-.85,.02],[.85,.08]],.08)
  for(const g of [bL,bR])boss(g,[[-.72,0],[.7,.08]],.085)
  for(const g of [cL,cR])boss(g,[[.1,.04]],.085)
  for(const g of [l,r])boss(g,[[.22,.06]],.07)
  // The stem: a bar of forged steel over the joint of the plates, with the ram at its foot.
  f.hull(CUT,'y',[[8.7,0,2.42,.17,.2,.05],[9.44,0,2.18,.17,.2,.05]],.014);f.hull(CUT,'y',[[8.06,0,2.88,.2,.22,.05],[8.84,0,2.68,.2,.22,.05]],.014)
  f.hull(CUT,'y',[[7.3,0,3.3,.3,.46,.09],[7.5,0,3.32,.34,.56,.11],[7.86,0,3.2,.28,.4,.08],[8.22,0,3.06,.24,.26,.06]],.02)
  bL.code(.18,-.02,.002,.42,'ivory','12')
  scar(bR,[-.2,.05],.2,.8);scar(bR,[.05,-.18],.35,.5);scar(aL,[-.2,0],-.2,.5);plug(aR,[.2,-.02],.15);patch(cR,-.24,-.02,.4,.34,.1);tally(aL,[.1,-.05],8,.2)
  for(const s of [-1,1]){lug(s>0?aL:aR,[s*.2,.24],Math.PI/2,.8);hold(f,[s*1.4,8.9,1.9],[s*1.4,8.9,1.5],.09);hold(f,[s*1.0,8.4,2.4],[s*1.0,8.4,1.6],.09);hold(f,[s*.6,7.8,2.8],[s*.6,7.8,1.2],.1);hold(f,[s*1.2,9.6,1.2],[s*1.1,9.2,1.0],.08)}
}
// ---- Shoulders: a deck with a brow, and the ship's side under it ----
// The belt of the right gun runs down the outside of its shoulder, so the side there stops short of it.
const BACK={L:-1.5,R:.66}
const sides=['L','R'].map(side=>{
  const z=BACK[side],brow=flat([0,10.46,.72],[1,10.46,.72],[0,9.98,2.22]),front=flat([0,9.96,2.0],[1,9.96,2.0],[0,8.6,2.1]),top=flat([4.72,10.3,0],[4.72,10.3,1],[4.92,9.3,0]),low=flat([5.0,9.42,0],[5.0,9.42,1],[5.12,8.46,0])
  const bevel=flat([4.2,9.96,2.0],[4.2,8.6,2.1],[4.98,9.3,1.4]),f0=seam(bevel,front,9.96),f1=seam(bevel,front,8.62),t0=seam(bevel,top,10.1),t1=seam(bevel,top,9.3),l0=seam(bevel,low,9.42),l1=seam(bevel,low,8.62)
  return [side,shell([3.5,9,-.2],{
    ...side==='L'&&{deck:[[2.95,10.46,.72],[4.86,10.46,.72],[4.86,10.46,-1.2],[4.5,10.46,-1.56],[2.95,10.46,-1.56]]},
    brow:[brow(2.95,10.46),brow(4.86,10.46),brow(4.74,9.98),brow(2.6,9.98),brow(2.6,10.12)],front:[f0,f1,front(2.9,8.62),front(2.62,8.9),front(2.62,9.96)],
    bevel:[f0,f1,l1,l0,t1,t0].slice(0,3).concat([t0]),
    top:[t0,t1,top(null,9.3,z),top(null,10.1,z)],low:[l0,l1,low(null,8.5,z+(side==='L'?.5:.1)),low(null,8.9,z),low(null,9.42,z)]
  },.28)]
}).reduce((all,[side,s])=>({...all,[side]:s}),{})
function shoulder(f,side){
  const {deck,brow,front,bevel,top,low}=sides[side].draw(f)
  boss(front,[[-.6,.4],[.55,.4],[.55,-.44]],.09);boss(brow,[[-.8,0],[.8,0]],.08);boss(bevel,[[0,.1]],.075);bead(brow,[[-1.0,.32],[1.0,.32]],.026)
  if(deck){for(const y of [-.75,.75])lug(deck,[.7,y],0,.9);boss(deck,[[-.7,.8],[-.7,-.8]],.08);boss(top,[[-1.3,0],[.0,0],[1.3,0]],.08);boss(low,[[-1.2,-.1],[1.2,0]],.09);low.code(.05,.02,.002,.56,'ivory','12');scar(top,[.6,.05],.1,.6);patch(low,-.75,.04,.5,.5,.07)}
  else{boss(low,[[0,0]],.085);plug(front,[-.12,-.1],.17);scar(front,[.1,.1],.9,.5)}
  for(const y of [8.9,9.5])hold(f,[3.4,y,1.9],[3.4,y,1.5],.09)
  if(side==='L')for(const z of [-.9,.6]){hold(f,[4.85,9.1,z],[4.2,9.1,z],.09);hold(f,[4.0,10.35,z],[4.0,9.7,z],.09)}
  else{hold(f,[4.85,9.1,.95],[4.2,9.1,.95],.09);hold(f,[3.6,10.1,1.2],[3.6,9.5,1.2],.09)}
}
// ---- Thighs ----
const thighs=[[[5.78,5.08],[1.56,1.72],.62],[[5.24,4.56],[1.94,2.1],.86]].reduce((all,[[t,b],[z0,z1],back],i)=>{
  const F=flat([0,t,z0],[1,t,z0],[0,b,z1]),E=flat(F(2.3,t),F(2.3,b),[3.0,(t+b)/2,back])
  return {...all,['front'+i]:[F(1.12,t),F(2.3,t),F(2.3,b),F(1.26,b),F(1.12,b+.16)],['edge'+i]:[F(2.3,t),F(2.3,b),E(2.82,b),E(2.98,b+.24),E(2.98,t)]}
},{}),apron=shell([1.8,5.1,-.4],thighs,.26)
function thigh(f,side){
  const {front0,front1,edge0,edge1}=apron.draw(f)
  boss(front0,[[-.36,.1],[.36,.1]],.075);boss(front1,[[-.36,.02],[.36,.02]],.08);boss(edge1,[[.02,0]],.075);boss(edge0,[[.02,.08]],.07)
  if(side==='L')scar(front1,[0,.1],.3,.5);else plug(front1,[0,.02],.13)
  hold(f,[1.7,5.3,1.6],[1.7,5.3,.9],.1);hold(f,[1.7,4.85,1.9],[1.7,4.85,.9],.1);hold(f,[2.7,5.0,1.0],[2.2,5.0,.6],.08)
}
// ---- Shins: a bow of their own ----
const SX=2.02,stem=shell([SX,2.8,-.5],{
  o0:strake(SX,[4.4,3.2],[2.2,2.46],[3.0,4.0,1.42],[2.82,3.08],.72),i0:strake(SX,[4.4,3.2],[2.2,2.46],[1.16,4.0,1.5],[1.3,1.08],.72),
  o1:strake(SX,[3.34,2.22],[2.4,2.44],[3.1,3.3,1.24],[3.08,2.94]),i1:strake(SX,[3.34,2.22],[2.4,2.44],[1.08,3.3,1.36],[1.1,1.24]),
  o2:strake(SX,[2.36,1.26],[2.38,2.18],[3.0,2.3,1.14],[2.9,2.52],0,.24),i2:strake(SX,[2.36,1.26],[2.38,2.18],[1.16,2.3,1.24],[1.28,1.6],0,.24)
},.26)
function shin(f,side){
  const p=stem.draw(f)
  for(let i=0;i<3;i++){boss(p['o'+i],[[.06,.02]],.08);boss(p['i'+i],[[-.04,.02]],.07)}
  f.hull(CUT,'y',[[1.2,SX,2.17,.15,.2,.04],[2.46,SX,2.4,.17,.2,.05],[3.3,SX,2.46,.17,.2,.05],[4.44,SX,2.24,.15,.18,.04]],.014)
  if(side==='L'){scar(p.o1,[-.2,.1],.5,.5);patch(p.o2,-.2,-.05,.4,.4,.08)}else{plug(p.o0,[-.2,-.1],.14);scar(p.o2,[-.1,.1],-.4,.4)}
  for(const y of [3.6,2.6,1.9])hold(f,[SX,y,2.1],[SX,y,1.1],.11)
}

export const broadside={
  coat:[0x454c51,.42,.5],
  slabs:{
    chestplate:{joint:'chest',hp:180,draw:chest,hit:[...bow.hit,...collar.hit]},
    shoulderplate:{pair:true,joint:'pauldron',hp:100,draw:shoulder,hit:side=>sides[side].hit},
    thighplate:{pair:true,joint:'hip',hp:70,draw:thigh,hit:apron.hit},
    shinplate:{pair:true,joint:'knee',hp:80,draw:shin,hit:stem.hit}
  },
  bricks:[]
}
