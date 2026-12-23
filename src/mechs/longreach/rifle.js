// The rail rifle, 13.8 m long. The grip is at the origin, +z runs to the muzzle and -x is the outside.
// Everything is drawn around the bore, half a metre above the grip.
import {O, mix, shape} from '../../mech/forge.js'
import {Shell, slab, fit} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'
// Section with cut corners: half width, bottom, top, upper cut, lower cut.
const sec=(w,b,t,ct,cb)=>[[-w,b+cb],[-w+cb,b],[w-cb,b],[w,b+cb],[w,t-ct],[w-ct,t],[-w+ct,t],[-w,t-ct]]
// The faces of such a section, for Shell.on.
const LOWOUT=0,LOWIN=2,IN=3,UPIN=4,UP=5,UPOUT=6,OUT=7
// A machined part: every chamfer stays a flat, sharp facet.
const steel=(f,mat,axis,rows,bevel)=>f.hull(mat,axis,rows,bevel,14)
// A small pivot cover, lighter than a hub.
const pivot=(f,r)=>{
  f.disk(D,O,'z',r,r*.7,r*.12,20);f.disk('bronze',[0,0,r*.36],'z',r*.7,r*.12,r*.05,20)
  f.disk(M,[0,0,r*.42],'z',r*.52,r*.16,r*.06,20);f.disk('nickel',[0,0,r*.52],'z',r*.28,r*.1,r*.03,6)
}
// A vent, left out of the fight version.
const vent=(f,...a)=>{if(!f.lite)f.grille(...a)}
// A side face of a shell, with x to the muzzle on both sides. Not for numbers: they come out mirrored on the inside.
const flank=(h,f,k,z,u=.5)=>h.on(f,k,z,u).flip(k===IN?-1:1)
const shell=rows=>new Shell('z',rows.map(([z,...s])=>[z,sec(...s)]))
// A row of numbers read off a table at z.
const read=(rows,z)=>{
  let i=0;while(i<rows.length-2&&z>rows[i+1][0])i++
  return mix(rows[i],rows[i+1],(z-rows[i][0])/(rows[i+1][0]-rows[i][0]))
}

