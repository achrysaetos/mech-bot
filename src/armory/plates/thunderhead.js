// Heavy armor for Thunderhead: the bow of a siege tank. A flat glacis with a ball mount for the hull gun, walls round both
// shoulders that stand higher than they do, slabs on the thighs and a dozer blade before each shin.
import {shell, across, flat, seam, boss, lug, bead, hold, plug, patch, scar, tally, CUT} from './shop.js'

// ---- The bow ----
const upper=flat([0,8.55,2.2],[1,8.55,2.2],[0,7.35,3.25]),lower=flat([0,7.35,3.25],[1,7.35,3.25],[0,6.35,2.3])
const cheek=flat(upper(1.55,8.55),upper(2.0,7.35),[2.78,7.9,1.75]),jowl=flat(lower(2.0,7.35),lower(1.4,6.35),[2.7,7.2,1.9])
const CHEEK=[upper(1.55,8.55),upper(2.0,7.35),cheek(2.74,7.35),cheek(2.86,7.7),cheek(2.6,8.4)],JOWL=[lower(2.0,7.35),lower(1.4,6.35),jowl(1.86,6.4),jowl(2.66,7.1),jowl(2.74,7.35)]
const bow=shell([0,7.4,-.4],{
  glacis:[upper(-1.55,8.55),upper(1.55,8.55),upper(2.0,7.35),upper(-2.0,7.35)],keel:[lower(-2.0,7.35),lower(2.0,7.35),lower(1.4,6.35),lower(-1.4,6.35)],
  cheekL:CHEEK,cheekR:across(CHEEK),jowlL:JOWL,jowlR:across(JOWL)
},.32)
const GUN=[-.86,7.92]
function chest(f){
  const {glacis,keel,cheekL,cheekR,jowlL,jowlR}=bow.draw(f)
  // The ball mount: a ring of steel on the plate round a hole that is wide enough for the gun to look about.
  const g=glacis.at(glacis.from(f,upper(...GUN)))
  g.turn(CUT,[0,0,0],'z',[[.58,-.05],[.56,.06],[.46,.13],[.4,.13],[.34,.04],[.33,-.02]],36);g.disk('gap',[0,0,.02],'z',.35,.04,.004,28)
  if(!f.lite)for(let i=0;i<8;i++){const a=i*Math.PI/4+.2;g.bolt(.5*Math.cos(a),.5*Math.sin(a),.1,.05)}
  boss(glacis,[[-1.35,.52],[1.35,.52],[1.6,-.56],[-1.6,-.56]],.09)
  glacis.code(.95,.02,.002,.62,'ivory','60')
  if(!f.lite)for(const [x,y,a,l] of [[.12,-.42,.5,.5],[.35,.45,-.35,.36],[-.1,.1,.9,.3]])scar(glacis,[x,y],a,l)
  for(const s of [-1,1])lug(glacis,[s*.98,.66],Math.PI/2,.9)
  bead(f,[upper(-1.9,7.35),upper(1.9,7.35)].map(([x,y,z])=>[x,y,z+.01]),.034)
  // Spare soles for the feet, hung where they stop one more shell.
  for(let i=0;i<5;i++){
    const t=keel.at([(i-2)*.5,.12,0])
    t.hull(i===3?CUT:'graphite','z',[[0,0,0,.44,.62,.05],[.07,0,0,.44,.62,.05],[.12,0,0,.36,.54,.05]],.012)
    if(f.crowd)continue
    t.pad('dark',[0,0,.14],.38,.13,.1,.02,.01);for(const y of [-.27,.27])t.link('nickel',[-.19,y,.07],[.19,y,.07],.045,.006,f.lite?6:12)
  }
  keel.pad('frame',[0,.12,.02],2.72,.1,.05,.02,.008)
  for(const c of [cheekL,cheekR])boss(c,[[0,.12],[.02,-.3]],.085)
  plug(cheekL,[.28,-.1],.15);patch(cheekR,-.06,-.08,.5,.34,.12)
  for(const c of [jowlL,jowlR])boss(c,[[.05,.05]],.08)
  for(const s of [-1,1]){hold(f,[s*1.2,8.1,2.3],[s*1.2,8.1,1.7],.1);hold(f,[s*1.1,6.9,2.5],[s*1.1,6.9,1.8],.1);hold(f,[s*2.3,7.6,2.0],[s*1.9,7.6,1.2],.08)}
}
// ---- Shoulder walls ----
const OUT=flat([5.04,7.62,0],[5.04,7.62,1],[4.96,9.12,0]),LEAN=flat([4.96,9.12,0],[4.96,9.12,1],[4.46,9.98,0]),AHEAD=flat([0,7.72,2.34],[1,7.72,2.34],[0,8.98,2.12]),REST=flat([0,8.98,2.12],[1,8.98,2.12],[0,9.74,1.42])
const CORNER=flat([4.5,7.72,2.34],[4.42,8.98,2.14],OUT(null,8.3,1.62))
const f0=seam(CORNER,AHEAD,8.14),f1=seam(CORNER,AHEAD,8.98),s0=seam(CORNER,OUT,7.8),s1=seam(CORNER,OUT,9.12),b0=OUT(null,7.62,1.45)
const wall=shell([3.4,8.1,-.2],{
  side:[s1,s0,b0,OUT(null,7.62,-1.1),OUT(null,8.0,-1.62),OUT(null,9.12,-1.62)],lean:[OUT(null,9.12,s1[2]-.1),OUT(null,9.12,-1.62),LEAN(null,9.86,-1.3),LEAN(null,9.98,-1.0),LEAN(null,9.98,.7)],
  corner:[f1,f0,s0,s1],front:[f1,f0,AHEAD(2.95,8.14),AHEAD(2.72,8.36),AHEAD(2.72,8.98)],brow:[REST(4.3,8.98),REST(2.72,8.98),REST(2.86,9.74),REST(3.95,9.74)]
},.32)
function shoulder(f,side){
  const {side:o,lean,corner,front,brow}=wall.draw(f)
  boss(o,[[-1.25,.5],[1.2,.5],[1.2,-.45],[-1.05,-.5]],.095);boss(front,[[-.62,.28],[.62,.28]],.09);boss(corner,[[0,.3]],.08);boss(lean,[[-.8,0],[.8,.0]],.085)
  for(const x of [-.4,.4])lug(lean,[x,.34],0,.95)
  if(side==='L'){o.code(-.35,.05,.002,.8,'ivory','60');tally(o,[.35,-.2],18,.26);scar(front,[-.1,0],.6,.6)}
  else{patch(o,.2,.0,1.0,.72,.05);scar(o,[-.8,0],.4,.5);plug(front,[-.16,-.06],.18);scar(front,[.2,.24],-.3,.4)}
  for(const y of [8.3,8.8]){hold(f,[4.8,y,.7],[4.3,y,.7],.09);hold(f,[4.8,y,-.8],[4.3,y,-.8],.09);hold(f,[3.5,y,1.95],[3.5,y,1.4],.09)}
  hold(f,[4.55,9.5,-.4],[3.9,8.9,-.4],.08)
}
// ---- Thigh slabs ----
const FORE=flat([0,5.62,1.66],[1,5.62,1.66],[0,4.4,2.06]),EDGE=flat([2.62,5.62,1.66],[2.62,4.4,2.06],[3.34,5.0,.9]),WING=flat([3.34,5.0,.9],[3.38,4.4,1.0],[3.36,5.0,-.4])
const e0=seam(EDGE,WING,5.4),e1=seam(EDGE,WING,4.3)
const slab=shell([1.9,4.9,-.4],{
  front:[FORE(1.74,5.62),FORE(2.62,5.62),FORE(2.62,4.4),FORE(2.4,4.24),FORE(1.74,4.24)],edge:[FORE(2.62,5.62),FORE(2.62,4.4),e1,e0],wing:[e0,e1,WING(null,4.3,-.2),WING(null,4.6,-.5),WING(null,5.4,-.5)]
},.28)
function thigh(f,side){
  const {front,edge,wing}=slab.draw(f)
  boss(front,[[0,.45],[0,-.46]],.085);boss(edge,[[0,.36],[0,-.36]],.08);boss(wing,[[.4,.26],[-.42,-.1]],.08)
  if(side==='L')scar(edge,[0,0],.8,.42);else patch(wing,-.02,-.12,.44,.4,.08)
  hold(f,[2.2,5.0,1.7],[2.2,5.0,.9],.1);hold(f,[3.1,4.9,.3],[2.7,4.9,.3],.1)
}
// ---- Dozer blades ----
const MID=flat([0,2.5,1.72],[1,2.5,1.72],[0,1.24,1.98]),INNER=flat(MID(1.9,2.5),MID(1.9,1.24),[1.4,1.8,1.3]),OUTER=flat(MID(3.2,2.5),MID(3.2,1.24),[4.02,1.8,1.12])
const blade=shell([2.6,1.8,-.4],{
  mid:[MID(1.9,2.5),MID(3.2,2.5),MID(3.2,1.24),MID(1.9,1.24)],inner:[MID(1.9,2.5),MID(1.9,1.24),INNER(1.46,1.38),INNER(1.36,2.1)],outer:[MID(3.2,2.5),MID(3.2,1.24),OUTER(3.9,1.38),OUTER(4.06,1.6),OUTER(3.98,2.26)]
},.3)
function shin(f,side){
  const {mid,outer,inner}=blade.draw(f)
  boss(mid,[[-.5,.5],[.5,.5]],.085);boss(outer,[[.02,.38],[.08,-.3]],.08);boss(inner,[[0,.1]],.075)
  // The cutting edge, bolted on so that it can be changed.
  mid.hull(CUT,'x',[[-.62,.06,-.5,.17,.24,.05],[.62,.06,-.5,.17,.24,.05]],.012);if(!f.crowd)for(const x of [-.45,-.15,.15,.45])mid.disk('nickel',[x,-.5,.16],'z',.05,.05,.008,6)
  if(side==='R')plug(mid,[.12,.12],.17);else scar(mid,[.05,.1],.3,.7)
  hold(f,[2.2,1.9,1.7],[2.2,1.9,1.1],.09);hold(f,[2.95,1.9,1.7],[2.95,1.9,1.1],.09)
}

export const thunderhead={
  coat:[0x3f4335,.3,.56],
  opens:['hullgun'],
  slabs:{
    chestplate:{joint:'chest',hp:200,draw:chest,hit:bow.hit},
    shoulderplate:{pair:true,joint:'pauldron',hp:110,draw:shoulder,hit:wall.hit},
    thighplate:{pair:true,joint:'hip',hp:80,draw:thigh,hit:slab.hit},
    shinplate:{pair:true,joint:'knee',hp:90,draw:shin,hit:blade.hit}
  },
  bricks:[]
}
