// Shoulders, arms and legs, in Scorch's own proportions, in metres. Everything is written for the
// left side. Forearms run down -y from the elbow, thighs and shins up +y from the joint below.
import {O, mix, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, oct, edges} from '../../mech/plating.js'
import {pin, gauntlet} from '../../mech/fittings.js'
import {hazard, port, feedline} from './trim.js'

const PI=Math.PI,Y='light',A='armor',M='mid',F='frame',D='dark',G='graphite'

// The shoulder joint is the origin and +x points outwards. A capped yoke with lames that step down
// and out, like the skirts of a kiln.
export function pauldron(f,s){
  f.disk(F,[-.1,0,0],'x',.56,1.0,.03,36)
  f.disk('bronze',[-.56,0,0],'x',.47,.1,.014,36)
  f.hull(D,'z',[[-1.05,.2,.06,1.0,.8,.2],[-.75,.24,.08,1.5,1.15,.3],[.75,.24,.08,1.5,1.1,.3],[1.1,.2,.04,1.0,.7,.2]],.03)
  // Flat on top, then one long fall to the outer edge. Short ends keep it a slab and not a dome.
  const P=(k,h)=>[[-.72*k,.14],[-.78*k,.78*h],[-.62*k,.96*h],[.2*k,.98*h],[1.15*k,.5*h],[1.15*k,.14]]
  const cap=new Shell('z',[[-1.5,P(.9,.86)],[-1.3,P(1,1)],[.72,P(1,1)],[1.2,P(.98,.94)],[1.62,P(.84,.72)]])
  cap.piece(f,Y,-1.5,-.96,{bevel:.02}).piece(f,Y,-.91,.66,{bevel:.035}).piece(f,Y,.71,1.62,{bevel:.022})
  const e=edges(cap),slope=cap.on(f,e.upout,-.12,.5)
  slope.slash(-.2,.02,0,.1,.4,'soot',3)
  pin(slope,[[-.64,.3],[.64,.3],[-.64,-.3],[.64,-.3]],0,.034)
  const top=cap.on(f,e.up,-.14,.5)
  top.panel(M,shape(.6,.9,.12),-.06,.04,.026,.03,.01)
  if(s>0)top.grille([0,0,.04],.42,.64,5,F,.06)
  else port(top.at([0,-.06,.03]),.17)
  const nose=cap.on(f,e.upout,1.18,.5)
  nose.panel(A,[[-.24,-.2],[-.28,.12],[-.16,.24],[.22,.24],[.22,-.1],[.14,-.2]],-.05,.03,.02,.022,.008)
  nose.pad('signal',[-.02,.02,.034],.24,.05,.02,.014,.004)
  cap.rivets(f,e.upout,-1.12,[.2,.8],.028).rivets(f,e.up,-1.12,[.2,.8],.028).rivets(f,e.up,.96,[.2,.8],.026)
  // Lames, each hung outside the one above.
  const rows=[[1.16,-.04,1.38,.26,A],[1.3,-.52,1.26,.22,Y],[1.42,-1.02,1.06,.2,A]]
  rows.forEach(([x,y,w,t,mat],i)=>{
    const q=f.at([x,y,.04],[0,PI/2,0]).at(O,[.2+.05*i,0,0])
    const h=i===1?.34:.26
    slab(q,mat,[[-w,h],[w,h],[w+.06,-.04],[w-.22,-h-.06],[-w+.22,-h-.06],[-w-.06,-.04]],{t,c:.075})
    if(i===0)hazard(q.at([0,-.05,0]),w*1.4,.22)
    if(i===1)(s<0?q.flip(-1):q).code(0,-.02,0,.38,'soot','16')
    if(i===2)q.pad(M,[0,-.03,.0],1.1,.12,.06,.03,.01)
    pin(q,[[-w+.16,-.02],[w-.16,-.02]],0,.034)
    if(i<2)for(const z of [-.55,.55])q.at([z,-.36,-.14]).pad(M,O,.16,.26,.09,.03,.01)
  })
  // Shorter lames close the front and the back over the arm.
  for(const z of [1,-1])for(let i=0;i<2;i++){
    const q=f.at([.46+.07*i,-.1-.38*i,z*(1.34-.1*i)],[0,z>0?.18:PI-.18,0]).at(O,[.16,0,0])
    slab(q,i?G:A,[[-.7,.24],[.7,.24],[.68,-.1],[.48,-.26],[-.48,-.26],[-.68,-.1]],{t:.18,c:.06})
    pin(q,[[-.44,0],[.44,0]],0,.026)
  }
  f.face([.2,.36,1.5],'z').hub([0,0,.02],.2,M,6)
  f.face([.1,.5,-1.5],'z',-1).grille(O,.8,.36,3,M,.07)
}