export function rifle(f){
  const r=f.at([0,.5,0])
  stock(r);receiver(r);magazine(r);coils(r);rails(r);muzzle(r);scope(r);bipod(r)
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
  r.hull(G,'z',[[.3,0,.02,.56,.66,.12],[1.76,0,.02,.7,.86,.16]],.016)
  // Rear housing: a dark tail plate steps under the blue one.
  const h=shell([[-2.38,.19,-.2,.22,.1,.08],[-2.12,.28,-.36,.35,.14,.1],[-1.42,.36,-.46,.49,.18,.12],[-1.16,.36,-.46,.38,.17,.12],[-.94,.3,-.4,.16,.12,.1]])
  h.piece(r,A,-2.38,-1.86,{bevel:.018,grow:-.012}).piece(r,L,-1.83,-.94,{bevel:.024})
  for(const k of [IN,OUT]){
    const p=h.on(r,k,-1.36,.5)
    p.panel(A,[[-.3,-.17],[-.3,.1],[-.23,.17],[.3,.17],[.3,-.1],[.23,-.17]],-.05,.022,.018,.018,.008);vent(p,[0,0,.022],.4,.2,3,M,.045);pin(p,[[-.26,.05],[.26,-.05]],.022,.016)
    vent(h.on(r,k,-2.1,.5),O,.26,.26,3,F,.04)
  }
  const t=h.on(r,UP,-1.62,.5);t.pad(D,[0,0,.01],.16,.5,.05,.04,.01);t.pad('gap',[0,0,.036],.07,.36,.012,.02,.003)
  // Lower receiver, long and swept, with the grip and the trigger guard.
  const b=shell([[-1.2,.2,-.44,-.24,.06,.06],[-.7,.24,-.56,-.2,.08,.08],[.78,.28,-.58,-.2,.08,.08],[.98,.36,-.84,-.24,.08,.12],[1.6,.36,-.82,-.24,.08,.12],[1.84,.28,-.68,-.3,.07,.1]])
  b.piece(r,A,-1.2,.76,{bevel:.018}).piece(r,A,.8,1.84,{bevel:.02})
  r.hull('rubber','y',[[-1.12,0,.01,.24,.36,.06],[-.58,0,.01,.24,.36,.06]],.012)
  r.hull(D,'y',[[-1.2,0,.03,.22,.36,.06],[-1.11,0,.02,.27,.42,.07]],.01)
  if(!r.lite)for(let i=0;i<5;i++)r.pad(D,[0,-1.04+i*.09,.01],.25,.03,.375,.011,.004)
  r.hull(D,'z',[[.1,0,-1.165,.13,.075,.022],[.5,0,-1.15,.13,.075,.022],[.69,0,-1.0,.13,.09,.022]],.008)
  r.hull(D,'y',[[-1.05,0,.655,.13,.08,.022],[-.54,0,.74,.15,.14,.022]],.008)
  r.hull('nickel','y',[[-.86,0,.5,.05,.04,.012],[-.7,0,.46,.06,.06,.015],[-.56,0,.47,.07,.08,.02]],.006)
  // Recoil rod in the open waist, between the rear housing and the breech.
  r.link('chrome',[0,.08,-1.1],[0,.08,.1],.06,.006,16);for(const z of [-.72,-.3])r.disk('bronze',[0,.08,z],'z',.085,.12,.012,16)
  // Outer cheek plate over the waist, with the ejection port and the number.
  const c=r.face([-.4,0,0],'x',-1);slab(c,L,[[-1.02,-.24],[-.84,-.42],[.3,-.42],[.46,-.28],[.46,.3],[.3,.35],[-.92,.12],[-1.02,.02]],{t:.15,c:.05})
  c.code(-.62,-.1,0,.18,'ivory','44');pin(c,[[-.9,-.18],[-.88,.04],[.3,-.33]],0,.02)
  c.border(M,shape(.56,.27,.07).map(([x,y])=>[x+.1,y-.02]),-.02,.03,.035,.008);c.pad('gap',[.1,-.02,-.003],.52,.23,.014,.05,.003)
  c.pad(M,[.03,-.02,.012],.32,.15,.03,.03,.008);c.disk('nickel',[.24,-.02,.0],'x',.05,.1,.008,16)
  for(let i=0;i<3;i++)c.at([-.07+i*.05,-.02,.026],[0,0,-.3]).pad('gap',O,.016,.1,.006,.004,.001)
  pivot(c.at([-.3,-.28,0]),.055);c.ticks([-.17,-.25,0],.1)
  // Inner cheek plate, shorter, with a vent.
  const e=r.face([.4,0,0],'x').flip(-1);slab(e,L,[[-.88,-.12],[-.76,-.24],[.16,-.24],[.3,-.1],[.3,.24],[.2,.3],[-.74,.16],[-.88,.06]],{t:.15,c:.05})
  vent(e,[-.44,-.04,0],.42,.17,3,M,.04);pin(e,[[-.76,-.04],[.21,-.12],[.21,.2]],0,.02);e.flip(-1).warning([.03,.02,.002],1)
  // Breech block and breech housing: a blue hood that steps over a dark front plate.
  r.hull(D,'z',[[.16,0,.04,.34,.36,.08],[.46,0,.05,.5,.56,.1]],.018);pivot(r.face([0,.08,.16],'z',-1),.13)
  const n=shell([[.38,.35,-.2,.4,.15,.06],[.64,.46,-.3,.58,.2,.08],[1.26,.46,-.3,.57,.2,.08],[1.76,.4,-.28,.5,.17,.07]])
  n.piece(r,L,.38,1.2,{bevel:.028}).piece(r,A,1.24,1.72,{bevel:.02,grow:-.014});b.on(r,IN,1.3,.55).panel(G,shape(.54,.24,.06),-.04,.018,.018,.016,.007)
  const p=n.on(r,IN,.86,.42);p.panel(A,[[-.25,-.2],[-.25,.1],[-.15,.2],[.25,.2],[.25,-.1],[.15,-.2]],-.05,.024,.02,.02,.009)
  p.code(-.05,.04,.024,.18,'ivory','44');p.warning([.09,-.13,.026],.8,'amber');pin(p,[[.2,.14],[-.2,-.13]],.024,.018)
  vent(n.on(r,IN,1.5,.5),O,.3,.3,4,M,.045);n.rivets(r,IN,.52,[.3,.7],.022)
  // Charging handle in its slot.
  const g=n.on(r,UPIN,.86,.5);g.pad('gap',[0,0,.004],.56,.06,.02,.02,.004);g.pad(M,[.12,0,.05],.12,.11,.12,.028,.008);g.disk('nickel',[.12,0,.14],'z',.042,.11,.008,14)
}

