// Guns, launchers and fittings in the line-up's style. Guns point along +Z unless a comment says otherwise.
import {O, shape} from './forge.js'
import {Shell, slab, fit, oct, edges} from './plating.js'
// `white` and `warhead` are finishes that a mech using these must define.
const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'
export const pin=(f,pts,z=0,r=.024)=>{for(const [x,y] of pts)f.bolt(x,y,z,r)}
// Six-sided outline with a hard front edge, for greaves and forearms.
export const ridge=(w,z0,z1,r)=>[[-w,z1-r*1.3],[0,z1],[w,z1-r*1.3],[w,z0+r],[w-r,z0],[-w+r,z0]]
// Turned barrel from z0 to z1 with a list of rings [z,r,length,finish].
export function barrel(f,z0,z1,r,{bore=.6,rings=[],n=32,mat=F,taper=1}={}){
  const e=r*taper
  f.turn(mat,O,'z',[[r*.5,z0],[r,z0+.03],[r,z0+(z1-z0)*.45],[(r+e)/2,z0+(z1-z0)*.47],[e,z1-.03],[e*.96,z1],[e*bore,z1],[e*bore,z1-.12]],n)
  f.disk('gap',[0,0,z1-.1],'z',e*bore,.03,.004,24)
  for(const [z,q,l,m] of rings)f.disk(m,[0,0,z],'z',q,l,Math.min(.014,l*.3),n)
}
// Slotted muzzle brake.
export function brake(f,z,r,l=.6,mat=D){
  f.disk(mat,[0,0,z],'z',r*1.15,l*.18,.012,32);f.disk(mat,[0,0,z+l],'z',r*1.15,l*.18,.012,32);f.disk(mat,[0,0,z+l*.5],'z',r*1.1,l*.12,.01,32)
  f.disk(F,[0,0,z+l*.5],'z',r*.8,l,.01,28)
  for(let i=0;i<6;i++){const a=i*Math.PI/3;f.at([r*.98*Math.cos(a),r*.98*Math.sin(a),z+l*.5],[0,0,a]).pad(mat,O,.09*r/.3,.12*r/.3,l*.95,.015,.006)}
  f.disk('gap',[0,0,z+l*1.095],'z',r*.62,.015,.004,28)
}
// Box receiver with side panels, vents and marks.
export function receiver(f,w,h,z0,z1,{mats=[G,L],cut=.4,mark=true}={}){
  const P=[[-w/2,-h/2+.1],[-w/2+.1,-h/2],[w/2-.1,-h/2],[w/2,-h/2+.1],[w/2,h/2-.16],[w/2-.16,h/2],[-w/2+.16,h/2],[-w/2,h/2-.16]],c=z0+(z1-z0)*cut
  const b=new Shell('z',[[z0,fit(P,.82)],[z0+.14,P],[z1-.2,P],[z1,fit(P,.76)]]),e=edges(b)
  b.piece(f,mats[0],z0,c-.02,{bevel:.022}).piece(f,mats[1],c+.02,z1,{bevel:.026})
  const l=z1-c
  for(const k of [e.out,e.in]){
    const o=b.on(f,k,c+l*.48,.5)
    o.panel(A,[[-l*.3,-h*.24],[-l*.3,h*.16],[-l*.22,h*.24],[l*.3,h*.24],[l*.3,-h*.14],[l*.22,-h*.24]],-.05,.03,.02,.024,.008)
    o.grille([l*.06,0,.03],l*.3,h*.26,4,M,.045);if(mark)o.slash(-l*.24,0,.03,.035,h*.2,W,3)
    b.rivets(f,k,c+.1,[.2,.8],.02).rivets(f,k,z1-.26,[.2,.8],.02);const q=b.on(f,k,(z0+c)/2+.04,.5);q.grille(O,(c-z0)*.6,h*.44,4,M,.05)
  }
  const u=b.on(f,e.up,c+l*.45,.5);u.grille(O,w*.4,l*.5,5,M,.05)
  return b
}
// Dome-ended pressure tank standing on Y.
export function tank(f,r,h,{mat=L,band=D}={}){
  f.turn(mat,O,'y',[[.04,-h/2],[r*.5,-h/2+.03],[r*.82,-h/2+r*.22],[r,-h/2+r*.55],[r,h/2-r*.55],[r*.82,h/2-r*.22],[r*.5,h/2-.03],[.04,h/2]],40)
  for(const y of [-h/2+r*.6,0,h/2-r*.6])f.disk(band,[0,y,0],'y',r*1.04,.1,.014,40)
  f.disk(M,[0,h/2+.03,0],'y',r*.3,.14,.02,24);f.disk('bronze',[0,h/2+.14,0],'y',r*.2,.1,.014,20)
}
// Row of radiator fins along X.
export function fins(f,n,pitch,w,h,t=.05,mat=M){for(let i=0;i<n;i++)f.pad(mat,[(i-(n-1)/2)*pitch,0,0],t,h,w,.02,.008)}
export function nozzle(f,k){
  const q=f.at(O,O,[k,k,k])
  q.disk(D,[0,0,-.085],'z',.479,.396,.031,40);q.hoop('bronze',[0,0,.114],'z',.429,.281,.153,.014,40);q.disk('gap',[0,0,.126],'z',.29,.078,.009,36)
  q.hoop('signal',[0,0,.167],'z',.199,.168,.017,.003,32);q.disk(F,[0,0,.178],'z',.096,.169,.016,20)
  q.turn(F,O,'z',[[.405,.082],[.414,.245],[.478,.479],[.462,.513],[.401,.513],[.343,.347],[.283,.207],[.274,.068]],40)
  q.hoop('nickel',[0,0,.476],'z',.496,.435,.039,.006,40)
  for(let i=0;i<14;i++)q.at(O,[0,0,Math.PI*i/7]).at([0,.444,.32],[-.224,0,0]).pad(i%2?D:M,O,.147,.052,.269,.014,.006)
}
// The part of the rotary cannon that turns, round its y axis.
export function barrels(p){
  p.disk('nickel',[0,-1.55,0],'y',.42,.05,.01,40)
  for(let i=0;i<12;i++){const a=i*Math.PI/6;p.at([.4*Math.cos(a),-1.42,.4*Math.sin(a)],[0,Math.PI/2-a,0]).pad(i%2?M:F,O,.1,.18,.05,.02,.006)}
  p.link(F,[0,-1.5,0],[0,-4.0,0],.1,.01,20)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,b=p.at([.235*Math.cos(a),0,.235*Math.sin(a)])
    b.turn(F,O,'y',[[.05,-4.42],[.095,-4.42],[.1,-4.4],[.1,-4.12],[.082,-4.08],[.082,-1.9],[.1,-1.84],[.1,-1.5],[.05,-1.5]],20)
    b.disk('gap',[0,-4.425,0],'y',.055,.012,.003,16)
    for(const y of [-2.15,-2.3,-2.45])b.disk('bronze',[0,y,0],'y',.093,.05,.008,20)
  }
  for(const [y,m,l] of [[-1.98,D,.16],[-2.9,F,.12],[-3.82,D,.16]]){
    p.disk(m,[0,y,0],'y',.37,l,.02,6);p.disk('nickel',[0,y-l*.62,0],'y',.3,.04,.01,24)
    for(let i=0;i<6;i++){const a=(i+.5)*Math.PI/3;p.at([.325*Math.cos(a),y,.325*Math.sin(a)],[0,Math.PI/2-a,0]).bolt(0,0,0,.03)}
  }
  p.hoop(W,[0,-4.0,0],'y',.385,.34,.09,.01,36)
}
// Six-barrel rotary cannon, slung outboard. The muzzle points along -Y. With `turning:false` it leaves
// the barrels out, for a mech that hangs them from a joint of their own.
export function rotary(p,s,{turning=true}={}){
  // Cradle between forearm and gun.
  p.hull(D,'y',[[-1.7,-.34,0,.5,.8,.1],[.1,-.34,0,.5,.8,.1]],.03)
  for(const y of [-1.45,-.35]){p.pad(M,[-.3,y,0],.5,.18,.95,.05,.014);p.disk('bronze',[-.3,y,.5],'z',.09,.06,.01,20)}
  const box=new Shell('y',[[-1.05,oct(.46,.5,-.5,.14)],[-.8,oct(.54,.58,-.58,.17)],[.45,oct(.54,.58,-.58,.17)],[.8,oct(.42,.46,-.46,.13)]])
  box.piece(p,G,-1.05,-.62,{bevel:.03}).piece(p,L,-.57,.8,{bevel:.035})
  const e=edges(box),o=box.on(p,e.out,-.08,.5)
  o.panel(A,[[-.34,-.38],[-.34,.24],[-.22,.38],[.34,.38],[.34,-.24],[.22,-.38]],-.05,.035,.022,.026,.009);o.grille([0,.1,.035],.46,.36,5,M,.05)
  o.slash(-.13,-.24,.035,.05,.15,W,3);pin(o,[[-.27,-.3],[.27,.3]],.035,.022)
  const u=box.on(p,e.up,-.08,.5);u.panel(M,shape(.6,.8,.1),-.05,.035,.024,.03,.01);u.grille([0,.05,.035],.4,.5,5,F,.06)
  const d=box.on(p,e.down,-.08,.5);d.panel(M,shape(.6,.8,.1),-.05,.035,.024,.03,.01);d.warning([0,.1,.035],1.5,'ivory')
  for(const k of [e.up,e.out,e.down])box.rivets(p,k,-.84,[.15,.5,.85],.026)
  // Motor housing.
  p.disk(F,[0,-1.12,0],'y',.47,.2,.03,40);p.disk('bronze',[0,-1.26,0],'y',.42,.1,.014,40);p.disk(D,[0,-1.42,0],'y',.4,.24,.02,40)
  if(turning)barrels(p)
  // Shroud over the upper half of the barrels, open below to show them.
  slab(p.at([.44,-2.42,0],[0,Math.PI/2,0]),L,[[-.26,-.42],[-.26,.5],[-.14,.62],[.14,.62],[.26,.5],[.26,-.42],[.12,-.62],[-.12,-.62]],{t:.08,c:.04})
  for(const y of [.32,.08,-.16])p.at([.45,-2.42+y,0],[0,Math.PI/2,0]).pad('gap',O,.3,.1,.02,.04,.005)
  // Ammunition drum behind the elbow, with its feed.
  p.disk(G,[.02,1.32,-.12],'x',.72,.74,.05,40);p.disk(L,[.02,1.32,-.12],'x',.74,.3,.03,40)
  for(const k of [-1,1]){
    const c=p.face([.02+k*.39,1.32,-.12],'x',k);c.hub(O,.4,M,8)
    for(let i=0;i<8;i++){const a=i*Math.PI/4+.2;c.bolt(.58*Math.cos(a),.58*Math.sin(a),0,.034)}
  }
  for(let i=0;i<9;i++){
    const a=.55+i*.24;p.at([.02,1.32+.78*Math.sin(a+1.2),-.12+.78*Math.cos(a+1.2)],[-(a+1.2),0,0]).pad(i%2?'bronze':M,O,.42,.12,.1,.02,.008)
  }
  p.hull(M,'y',[[.7,-.02,.2,.46,.3,.05],[1.0,-.02,.36,.46,.28,.05]],.014)
  p.hose('rubber',[[-.2,1.2,-.6],[-.5,1.15,-.95],[-.9,.6,-.95],[-1.1,.0,-.7]],.065)
  p.hose('bronze',[[-.1,.7,.44],[-.45,.72,.72],[-.85,.4,.76],[-1.0,.0,.6]],.045)
}
// Rocket pod, nose along +Z. Tubes are open and show the rockets.
export function pod(f,cols=3,rows=4){
  const px=.36,py=.34,w=cols*px+.26,h=rows*py+.26
  const P=[[-w/2,-h/2+.14],[-w/2+.14,-h/2],[w/2-.14,-h/2],[w/2,-h/2+.14],[w/2,h/2-.14],[w/2-.14,h/2],[-w/2+.14,h/2],[-w/2,h/2-.14]]
  const b=new Shell('z',[[-1.15,fit(P,.82)],[-.9,P],[.92,P]])
  b.piece(f,G,-1.15,-.72,{bevel:.03}).piece(f,L,-.67,.34,{bevel:.03}).piece(f,G,.39,.62,{bevel:.02}).piece(f,L,.67,.92,{bevel:.026})
  const e=edges(b);f.pad('gap',[0,0,.93],w-.16,h-.16,.03,.1,.006)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const q=f.at([(i-(cols-1)/2)*px,(j-(rows-1)/2)*py,.95])
    q.hoop(M,O,'z',.155,.125,.12,.012,28);q.disk('gap',[0,0,-.02],'z',.126,.03,.004,24)
    q.turn('warhead',O,'z',[[.095,-.02],[.095,.05],[.07,.13],[.03,.185],[.008,.2]],20);q.disk(W,[0,0,.02],'z',.1,.03,.004,20)
  }
  for(const k of [e.out,e.in]){
    const o=b.on(f,k,-.16,.5);o.panel(A,shape(.72,h-.5,.12),-.05,.035,.024,.028,.009);o.grille([-.12,.0,.035],.3,h-.8,6,M,.05)
    o.slash(.12,.1,.035,.05,.16,W,2);o.warning([.2,-.2,.035],.9,'ivory');b.rivets(f,k,.5,[.12,.5,.88],.022).rivets(f,k,-.82,[.2,.8],.024)
  }
  const u=b.on(f,e.up,-.16,.5);u.panel(M,shape(w-.4,.7,.1),-.05,.035,.024,.03,.01);u.grille([0,0,.035],w-.6,.46,5,F,.06)
  b.rivets(f,e.up,.5,[.15,.85],.022)
  f.face([0,0,-1.14],'z',-1).grille(O,w*.7,h*.7,6,M,.08);f.at([0,0,-1.18]).pad('signal',[0,h*.42,0],.4,.05,.03,.015,.004)
}
// A heavy closed fist, larger and blockier than the one in fist.js. The wrist is the origin and the knuckles point down.
export function gauntlet(f,k=1){
  const q=f.at(O,O,[k,k,k])
  q.disk('frame',[0,-.03,0],'y',.26,.2,.018);q.disk('bronze',[0,-.1,0],'y',.3,.07,.012);q.disk('nickel',[0,.05,0],'y',.24,.05,.01)
  q.hull('dark','y',[[-.66,.05,0,.46,.72,.1],[-.3,.05,0,.56,.8,.13],[-.12,.03,0,.42,.58,.12]],.018)
  q.panel('mid',[[-.36,-.6],[-.36,-.24],[-.24,-.14],[.24,-.14],[.36,-.24],[.36,-.6]],.3,.39,.024,.03,.012,'x')
  q.face([.392,-.38,0],'x').hub(O,.13,'frame',5)
  for(let i=0;i<4;i++){
    const a=q.at([0,-.66,-.3+i*.2])
    a.disk('bronze',[.16,-.02,0],'z',.105,.17,.012,16)
    a.at([.02,-.1,0]).pad('frame',O,.34,.2,.175,.05,.014)
    a.disk('nickel',[-.18,-.07,0],'z',.095,.17,.012,16)
    a.at([-.25,.09,0]).pad('mid',O,.17,.3,.172,.045,.014)
    a.at([-.2,.24,0]).pad('frame',O,.22,.12,.165,.035,.012)
  }
  q.disk('bronze',[-.12,-.3,.42],'z',.12,.14,.014,16)
  q.at([-.24,-.42,.44],[0,0,-.5]).pad('mid',O,.3,.2,.17,.05,.014)
  q.at([-.36,-.52,.34],[0,.6,-.2]).pad('frame',O,.18,.17,.26,.04,.012)
}
