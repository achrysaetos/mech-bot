import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin, ridge} from '../../mech/fittings.js'
import {hexagon, spare} from './missiles.js'

const L='light',A='armor',M='mid',F='frame',D='dark',G='graphite'

// A blade with a sharp front edge like the bow of a ship: half width, back, shoulder and edge.
const bow=(w,z0,z1,z2)=>[[-w*.5,z1+(z2-z1)*.62],[0,z2],[w*.5,z1+(z2-z1)*.62],[w,z1],[w*.92,z0],[-w*.92,z0],[-w,z1]]

// ---------------------------------------------------------------- thigh, on the knee with the hip at +Y
export function thigh(f,s,length){
  const top=length-.12
  const shell=new Shell('y',[[.72,ridge(.6,-.48,.72,.22)],[1.0,ridge(.78,-.64,.94,.27)],[1.75,ridge(.86,-.68,1.0,.28)],[top,ridge(.5,-.5,.46,.18)]]),e=edges(shell)
  shell.piece(f,G,.72,.95,{bevel:.026}).piece(f,A,1.0,1.76,{bevel:.045}).piece(f,G,1.81,top,{bevel:.03})
  const q=shell.on(f,e.upout,1.36,.5);q.panel(A,[[-.3,-.24],[-.34,.14],[-.22,.26],[.32,.26],[.32,-.12],[.2,-.24]],-.045,.03,.022,.024,.009);q.grille([0,.03,.03],.38,.26,3,M,.05);pin(q,[[-.24,.19],[.24,-.16]],.03,.022)
  for(const k of [e.upout,e.upin])shell.rivets(f,k,1.08,[.14,.86],.026).rivets(f,k,1.94,[.2,.8],.026)
  shell.on(f,e.down,1.35,.5).grille(O,.66,.56,5,F,.07)
  // Two spare missiles ride outside each thigh.
  const carrier=f.at([.88,1.36,.04],[0,PI/2,0]);carrier.pad(D,O,.9,.62,.12,.08,.02);for(const y of [-.2,.2])carrier.pad(M,[0,y,.13],.84,.1,.2,.03,.012)
  for(const x of [-.21,.21]){spare(carrier.at([x,-.54,.2]),.14,1.2);for(const y of [-.2,.2])carrier.at([x,y,.22]).pad(F,O,.33,.075,.28,.03,.012)}
  pin(carrier,[[0,-.2],[0,.2]],.232,.03)
}
// ---------------------------------------------------------------- knee, over the standard joint
export function knee(f){
  f.hull(D,'y',[[-.6,0,.26,.8,.72,.16],[-.1,0,.44,1.04,.92,.2],[.42,0,.3,.9,.76,.2]],.024)
  // One dark wedge whose brow hangs over the top of the shin.
  const cap=new Shell('y',[[-.5,bow(.4,.4,.96,1.18)],[-.34,bow(.52,.4,1.06,1.44)],[.2,bow(.46,.5,1.02,1.36)],[.5,bow(.38,.5,.94,1.2)],[.76,bow(.2,.5,.62,.72)]]),e=edges(cap)
  cap.piece(f,A,-.5,.76,{bevel:.03});for(const k of [e.upout,e.upin]){const p=cap.on(f,k,-.04,.6);p.panel(A,[[-.13,-.2],[-.15,.14],[-.07,.23],[.13,.23],[.15,.1],[.11,-.2]],-.05,.03,.022,.026,.009);p.bolt(0,-.08,.03,.026);cap.rivets(f,k,.42,[.5],.026)}
  const boss=f.at([0,.2,1.34],[-.1,0,0]);boss.plate(M,'z',hexagon(.13),-.16,.045,.014);boss.bolt(0,0,.045,.045)
  for(const k of [-1,1]){const q=f.flip(k);q.panel(G,[[-.5,-.2],[-.4,.3],[-.06,.45],[.34,.36],[.52,.06],[.4,-.32],[0,-.46],[-.36,-.4]],.62,.77,.034,.05,.014,'x');q.face([.77,0,.02],'x').hub(O,.25,M,6)}
}
// ---------------------------------------------------------------- shin, on the ankle with the knee at +Y
export function shin(f){
  // The calf swells below the knee and draws in at the ankle.
  const shell=new Shell('y',[[.24,ridge(.6,-.6,.66,.2)],[.62,ridge(.68,-.7,.72,.24)],[1.62,ridge(.92,-1.06,.8,.28)],[2.14,ridge(.8,-.88,.74,.24)],[2.5,ridge(.58,-.5,.58,.18)]]),e=edges(shell)
  shell.piece(f,G,.24,.6,{bevel:.026,grow:.015}).piece(f,A,.65,1.98,{bevel:.045}).piece(f,G,2.03,2.5,{bevel:.03})
  // The greave: one long bow from the instep to the knee, with a light in its edge.
  const prow=new Shell('y',[[.4,bow(.42,.4,.8,1.02)],[.7,bow(.48,.4,.9,1.22)],[1.95,bow(.74,.3,.92,1.46)],[2.52,bow(.54,.3,.7,1.06)]]),q=edges(prow)
  prow.piece(f,L,.4,.92,{bevel:.03}).piece(f,G,.88,1.02,{bevel:.012,grow:-.05}).piece(f,L,.97,2.52,{bevel:.035})
  const slit=f.at([0,1.55,1.385],[.19,0,0]);slit.pad(G,[0,0,-.02],.19,.84,.12,.05,.014);slit.pad('gap',[0,0,.03],.11,.7,.04,.03,.008);slit.pad('glow',[0,.1,.045],.05,.42,.03,.016,.005);for(const y of [-.2,-.28])slit.pad(M,[0,y,.045],.08,.04,.04,.012,.004)
  for(const k of [q.upout,q.upin]){
    const a=prow.on(f,k,1.58,.52);a.panel(L,[[-.15,-.46],[-.2,.26],[-.1,.4],[.17,.4],[.21,.2],[.13,-.46]],-.06,.03,.024,.03,.01);pin(a,[[-.08,.3],[.02,-.36]],.03,.022)
    a.pad(M,[0,.02,.03],.16,.07,.05,.02,.008);prow.rivets(f,k,.6,[.3,.8],.026).rivets(f,k,2.32,[.2,.8],.026)
  }
  // A hatch on the outer cheek of the greave.
  const cheek=prow.on(f,q.out,1.62,.44);cheek.panel(G,[[-.16,-.42],[-.2,.26],[-.1,.4],[.2,.4],[.2,-.3],[.08,-.42]],-.05,.03,.022,.026,.009);cheek.at([0,.06,.03]).grille(O,.24,.44,4,F,.05)
  for(const k of [e.upout,e.upin])shell.rivets(f,k,2.2,[.3],.028)
  // Outer calf: a vent under a guard.
  const o=shell.on(f,e.out,1.42,.44);o.pad(F,[0,0,0],.92,.98,.12,.14,.02);const plate=o.at([0,.0,.16]);slab(plate,L,[[-.42,-.52],[-.56,-.2],[-.5,.4],[-.3,.56],[.34,.56],[.54,.3],[.5,-.3],[.34,-.52]],{t:.12,c:.06});plate.grille([0,.08,0],.6,.5,5,M,.07);pin(plate,[[-.34,-.38],[.32,-.38],[-.34,.44],[.38,.42]],0,.026)
  shell.on(f,e.in,1.3,.5).grille(O,.86,.6,5,M,.07)
  // A ground spade folded behind the calf, for firing the big salvo.
  const back=shell.on(f,e.down,1.62,.5);back.pad(F,O,.84,.8,.2,.14,.03);pin(back,[[-.3,.24],[.3,.24]],.1,.03)
  const spade=f.at([0,1.06,-1.14],[.1,PI,0]);slab(spade,L,mirrorX([[.3,.56],[.44,.3],[.44,-.36],[.22,-.68]]),{t:.16,c:.06});spade.slash(-.16,-.2,0,.05,.2,A,4);f.disk(M,[0,1.27,-1.2],'x',.075,.74,.014,20)
  for(const k of [-1,1]){f.ram([k*.22,2.34,-.8],[k*.2,1.92,-1.04],.06);f.pad(M,[k*.22,2.34,-.74],.18,.14,.2,.03,.01);f.ram([k*.5,.32,-.74],[k*.5,1.06,-1.04],.075);for(const [y,z] of [[.32,-.66],[1.06,-.94]])f.pad(M,[k*.5,y,z],.2,.14,.22,.03,.01);shell.rivets(f,k>0?e.out:e.in,2.14,[.15,.85],.028)}
}
// ---------------------------------------------------------------- foot, on the floor under the ankle
export function foot(f){
  const z=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+.02],[-w+.04,y0],[w-.04,y0],[w,y0+.02],[w,y1-c],[w-c,y1]]
  f.disk(D,[0,.84,0],'x',.42,1.1,.035,36);f.disk('bronze',[0,.88,0],'x',.3,1.24,.022,32)
  const sole=new Shell('z',[[-1.2,z(.54,0,.22,.06)],[-.9,z(.74,0,.24,.06)],[.6,z(.72,0,.24,.06)],[1.5,z(.9,0,.24,.06)],[2.2,z(.68,.02,.2,.06)]]);sole.stack(f,'rubber',[-.3,.6,1.38],{gap:.08,bevel:.02})
  const body=new Shell('z',[[-1.15,z(.5,.2,.6,.16)],[-.8,z(.72,.2,.92,.2)],[-.1,z(.72,.2,.96,.22)],[.7,z(.68,.2,.86,.24)],[1.15,z(.74,.2,.62,.2)]]);body.piece(f,A,-1.15,-.42,{bevel:.03}).piece(f,F,-.37,1.15,{bevel:.03})
  // Three toes: a broad white one between two navy ones.
  const mid=new Shell('z',[[1.0,[[-.4,.188],[.4,.188],[.4,.6],[.26,.76],[-.26,.76],[-.4,.6]]],[1.6,[[-.42,.188],[.42,.188],[.42,.5],[.26,.66],[-.26,.66],[-.42,.5]]],[2.36,[[-.3,.17],[.3,.17],[.3,.26],[.2,.36],[-.2,.36],[-.3,.26]]]]),me=edges(mid)
  mid.piece(f,L,1.0,2.36,{bevel:.035});const lid=mid.on(f,me.up,1.44,.5);lid.panel(L,shape(.4,.56,.08),-.04,.026,.02,.024,.008);lid.pad(M,[0,-.14,.026],.22,.06,.04,.016,.006);mid.rivets(f,me.up,1.92,[.24,.76],.024)
  for(const k of [-1,1]){
    const a=f.flip(k),toe=new Shell('z',[[1.0,[[.46,.176],[.84,.176],[.84,.42],[.68,.62],[.46,.62]]],[1.5,[[.48,.176],[.92,.176],[.92,.38],[.72,.54],[.48,.54]]],[2.1,[[.42,.18],[.72,.18],[.72,.26],[.6,.34],[.42,.34]]]]);toe.piece(a,A,1.0,2.1,{bevel:.028});toe.rivets(a,edges(toe).up,1.42,[.5],.026)
    a.panel(G,[[-.76,.34],[-.62,.78],[-.26,.9],[.45,.78],[.8,.56],[.8,.34]],.66,.79,.03,.045,.013,'x');a.face([.79,.58,-.12],'x').hub(O,.2,M,6);a.face([.79,.54,.4],'x').bolt(0,0,0,.04)
    a.ram([.42,.58,-.92],[.4,1.45,-.58],.08)
    for(let i=0;i<3;i++)a.pad('rubber',[.75,.12,-.6+i*.6],.1,.15,.38,.04,.01)
  }
  const ins=f.at([0,.99,.72],[-.92,0,0]);slab(ins,L,mirrorX([[.42,.4],[.56,.05],[.44,-.46]]),{t:.3,c:.09});ins.grille([0,.04,0],.5,.32,3,M,.05)
  f.face([0,.4,-1.17],'z',-1).grille(O,.7,.26,3,D,.06)
}
