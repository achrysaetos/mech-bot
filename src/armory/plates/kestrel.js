// Heavy armor for Kestrel: a knight's harness. A keeled breastplate over the eye in its chest, three broad lames down each
// shoulder, tassets that swing from the hips and keeled greaves. Its back stays as thin as it was.
import {plates, box, flat, seam, boss, lug, bead, hinge, hold, plug, patch, scar, tally, COAT, PRIMER} from './shop.js'

const T=.3
// ---- Breastplate ----
const CHEST=[0,7.6,-.6],breast=plates(CHEST)
const brow=flat([0,8.66,1.96],[0,7.98,2.72],[1.42,7.86,2.04]),BROW=[[0,8.66],[0,7.98],[1.42,7.86],[1.74,8.2],[1.5,8.74]].map(p=>brow(...p))
const cheek=flat([.66,7.9,2.3],[1.62,7.86,1.7],[.78,6.82,1.82]),CHEEK=[[.66,7.94],[1.62,7.94],[1.5,7.12],[1.12,6.76],[.78,6.76],[.66,7.0]].map(p=>cheek(...p))
const CHIN=[[-.6,7.14,2.52],[.6,7.14,2.52],[.42,6.62,2.0],[-.42,6.62,2.0]]
function chest(f){
  for(const s of [-1,1]){
    const h=f.flip(s),c=breast(h,COAT,CHEEK,{t:.24}),b=breast(h,COAT,BROW,{t:T})
    boss(b,[[-.52,-.1],[.5,.14]]);boss(c,[[.24,-.02]],.07)
    lug(b,[.3,.34],.25,.8)
    hold(h,[1.3,8.2,1.7],[1.2,8.2,1.2]);hold(h,[.95,7.3,2.0],[.9,7.3,1.4])
    if(s>0){scar(b,[-.1,.12],.5,.5);b.code(.12,-.2,.002,.26,'ivory','07')}
    else {plug(b,[-.02,-.16],.13);scar(c,[.05,.3],-.7,.3)}
  }
  const chin=breast(f,'mid',CHIN,{t:.26})
  boss(chin,[[-.36,.06],[.36,.06]],.065);hold(f,[0,6.9,2.1],[0,6.9,1.5],.12)
  bead(f,[[0,8.6,2.04],[0,8.04,2.66]],.03)
}
// ---- Shoulders: each lame lies over the one below it, and goes round the front corner ----
// `out` and `ahead` are where the side and the front of a lame pass, [x or z at the top, at the bottom].
const SHOULDER=[2.4,8.2,-.2],shoulder=plates(SHOULDER)
const LAMES=[
  {y:[9.97,9.32],out:[3.45,4.16],ahead:[.5,1.62],back:[-1.35,-1.5],in:[2.35,2.2]},
  {y:[9.6,8.62],out:[3.78,4.32],ahead:[.9,2.34],back:[-1.5,-1.7],in:[2.5,2.24]},
  {y:[8.86,8.16],out:[3.96,4.34],ahead:[1.92,2.5],back:[-1.35,-1.5],in:[2.6,2.42]}
].map(({y:[t,b],out,ahead,back,in:[u,v]})=>{
  const S=flat([out[0],t,0],[out[1],b,0],[out[0],t,1]),F=flat([0,t,ahead[0]],[0,b,ahead[1]],[1,t,ahead[0]]),top=seam(S,F,t),low=seam(S,F,b),h=t-b
  return {side:[top,low,S(null,b,back[0]),S(null,b+h*.35,back[1]),S(null,t,back[1]+.1)],front:[top,low,F(v+.16,b),F(v,b+h*.3),F(u,t)]}
})
const ROOF=[[2.35,10.06,-1.3],[3.45,9.97,-1.3],[3.45,9.97,.5],[2.35,10.06,.42]]
// The shield comes up on the left, so that side does without the lowest one.
const lames=side=>side==='L'?LAMES.slice(0,2):LAMES
function shoulders(f,side){
  const roof=shoulder(f,COAT,ROOF,{t:.24})
  for(const y of [-.55,.55])lug(roof,[.1,y],Math.PI/2,.8)
  lames(side).forEach(({side,front},i)=>{
    const g=shoulder(f,COAT,side,{t:.28}),a=shoulder(f,COAT,front,{t:.28})
    boss(g,[[-1.0,.02],[.95,.02]],.08);boss(a,[[.1,.04]],.08)
    if(i===0)scar(a,[-.4,.02],.9,.4)
    if(i===1){scar(g,[.3,.1],.3,.6);plug(g,[-.45,-.12],.13)}
    if(i===2){patch(g,-.35,.02,.62,.5,.06);tally(g,[.3,-.22],13)}
  })
  for(const z of [-.9,.9]){hold(f,[3.0,9.95,z*.8],[3.0,9.3,z*.8]);hold(f,[3.9,9.3,z],[3.3,9.1,z]);if(side==='R')hold(f,[4.1,8.4,z],[3.4,8.4,z])}
}
// ---- Tassets: the upper lame swings from a pin on the hip, the lower one goes with the thigh ----
const PIN=[1.5,6.12,1.12],THIGH=[1.6,5.2,-.6],thigh=plates(THIGH)
const TASSET=[
  {y:[6.04,5.2],keel:[1.45,1.86],bend:[2.32,2.5],inner:[.84,.86],back:.42,tip:-.1},
  {y:[5.42,4.66],keel:[1.5,2.06],bend:[2.2,2.18],inner:[.94,1.06],back:.46,tip:-.22}
].map(({y:[t,b],keel:[z0,z1],bend:[x0,x1],inner:[u,v],back,tip})=>{
  const k0=[1.5,t,z0],k1=[1.54,b,z1],I=flat(k0,k1,[u,t,z0-.22]),O=flat(k0,k1,[x0,t,z0-.4]),o0=O(x0,t),o1=O(x1,b+.16),S=flat(o0,o1,[x0+.4,t,.3])
  k1[1]+=tip;k1[2]+=(z1-z0)/(t-b)*-tip
  return {inner:[k0,k1,I(v,b+.12),I(u,t)],outer:[k0,k1,o1,o0],side:[o0,o1,S(null,b+.44,back),S(null,t,back-.12)]}
})
const cuts=lame=>Object.values(lame).map(p=>box(THIGH,p,.22))
const tasset=i=>f=>{
  const {inner,outer,side}=TASSET[i],t=.22,a=thigh(f,COAT,inner,{t}),b=thigh(f,COAT,outer,{t}),c=thigh(f,COAT,side,{t})
  if(i){
    boss(a,[[.04,-.02]],.07);boss(b,[[0,-.02]],.07);patch(c,0,-.05,.3,.3,.1)
    for(const x of [1.2,1.9])hold(f,[x,5.0,1.5],[x,5.0,.8])
  }else{
    boss(a,[[0,.05]],.075);boss(b,[[0,.06]],.075);scar(b,[.02,-.18],.4,.42)
    hinge(f,[.98,PIN[1],PIN[2]],[2.0,PIN[1],PIN[2]],{r:.1})
  }
}
// The arms that hold the pin stay on the waist when the plates are gone.
function hanger(f){
  f.hull('frame','z',[[-.1,.78,6.2,.2,.3,.04],[.8,.9,6.16,.17,.26,.04],[1.12,.92,6.12,.16,.27,.07]],.012)
  f.link('frame',[.4,6.2,.2],[.82,6.2,.2],.1,.01,f.lite?8:18)
}
// ---- Greaves: two lames with a keel in front, a point before the knee and one over the instep ----
const SHIN=[2.2,2,-.4],shin=plates(SHIN)
const GREAVE=[
  {keel:[[2.12,3.0,1.98],[2.16,1.62,2.06]],inner:[[1.5,2.62],[1.28,2.3],[1.42,1.8]],outer:[[2.86,2.62],[3.2,2.3],[3.06,1.8]],back:1.12},
  {keel:[[2.15,1.96,1.8],[2.2,1.0,1.82]],inner:[[1.52,1.9],[1.5,1.5],[1.74,1.16]],outer:[[2.86,1.9],[2.94,1.5],[2.76,1.16]],back:1.16}
].map(({keel:[a,b],inner,outer,back})=>{
  const I=flat(a,b,[1.4,2.1,back]),O=flat(a,b,[3.1,2.1,back-.14])
  return {inner:[a,b,...inner.map(p=>I(...p)).reverse()],outer:[a,b,...outer.map(p=>O(...p)).reverse()]}
})
function greave(f){
  GREAVE.forEach(({inner,outer},k)=>{
    const i=shin(f,COAT,inner,{t:.25}),o=shin(f,COAT,outer,{t:.25})
    boss(i,[[-.02,k?.05:-.02]],.075);boss(o,[[.02,k?.05:-.02]],.075)
    if(k)scar(i,[.05,-.2],.8,.3);else patch(o,-.02,-.36,.5,.22,.04)
  })
  bead(f,[[2.12,2.88,2.0],[2.155,1.74,2.07]],.026)
  hold(f,[2.7,2.2,1.4],[2.5,2.2,.7]);hold(f,[1.7,2.2,1.4],[1.8,2.2,.8])
}

export const kestrel={
  coat:[0x524f4c,.34,.52],
  slabs:{
    chestplate:{joint:'chest',hp:150,draw:chest,hit:[-1,1].flatMap(s=>[BROW,CHEEK].map(p=>box(CHEST,p.map(([x,y,z])=>[x*s,y,z]),T))).concat(box(CHEST,CHIN,.26))},
    shoulderplate:{pair:true,joint:'pauldron',hp:75,draw:shoulders,hit:side=>[ROOF,...lames(side).flatMap(l=>[l.side,l.front])].map(p=>box(SHOULDER,p,.25))},
    thighplate:{pair:true,joint:'hip',hp:65,draw:tasset(1),hit:cuts(TASSET[1])},
    thighflap:{pair:true,of:'thighplate',hinge:{at:PIN,parent:'waist',follow:'hip',by:.55},draw:tasset(0),hit:cuts(TASSET[0])},
    shinplate:{pair:true,joint:'knee',hp:65,draw:greave,hit:GREAVE.flatMap(l=>Object.values(l)).map(p=>box(SHIN,p,.25))}
  },
  hangers:{hanger:{pair:true,joint:'waist',draw:hanger}},
  bricks:[]
}
