import {O} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin, ridge} from '../../mech/fittings.js'
import {boss, clevis, rungs, eye} from './trim.js'

// The bone runs up +y from the lower joint. l is its length.
// Where the rams of the leg are pinned, in the frames of the thigh, the shin and the foot.
export const PINS={ham:[0,1.98,-.75],calf:l=>[0,l-.76,-.77],tendon:[0,.76,-1.04],heel:[0,.68,-1.12]}
export function thigh(f,s,l){
  f.hull('dark','y',[[.3,0,.02,.72,.7,.18],[.62,0,.04,.98,1,.24],[l-.3,0,.06,.98,1,.24],[l+.1,0,.04,.8,.8,.2]],.026)
  f.disk('dark',[0,.5,.02],'y',.55,.3,.02,32);f.disk('nickel',[0,.6,.02],'y',.6,.07,.012,36);f.disk('bronze',[0,.42,.02],'y',.57,.05,.01,32)
  clevis(f,PINS.ham)
  for(const k of [-1,1])f.hose('rubber',[[k*.36,1.76,-.56],[k*.46,1.2,-.86],[k*.42,.62,-.74],[k*.34,.1,-.5]],.055)
  const plate=new Shell('y',[[.72,ridge(.58,-.46,.7,.2)],[1.02,ridge(.72,-.6,.9,.24)],[l-.7,ridge(.78,-.64,.9,.24)],[l-.16,ridge(.62,-.5,.62,.2)]])
  plate.piece(f,'light',.72,1.66,{bevel:.04}).piece(f,'graphite',1.71,l-.16,{bevel:.03}).band(f,'white',.8,.86,.012,.005)
  const e=edges(plate)
  for(const k of [e.upout,e.upin]){
    const q=plate.on(f,k,1.28,.5)
    q.panel('armor',[[-.26,-.26],[-.3,.14],[-.18,.28],[.28,.28],[.28,-.14],[.16,-.26]],-.045,.034,.022,.026,.009);pin(q,[[-.2,.16],[.18,-.16]],.034,.02)
    if(k===e.upout){q.grille([.0,.06,.034],.3,.2,3,'mid',.045);q.slash(-.07,-.13,.034,.03,.07,'ivory',3)}else q.slash(-.08,0,.034,.045,.2,'ivory',3)
    plate.rivets(f,k,1.58,[.2,.8],.023).rivets(f,k,1.86,[.2,.8],.023)
    plate.on(f,k,l-.46,.5).pad('mid',O,.34,.2,.05,.05,.01)
  }
  const side=plate.on(f,e.out,1.26,.5);side.panel('armor',[[-.4,-.28],[-.44,.18],[-.3,.3],[.4,.3],[.44,-.14],[.3,-.28]],-.06,.04,.026,.032,.011);side.grille([0,0,.04],.5,.32,4,'mid',.06);pin(side,[[-.34,-.2],[.34,.22]],.04,.022)
  f.face([.76,l-.42,.05],'x').hub(O,.38,'mid',8);plate.on(f,e.down,1.3,.5).grille(O,.6,.6,5,'frame',.07);plate.on(f,e.in,1.3,.5).grille(O,.5,.44,4,'mid',.06)
}
export function knee(f){
  f.disk('dark',O,'x',.55,1.16,.03,40)
  f.hull('dark','y',[[-.6,0,.1,.76,.6,.16],[-.2,0,.2,1,.86,.2],[.4,0,.12,.92,.76,.2]],.024)
  for(const k of [-1,1]){
    const q=f.flip(k)
    q.disk('bronze',[.5,0,0],'x',.57,.13,.02,40)
    q.hull('frame','y',[[-.56,.45,.1,.3,.92,.13],[-.05,.5,-.02,.36,1.2,.15],[.46,.46,-.1,.28,.9,.1]],.02)
    q.panel('light',[[-.54,-.22],[-.42,.34],[0,.5],[.4,.38],[.6,.06],[.44,-.34],[0,-.52],[-.38,-.42]],.58,.74,.036,.05,.016,'x')
    q.panel('armor',[[-.36,-.15],[-.28,.23],[0,.34],[.27,.26],[.4,.04],[.3,-.23],[0,-.35],[-.26,-.28]],.72,.8,.022,.028,.01,'x')
    const c=q.face([.8,0,.02],'x');c.hub(O,.25,'mid',6);pin(q.face([.74,0,0],'x'),[[-.48,.06],[.44,.16],[0,-.43],[0,.42]],0,.022)
  }
}
export function shin(f,s,l){
  f.hull('frame','y',[[-.06,0,.02,.62,.6,.16],[.3,0,.02,.9,1,.22],[l-.8,0,.04,.92,1,.22],[l-.3,0,.04,.7,.74,.18]],.026)
  f.disk('dark',[0,l-.16,.02],'x',.4,.74,.03,32);clevis(f,PINS.calf(l));clevis(f,PINS.tendon)
  // The greave has a hard front edge, swells at the calf and draws in over the ankle.
  const greave=new Shell('y',[[.32,ridge(.66,-.72,.62,.2)],[.68,ridge(.78,-.84,.9,.24)],[1.5,ridge(.82,-.94,.96,.26)],[l-1,ridge(.74,-.78,.86,.24)],[l-.62,ridge(.6,-.52,.68,.2)]])
  greave.piece(f,'graphite',.32,.54,{bevel:.026}).band(f,'white',.565,.62,-.006,.006).piece(f,'light',.65,1.46,{bevel:.045}).piece(f,'graphite',1.51,l-.62,{bevel:.035})
  const e=edges(greave)
  // Knee shield: two plates, one lying on the other.
  const guard=f.at([0,l-.6,1.04],[-.07,0,0])
  slab(guard,'light',mirrorX([[.26,.96],[.58,.46],[.54,-.3],[.24,-1.06]]),{t:.42,c:.12})
  guard.panel('armor',mirrorX([[.16,.66],[.38,.32],[.35,-.18],[.15,-.72]]),-.05,.045,.024,.032,.012);guard.slash(-.11,.14,.045,.06,.22,'ivory',3)
  guard.pad('gap',[0,-.2,.04],.34,.05,.03,.02,.004);guard.pad('gap',[0,-.3,.04],.28,.05,.03,.02,.004);pin(guard,[[0,.52],[0,-.56]],.045,.024);pin(guard,[[-.42,.34],[.42,.34],[-.38,-.3],[.38,-.3]],0,.026)
  for(const k of [e.upout,e.upin]){
    const q=greave.on(f,k,1,.5)
    q.panel('armor',[[-.28,-.32],[-.32,.22],[-.2,.34],[.3,.34],[.3,-.2],[.18,-.32]],-.05,.04,.024,.03,.011);q.grille([-.01,.06,.04],.36,.3,4,'mid',.055);pin(q,[[-.21,-.23],[.22,.25],[-.23,.2],[.2,-.2]],.04,.02)
    greave.rivets(f,k,1.36,[.14,.86],.023).rivets(f,k,.43,[.26,.74],.023).rivets(f,k,1.64,[.14],.028)
  }
  const side=greave.on(f,e.out,1.02,.46)
  side.panel('armor',[[-.54,-.36],[-.6,.2],[-.42,.38],[.48,.38],[.6,.24],[.6,-.2],[.4,-.36]],-.07,.05,.028,.038,.013);boss(side,[.24,.04,.05],.21);side.slash(-.38,.02,.05,.065,.24,'ivory',3);pin(side,[[-.44,-.27],[.46,-.24],[-.42,.28],[.47,.28]],.05,.024)
  // Strut plate that ties the calf to the knee.
  const strap=greave.on(f,e.out,1.98,.46);strap.panel('mid',[[-.34,-.36],[-.26,.36],[.26,.36],[.34,-.36]],-.05,.04,.024,.03,.01);strap.grille([0,.04,.04],.36,.4,5,'frame',.055);pin(strap,[[-.24,-.28],[.24,-.28]],.04,.024)
  greave.on(f,e.in,1,.5).grille(O,.8,.6,5,'mid',.07)
  rungs(greave.on(f,e.downout,.78,.5),5,.26,.32)
  // Calf thruster.
  const calf=greave.on(f,e.down,1.5,.5)
  calf.hull('frame','y',[[-.62,0,-.02,.7,.3,.08],[-.3,0,.02,.96,.38,.12],[.42,0,0,.92,.34,.12],[.66,0,-.04,.6,.24,.08]],.024);calf.grille([0,.16,.19],.66,.5,5,'mid',.075)
  const vent=calf.at([0,-.33,.27],[.45,0,0]);vent.hoop('bronze',O,'z',.24,.17,.2,.014,30);vent.hoop('dark',[0,0,-.03],'z',.29,.23,.12,.014,30);vent.disk('gap',[0,0,-.02],'z',.18,.06,.006,24);vent.disk('mid',[0,0,.0],'z',.075,.06,.008,16)
  for(const k of [e.out,e.in])greave.rivets(f,k,1.62,[.12,.88],.028)
}
export function foot(f){
  const block=(w,lo,hi,c)=>[[-w+c,hi],[-w,hi-c],[-w,lo+.02],[-w+.04,lo],[w-.04,lo],[w,lo+.02],[w,hi-c],[w-c,hi]]
  f.disk('dark',[0,.82,0],'x',.42,1.1,.035,36);f.disk('bronze',[0,.86,0],'x',.3,1.24,.022,32)
  const sole=new Shell('z',[[-1.24,block(.56,0,.22,.06)],[-.92,block(.76,0,.24,.06)],[.6,block(.74,0,.24,.06)],[1.5,block(.9,0,.24,.06)],[2.2,block(.7,.02,.2,.06)]])
  sole.stack(f,'rubber',[-.3,.6,1.38],{gap:.08,bevel:.02})
  const body=new Shell('z',[[-1.18,block(.52,.2,.62,.16)],[-.8,block(.72,.2,.94,.2)],[-.1,block(.72,.2,.98,.22)],[.7,block(.68,.2,.88,.24)],[1.2,block(.74,.2,.64,.2)]])
  body.piece(f,'frame',-1.18,-.3,{bevel:.03}).piece(f,'graphite',-.25,1.2,{bevel:.03})
  for(const k of [-1,1]){
    const q=f.flip(k)
    // Split toe: a dark claw under a red cap.
    const claw=new Shell('z',[[.96,[[.05,.185],[.86,.185],[.86,.4],[.05,.4]]],[1.6,[[.05,.185],[.9,.185],[.9,.36],[.05,.36]]],[2.36,[[.08,.14],[.56,.14],[.56,.22],[.08,.22]]]])
    claw.piece(q,'graphite',.96,2.36,{bevel:.022})
    const cap=new Shell('z',[[1,[[.045,.36],[.84,.36],[.84,.5],[.46,.8],[.045,.76]]],[1.5,[[.045,.34],[.88,.34],[.88,.45],[.48,.68],[.045,.62]]],[2.2,[[.07,.21],[.58,.21],[.58,.29],[.36,.38],[.07,.35]]]])
    cap.piece(q,'armor',1,1.24,{bevel:.024}).piece(q,'light',1.28,2.2,{bevel:.034})
    const t=edges(cap),top=cap.on(q,t.up,1.68,.5)
    top.panel('armor',[[-.12,-.24],[-.14,.2],[.12,.24],[.14,-.2]],-.04,.022,.016,.018,.006);cap.rivets(q,t.up,1.36,[.3,.75],.022);if(k<0)top.slash(-.03,0,.022,.03,.12,'ivory',2)
    // Side fender with the ankle bearing.
    q.panel('light',[[-.9,.32],[-.76,.84],[-.36,1],[.42,.84],[.9,.58],[.9,.32]],.66,.82,.034,.05,.016,'x')
    q.panel('armor',[[-.68,.42],[-.58,.76],[-.32,.86],[.3,.74],[.66,.54],[.66,.42]],.8,.87,.022,.028,.01,'x')
    const w=q.face([.87,.6,-.24],'x');if(k>0)w.hub(O,.2,'mid',6);else boss(w,O,.2);q.face([.87,.57,.3],'x').grille(O,.36,.18,3,'mid',.05);pin(q.face([.82,0,0],'x'),[[.78,.44],[-.8,.44],[.36,.9]],0,.022)
    for(let i=0;i<4;i++)q.pad('rubber',[.76,.12,-.72+i*.46],.1,.15,.3,.04,.01)
  }
  // Instep guard, from the toes up to the ankle.
  const guard=f.at([0,1.02,.76],[-.88,0,0])
  slab(guard,'light',mirrorX([[.5,.1],[.6,-.1],[.5,-.46]]),{t:.32,c:.085});guard.panel('armor',mirrorX([[.33,-.02],[.4,-.12],[.33,-.34]]),-.05,.034,.022,.026,.009);guard.slash(-.11,-.18,.034,.05,.14,'ivory',3);pin(guard,[[-.5,-.1],[.5,-.1]],0,.026)
  f.face([0,.42,-1.2],'z',-1).grille(O,.72,.28,3,'dark',.06);for(const x of [-.55,.55])eye(f.face([x,.42,-1.0],'z',-1),.1)
  // Heel cheeks on both sides of the ram.
  clevis(f,PINS.heel)
  for(const k of [-1,1]){const heel=f.flip(k).at([.5,.66,-1.16],[.12,Math.PI-.3,0]);slab(heel,'armor',[[-.2,-.22],[-.22,.14],[-.08,.26],[.16,.2],[.2,-.22]],{t:.3,c:.05});pin(heel,[[-.02,-.1],[-.02,.1]],0,.024)}
}
