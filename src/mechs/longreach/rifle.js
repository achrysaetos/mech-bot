// The rail rifle, 11 m long. The grip is at the origin, +z runs to the muzzle and -x is the outside.
// Everything is drawn around the bore, half a metre above the grip.
import {O, mix, shape} from '../../mech/forge.js'
import {Shell, slab, fit} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'
// Section with cut corners: half width, bottom, top, upper cut, lower cut.
const sec=(w,b,t,ct,cb)=>[[-w,b+cb],[-w+cb,b],[w-cb,b],[w,b+cb],[w,t-ct],[w-ct,t],[-w+ct,t],[-w,t-ct]]
// The faces of such a section, for Shell.on.
const IN=3,UPIN=4,UP=5,UPOUT=6,OUT=7
// A machined part: every chamfer stays a flat, sharp facet.
const steel=(f,mat,axis,rows,bevel)=>f.hull(mat,axis,rows,bevel,14)
// A small pivot cover, lighter than a hub.
const pivot=(f,r)=>{
  f.disk(D,O,'z',r,r*.7,r*.12,20);f.disk('bronze',[0,0,r*.36],'z',r*.7,r*.12,r*.05,20)
  f.disk(M,[0,0,r*.42],'z',r*.52,r*.16,r*.06,20);f.disk('nickel',[0,0,r*.52],'z',r*.28,r*.1,r*.03,6)
}
const shell=rows=>new Shell('z',rows.map(([z,...s])=>[z,sec(...s)]))
// A row of numbers read off a table at z.
const read=(rows,z)=>{
  let i=0;while(i<rows.length-2&&z>rows[i+1][0])i++
  return mix(rows[i],rows[i+1],(z-rows[i][0])/(rows[i+1][0]-rows[i][0]))
}

export function rifle(f){
  const r=f.at([0,.5,0])
  stock(r);receiver(r);magazine(r);coils(r);rails(r);scope(r);bipod(r)
}

// Skeleton stock: two swept beams with a hole between them, a cheek rest and a ribbed shoulder pad.
function stock(r){
  r.hull(G,'z',[[-3.42,0,.06,.2,.3,.06],[-2.8,0,.12,.17,.19,.05],[-2.5,0,.1,.22,.26,.06],[-2.2,0,.06,.3,.36,.09]],.014)
  r.hull(G,'z',[[-3.42,0,-.62,.2,.3,.06],[-2.76,0,-.42,.14,.16,.04],[-2.1,0,-.2,.24,.28,.06]],.014)
  r.hull(L,'y',[[-.88,0,-3.42,.2,.2,.05],[-.66,0,-3.39,.28,.26,.07],[.06,0,-3.37,.28,.26,.07],[.33,0,-3.38,.18,.2,.05]],.016)
  r.hull('rubber','y',[[-.92,0,-3.57,.22,.12,.04],[-.6,0,-3.55,.3,.16,.05],[-.1,0,-3.53,.3,.16,.05],[.36,0,-3.55,.2,.13,.04]],.014)
  if(!r.lite)for(let i=0;i<11;i++)r.pad(D,[0,-.8+i*.107,-3.608],i>1&&i<8?.25:.18,.045,.07,.012,.005)
  r.hull(A,'z',[[-3.2,0,.29,.16,.1,.035],[-3.0,0,.33,.23,.18,.06],[-2.6,0,.34,.23,.18,.06],[-2.3,0,.29,.14,.1,.03]],.014)
  r.hull('rubber','z',[[-3.0,0,.42,.13,.05,.02],[-2.58,0,.43,.13,.05,.02]],.008)
  for(const s of [-1,1]){
    pivot(r.face([s*.125,.09,-2.44],'x',s),.078);r.face([s*.14,-.34,-3.38],'x',s).slash(0,0,0,.03,.1,W,3)
    if(r.lite)continue
    const q=r.face([s*.09,.115,-2.93],'x',s);q.border(M,shape(.4,.09,.03),-.02,.012,.016,.003);q.pad('gap',[0,0,-.006],.38,.07,.02,.02,.003)
  }
}