// Side magazine: an open frame that shows its slugs, long darts in bronze sabots.
function magazine(r){
  const m=r.at([-.6,-.2,1.24],[-.1,0,0]),q=m.face(O,'x',-1),P=[[-.44,-.56],[-.5,-.48],[-.42,.38],[-.34,.46],[.38,.46],[.46,.38],[.38,-.48],[.3,-.56]]
  r.hull(D,'x',[[-.56,1.24,-.18,.7,.84,.12],[-.34,1.2,-.18,.62,.76,.12]],.014)
  q.plate('gap','z',fit(P,.94),-.14,-.05,.006);q.border(G,P,-.15,.1,.09,.022)
  if(r.lite)q.pad('bronze',[-.02,-.03,-.03],.4,.8,.05,.02)
  else for(let i=0;i<6;i++){
    const y=-.4+i*.143,b=q.at([-.02+y*.09,y,.01]);b.turn('nickel',O,'x',[[.024,-.36],[.042,-.34],[.042,.13],[.004,.36]],12)
    b.turn('bronze',O,'x',[[.046,-.17],[.061,-.16],[.061,-.06],[.049,-.055],[.049,-.03],[.061,-.025],[.061,.07],[.046,.09]],14)
  }
  // Two leaning bars hold the slugs, over a blue base plate.
  for(const x of [-.2,.16])q.at([x,-.05,.08],[0,0,-.09]).pad(D,O,.055,.96,.045,.014,.008)
  const b=q.at([-.07,-.61,-.02]);b.hull(L,'y',[[-.11,-.03,0,.62,.24,.06],[.0,0,0,.84,.34,.06],[.07,0,0,.82,.32,.06]],.016)
  pin(q,[[-.36,.37],[.4,.37],[-.45,-.43],[.32,-.47]],.1,.022)
  const v=m.at([-.05,.02,.45],[-.1,0,0]);v.pad(A,O,.17,.62,.05,.05,.01);v.slash(-.04,.12,.026,.025,.09,'amber',3);pin(v,[[0,.24],[0,-.24]],.024,.02)
}