// Model coordinates. Kestrel's rams and rings are inside. The plate rides on the outer side.
export function upperarm(f,s){
  const side=s>0?'L':'R',p=[f.joint('shoulder.'+side),f.joint('elbow.'+side)]
  const q=t=>mix(p[0],p[1],t)
  const [x,y,z]=q(.66)
  const guard=f.at([x+.44,y,z],[0,PI/2,0]).at(O,[-.18,0,0])
  slab(guard,A,[[-.34,.44],[.34,.44],[.42,.1],[.32,-.42],[-.32,-.42],[-.42,.1]],{t:.18,c:.06})
  guard.grille([0,.06,0],.4,.34,4,M,.05)
  pin(guard,[[-.24,-.3],[.24,-.3]],0,.024)
  if(s>0)return
  // Fuel comes down the feeding arm in two lines, from the shoulder to the elbow.
  for(const [i,r,mat] of [[0,.105,'rubber'],[1,.07,'bronze']]){
    const back=-.52-.05*i,out=-.12+.27*i
    const pts=[[.02,out-.1,.1],[.3,out,back],[.66,out+.02,back-.06],[1.0,out+.05,-.34]].map(([t,dx,dz])=>q(t).map((n,k)=>n+[dx,0,dz][k]))
    feedline(f,pts,r,{mat})
  }
}

// Left forearm: a slab-sided gauntlet that carries the grenade launcher on its outer side.
export function forearm(f,s,L){
  f.hull(F,'y',[[-L+.1,0,0,.6,.64,.16],[-L+.4,0,0,.82,.9,.22],[-.3,0,0,.92,1.0,.26],[.12,0,0,.7,.8,.2]],.03)
  f.disk(F,[0,0,0],'x',.44,1.1,.03,32)
  for(const k of [-1,1])f.face([k*.56,0,0],'x',k).hub(O,.36,M,6)
  const h=new Shell('y',[[-L+.06,oct(.56,.6,-.54,.16)],[-L+.34,oct(.7,.76,-.68,.2)],[-.72,oct(.64,.72,-.64,.2)],[-.3,oct(.5,.52,-.5,.18)]])
  h.piece(f,Y,-L+.06,-L+.32,{bevel:.026,grow:.015}).piece(f,A,-L+.37,-.76,{bevel:.04}).piece(f,G,-.71,-.3,{bevel:.03})
  const e=edges(h),m=-L/2-.2
  const top=h.on(f,e.up,m,.5)
  top.panel(M,[[-.26,-.36],[-.26,.24],[-.16,.36],[.26,.36],[.26,-.24],[.16,-.36]],-.05,.035,.022,.026,.009)
  top.grille([0,.06,.035],.32,.36,5,F,.05)
  top.pad('signal',[0,-.24,.04],.24,.04,.03,.013,.004)
  hazard(h.on(f,e.up,-L+.19,.5,.02),.62,.15)
  for(const k of [e.upin,e.upout])h.rivets(f,k,-.9,[.5],.028).rivets(f,k,-L+.5,[.5],.028)
  const inn=h.on(f,e.in,m,.5)
  inn.panel(M,shape(.62,.62,.12),-.05,.035,.022,.026,.009)
  inn.code(0,0,.036,.36,'ivory','16')
  h.on(f,e.down,m,.5).grille(O,.6,.72,6,F,.07)
  const spur=f.at([0,-.12,-.72],[.24,PI,0])
  slab(spur,Y,mirrorX([[.16,.66],[.36,.3],[.34,-.4],[.2,-.6]]),{t:.24,c:.08})
  spur.slash(-.1,-.02,0,.05,.22,'soot',3)
  pin(spur,[[-.18,-.38],[.18,-.38]],0,.026)
  for(const x of [-.3,.3]){
    f.ram([x,-L+.12,.44],[x*.9,-L-.34,.34],.055)
    f.hose('rubber',[[x,-.5,-.56],[x*1.4,-.2,-.66],[x*1.3,.24,-.52],[x,.3,-.16]],.05)
  }
  f.disk(D,[0,-L+.02,0],'y',.36,.4,.03,28)
  for(const y of [.08,-.06])f.disk('bronze',[0,-L+y-.06,0],'y',.39,.05,.012,28)
}

