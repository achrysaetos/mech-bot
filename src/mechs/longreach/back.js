import {insetPoly, ccw} from '../../../geometry-quality-kit/procedural-mesh.js'
import {O, PI, mix} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin, nozzle} from '../../mech/fittings.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// The cloak is seven vanes on one arched yoke, the longest in the middle. For each: the hinge, how the
// vane is turned at rest (local +Z faces away from the body), which side it is on, its half width and
// length, and how far it swings back, round and out when the cloak is wide open.
const arch=x=>{const a=Math.abs(x)/.37;return [x,10.28-.045*a-.035*a*a,-1.8+.15*a+.01*a*a]}
export const FOLDS=[-3,-2,-1,0,1,2,3].map(k=>{
  const a=Math.abs(k),s=Math.sign(k)
  return {at:arch(.37*k),turn:[0,PI-.1*k,.045*k],side:s,wide:.34-.02*a,long:[4.2,3.78,3.2,2.5][a],
    open:[[1,.85,.5,.05][a],s*[0,.1,.25,.35][a],s*[0,.62,1.32,2.12][a]]}
})

// Keep the part of a convex outline where s*(x or y) is beyond s*at.
const cut=(p,i,at,s)=>p.flatMap((a,k)=>{
  const b=p[(k+1)%p.length],u=s*(a[i]-at),v=s*(b[i]-at)
  return [...(u>=0?[a]:[]),...(u*v<0?[mix(a,b,u/(u-v))]:[])]
})
// Pull the lower edge of an outline down to a point.
const barbed=(p,v)=>{
  const y=Math.min(...p.map(q=>q[1])),n=p.length,k=p.findIndex((q,i)=>q[1]<y+1e-6&&p[(i+1)%n][1]<y+1e-6)
  return [...p.slice(0,k+1),[(p[k][0]+p[(k+1)%n][0])/2,y-v],...p.slice(k+1)]
}
// A plate that rises from its outline to a long narrow ridge at cx, like a blade. Corners are cut by c.
function blade(f,mat,p,z,edge,rise,{cx=0,k=.2,end=.05,c=.012}={}){
  let o=ccw(p);const ys=o.map(q=>q[1]),hi=Math.max(...ys),lo=Math.min(...ys),m=(hi+lo)/2,ky=1-2*end/(hi-lo)
  if(!f.lite)o=o.flatMap((a,i)=>[-1,1].map(d=>{const b=o.at((i+d)%o.length);return mix(a,b,Math.min(.24,c/Math.hypot(a[0]-b[0],a[1]-b[1])))}))
  f.hull(mat,'z',[[z,0,0,0,0,o],[z+edge,0,0,0,0,o],[z+edge+rise,0,0,0,0,o.map(([x,y])=>[cx+(x-cx)*k,m+(y-m)*ky])]],0)
}
// A thin fin from a to b with upright ends.
const fin=(f,mat,a,b,z0,z1,t)=>{const P=[[a[0],a[1]-t/2],[b[0],b[1]-t/2],[b[0],b[1]+t/2],[a[0],a[1]+t/2]];f.hull(mat,'z',[[z0,0,0,0,0,P],[z1,0,0,0,0,P]],0)}