// Four capacitor windings between two dark frames, under a blue cowl.
function coils(r){
  r.hull(F,'z',[[1.7,0,0,.46,.78,.12],[3.06,0,0,.46,.78,.12]],.014)
  const wind=r.lite?[[.206,1.98],[.206,2.8]]:Array.from({length:19},(_,i)=>[i%2?.194:.214,1.99+i*.045])
  for(const s of [-1,1]){
    for(const y of [-.225,.225]){
      const q=r.at([s*.285,y,0]);q.turn('bronze',O,'z',[[.13,1.96],...wind,[.13,2.84]],24)
      for(const [z,l,m] of [[2.0,.06,'nickel'],[2.4,.12,D],[2.8,.06,'nickel']])q.disk(m,[0,0,z],'z',.224,l,.01,28)
    }
    // Bus bar between the windings, and cables from the front frame back into the receiver.
    r.hull(M,'z',[[1.9,s*.455,0,.05,.09,.012],[2.94,s*.455,0,.05,.09,.012]],.006);r.pad(D,[s*.44,0,2.4],.14,.15,.2,.03,.008)
    if(!r.lite)r.face([s*.51,0,2.4],'x',s).bolt(0,0,0,.032)
    for(const [y,k,m] of [[-.42,.055,'rubber'],[-.27,.036,'bronze']].slice(0,r.lite?1:2)){
      for(const [z,d] of [[2.92,0],[1.84,.03]]){r.disk(D,[s*.48,y+d,z],'x',k*1.7,.16,.012,16);r.disk('nickel',[s*.565,y+d,z],'x',k*1.3,.04,.006,16)}
      r.hose(m,[[s*.54,y,2.92],[s*.65,y-.02,2.86],[s*.69,y-.1,2.66],[s*.69,y-.14,2.36],[s*.68,y-.06,2.02],[s*.65,y+.02,1.89],[s*.54,y+.03,1.84]],k)
    }
  }
  for(const [z,w,l] of [[1.82,.96,.09],[2.98,.94,.09]])r.hull(D,'z',[[z-l,0,0,w-.03,w*1.1,.2],[z+l,0,0,w-.03,w*1.1,.2]],.022)
  pin(r.at([0,0,3.068]),[[.38,.28],[-.38,.28],[.38,-.28],[-.38,-.28]],0,.034)
  // Cowl above and cradle below. Both taper onto the rails.
  const c=shell([[1.7,.38,.38,.62,.13,.03],[2.0,.49,.32,.69,.2,.03],[2.78,.47,.32,.67,.2,.03],[3.16,.37,.38,.645,.15,.03],[3.4,.31,.42,.63,.11,.03]])
  c.piece(r,L,1.7,3.4,{bevel:.026})
  const d=shell([[1.78,.36,-.76,-.38,.03,.16],[2.06,.46,-.73,-.33,.03,.19],[2.78,.44,-.7,-.33,.03,.19],[3.2,.31,-.61,-.37,.03,.13],[3.5,.25,-.56,-.4,.03,.08]])
  d.piece(r,L,1.78,3.5,{bevel:.024})
  for(const [k,j] of [[UPIN,LOWIN],[UPOUT,LOWOUT]]){
    const p=c.on(r,k,2.36,.5);p.panel(A,shape(.62,.15,.045),-.05,.018,.014,.014,.006);pin(p,[[-.24,0],[.24,0]],.018,.018)
    c.on(r,k,2.92,.5).slash(-.06,0,0,.035,.13,'ivory',3)
    if(r.lite)continue
    const o=d.on(r,j,2.42,.5);o.panel(A,[[-.36,-.1],[-.3,.1],[.36,.1],[.3,-.1]],-.05,.02,.016,.018,.007);o.grille([0,0,.02],.36,.12,2,M,.035)
    d.rivets(r,j,2.02,[.3,.7],.02).rivets(r,j,2.86,[.3,.7],.02)
  }
}