// The shared fist, with an armour plate over the back of the hand.
export function hand(f){
  gauntlet(f,1.24)
  const q=f.at(O,O,[1.24,1.24,1.24])
  slab(q.at([.468,-.38,0],[0,PI/2,0]),A,mirrorX([[.24,.265],[.38,.1],[.36,-.24]]),{t:.15,c:.045})
  q.face([.468,-.38,0],'x').hub(O,.14,F,5)
}

// The knee is the origin and the hip is at +y. The mechanics of the leg are Scorch's own, because
// Kestrel's rams would run inside these shells.
export function thigh(f,s,L){
  f.disk(F,[0,L-.08,0],'x',.64,1.02,.034,40)
  for(const x of [-.36,.36])f.disk('bronze',[x,L-.08,0],'x',.665,.09,.016,40)
  f.hull(D,'y',[[.12,0,0,.74,.74,.18],[.7,0,0,.9,1.0,.22],[L-.1,0,0,.9,1.0,.22]],.025)
  f.disk('nickel',[0,.58,0],'y',.53,.07,.011,28)
  const t=new Shell('y',[[.62,oct(.54,.6,-.5,.18)],[.92,oct(.7,.82,-.62,.22)],[1.72,oct(.76,.84,-.66,.24)],[L-.02,oct(.62,.62,-.5,.2)]])
  t.piece(f,A,.62,1.56,{bevel:.035}).piece(f,G,1.61,L-.02,{bevel:.03})
  const e=edges(t)
  const front=t.on(f,e.up,1.16,.5)
  slab(front.at([0,0,.1]),A,mirrorX([[.24,.38],[.4,.18],[.34,-.32],[.2,-.42]]),{t:.2,c:.07})
  front.at([0,0,.1]).panel(M,mirrorX([[.13,.2],[.22,.08],[.18,-.12]]),-.04,.026,.018,.02,.007)
  front.at([0,-.26,.1]).pad('signal',O,.24,.04,.024,.012,.004)
  pin(front.at([0,0,.1]),[[-.22,.22],[.22,.22]],0,.022)
  for(const k of [e.upout,e.upin])t.rivets(f,k,1.42,[.5],.028).rivets(f,k,.86,[.5],.026)
  t.band(f,Y,.68,.78,.014,.005)
  // Two tassets ride on the thigh, so that they swing with it: one over the groin, one outside.
  const lap=f.at([.02,1.94,.92],[-.12,0,0])
  slab(lap,G,[[-.36,.24],[.4,.24],[.46,.04],[.36,-.3],[.1,-.42],[-.26,-.34]],{t:.2,c:.07})
  lap.panel(M,[[-.18,.12],[.22,.12],[.27,.02],[.2,-.18],[.07,-.24],[-.12,-.19]],-.04,.028,.018,.02,.007)
  pin(lap,[[-.05,.03],[.12,-.12]],.028,.022)
  const side=f.at([.97,1.2,.04],[0,PI/2,0])
  slab(side,A,[[-.54,.36],[.54,.36],[.62,.18],[.56,-.24],[.34,-.46],[-.34,-.46],[-.56,-.24],[-.62,.18]],{t:.17,c:.07})
  hazard(side.at([0,-.14,0]),.8,.2)
  side.grille([0,.17,0],.5,.18,2,M,.05)
  pin(side,[[-.44,.2],[.44,.2],[-.28,-.36],[.28,-.36]],0,.03)
  for(const z of [-.32,.32])f.pad(M,[.76,1.24,z+.04],.2,.4,.18,.04,.014)
  // Behind: a vent between two hoses, and two rams that stand clear of the plate.
  t.on(f,e.down,1.24,.5).grille(O,.36,.56,5,F,.07)
  for(const k of [-1,1]){
    const q=f.flip(k)
    q.ram([.4,.24,-.5],[.5,1.5,-.86],.085)
    q.disk(F,[.5,1.52,-.8],'x',.15,.24,.014,24)
    q.face([.62,1.52,-.8],'x').bolt(0,0,0,.042)
    q.disk(F,[.4,.24,-.42],'x',.14,.24,.014,24)
    q.hose('rubber',[[.25,1.86,-.5],[.28,1.68,-.8],[.28,1.1,-.84],[.24,.6,-.74],[.2,.36,-.28]],.054)
  }
}