// One vane, hanging from its hinge at the origin.
export function vane(f,i){
  const {wide:w,long:h,side}=FOLDS[i],q=f.flip(side>0?-1:1),lean=side?.5*w:0,low=-.62*h,mid=lean*.45
  // The lower third flares away from the legs like a coat tail.
  const t=q.at([0,low,0],[-.12,0,0]).at([0,-low,0])
  const form=[[-.12,-.17],[.12,-.17],[w*.86,-.17-.08*h],[w,-.25*h],[w*.97,-.5*h],[w*.62+lean*.5,-.84*h],[lean+.06,-h],
    [lean-.06,-h],[-w*.62+lean*.3,-.8*h],[-w*.97,-.46*h],[-w,-.25*h],[-w*.86,-.17-.08*h]]
  const inner=insetPoly(ccw(form),.026)
  // Dark core blade, and on it the blue shell in two steps.
  const upper=cut(form,1,low,1),lower=cut(form,1,low+.02,-1);blade(q,G,upper,0,.018,.02);blade(t,G,lower,0,.018,.02,{cx:mid,k:.26})
  const main=barbed(cut(cut(inner,1,-.22*h,-1),1,low,1),.16),top=barbed(cut(inner,1,-.3*h,1),.14)
  if(!f.lite)for(const [p,z,d] of [[main,.06,.03],[top,.1,.042]])q.plate('gap','z',insetPoly(p,d),z-.05,z+.004,.004)
  blade(q,L,main,.06,.022,.06);blade(q,L,top,.1,.024,.066)
  // A dark keel on the upper plate runs into a pale quill on the lower one, which points at the tip.
  q.hull(A,'y',[[-.3*h-.04,0,.182,.08,.05,.016],[-.24,0,.182,.03,.04,.009]],.007)
  q.hull(W,'y',[[low+.03,mid*.2,.135,.016,.035,.005],[-.3*h-.08,0,.14,.034,.05,.01]],.005)
  // Lower third: two slim plates with the hot core between them.
  const tail=cut(inner,1,low+.1,-1)
  for(const s of [-1,1])blade(t,A,cut(tail,0,mid+s*.026,s),.014,.016,.026,{cx:mid+s*.04,k:.3})
  t.pad('ember',[mid,low-.46,.03],.03,.5,.04,.01,.003)
  // Radiator comb on the inner face: swept fins between a spar and a rim, open at the edges. They carry the heat of the
  // shot, so they glow when the cloak is open.
  if(f.lite)fin(q,'ember',[-w*.8,-h*.46],[w*.8,-h*.46],-.075,.004,h*.7)
  else{
    q.border(G,upper,-.105,-.08,.03,.006);t.border(G,cut(form,1,low-.015,-1),-.103,-.078,.03,.006)
    q.hull(D,'y',[[low,mid*.5,-.045,.11,.11,.03],[-.3,0,-.045,.14,.13,.04]],.01);t.hull(D,'y',[[-h*.95,lean*.8,-.03,.07,.08,.02],[low+.03,mid*.5,-.045,.1,.1,.03]],.01)
    // Each fin slopes by .45 and ends just inside the outline.
    for(let y=-.5;y>-h*.9;y-=.062)for(const s of [-1,1]){
      const x=Math.min(...form.map((a,k)=>{const b=form[(k+1)%form.length],n=[b[1]-a[1],a[0]-b[0]],d=s*n[0]-.45*n[1];return d<0?(n[0]*a[0]+n[1]*(a[1]-y))/d:9}))-.024
      if(x>.09)fin(y>low?q:t,'ember',[s*.03,y],[s*x,y-.45*x],-.085,.004,.018)
    }
  }
  // A slim vent sits on the outer slope, and the middle vane carries the number.
  const v=q.at([w*.57,-.3*h-.42,.112],[0,.235,0])
  if(f.lite)v.pad('gap',O,.09,.34,.02,.01);else v.grille(O,.1,.36,7,M,.03)
  if(!side)q.at([-.187,-.3*h-.36,.114],[0,-.235,0]).code(0,0,0,.15,'ivory','44')
  // Hinge: a drum on the yoke, a kingpin for the fan and the neck that carries the blade.
  q.disk(F,O,'x',.115,.24,.014,28)
  if(!f.lite){
    for(const s of [-1,1])q.disk('bronze',[s*.128,0,0],'x',.095,.03,.006,24)
    for(const [m,r,z,n] of [[D,.085,.12,20],['bronze',.066,.133,20],[F,.05,.143,16],['nickel',.026,.155,6]])q.disk(m,[0,0,z],'z',r,.05,.007,n)
  }
  q.hull(G,'y',[[-.8,0,.02,.1,.1,.03],[-.4,0,.02,.19,.17,.045],[-.06,0,.02,.17,.19,.045]],.014)
}

export function back(f){
  // Frame between the chest and the cloak.
  f.hull(F,'y',[[7.95,0,-.62,.9,.5,.16],[8.5,0,-.7,1.7,.56,.2],[9.6,0,-.7,2.2,.56,.2],[10.15,0,-.66,1.8,.5,.18]],.036)
  yoke(f);capacitors(f);carousel(f)
  for(const s of [-1,1]){
    const a=f.flip(s)
    thruster(a)
    // Shoulder blade: a long swept plate over a dark one, between the cloak and the arm.
    const p=a.at([1.36,9.3,-.86],[.05,PI-.62,.1])
    slab(p,A,[[-.3,.62],[.12,.74],[.3,.5],[.3,-.2],[.12,-.86],[-.06,-1.0],[-.26,-.5]],{t:.16,c:.05})
    p.plate('gap','z',[[-.2,.5],[.08,.6],[.2,.4],[.2,-.1],[.04,-.6],[-.16,-.3]],-.03,.03,.004)
    blade(p,L,[[-.23,.54],[.1,.65],[.24,.44],[.24,-.12],[.07,-.7],[-.02,-.7],[-.2,-.32]],.02,.03,.07,{cx:-.02,k:.5})
    p.panel(A,[[-.12,-.2],[-.12,.3],[-.05,.38],[.12,.3],[.12,-.2],[.04,-.32]],.09,.142,.016,.024,.007);if(!f.lite)p.grille([0,.06,.142],.13,.38,6,M,.03)
    a.hose('rubber',[[1.15,8.95,-.86],[1.12,8.6,-1.0],[.92,8.45,-1.02],[.66,8.6,-.86]],.045)
  }
}