// Rear housing, lower receiver with the grip, a low waist where the forearm passes, and the breech housing.
function receiver(r){
  // Chassis that shows in every seam.
  r.hull(G,'z',[[-2.3,0,0,.36,.44,.1],[-1.9,0,-.02,.5,.6,.13],[-1.05,0,-.06,.52,.62,.13]],.016)
  r.hull(D,'z',[[-1.1,-.1,-.3,.44,.4,.08],[.45,-.1,-.3,.44,.4,.08]],.014)
  r.hull(G,'z',[[.3,0,0,.5,.6,.12],[1.28,0,0,.56,.7,.14]],.016)
  // Rear housing: a dark tail plate steps under the blue one.
  const h=shell([[-2.38,.19,-.2,.22,.1,.08],[-2.12,.28,-.36,.35,.14,.1],[-1.42,.36,-.46,.49,.18,.12],[-1.16,.36,-.46,.38,.17,.12],[-.94,.3,-.4,.16,.12,.1]])
  h.piece(r,A,-2.38,-1.86,{bevel:.018,grow:-.012}).piece(r,L,-1.83,-.94,{bevel:.024})
  for(const k of [IN,OUT]){
    const p=h.on(r,k,-1.36,.5)
    p.panel(A,[[-.3,-.17],[-.3,.1],[-.23,.17],[.3,.17],[.3,-.1],[.23,-.17]],-.05,.022,.018,.018,.008);p.grille([0,0,.022],.4,.2,3,M,.045);pin(p,[[-.26,.05],[.26,-.05]],.022,.016)
    h.on(r,k,-2.1,.5).grille(O,.26,.26,3,F,.04)
  }
  const t=h.on(r,UP,-1.62,.5);t.pad(D,[0,0,.01],.16,.5,.05,.04,.01);t.pad('gap',[0,0,.036],.07,.36,.012,.02,.003)
  // Lower receiver, long and swept, with the grip and the trigger guard.
  const b=shell([[-1.2,.2,-.44,-.24,.06,.06],[-.7,.24,-.56,-.2,.08,.08],[.42,.26,-.58,-.2,.08,.08],[.62,.3,-.7,-.2,.08,.1],[1.12,.3,-.7,-.2,.08,.1],[1.3,.24,-.58,-.24,.07,.08]])
  b.piece(r,A,-1.2,.5,{bevel:.018}).piece(r,A,.52,1.3,{bevel:.018})
  r.hull('rubber','y',[[-1.12,0,.01,.24,.36,.06],[-.58,0,.01,.24,.36,.06]],.012)
  r.hull(D,'y',[[-1.2,0,.03,.22,.36,.06],[-1.11,0,.02,.27,.42,.07]],.01)
  if(!r.lite)for(let i=0;i<5;i++)r.pad(D,[0,-1.04+i*.09,.01],.25,.03,.375,.011,.004)
  r.hull(D,'z',[[.1,0,-1.165,.13,.075,.022],[.5,0,-1.15,.13,.075,.022],[.69,0,-1.0,.13,.09,.022]],.008)
  r.hull(D,'y',[[-1.05,0,.655,.13,.08,.022],[-.66,0,.73,.15,.12,.022]],.008)
  r.hull('nickel','y',[[-.86,0,.5,.05,.04,.012],[-.7,0,.46,.06,.06,.015],[-.56,0,.47,.07,.08,.02]],.006)
  // Outer cheek plate over the waist, with the ejection port and the number.
  const c=r.face([-.4,0,0],'x',-1);slab(c,L,[[-1.02,-.24],[-.84,-.42],[.3,-.42],[.46,-.28],[.46,.3],[.3,.35],[-.92,.12],[-1.02,.02]],{t:.15,c:.05})
  c.code(-.62,-.1,0,.18,'ivory','44');pin(c,[[-.9,-.18],[-.88,.04],[.3,-.33]],0,.02)
  c.border(M,shape(.56,.27,.07).map(([x,y])=>[x+.1,y-.02]),-.02,.03,.035,.008);c.pad('gap',[.1,-.02,-.003],.52,.23,.014,.05,.003)
  c.pad(M,[.03,-.02,.012],.32,.15,.03,.03,.008);c.disk('nickel',[.24,-.02,.0],'x',.05,.1,.008,16)
  for(let i=0;i<3;i++)c.at([-.07+i*.05,-.02,.026],[0,0,-.3]).pad('gap',O,.016,.1,.006,.004,.001)
  pivot(c.at([-.3,-.28,0]),.055);c.ticks([-.17,-.25,0],.1)
  // Breech block and breech housing.
  r.hull(D,'z',[[.16,0,.04,.34,.36,.08],[.44,0,.04,.46,.5,.1]],.018);r.face([0,.06,.16],'z',-1).hub(O,.12,'nickel',6)
  const n=shell([[.38,.3,-.18,.34,.13,.05],[.6,.38,-.26,.47,.17,.07],[1.02,.38,-.26,.47,.17,.07],[1.26,.31,-.22,.42,.14,.06]])
  n.piece(r,L,.38,1.26,{bevel:.026})
  const p=n.on(r,IN,.81,.42);p.panel(A,[[-.21,-.16],[-.21,.08],[-.13,.16],[.21,.16],[.21,-.08],[.13,-.16]],-.05,.022,.018,.018,.008)
  p.code(-.05,.03,.022,.14,'ivory','44');p.warning([.08,-.1,.024],.7,'amber');pin(p,[[.165,.11],[-.165,-.1]],.022,.015)
  // Charging handle in its slot.
  const g=n.on(r,UPIN,.8,.5);g.pad('gap',[0,0,.004],.5,.05,.02,.02,.004);g.pad(M,[.1,0,.05],.1,.09,.12,.025,.008);g.disk('nickel',[.1,0,.13],'z',.035,.1,.008,14)
  n.rivets(r,IN,1.12,[.2,.8],.02).rivets(r,UPOUT,.7,[.3],.02)
}