// Half width and height of a rail along its length, and of the heat shield on the upper one.
const RAIL=[[3,.22,.49],[5.6,.195,.43],[7.8,.165,.365],[8.94,.15,.34]]
const COWL=[[3.3,.3,.62],[4.6,.275,.575],[5.8,.25,.53],[7.2,.215,.475]]
const CLAMP=[3.56,4.5,5.65,7,8.55]
function rails(r){
  const width=z=>read(RAIL,z)[1],top=z=>read(RAIL,z)[2]
  for(const k of [-1,1]){
    const q=r.at(O,O,[1,k,1]),run=(mat,s,e=0)=>steel(q,mat,'z',RAIL.filter((_,i)=>!r.lite||i%3===0).map(([z,w,t],i)=>[z+(i?e:-e),0,0,0,0,s(w,t)]),.01)
    // Each rail is a girder: a wide foot along the bore, a recessed web and a cap.
    if(!r.lite)run(D,(w,t)=>sec(w*.6,.17,t-.03,.02,.02),.02);run(F,w=>sec(w,.138,.205,.025,.03));run(k<0?L:A,(w,t)=>sec(w*.94,t-.09,t,.05,.015),.01)
    q.hull('bronze','z',[[3.02,0,.135,.22,.024,.006],[9.2,0,.135,.14,.024,.006]],.004)
    steel(q,G,'z',[[3.02,0,.37,.58,.44,.1],[3.22,0,.36,.52,.4,.1]],.016)
  }
  // The light runs through the open gap in one line, held at the clamps.
  r.hull('glow','z',[[3.04,0,0,.046,.066,.012],[9.96,0,0,.03,.042,.009]],.003)
  if(!r.lite)for(const z of CLAMP)for(const k of [-1,1])r.pad(D,[0,k*.08,z],.05,.1,.05,.01,.003)
  // Heat shields: three slotted cowls, each a step smaller, whose lower edge sweeps up towards the muzzle.
  for(let i=0;i<3;i++){
    const a=CLAMP[i]+.12,b=CLAMP[i+1]+.08,row=(z,g,low)=>{const [,w,t]=read(COWL,z);return [z,w-g,low,t-g,.12-.02*i,.03]}
    const h=shell([row(a-.02,0,.24),row(mix([a],[b],.45)[0],.004,.26),row(b,.02,.33-.01*i)]);h.piece(r,L,a,b,{bevel:.018})
    for(const k of [IN,OUT]){
      const p=flank(h,r,k,a+.44+.05*i,.52);for(let j=0;j<(r.lite?0:5+i);j++)p.at([-.21+j*.1,0,.002],[0,0,-.42]).pad('gap',O,.042,.15-.012*i,.012,.016,.003)
      if(!r.lite)h.rivets(r,k,a+.14,[.5],.02)
    }
    if(r.lite)continue
    const u=h.on(r,UP,a+.5+.04*i,.5);u.border(D,shape(.17,.56,.05),-.02,.014,.028,.004);u.pad('gap',[0,0,0],.13,.52,.012,.04,.003)
  }
  // A keel under the lower rail, ahead of the bipod, answers the shields.
  const y=r.at(O,O,[1,-1,1]),g=shell([[6.98,.2,.29,.47,.07,.03],[7.9,.185,.29,.455,.07,.03],[8.32,.165,.29,.385,.05,.02]]).piece(y,L,6.98,8.32,{bevel:.018})
  for(const k of [IN,OUT])g.on(y,k,7.95,.5).slash(-.04,0,.001,.022,.07,'amber',3)
  // Clamp frames: saddles on the rails, joined by waisted side bars that lean forward. Wider apart towards the muzzle.
  CLAMP.forEach((z,i)=>{
    const lean=.1,up=read(i<4?COWL:RAIL,z+lean),low=read(RAIL,z-lean),slim=1-.05*i
    for(const [k,[,w,t]] of [[1,up],[-1,low]]){
      const rows=r.lite?[[-.13,0],[.13,0]]:[[-.15,-.02],[-.11,.004],[.11,.002],[.15,-.02]]
      steel(r.at([0,0,z+k*lean],O,[1,k,1]),G,'z',rows.map(([e,g])=>[e*slim,0,0,0,0,sec(w+.04+g,.215,t+.04+g,.1,.03)]),.012)
    }
    for(const s of [-1,1]){
      const x0=s*(low[1]+.055),x1=s*(up[1]+.055),y0=-low[2]+.03,y1=up[2]-.13
      const bar=[[y0,x0,z-lean-.02,.07,.25],[-.15,mix([x0],[x1],.3)[0],z-.04,.06,.11],[.15,mix([x0],[x1],.7)[0],z+.04,.06,.11],[y1,x1,z+lean+.02,.07,.25]]
      steel(r,M,'y',(r.lite?[bar[0],bar[3]]:bar).map(([y,x,c,w,l])=>[y,x,c,w,l*(r.lite?.7:1)*slim,.016]),.01)
      if(r.lite)continue
      r.face([x1+s*.035,y1-.07,z+lean+.01],'x',s).bolt(0,0,0,.036);r.face([x0+s*.035,y0+.07,z-lean-.01],'x',s).bolt(0,0,0,.036)
    }
  })
  if(r.lite)return
  // Along the lower rail: a cooling pipe on both sides and a cable loom on the outside, in clips.
  const lane=(s,z,y,out=.045)=>[s*(width(z)*.6+out),y,z]
  for(const s of [-1,1]){
    r.link('nickel',lane(s,3.1,-.255),lane(s,6.94,-.235),.034,.004,12)
    for(const z of [4.02,5.02,6.3])r.disk('bronze',lane(s,z,-.25),'z',.045,.12,.008,14)
    for(const z of [3.9,5.2,6.5])r.pad(D,[s*(width(z)*.6+.03),-.3,z],.13,.19,.06,.02,.006)
  }
  for(const [y,m,k] of [[-.335,'rubber',.022],[-.375,'bronze',.015]])
    r.hose(m,[3.1,3.5,3.9,4.4,5.2,5.9,6.5].map((z,i)=>lane(-1,z,y+(top(3)-top(z))*.9,.03+(i%2)*.012)),k)
  // Bus bars in the webs ahead of the shields, and cooling fins on the bare upper rail.
  for(const s of [-1,1])for(const k of [-1,1])r.hull('bronze','z',[[7.1,s*(width(7.1)*.6+.02),k*.245,.03,.04,.008],[8.6,s*(width(8.6)*.6+.02),k*.235,.03,.036,.008]],.004)
  for(let i=0;i<8;i++){const z=7.42+i*.115;r.at([0,top(z)-.02,z],[-.3,0,0]).pad(D,O,width(z)*2+.03,.15,.036,.045,.008)}
}