// The beam the vanes hang from, the pins between the hinges, and the mantle that covers them.
function yoke(f){
  f.hull(G,'x',[-1.3,-.74,-.3,.3,.74,1.3].map(x=>{const [,y,z]=arch(x);return [x,z+.34,y-.06,.2,.25-.06*Math.abs(x),.05]}),.02)
  for(let i=0;i<6;i++){
    const p=FOLDS[i].at,n=FOLDS[i+1].at,[x,y,z]=mix(p,n,.5)
    f.link('nickel',p,n,.045,.008,16);if(!f.lite)f.at([x,y-.01,z+.14],[0,Math.atan2(p[2]-n[2],n[0]-p[0]),0]).pad(M,O,.07,.16,.4,.03,.01)
  }
  for(const s of [-1,1])f.flip(s).hull(M,'z',[[-1.5,.5,10.02,.14,.16,.04],[-1.05,.56,9.86,.2,.3,.05],[-.75,.6,9.8,.24,.4,.05]],.014)
  const over=(x,k=1)=>{const [,y,z]=arch(x);return [x,[[-.17,.135],[-.19,.185],[.02,.185+.15*k],[.44,.185+.17*k],[.6,.2+.06*k],[.58,.135]].map(([u,v])=>[z+u,y+v])]}
  for(const s of [-1,1]){
    const a=f.flip(s),m=new Shell('x',[over(.13,1.1),over(.5),over(.9,.8),over(1.32,.4)]),e=edges(m)
    m.piece(a,L,.13,.8,{bevel:.018}).rivets(a,e.upin,.24,[.25,.75],.018).rivets(a,e.upin,.72,[.25,.75],.018)
    // The drum of slugs stands where the left end piece would be.
    if(s<0){m.piece(a,A,.84,1.32,{bevel:.008});if(!f.lite)m.on(a,e.up,.31,.45).grille(O,.26,.2,3,M,.035)}
  }
  // Nape keel: it ties the mantle to the neck and points down the middle vane.
  const crest=(w,y,h)=>[[-w,y],[-w,y+h*.35],[-w*.3,y+h],[w*.3,y+h],[w,y+h*.35],[w,y]]
  new Shell('z',[[-2.06,crest(.07,10.42,.09)],[-1.75,crest(.13,10.42,.24)],[-1.1,crest(.17,10.4,.36)],[-.66,crest(.12,10.3,.3)]]).piece(f,L,undefined,undefined,{bevel:.012})
}

// Three upright capacitor columns behind the cloak, the middle one taller.
function capacitors(f){
  f.hull(D,'y',[[8.55,0,-.98,1.3,.12,.04],[9.95,0,-.98,1.5,.12,.04]],.02)
  for(const [y,w] of [[8.66,1.12],[9.8,1.24]])f.plate(G,'y',mirrorX([[w/2,-.95],[w/2,-1.2],[.24,-1.44]]),y-.05,y+.05,.014)
  for(const [x,z,y0,y1,r] of [[0,-1.25,8.42,10.02,.165],[-.41,-1.14,8.55,9.92,.135],[.41,-1.14,8.55,9.92,.135]]){
    const c=f.at([x,0,z]),n=Math.round((y1-y0-.62)/.056),a=y0+.3
    c.disk(D,[0,(y0+y1)/2,0],'y',r*.8,y1-y0,.02,24);c.hoop('ember',[0,a+n*.028,0],'y',r*1.05,r*.8,.03,.004,28)
    if(f.lite){c.disk('bronze',[0,a+n*.028,0],'y',r,n*.056,.01);continue}
    c.turn('bronze',O,'y',Array.from({length:2*n+1},(_,i)=>[i%2?r:r*.88,a+i*.028]),20)
    for(const y of [a-.035,a+n*.056+.035])c.disk('nickel',[0,y,0],'y',r*1.1,.03,.008,28)
    for(const [y,k] of [[y0,-1],[y1,1]]){c.disk(F,[0,y,0],'y',r*1.05,.1,.02,28);c.disk('bronze',[0,y+k*.07,0],'y',r*.55,.06,.01,20)}
    f.hose('rubber',[[x,y1+.06,z],[x*1.05,y1+.2,z+.06],[x*1.15,y1+.16,z+.3]],.035)
  }
  if(!f.lite)for(const s of [-1,1])for(const x of [.2,.58])f.link('nickel',[s*x,8.62,x<.3?-1.33:-1.1],[s*x,9.84,x<.3?-1.33:-1.1],.018)
}