// Side magazine: an open frame that shows its slugs, long darts in bronze sabots.
function magazine(r){
  const m=r.at([-.47,-.2,.88],[-.12,0,0]),q=m.face(O,'x',-1),P=[[-.3,-.44],[-.36,-.36],[-.36,.34],[-.28,.42],[.28,.42],[.36,.34],[.36,-.36],[.3,-.44]]
  q.border(G,P,-.13,.1,.1,.02);q.plate('gap','z',fit(P,.94),-.12,-.04,.006);r.hull(D,'x',[[-.42,.9,-.2,.56,.66,.1],[-.28,.86,-.2,.5,.6,.1]],.012)
  if(r.lite)q.pad('bronze',[0,0,-.02],.3,.6,.05,.02)
  else for(let i=0;i<5;i++){
    const y=-.26+i*.13;q.turn('nickel',[0,y,.01],'x',[[.02,-.27],[.034,-.25],[.034,.1],[.004,.28]],12)
    q.turn('bronze',[0,y,.01],'x',[[.036,-.13],[.05,-.12],[.05,-.05],[.04,-.045],[.04,-.025],[.05,-.02],[.05,.05],[.036,.07]],14)
    for(const [w,v] of [[.094,.1],[.086,.02]])q.pad(M,[-.226,y,.01],w,v,.12-v,.004,.002)
  }
  for(const x of [-.14,.12])q.pad(D,[x,-.01,.07],.045,.72,.04,.012,.006)
  const b=q.at([0,-.5,-.01]);b.hull(L,'y',[[-.09,-.02,0,.5,.2,.05],[.0,0,0,.68,.28,.05],[.06,0,0,.66,.26,.05]],.014);pin(q,[[-.31,.29],[.31,.29],[-.31,-.31],[.31,-.31]],.1,.018)
}