// A heavy forked muzzle. Each rail ends in a brake: a blue roof over a steel beam, with raked baffles between them
// and open ports in to a narrow spine. The beams run on ahead as the two tines of the fork.
function muzzle(r){
  const roof=shell([[8.99,.18,.345,.44,.03,.02],[9.13,.262,.375,.585,.13,.03],[9.68,.24,.345,.525,.12,.03],[9.91,.16,.235,.335,.03,.03]])
  for(const k of [-1,1]){
    const q=r.at(O,O,[1,k,1]),row=([z,...s])=>[z,0,0,0,0,sec(...s)]
    steel(q,W,'z',[[8.87,.185,.16,.39,.06,.03],[8.975,.185,.16,.39,.06,.03]].map(row),.008)
    steel(q,D,'z',[[8.92,.15,.18,.41,.03,.02],[9.1,.15,.18,.41,.03,.02],[9.14,.09,.18,.41,.03,.02],[9.82,.08,.18,.35,.03,.02]].map(row),.01)
    steel(q,M,'z',[[8.99,.18,.145,.23,.03,.03],[9.13,.25,.15,.235,.03,.04],[9.7,.23,.15,.25,.03,.04],[9.9,.135,.15,.31,.05,.04],[10.06,.1,.15,.285,.05,.03],[10.2,.055,.155,.215,.02,.02]].map(row),.01)
    roof.piece(q,L,8.99,9.91,{bevel:.018})
    // The baffles lean back, away from the target.
    for(let i=0;i<3;i++){const z=9.3+i*.2,w=.238-.007*i,t=.43-.02*i;q.plate(G,'x',[[z,.21],[z+.08,.21],[z-.03,t],[z-.11,t]],-w,w,.012)}
    q.hull('nickel','z',[[9.22,0,.142,.13,.03,.006],[10.14,0,.147,.075,.024,.006]],.004)
    if(!r.lite)for(const e of [UPIN,UPOUT]){const p=roof.on(q,e,9.4,.5);p.panel(A,shape(.4,.085,.03),-.03,.014,.012,.011,.005);pin(p,[[-.14,0],[.14,0]],.014,.014)}
  }
}