// Four rail slugs in a six-chamber drum over the left shoulder blade. A claw lifts the next one out.
function carousel(f){
  const c=f.at([1.0,10.6,-1.0],[-.22,0,-.24]),R=.24
  c.turn(D,O,'y',[[.1,-.56],[.26,-.56],[.37,-.5],[.37,-.43],[.1,-.43]],32);c.hoop('bronze',[0,-.465,0],'y',.4,.34,.045,.01,36)
  c.plate(G,'y',Array.from({length:36},(_,i)=>{const r=.375-.055*(1-Math.abs(((i+3)%6)/3-1))**2;return [r*Math.cos(i*PI/18),r*Math.sin(i*PI/18)]}),-.42,.0,.018)
  c.disk(M,[0,.01,0],'y',.33,.05,.014,24);c.disk(F,[0,.1,0],'y',.075,.2,.014,20);c.disk('nickel',[0,.21,0],'y',.05,.05,.012,6)
  for(let i=0;i<6;i++){
    const a=i*PI/3+.3,b=c.at([R*Math.cos(a),0,R*Math.sin(a)])
    if(!f.lite)b.hoop(F,[0,.04,0],'y',.118,.088,.05,.01,16)
    if(i===0||i===4){b.disk('gap',[0,.037,0],'y',.089,.02,.004,20);continue}
    slug(b.at([0,i===3?.17:0,0]))
  }
  // Blue cowl round the outer half.
  const ring=[.85,.29,-.27,-.83,-1.39,-1.95],cowl=(r,t)=>[...ring.map(a=>[r*Math.cos(a),r*Math.sin(a)]),...ring.toReversed().map(a=>[(r-t)*Math.cos(a),(r-t)*Math.sin(a)])]
  const rows=[[-.57,.41,.035],[-.555,.42,.055],[-.44,.49,.06],[-.1,.485,.06],[-.035,.458,.055],[-.02,.445,.035]]
  c.hull(L,'y',rows.map(([y,r,t])=>[y,0,0,0,0,cowl(r,t)]),0)
  const mark=a=>c.at([.468*Math.cos(a),-.27,.468*Math.sin(a)],[0,PI/2-a,0])
  mark(-.55).slash(-.03,0,0,.03,.1,'amber',3);pin(mark(-1.11),[[-.09,.1],[.09,.1],[-.09,-.1],[.09,-.1]],0,.016)
  // Feed arm: a post on the inner side with a clamp round the raised slug.
  const p=c.at([-.52,0,-.16],[0,-.3,0])
  p.hull(G,'y',[[-.62,0,0,.12,.16,.03],[-.2,0,0,.15,.2,.04],[.24,0,0,.13,.17,.035],[.44,0,0,.09,.1,.03]],.014)
  p.disk('bronze',[0,.17,0],'y',.12,.05,.01,24);p.hull(M,'x',[[.02,0,.27,.14,.1,.025],[.18,0,.27,.09,.08,.02]],.01)
  p.hoop(M,[.29,.27,0],'y',.13,.093,.07,.01,24);for(const [m,r,z] of [['bronze',.05,-.1],[F,.036,-.112]])p.disk(m,[0,.02,z],'z',r,.04,.006,16)
  // Bracket.
  for(const x of [.82,1.14])f.plate(G,'x',[[-.6,9.7],[-.6,10.1],[-.8,10.22],[-1.2,10.2],[-1.28,10.08],[-.86,9.72]],x-.035,x+.035,.014)
}
// A six-sided dart in a dark sabot with a bronze armature band.
function slug(b){
  b.turn(G,O,'y',[[.05,.02],[.094,.02],[.094,.27],[.066,.34],[.04,.34]],6);if(!b.lite)b.turn('bronze',O,'y',[[.07,.09],[.102,.09],[.102,.15],[.07,.15]],6)
  b.turn('nickel',O,'y',[[.04,.32],[.054,.32],[.054,.4],[.016,.6]],6)
}

// The bell hangs from a gimbal block and blows down behind the legs.
function thruster(a){
  const q=a.face([.42,8.24,-.96],'z',-1).at(O,[1.1,0,0])
  if(a.lite)q.turn(F,O,'z',[[.22,-.1],[.22,.13],[.27,.28],[.22,.28],[.15,.1],[.05,.1]],10).disk('signal',[0,0,.11],'z',.11,.03)
  else nozzle(q,.55)
  q.hull(A,'z',[[-.7,0,0,.3,.3,.08],[-.42,0,0,.5,.5,.13],[-.12,0,0,.5,.5,.13]],.02)
}