// Four capacitor windings between two dark frames, under a blue cowl.
function coils(r){
  r.hull(F,'z',[[1.2,0,0,.36,.6,.1],[2.1,0,0,.36,.6,.1]],.014)
  const wind=r.lite?[[.158,1.36],[.158,2.0]]:Array.from({length:19},(_,i)=>[i%2?.149:.165,1.36+i*.0356])
  for(const s of [-1,1]){
    for(const y of [-.172,.172]){
      const q=r.at([s*.215,y,0]);q.turn('bronze',O,'z',[[.1,1.35],...wind,[.1,2.01]],24)
      for(const [z,l,m] of [[1.38,.05,'nickel'],[1.69,.09,D],[1.99,.05,'nickel']])q.disk(m,[0,0,z],'z',.172,l,.008,28)
    }
    r.link(M,[s*.35,0,1.28],[s*.35,0,2.1],.03,.005,12);for(const z of [1.42,1.94])r.pad(D,[s*.35,0,z],.09,.1,.08,.02,.006)
    // Cables from the front frame back into the receiver.
    for(const [y,k,m] of [[-.3,.045,'rubber'],[-.18,.028,'bronze']].slice(0,r.lite?1:2)){
      r.disk(D,[s*.36,y,2.06],'x',k*1.7,.12,.01,16);r.disk('nickel',[s*.425,y,2.06],'x',k*1.3,.03,.005,16)
      r.disk(D,[s*.36,y+.02,1.28],'x',k*1.7,.12,.01,16);r.disk('nickel',[s*.425,y+.02,1.28],'x',k*1.3,.03,.005,16)
      r.hose(m,[[s*.4,y,2.06],[s*.5,y-.02,2.02],[s*.53,y-.09,1.86],[s*.53,y-.12,1.62],[s*.52,y-.05,1.38],[s*.5,y+.01,1.31],[s*.4,y+.02,1.28]],k)
    }
  }
  for(const [z,w,l] of [[1.28,.74,.07],[2.06,.72,.07]])r.hull(D,'z',[[z-l,0,0,w-.03,w*1.12,.17],[z+l,0,0,w-.03,w*1.12,.17]],.018)
  pin(r.at([0,0,2.128]),[[.28,.2],[-.28,.2],[.28,-.2],[-.28,-.2]],0,.024)
  // Cowl above and cradle below. Both taper onto the rails.
  const c=shell([[1.1,.29,.3,.5,.1,.03],[1.36,.38,.24,.54,.17,.03],[1.95,.36,.24,.52,.17,.03],[2.24,.25,.28,.47,.12,.03],[2.52,.2,.3,.44,.07,.03]])
  c.piece(r,L,1.1,2.52,{bevel:.022})
  const d=shell([[1.16,.27,-.58,-.3,.03,.12],[1.4,.35,-.56,-.25,.03,.15],[1.95,.33,-.54,-.25,.03,.15],[2.26,.22,-.47,-.28,.03,.1],[2.5,.17,-.42,-.3,.03,.06]])
  d.piece(r,A,1.16,2.5,{bevel:.02})
  for(const k of [UPIN,UPOUT]){const p=c.on(r,k,1.66,.45);p.panel(A,shape(.13,.44,.04),-.05,.014,.012,.016,.005,'z');pin(p,[[0,.16],[0,-.16]],.014,.014)}
}