export function knee(f){
  f.disk(D,O,'x',.5,1.24,.028,36)
  for(const x of [-.44,.44])f.disk('bronze',[x,0,0],'x',.53,.17,.02,36)
  f.hull(D,'y',[[-.58,0,.1,.8,.6,.16],[-.2,0,.22,1.04,.9,.2],[.4,0,.14,.94,.8,.2]],.024)
  for(const k of [-1,1]){
    const q=f.flip(k)
    q.panel(A,[[-.5,-.24],[-.4,.3],[-.02,.46],[.38,.34],[.54,.05],[.4,-.32],[0,-.48],[-.36,-.42]],.58,.74,.036,.05,.014,'x')
    q.face([.74,0,.02],'x').hub(O,.25,M,6)
  }
  // A stepped cop: cap, shield and lip.
  const cop=f.at([0,.02,.94],[-.06,0,0])
  slab(cop,Y,mirrorX([[.32,.44],[.5,.2],[.46,-.24],[.26,-.46]]),{t:.42,c:.12})
  hazard(cop.at([0,-.05,0]),.56,.17)
  pin(cop,[[0,.2],[-.24,-.27],[.24,-.27]],0,.026)
  slab(f.at([0,.5,.74],[-.5,0,0]),A,mirrorX([[.24,.2],[.42,-.02],[.4,-.2]]),{t:.24,c:.07})
}

// Flared gaiters: narrow under the knee, wide over the boot, with cooling fins down the calf.
export function shin(f,s,L){
  f.disk(D,[0,.13,0],'x',.42,1.12,.028,36)
  f.hull(F,'y',[[.16,0,0,.8,.8,.2],[1.4,0,.02,1.0,1.1,.24],[L-.5,0,.04,.86,.94,.22],[L-.16,0,.06,.6,.66,.16]],.024)
  const b=new Shell('y',[[.1,oct(.86,1.0,-.86,.26)],[.42,oct(.9,1.04,-.92,.28)],[1.2,oct(.72,.86,-.84,.24)],[2.0,oct(.72,.8,-.76,.24)],[L-.42,oct(.6,.66,-.56,.2)]])
  b.piece(f,Y,.1,.38,{bevel:.03,grow:.015}).piece(f,A,.43,1.36,{bevel:.045}).piece(f,G,1.41,L-.42,{bevel:.035})
  const e=edges(b)
  // Front plate, from the ankle to under the knee.
  const shield=b.on(f,e.up,1.18,.5)
  slab(shield.at([0,.12,.16]),A,mirrorX([[.3,.94],[.42,.72],[.36,-.1],[.5,-.62],[.34,-.76]]),{t:.32,c:.1})
  const face=shield.at([0,.12,.16])
  face.panel(M,mirrorX([[.18,.62],[.26,.48],[.22,.04],[.14,-.06]]),-.05,.034,.022,.026,.009)
  face.slash(-.1,.32,.034,.055,.2,'ivory',3)
  face.grille([0,-.36,0],.42,.3,3,M,.05)
  pin(face,[[0,.76],[-.32,-.56],[.32,-.56]],0,.028)
  hazard(b.on(f,e.up,.24,.5,.02),.96,.17)
  for(const k of [e.upout,e.upin]){
    const q=b.on(f,k,.8,.5)
    q.panel(M,[[-.13,-.26],[-.13,.2],[.13,.26],[.13,-.2]],-.045,.03,.018,.022,.008)
    b.rivets(f,k,.25,[.5],.034).rivets(f,k,1.24,[.5],.03).rivets(f,k,1.62,[.5],.028)
  }
  // Fins stand off the calf in a frame.
  const o=b.on(f,e.out,1.0,.5)
  o.pad(D,[0,.02,.0],.86,.9,.1,.1,.02)
  for(let i=0;i<7;i++)o.pad(i%2?F:M,[-.33+i*.11,.02,.09],.05,.76,.16,.014,.008)
  for(const y of [-.34,.38])o.pad(M,[0,y,.1],.88,.07,.12,.02,.01)
  b.on(f,e.in,1.0,.5).grille(O,.7,.6,5,M,.07)
  b.on(f,e.out,1.86,.5).hub(O,.2,M,6)
  // Vent behind, between two rams on lugs.
  const v=b.on(f,e.down,1.2,.5)
  v.pad(F,[0,.05,0],.8,1.1,.18,.14,.03)
  v.grille([0,.2,.09],.6,.56,5,M,.08)
  v.pad('signal',[0,-.28,.095],.3,.05,.03,.014,.004)
  for(const k of [-1,1]){
    const q=f.flip(k)
    q.hose('rubber',[[.2,L-.26,-.14],[.24,L-.34,-.56],[.27,2.0,-.88],[.25,1.6,-.82]],.062)
    q.ram([.54,.56,-1.0],[.52,1.6,-.98],.075)
    for(const y of [.56,1.6])q.disk(M,[.53,y,-.9],'x',.13,.2,.012,24)
  }
}

