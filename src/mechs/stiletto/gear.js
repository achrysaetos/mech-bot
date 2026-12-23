import {O, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {nozzle} from '../../mech/fittings.js'
import {blade} from './blade.js'
import {collar, eye, hatch, jack, loom, louvre, pin, seam} from './detail.js'
import {body} from './smg.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite',E='edge',T='tint',S='straw'
const {PI}=Math

// Left gun: the shared body with a pistol grip and a folded stock. The hand closes around the origin,
// +z is the muzzle and +y is up.
export const MUZZLE=[0,.86,2.86]
export function pistol(f){
  f.at([0,.02,0],[.14,0,0]).pad('rubber',O,.2,.86,.27,.05,.014)
  for(let i=0;i<5;i++)f.at([0,.26-i*.13,.0],[.14,0,0]).pad(D,O,.215,.05,.285,.045,.006)
  f.at([0,-.42,-.06],[.14,0,0]).pad(M,O,.24,.09,.34,.03,.01)
  // Trigger guard, and the trigger in it.
  f.border(F,[[-.16,-.02],[-.16,.44],[-.72,.44],[-.72,.12],[-.56,-.02]],-.05,.05,.05,.01,'x')
  f.at([0,.24,.33],[-.3,0,0]).pad(E,O,.05,.26,.05,.012,.005)
  body(f,1)
  // Folded stock, held above the forearm.
  for(const k of [-1,1])f.link(M,[k*.14,.98,-.8],[k*.14,.94,-1.42],.04)
  f.pad('rubber',[0,.86,-1.48],.4,.52,.12,.06,.016);f.pad(G,[0,.9,-1.4],.34,.4,.08,.05,.012)
}

// Pod on the back that carries a pair of raised and a pair of lowered blades. +y runs along the raised
// blade and -z is aft. Micro missiles sit in a cell block at its root, and the thruster is under it.
export const CELLS={cols:2,rows:4,at:[0,.62,.36],turn:[-.2,.6,0]}
export const NOZZLE={at:[-.3,-.46,-.42],turn:[.95,.42]}
// Hinges of the blades, and the ends of the strut that turns the lowered pair.
export const FIN=[.2,.6,-.3],VANE=[.16,-.42,-.34],STRUT={pod:[.34,.34,-.02],vane:[.42,-.86,-.52]}
export function pod(f,s){
  f.disk(F,O,'x',.36,.62,.03,36);f.disk('bronze',[-.2,0,0],'x',.38,.05,.012,36);f.face([.31,0,0],'x').hub(O,.27,M,8)
  f.hull(D,'y',[[-.78,.02,-.06,.4,.5,.12],[-.2,.02,-.04,.52,.66,.16],[.7,.02,-.02,.5,.62,.14],[1.24,.02,-.04,.34,.4,.1]],.024)
  // Cell block.
  const {cols,rows}=CELLS,c=f.at(CELLS.at,CELLS.turn),pitch=.235,w=cols*pitch+.15,h=rows*pitch+.15
  const P=shape(w,h,.1),b=new Shell('z',[[-.62,fit(P,.8)],[-.44,P],[.1,P]]),e=edges(b)
  b.piece(c,G,-.62,-.18,{bevel:.018}).piece(c,L,-.14,.1,{bevel:.02});c.pad('gap',[0,0,.1],w-.09,h-.09,.03,.07,.005);c.border(E,P,.095,.108,.02,.003)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const q=c.at([(i-(cols-1)/2)*pitch,(j-(rows-1)/2)*pitch,.12])
    q.hoop(M,O,'z',.1,.078,.08,.008,24);q.turn('warhead',[0,0,-.01],'z',[[.06,-.02],[.06,.05],[.045,.1],[.02,.135],[.006,.145]],18);q.disk(W,[0,0,.012],'z',.064,.022,.003,18)
  }
  b.rivets(c,e.out,-.02,[.08,.36,.64,.92],.014).rivets(c,e.in,-.02,[.08,.36,.64,.92],.014);b.on(c,e.out,-.31,.5).grille(O,.2,h-.34,8,M,.045);b.on(c,e.in,-.31,.5).grille(O,.2,h-.34,8,M,.045)
  // Blast door of the cell block, folded up over its top on two arms.
  const lid=c.at([0,h/2+.2,-.14],[-1.02,0,0]);lid.panel(A,shape(w*.94,.6,.08),-.02,.035,.018,.022,.008);lid.warning([.02,.12,.036],1.1);lid.bolt(-.2,-.24,.035,.014);lid.bolt(.2,-.24,.035,.014)
  for(const k of [-1,1])jack(c,[k*w*.46,h/2-.12,-.3],[k*w*.46,h/2+.3,-.22],.026)
  // Lugs and pins of the two hinges.
  const hi=f.at([.08,.5,0],[0,0,-.3]).at([.1,.15,-.44]),lo=f.at([.1,-.35,0],[0,0,.34]).at([.1,-.15,-.42])
  for(const [q,y0,y1] of [[hi,-.4,.34],[lo,-.42,.4]]){
    q.link('nickel',[0,y0-.09,0],[0,y1+.09,0],.055)
    for(const y of [y0,y1]){q.hull(F,'y',[[y-.06,0,.1,.3,.44,.08],[y+.06,0,.1,.3,.44,.08]],.014);q.disk('bronze',[0,y,0],'y',.12,.15,.01,24)}
  }
  const n=f.at(NOZZLE.at,[0,NOZZLE.turn[1],0]).face(O,'z',-1).at(O,[NOZZLE.turn[0],0,0]);n.disk(F,[0,0,-.16],'z',.34,.3,.024,36);collar(n,[0,0,-.16],'z',.34,10,{w:.07,h:.03,d:.2});nozzle(n,.9)
  n.hoop('ember',[0,0,.27],'z',.315,.255,.05,.006,36);n.hoop(T,[0,0,.44],'z',.452,.4,.07,.006,40);n.hoop(S,[0,0,.36],'z',.44,.39,.05,.006,40)
  // Fuel and control lines round the nozzle.
  for(let i=0;i<6;i++){const a=PI*i/3+.3;n.link('nickel',[.3*Math.cos(a),.3*Math.sin(a),-.3],[.36*Math.cos(a),.36*Math.sin(a),.08],.018,.003)}
  n.hose('bronze',Array.from({length:9},(_,i)=>[.36*Math.cos(i*.76),.36*Math.sin(i*.76),-.06]),.02)
  f.ram([-.16,-.1,-.36],[-.14,1.0,-.42],.05);loom(f,[[-.2,.1,-.3],[-.32,-.1,-.44],[-.28,-.4,-.52],[-.16,-.66,-.45]],{n:3,r:.024,across:[.6,0,.6]})
  // Outer cheek with a service cover, and a rung to stand on.
  const q=f.face([.3,.62,.06],'x').at(O,[0,.12,0]);slab(q,L,[[-.24,-.3],[-.26,.3],[-.1,.52],[.2,.52],[.24,.2],[.2,-.3]],{t:.1,c:.04});hatch(q.at([0,-.03,.004]),.3,.36,A);eye(q.at([.04,.38,0]),.045)
}
// Raised blades: a long one and, behind it, a shorter feather. They spread in a dash, turn flat into
// the wind to brake, and steer with the lowered pair.
export function fin(f,s){
  const hi=f.at([.08,.5,0],[0,0,-.3]),up=hi.at([.1,.15,-.32],[0,PI/2,0]).at(O,[-.05,0,0])
  hi.at([.1,.15,-.44]).disk(M,[0,-.03,0],'y',.135,.5,.014,28)
  const out=[[-.3,-.5],[-.42,.3],[-.2,1.1],[.5,2.1],[1.34,2.9],[.98,1.5],[.62,.4],[.3,-.5]]
  const flat=blade(up,[L,L,A],out,[[-.02,0],[.55,1.6]],{t:.17,cuts:[[[-.45,1.385],[1.15,.815]],[[.0,2.34],[1.2,1.908]]]})
  dressing(flat,s,false)
  // The inner face, which shows from the other side of the body.
  dressing(flat.at([0,0,-.17],[0,PI,0]).flip(-1),-s,true)
  const g=blade(hi.at([-.04,-.05,-.74],[0,PI/2,0]),[G,T],[[-.24,-.4],[-.3,.3],[.0,.94],[1.0,1.94],[.74,.84],[.26,-.4]],[[-.02,0],[.4,.95]],{t:.12,rim:.03,cuts:[[[-.3,1.186],[1.0,.614]]]})
  for(const q of [g,g.at([0,0,-.12],[0,PI,0]).flip(-1)]){seam(q,[-.1,.12],[.2,.0],{bolts:4});pin(q,[[-.02,-.14],[.06,.46],[.22,.4]],0,.013)}
  // Static wicks along the trailing edge.
  if(!f.lite)for(const [x,y] of [[.86,1.1],[.94,1.36],[1.06,1.78]])up.link(D,[x,y,0],[x+.17,y+.03,0],.008,.002)
}
function dressing(q,s,inside){
  q.panel(A,[[-.16,-.14],[-.2,.34],[-.06,.88],[.18,1.08],[.36,.98],[.26,.5],[.16,-.14]],-.05,.028,.018,.022,.008);louvre(q.at([.03,.34,.03]),.24,.66,8,{depth:.06,ajar:.6})
  pin(q,[[.1,.94],[-.02,-.08],[-.14,.36],[.24,.62]],.028,.013);seam(q,[-.24,.06],[-.2,-.3],{bolts:2,side:-1});seam(q,[.62,1.56],[.86,2.1],{bolts:4});pin(q,[[.42,1.22],[.62,1.16],[.52,1.96],[.8,1.86]],0,.013)
  const n=q.at([.52,1.5,0],[0,0,inside?.5:-.5].map((v,i)=>i===2?-.5:v))
  if(s>0)n.code(0,0,0,.36,'ivory','05');else n.flip(-1).slash(0,0,0,.05,.18,W,3)
}
// Lowered blades. In a dash they swing in beside the jet, where they turn like rudders in its exhaust.
// The part next to the jet is bare steel that the heat has coloured.
export function vane(f,s){
  const down=f.at([.1,-.35,0],[0,0,.34]),lo=down.at([.1,-.15,-.3],[0,PI/2,0]).at(O,[-.06,0,0])
  down.at([.1,-.15,-.42]).disk(M,[0,-.01,0],'y',.135,.56,.014,28)
  const low=blade(lo,[L,T,S],[[-.26,.5],[-.4,-.2],[-.24,-1.1],[.3,-2.3],[1.02,-3.3],[.76,-1.8],[.52,-.5],[.3,.5]],[[.0,.1],[.46,-1.8]],{t:.17,rim:.04,cuts:[[[1.12,-1.257],[-.48,-1.643]],[[1.4,-2.226],[-.2,-2.614]]]})
  for(const q of [low,low.at([0,0,-.17],[0,PI,0]).flip(-1)]){
    q.panel(A,[[-.15,.14],[-.2,-.3],[-.1,-.94],[.1,-1.16],[.24,-1.1],[.24,-.5],[.16,.14]],-.05,.028,.018,.022,.008);louvre(q.at([.03,-.34,.03]),.22,.6,7,{depth:.06,ajar:.6});pin(q,[[0,.04],[.08,-1.0],[-.13,-.4],[.18,-.78]],.028,.013)
    // Ribs on the hot plate, and the bolts that hold it.
    for(let i=0;i<3;i++)q.at([.26+i*.06,-1.66-i*.2,0],[0,0,.24]).pad(T,O,.34-.06*i,.035,.03,.01,.006)
    pin(q,[[.2,-1.64],[.52,-1.54],[.44,-2.24],[.62,-2.2]],0,.013)
  }
  const g=blade(down.at([-.05,-.25,-.78],[0,PI/2,0]),[A,T],[[-.2,.36],[-.28,-.3],[.02,-1.1],[.8,-2.3],[.62,-1.0],[.24,.36]],[[-.02,0],[.34,-1.1]],{t:.12,rim:.03,cuts:[[[1.1,-.986],[-.5,-1.514]]]})
  for(const q of [g,g.at([0,0,-.12],[0,PI,0]).flip(-1)]){seam(q,[-.1,-.3],[.24,-.2],{bolts:4,side:-1});pin(q,[[.02,.1],[.1,-.7],[.3,-.8]],0,.013)}
  // Crank that the strut turns the blade by.
  const h=f.at(STRUT.vane);h.pad(F,[-.06,0,0],.18,.2,.24,.04,.012);h.disk('nickel',O,'z',.045,.3,.008,16)
}
// Hinged cover of a radiator on the back. It swings out like an air brake.
export const VENT={at:[.52,.62,-1.3],turn:[.12,PI-.3,0],hinge:-.36}
export function vent(f,s){
  const p=f.at(VENT.at,VENT.turn)
  slab(p,L,[[-.33,-.62],[-.35,.44],[-.12,.66],[.28,.62],[.33,.2],[.2,-.62]],{t:.07,c:.035,under:null})
  louvre(p.at([-.01,.06,.012]),.46,.82,9,{depth:.075,ajar:.75,mat:A});pin(p,[[-.27,-.5],[.12,-.5],[-.1,.57],[.22,.53]],0,.015);p.warning([.02,-.5,0],.9)
  for(const y of [-.44,.32]){p.disk(M,[VENT.hinge,y,-.04],'y',.05,.24,.01,18);p.pad(D,[VENT.hinge+.09,y,.01],.16,.18,.03,.03,.006);p.bolt(VENT.hinge+.12,y,.025,.014)}
}
// Hip knife. It hangs like a coat-tail and trims the slide.
export const SKEG=[1.3,6.2,-.4]
export function skeg(f,s){
  const d=f.at([1.36,6.16,-.38],[0,PI/2,0]).at(O,[.16,-.1,0])
  const p=blade(d,[L,A],[[-.46,.1],[-.24,.42],[.3,.4],[.56,.02],[.92,-1.0],[1.24,-1.95],[.5,-1.06],[-.1,-.6]],[[-.08,.1],[.72,-1.0]],{t:.16,rim:.036,cuts:[[[1.5,-.62],[.1,-1.37]]]})
  p.hub([.02,.06,0],.17,M,6);p.flip(s).slash(.36*s,-.5,0,.035,.13,W,3);seam(p,[.18,-.22],[.52,-.06],{bolts:4});pin(p,[[.44,-.78],[.62,-.66],[.66,-1.16],[.78,-1.06]],0,.013)
}
// Lift jet on the calf. The ankle is the origin and the knee is up.
export const LIFT={at:[0,1.95,-.6],turn:[.02,PI,0],jet:[0,-.42,.2],tilt:.7}
export function burner(f){
  const c=f.at(LIFT.at,LIFT.turn);c.hull(F,'y',[[-.72,0,-.02,.34,.36,.1],[-.2,0,.06,.5,.52,.13],[.44,0,.04,.46,.46,.12],[.8,0,-.06,.28,.28,.08]],.018);louvre(c.at([0,.24,.285]),.34,.5,6,{depth:.06,ajar:.6})
  const n=c.at(LIFT.jet).at(O,[LIFT.tilt,0,0]);n.hoop(S,O,'z',.17,.12,.18,.012,28);n.hoop(T,[0,0,.1],'z',.185,.125,.05,.006,28);n.disk('gap',[0,0,-.01],'z',.13,.08,.006,24);n.hoop('ember',[0,0,.035],'z',.1,.075,.02,.003,24)
  for(const k of [-1,1]){c.link('nickel',[k*.2,-.5,.16],[k*.16,-.1,.34],.02,.003);c.face([k*.25,.1,.05],'x',k).bolt(0,0,0,.02)}
  loom(c,[[.1,.7,.1],[.14,.9,.2],[.06,1.05,.3],[0,1.2,.42]],{n:2,r:.022})
}
// What carries the coupling on the right forearm, in the frame of the coupling: a flat seat at x = .16
// on two saddles, and the bracket of the elbow socket.
export function cradle(f,{feed}){
  f.hull(F,'x',[[.16,-.0,0,1,.8,.1],[.3,0,0,.96,.74,.12],[.62,0,0,.6,.36,.1]].map(([x,y,z,d,h,c])=>[x,z,y,d,h,c]),.018)
  f.pad(E,[.178,0,0],.98,.78,.03,.09,.008,'x');for(const y of [-.3,.3])for(const z of [-.4,.4])f.face([.15,y,z],'x',-1).bolt(0,0,0,.026)
  for(const z of [-.3,.3])f.pad(M,[.36,0,z],.14,.86,.12,.05,.012,'x')
  const [x,y,z]=feed
  f.hull(G,'x',[[x+.14,z,y,.36,.36,.08],[x+.3,z+.04,y-.04,.46,.44,.1]],.018);f.link(F,[x+.2,y-.1,z+.1],[.4,.1,-.4],.07)
}