// Half width and height of a rail along its length, and of the heat shield on the upper one.
const RAIL=[[2.08,.16,.35],[5,.135,.29],[6.4,.115,.25],[7.08,.105,.23]]
const SHIELD=[[2.3,.205,.44],[3.6,.19,.41],[4.75,.165,.355],[5.1,.12,.29]]
function rails(r){
  const beam=(w,a,b,h=b-a)=> [[-w*.72,a],[w*.72,a],[w,a+h*.2],[w,b-h*.3],[w*.55,b],[-w*.55,b],[-w,b-h*.3],[-w,a+h*.2]]
  const clamp=[2.62,3.34,4.2,5.2,6.3]
  for(const k of [-1,1]){
    const q=r.at(O,O,[1,k,1])
    steel(q,D,'z',[[2.1,0,.215,.46,.25,.07],[2.3,0,.215,.42,.24,.07]],.014)
    // The rail, its bronze contact strip and a rib along each flank. It ends in one tine of the fork.
    const tine=[[7.2,.104,.102,.255],[7.46,.092,.106,.235],[7.6,.062,.116,.165]]
    steel(q,F,'z',[...RAIL.map(([z,w,t])=>[z,w,.1,t]),...tine].map(([z,...s])=>[z,0,0,0,0,beam(...s)]),.008)
    q.hull('bronze','z',[[2.09,0,.094,.17,.03,.008],[7.12,0,.094,.11,.03,.008]],.004)
    if(!r.lite)for(const s of [-1,1])q.hull(M,'z',[[2.2,s*.157,.2,.03,.05,.01],[6.36,s*.117,.177,.03,.035,.01]],.004)
    if(!r.lite)for(const z of clamp)q.pad(D,[0,.065,z],.05,.08,.05,.01,.003)
    // White band, then a brake of raked fins.
    steel(q,W,'z',[6.44,6.6].map(z=>[z,0,0,0,0,sec(.13,.13,.268,.055,.025)]),.006)
    steel(q,D,'z',[[6.66,.135,.27],[6.74,.15,.29],[7.12,.13,.265]].map(([z,w,t])=>[z,0,0,0,0,sec(w,.12,t,.07,.03)]),.008)
    for(let i=0;i<(r.lite?2:4);i++)steel(q.at([0,.22,6.83+i*(r.lite?.255:.085)],[-.42,0,0]),D,'z',[-.022,.022].map(z=>[z,0,0,0,0,sec(.178-.008*i,-.09,.115-.012*i,.075,.03)]),.008)
  }
  r.hull('glow','z',[[2.12,0,0,.036,.05,.009],[7.14,0,0,.026,.036,.007]],.003)
  // Heat shield in two lengths, with slanted slots.
  const h=shell(SHIELD.map(([z,w,t],i)=>[z,w,.19,t,i<3?.1:.05,.03]))
  h.piece(r,L,2.56,3.48,{bevel:.014}).piece(r,L,3.52,5.1,{bevel:.014})
  for(const k of [IN,OUT])for(const z of [2.86,2.98,3.1,3.72,3.84,3.96])h.on(r,k,z,.42).at(O,[0,0,k===IN?.55:-.55]).pad('gap',[0,0,.002],.035,.14,.014,.012,.003)
  if(!r.lite)for(const z of [2.98,3.84]){const p=h.on(r,UP,z,.5);p.border(D,shape(.13,.46,.04),-.02,.014,.025,.004);p.pad('gap',[0,0,.0],.1,.43,.012,.03,.003)}
  // Clamp frames: saddles on the rails joined by waisted side bars, wider apart towards the muzzle.
  for(const z of clamp){
    const low=read(RAIL,z),up=z<5?read(SHIELD,z):low
    for(const [k,[,w,t]] of [[1,up],[-1,low]]){
      const saddle=[[z-.09,w+.03,.15,t+.025,.07,.03],[z+.09,w+.027,.15,t+.02,.07,.03]]
      steel(r.at(O,O,[1,k,1]),D,'z',saddle.map(([z,...s])=>[z,0,0,0,0,sec(...s)]),.01)
    }
    for(const s of [-1,1]){
      const x=s*(up[1]+.035),bar=r.lite?[[-.27,.05,.1],[.27,.05,.1]]:[[-.27,.05,.17],[-.12,.045,.07],[.12,.045,.07],[.27,.05,.17]]
      steel(r,M,'y',bar.map(([y,w,l])=>[y,x,z,w,l,.013]),.008)
      pin(r.face([x+s*.025,0,z],'x',s),[[0,.22],[0,-.22]],0,.026)
    }
  }
}