// Telescopic sight on a riser, with a slanted hood over the lens and a range finder beside it.
function scope(r){
  const K=1.24,z0=.24,o=r.at([0,.995,z0],O,[K,K,K])
  r.hull(G,'z',[[.52,0,.58,.24,.1,.03],[.62,0,.61,.3,.18,.05],[1.6,0,.62,.3,.18,.05],[1.68,0,.62,.24,.12,.03]],.014)
  for(const z of [.72,1.42]){
    r.hull(D,'y',[[.67,0,z*K+z0,.33,.42,.06],[.76,0,z*K+z0,.19,.26,.04],[.89,0,z*K+z0,.25,.25,.05]],.012);o.disk(D,[0,0,z],'z',.175,.13,.014,32)
    for(const s of [-1,1]){o.pad(D,[s*.18,0,z],.07,.1,.115,.02,.006);o.at([s*.18,.05,z],[-Math.PI/2,0,0]).bolt(0,0,0,.02)}
  }
  if(!r.lite)for(let i=0;i<4;i++)r.pad(D,[0,.715,.72+i*.1],.25,.06,.05,.015,.006)
  o.turn(F,O,'z',[[.08,0],[.165,.02],[.165,.2],[.13,.3],[.13,1.46],[.205,1.7],[.205,1.84],[.15,1.84]],32)
  o.hoop('rubber',[0,0,-.03],'z',.18,.12,.12,.012,32);o.disk('gap',[0,0,.005],'z',.125,.03,.004,24);o.disk('nickel',[0,0,.27],'z',.15,.03,.006,28)
  o.hull(G,'z',[[.94,0,0,.32,.3,.08],[1.02,0,0,.36,.34,.09],[1.14,0,0,.36,.34,.09],[1.22,0,0,.32,.3,.08]],.012)
  for(const a of [0,Math.PI/2]){const t=o.at([0,0,1.08],[0,0,a]);t.disk(D,[0,.21,0],'y',.085-.01*a,.1,.01,20);t.disk('bronze',[0,.27+.01*a,0],'y',.07-.01*a,.03,.006,20)}
  if(!r.lite)for(const [z,l,q,m] of [[1.35,.035,.142,'bronze'],[.42,.07,.143,D],[1.735,.05,.213,M]])o.disk(m,[0,0,z],'z',q,l,.008,28)
  // Hood, a domed lens set back inside it, and a visor of three slanted plates.
  o.hoop(D,[0,0,2.0],'z',.215,.178,.4,.01,32);if(!r.lite)o.hoop('nickel',[0,0,1.9],'z',.182,.15,.06,.01,32)
  o.turn('glass',O,'z',[[.155,1.83],[.155,1.9],[.13,1.935],[.075,1.96],[.004,1.968]],32)
  for(const [a,b,c] of [[0,.64,.64],[1,.6,.36],[-1,.36,.6]])
    slab(o.at([0,0,1.62],[0,0,a*Math.PI/4]).at([0,.256,0],[-Math.PI/2,0,0]),L,[[-.1,-.04],[-.07,0],[.07,0],[.1,-.04],[.1,-c],[-.1,-b]],{t:.045,c:.014,under:null})
  // Range finder on the inner side.
  const e=r.at([.34,.92,1.62]);e.hull(L,'z',[[-.34,0,0,.13,.16,.04],[-.24,0,0,.18,.22,.05],[.2,0,0,.18,.22,.05],[.24,0,0,.16,.2,.05]],.012);r.pad(D,[.2,.92,1.56],.18,.1,.2,.02,.006)
  e.hoop(D,[0,.03,.27],'z',.068,.048,.1,.006,20);e.disk('glass',[0,.03,.25],'z',.05,.04,.008,18);e.disk('nickel',[0,-.065,.245],'z',.028,.03,.005,12)
  if(!r.lite)r.hose('rubber',[[.34,.92,1.32],[.36,.9,1.16],[.42,.79,1.09],[.43,.64,1.18],[.35,.46,1.34]],.022)
}

// Bipod folded back under the rails: flat upper legs, chrome tubes and rubber feet, held by a latch.
function bipod(r){
  steel(r,D,'z',[[3.3,0,-.6,.3,.14,.04],[3.42,0,-.645,.34,.2,.05],[3.7,0,-.635,.34,.2,.05],[4.0,0,-.55,.26,.12,.04]],.014)
  steel(r,D,'z',[[5.02,0,-.54,.16,.22,.04],[5.12,0,-.56,.21,.25,.04],[5.26,0,-.56,.21,.25,.04]],.012)
  r.disk('nickel',[0,-.63,5.19],'x',.028,.46,.005,12)
  for(const s of [-1,1]){
    steel(r,G,'z',[[3.36,s*.22,-.665,.1,.16,.04],[3.5,s*.22,-.675,.115,.22,.04],[3.72,s*.22,-.675,.115,.2,.04],[3.96,s*.21,-.66,.095,.14,.03],[5.3,s*.165,-.63,.09,.13,.026]],.012)
    pivot(r.face([s*.278,-.675,3.6],'x',s),.082)
    r.link('chrome',[s*.165,-.63,5.24],[s*.14,-.6,6.5],.036);r.disk(D,[s*.164,-.628,5.34],'z',.058,.09,.01,16)
    steel(r,D,'z',[[6.32,s*.142,-.604,.1,.115,.025],[6.52,s*.14,-.6,.1,.125,.025]],.01);r.hull('rubber','z',[[6.5,s*.14,-.606,.125,.15,.04],[6.76,s*.134,-.57,.09,.08,.025]],.012)
  }
}
