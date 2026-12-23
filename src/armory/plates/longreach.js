// Heavy armor for Longreach: a crossbowman's harness. A tall pavise stands on the left shoulder, the breastplate is cut away on
// the right where the butt of the rifle rests, and the left shin carries a wall that it kneels behind.
import {shell, across, flat, boss, lug, bead, hold, rib, plug, patch, scar, tally, CUT} from './shop.js'

// ---- Breastplate ----
const breast=flat([0,10.24,1.86],[0,8.2,1.98],[1.75,9.6,1.16]),low=flat([0,8.72,2.24],[0,7.82,1.96],[1.1,8.5,1.72])
const L=[[0,10.24],[0,8.5],[1.2,8.5],[1.78,9.1],[1.84,9.98],[1.4,10.3]].map(p=>breast(...p)),R=[[0,10.24],[0,8.5],[1.2,8.5],[1.46,8.86],[1.06,9.5],[.8,10.24]].map(p=>breast(...p))
const LOW=[[0,8.66],[0,7.86],[.42,7.86],[1.02,8.2],[1.12,8.62]].map(p=>low(...p)),BEVOR=[[-.62,10.18,2.0],[.62,10.18,2.0],[.52,10.6,1.92],[-.52,10.6,1.92]]
const cuirass=shell([0,9.2,-.5],{l:L,r:across(R),lowL:LOW,lowR:across(LOW),bevor:BEVOR},.27)
function chest(f){
  const {l,r,lowL,lowR,bevor}=cuirass.draw(f)
  boss(l,[[-.62,.6],[.56,.42],[.3,-.55]],.075);boss(r,[[-.02,.42],[-.3,-.5]],.075);boss(lowL,[[.05,.02]],.07);boss(lowR,[[-.05,.02]],.07);boss(bevor,[[-.4,0],[.4,0]],.05)
  bead(f,[[0,10.1,1.89],[0,8.72,1.97]],.028)
  l.code(.02,.12,.002,.5,'ivory','44');scar(l,[-.4,-.4],.6,.5);tally(l,[-.1,-.42],22,.17);plug(r,[.12,-.1],.13)
  // The butt pad, in the bare corner of the right side.
  const pad=f.at([-1.36,9.66,.98],[-.12,-.3,-.2]);pad.pad('rubber',[0,0,0],.5,.84,.2,.12,.03);if(!f.lite)for(let i=-2;i<=2;i++)pad.pad('dark',[0,i*.15,.1],.42,.05,.03,.01,.006)
  for(const s of [-1,1]){hold(f,[s*.7,9.4,1.6],[s*.7,9.4,1.0],.08);hold(f,[s*.45,8.3,1.9],[s*.45,8.3,.8],.08)}
}
// ---- Shoulders: the pavise on the left, a cap on the right ----
const PX=3.52,near=flat([PX,11.5,1.5],[PX,8.6,1.72],[2.4,10,1.16]),far=flat([PX,11.5,1.5],[PX,8.6,1.72],[4.6,10,.9])
const pavise=shell([3.0,9.8,-.4],{
  near:[[PX,11.9],[PX,8.5],[2.72,8.62],[2.44,9.0],[2.4,11.0],[2.76,11.66]].map(p=>near(...p)),far:[[PX,11.9],[PX,8.5],[4.4,8.62],[4.68,9.0],[4.6,11.0],[4.24,11.66]].map(p=>far(...p))
},.3)
const roof=flat([2.0,10.92,0],[2.0,10.92,1],[3.2,10.8,0]),slope=flat([2.0,10.86,.55],[3.2,10.74,.55],[2.0,10.2,1.52]),side=flat([3.2,10.8,0],[3.2,10.8,1],[3.88,9.7,0])
const cap=shell([2.6,9.8,-.3],{
  roof:[roof(2.0,null,.5),roof(3.2,null,.5),roof(3.2,null,-.9),roof(2.3,null,-1.1),roof(2.0,null,-.9)],slope:[slope(2.0,10.86),slope(3.2,10.74),slope(3.5,10.2),slope(3.3,10.06),slope(2.0,10.06)],
  side:[side(null,10.8,.5),side(null,10.1,1.2),side(null,9.66,.9),side(null,9.66,-.2),side(null,10.3,-.7),side(null,10.8,-.8)]
},.26)
function shoulder(f,at){
  if(at==='R'){
    const {roof,slope,side}=cap.draw(f)
    boss(roof,[[.2,.4],[.2,-.4]],.07);boss(slope,[[-.4,0],[.4,0]],.07);boss(side,[[0,.15]],.08);lug(roof,[-.3,0],0,.8);scar(slope,[0,.1],.4,.4);patch(side,.1,-.28,.5,.24,.05)
    for(const x of [2.4,3.0])hold(f,[x,10.7,-.2],[x,10.2,-.2],.07);hold(f,[3.4,10,.2],[2.9,10,.2],.07);hold(f,[2.7,10.3,1.0],[2.7,10.0,.7],.07)
    return
  }
  const {near:a,far:b}=pavise.draw(f)
  // The rib down the middle, the handles that the crew lifts it by, and the bar that carries it.
  f.hull(CUT,'y',[[8.56,PX,1.76,.2,.2,.05],[9.6,PX,1.7,.26,.28,.07],[10.8,PX,1.61,.26,.28,.07],[11.86,PX,1.5,.18,.18,.05]],.016)
  boss(a,[[-.02,1.2],[-.02,-1.1]],.085);boss(b,[[0,1.2],[.02,-1.1]],.085)
  b.code(.02,.42,.002,.66,'ivory','44');a.slash(-.06,.36,.002,.1,.6,'amber',3)
  scar(a,[.05,-.5],.7,.6);scar(b,[.1,-.3],-.35,.7);scar(b,[-.12,-.62],.2,.4);plug(a,[0,.86],.14);patch(b,.08,-.78,.5,.34,-.06)
  const behind=(y,back=.36)=>[near(2.6,y),near(PX,y),far(4.42,y)].map(([x,y,z])=>[x,y,z-back])
  for(const y of [9.2,10.4,11.3])rib(f,behind(y));rib(f,[[PX,8.8,1.3],[PX,11.5,1.12]],.2)
  for(const y of [9.2,10.4]){f.hull('frame','z',[[.3,3.25,y,.3,.34,.06],[1.3,PX,y,.24,.28,.06]],.014);hold(f,[2.8,y,1.2],[2.8,y,.5],.08)}
  lug(f.at([PX,11.84,1.4],[-Math.PI/2,0,0]),[0,0],Math.PI/2,1)
}
// ---- Thighs: a keel, and a lame that reaches round the outside ----
const TX=1.22,ti=flat([TX,6.6,1.42],[TX,5.4,1.92],[.66,6.2,1.32]),to=flat([TX,6.6,1.42],[TX,5.4,1.92],[2.0,6.1,.96]),ts=flat(to(1.96,6.6),to(2.04,5.6),[2.2,6.1,.2])
const cuisse=shell([1.15,5.9,-.5],{
  inner:[[TX,6.62],[TX,5.3],[.78,5.56],[.62,6.5]].map(p=>ti(...p)),outer:[[TX,6.62],[TX,5.3],[2.02,5.62],[1.96,6.5]].map(p=>to(...p)),
  side:[to(1.96,6.5),to(2.02,5.62),ts(null,5.72,.2),ts(null,6.4,.1)]
},.24)
function thigh(f,at){
  const {inner,outer,side}=cuisse.draw(f)
  boss(inner,[[0,.2]],.06);boss(outer,[[.05,.3],[0,-.26]],.07)
  if(at==='L')scar(outer,[-.05,.02],.8,.4);else patch(outer,.02,.02,.32,.26,.1)
  for(const y of [6.2,5.75])hold(f,[TX,y,1.5],[TX,y,.7],.08);hold(f,[1.95,6,.5],[1.5,6,.4],.07)
}
// ---- Shins: the wall on the left, a narrow greave on the right, which is the leg that lies on the floor when it kneels ----
const greave=(x,[t,b],[z0,z1],[xi,zi],[xo,zo],cut)=>{
  const m=(t+b)/2,I=flat([x,t,z0],[x,b,z1],[xi,m,zi]),O=flat([x,t,z0],[x,b,z1],[xo,m,zo])
  return {inner:[[x,t,z0],[x,b,z1],I(xi+.2,b+cut),I(xi,b+cut*2),I(xi,t-cut*1.6),I(xi+.24,t-cut*.5)],outer:[[x,t,z0],[x,b,z1],O(xo-.24,b+cut),O(xo,b+cut*2),O(xo,t-cut*1.6),O(xo-.24,t-cut*.5)]}
}
const shins={L:shell([1.5,2.4,-.5],greave(1.56,[3.96,.96],[2.42,1.72],[.62,1.5],[2.66,1.2],.22),.28),R:shell([1.45,2.2,-.5],greave(1.46,[3.0,1.0],[1.86,1.42],[.9,1.14],[2.1,1.0],.18),.24)}
function shin(f,at){
  const {inner,outer}=shins[at].draw(f),big=at==='L',x=big?1.56:1.46
  boss(outer,big?[[.02,1.0],[.02,-.95]]:[[0,.5],[0,-.5]],.075);boss(inner,big?[[0,1.0],[0,-.95]]:[[0,.4]],.07)
  if(big){
    outer.code(.03,.35,.002,.5,'ivory','44');scar(inner,[0,.2],.9,.5);scar(outer,[-.05,-.4],.3,.55);plug(inner,[0,-.35],.13)
    f.hull(CUT,'y',[[.94,x,1.72,.16,.16,.04],[2.4,x,2.1,.22,.24,.06],[3.98,x,2.44,.16,.16,.04]],.014)
  }else scar(outer,[0,.05],.6,.4)
  if(big)for(const y of [3.2,1.8])rib(f,[[.86,y,1.5-.24],[x,y,y*.23+1.12],[2.44,y,1.24-.24]].map(([a,b,c])=>[a,b,c+(y-2.4)*.2]))
  for(const y of big?[3.0,2.0]:[2.6,1.8])hold(f,[x,y,big?1.9:1.5],[x,y,.7],.08)
}

export const longreach={
  coat:[0x2b3036,.42,.5],
  slabs:{
    chestplate:{joint:'chest',hp:130,draw:chest,hit:cuirass.hit},
    shoulderplate:{pair:true,joint:'pauldron',hp:{L:130,R:50},draw:shoulder,hit:side=>side==='L'?pavise.hit:cap.hit},
    thighplate:{pair:true,joint:'hip',hp:55,draw:thigh,hit:cuisse.hit},
    shinplate:{pair:true,joint:'knee',hp:{L:90,R:50},draw:shin,hit:side=>shins[side].hit}
  },
  bricks:[]
}