// Telescopic sight on a riser, with a slanted hood over the lens.
function scope(r){
  const o=r.at([0,.84,0])
  r.hull(G,'z',[[.42,0,.48,.2,.08,.03],[.5,0,.5,.24,.14,.04],[1.66,0,.53,.24,.14,.04],[1.8,0,.52,.18,.08,.03]],.012)
  for(const z of [.72,1.42]){
    r.hull(D,'y',[[.52,0,z,.26,.32,.05],[.62,0,z,.14,.2,.03],[.72,0,z,.2,.2,.04]],.01);o.disk(D,[0,0,z],'z',.175,.13,.014,32)
    for(const s of [-1,1]){o.pad(D,[s*.18,0,z],.07,.1,.115,.02,.006);o.at([s*.18,.05,z],[-Math.PI/2,0,0]).bolt(0,0,0,.02)}
  }
  if(!r.lite)for(let i=0;i<4;i++)r.pad(D,[0,.575,.94+i*.09],.2,.05,.045,.012,.005)
  o.turn(F,O,'z',[[.08,0],[.165,.02],[.165,.2],[.13,.3],[.13,1.46],[.205,1.7],[.205,1.84],[.15,1.84]],32)
  o.hoop('rubber',[0,0,-.03],'z',.18,.12,.12,.012,32);o.disk('gap',[0,0,.005],'z',.125,.03,.004,24);o.disk('nickel',[0,0,.27],'z',.15,.03,.006,28)
  o.hull(G,'z',[[.94,0,0,.32,.3,.08],[1.02,0,0,.36,.34,.09],[1.14,0,0,.36,.34,.09],[1.22,0,0,.32,.3,.08]],.012)
  for(const a of [0,Math.PI/2]){const t=o.at([0,0,1.08],[0,0,a]);t.disk(D,[0,.21,0],'y',.085-.01*a,.1,.01,20);t.disk('bronze',[0,.27+.01*a,0],'y',.07-.01*a,.03,.006,20)}
  // Hood, a domed lens set back inside it, and a visor of three slanted plates.
  o.hoop(D,[0,0,2.0],'z',.215,.178,.4,.01,32);o.hoop('nickel',[0,0,1.9],'z',.182,.15,.06,.01,32)
  o.turn('glass',O,'z',[[.155,1.83],[.155,1.9],[.13,1.935],[.075,1.96],[.004,1.968]],32)
  for(const [a,b,c] of [[0,.64,.64],[1,.6,.36],[-1,.36,.6]])
    slab(o.at([0,0,1.62],[0,0,a*Math.PI/4]).at([0,.256,0],[-Math.PI/2,0,0]),L,[[-.1,-.04],[-.07,0],[.07,0],[.1,-.04],[.1,-c],[-.1,-b]],{t:.045,c:.014,under:null})
}

// Bipod folded back under the rails: flat upper legs, chrome tubes and rubber feet, held by a latch.
function bipod(r){
  steel(r,D,'z',[[2.1,0,-.49,.24,.12,.03],[2.2,0,-.52,.26,.16,.04],[2.4,0,-.51,.26,.16,.04],[2.62,0,-.44,.2,.1,.03]],.012)
  steel(r,D,'z',[[3.22,0,-.43,.12,.18,.03],[3.3,0,-.45,.16,.2,.03],[3.4,0,-.45,.16,.2,.03]],.01)
  r.disk('nickel',[0,-.51,3.35],'x',.022,.36,.004,12)
  for(const s of [-1,1]){
    steel(r,G,'z',[[2.16,s*.17,-.53,.08,.12,.03],[2.26,s*.17,-.54,.09,.17,.03],[2.42,s*.17,-.54,.09,.16,.03],[2.6,s*.16,-.53,.075,.11,.025],[3.45,s*.13,-.505,.07,.1,.02]],.01)
    pivot(r.face([s*.215,-.54,2.33],'x',s),.064)
    r.link('chrome',[s*.13,-.505,3.4],[s*.11,-.485,4.3],.028);r.disk(D,[s*.129,-.504,3.47],'z',.045,.07,.008,16)
    steel(r,D,'z',[[4.16,s*.112,-.488,.08,.09,.02],[4.32,s*.11,-.485,.08,.1,.02]],.008);r.hull('rubber','z',[[4.3,s*.11,-.49,.1,.12,.03],[4.5,s*.105,-.46,.07,.06,.02]],.01)
  }
}