// Drawn on the floor under the ankle, toes to +z.
export function foot(f){
  const P=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+.03],[-w+.05,y0],[w-.05,y0],[w,y0+.03],[w,y1-c],[w-c,y1]]
  f.disk(D,[0,.82,0],'x',.44,1.16,.035,36)
  f.disk('bronze',[0,.84,0],'x',.32,1.3,.022,32)
  const sole=new Shell('z',[[-1.22,P(.58,0,.22,.06)],[-.9,P(.78,0,.24,.06)],[.6,P(.76,0,.24,.06)],[1.5,P(.92,0,.24,.06)],[2.16,P(.8,.02,.2,.06)]])
  sole.stack(f,'rubber',[-.3,.6,1.38],{gap:.08,bevel:.02})
  const body=new Shell('z',[[-1.16,P(.54,.2,.62,.16)],[-.8,P(.76,.2,.92,.2)],[-.1,P(.76,.2,.94,.22)],[.7,P(.74,.2,.86,.24)],[1.24,P(.8,.2,.66,.2)]])
  body.piece(f,F,-1.16,-.3,{bevel:.03}).piece(f,G,-.25,1.24,{bevel:.03})
  // A blunt steel toe cap in one piece, with a raised guard.
  const toe=new Shell('z',[[1.02,P(.88,.21,.78,.26)],[1.56,P(.94,.21,.7,.26)],[2.12,P(.86,.21,.46,.16)],[2.3,P(.72,.21,.38,.09)]])
  toe.piece(f,M,1.02,1.2,{bevel:.022}).piece(f,Y,1.25,2.3,{bevel:.022})
  const e=edges(toe),cap=toe.on(f,e.up,1.74,.5)
  hazard(cap,1.06,.2)
  toe.rivets(f,e.up,1.4,[.08,.5,.92],.028)
  toe.rivets(f,e.upout,1.5,[.5],.028).rivets(f,e.upin,1.5,[.5],.028)
  for(const x of [-.4,0,.4])f.pad('rubber',[x,.3,2.31],.22,.12,.05,.03,.01)
  for(const k of [-1,1]){
    const q=f.flip(k)
    q.panel(A,[[-.86,.34],[-.7,.8],[-.3,.92],[.45,.8],[.94,.58],[.94,.34]],.7,.84,.03,.045,.013,'x')
    q.face([.84,.6,-.2],'x').hub(O,.2,M,6)
    q.face([.84,.55,.44],'x').grille(O,.36,.2,3,M,.05)
    q.ram([.44,.58,-.9],[.4,1.22,-.62],.08)
    q.hose('nickel',[[.36,.6,.36],[.4,.92,.55],[.34,.98,.8],[.28,.84,1.0]],.04)
    for(let i=0;i<3;i++)q.pad('rubber',[.79,.12,-.6+i*.6],.1,.15,.38,.04,.01)
  }
  const ins=f.at([0,.96,.76],[-.92,0,0])
  slab(ins,A,mirrorX([[.44,.34],[.58,.05],[.46,-.42]]),{t:.3,c:.09})
  ins.grille([0,.04,0],.5,.26,3,M,.05)
  f.face([0,.4,-1.18],'z',-1).grille(O,.74,.26,3,D,.06)
}
