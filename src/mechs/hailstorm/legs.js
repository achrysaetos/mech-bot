import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin, ridge} from '../../mech/fittings.js'
import {hexagon, spare} from './missiles.js'

const L='light',A='armor',W='ivory',M='mid',F='frame',D='dark',G='graphite'

// ---------------------------------------------------------------- thigh, on the knee with the hip at +Y
export function thigh(f,s,length){
  const top=length-.12
  const shell=new Shell('y',[[.72,ridge(.62,-.48,.74,.22)],[1.0,ridge(.8,-.64,.96,.27)],[1.75,ridge(.86,-.68,1.0,.28)],[top,ridge(.66,-.52,.68,.22)]]),e=edges(shell)
  shell.piece(f,A,.72,.97,{bevel:.026}).piece(f,L,1.01,1.72,{bevel:.045}).piece(f,G,1.77,top,{bevel:.03})
  for(const k of [e.upout,e.upin]){const q=shell.on(f,k,1.3,.5);q.panel(A,[[-.27,-.2],[-.31,.12],[-.2,.24],[.3,.24],[.3,-.1],[.18,-.2]],-.045,.03,.02,.022,.008);q.grille([0,.03,.03],.34,.22,3,M,.045);pin(q,[[-.21,.17],[.21,-.13]],.03,.02);shell.rivets(f,k,1.08,[.16,.84],.024).rivets(f,k,1.92,[.2,.8],.026)}
  shell.on(f,e.upout,.85,.5).slash(-.16,0,0,.06,.16,W,4)
  shell.on(f,e.down,1.35,.5).grille(O,.66,.56,5,F,.07)
  // Two reloads for the shoulder magazines ride outside each thigh.
  const carrier=f.at([.88,1.36,.04],[0,PI/2,0]);carrier.pad(D,O,.9,.62,.12,.08,.02);for(const y of [-.2,.2])carrier.pad(M,[0,y,.13],.84,.1,.2,.03,.012)
  for(const x of [-.21,.21]){spare(carrier.at([x,-.54,.2]),.14,1.2);for(const y of [-.2,.2])carrier.at([x,y,.22]).pad(F,O,.33,.075,.28,.03,.012)}
  pin(carrier,[[0,-.2],[0,.2]],.232,.03)
}
// ---------------------------------------------------------------- knee, over the standard joint
export function knee(f){
  f.hull(D,'y',[[-.6,0,.26,.8,.72,.16],[-.1,0,.44,1.04,.92,.2],[.42,0,.3,.9,.76,.2]],.024)
  const base=f.at([0,-.02,.98],[-.08,0,0]);slab(base,A,mirrorX([[.36,.6],[.7,.3],[.62,-.34],[.3,-.72]]),{t:.4,c:.12});pin(base,[[-.52,.14],[.52,.14],[-.4,-.42],[.4,-.42]],0,.03)
  f.hull(D,'y',[[-.52,0,1.0,.34,.4,.1],[.1,0,1.1,.5,.5,.12],[.56,0,1.0,.36,.4,.1]],.02)
  for(const k of [-1,1]){
    const half=f.flip(k).at([.33,.02,1.22],[-.06,.5,0]);slab(half,L,[[-.25,-.64],[-.25,.68],[.14,.68],[.42,.3],[.42,-.14],[.14,-.64]],{t:.22,c:.07})
    half.slash(-.03,-.3,0,.045,.16,A,2);pin(half,[[.02,.54],[.28,.1]],0,.028)
  }
  const boss=f.at([0,.1,1.34]);boss.plate(M,'z',hexagon(.15),-.2,.04,.014);boss.bolt(0,0,.04,.05)
  for(const k of [-1,1]){const q=f.flip(k);q.panel(A,[[-.5,-.2],[-.4,.3],[-.06,.45],[.34,.36],[.52,.06],[.4,-.32],[0,-.46],[-.36,-.4]],.64,.79,.034,.05,.014,'x');q.face([.79,0,.02],'x').hub(O,.25,M,6)}
}
// ---------------------------------------------------------------- shin, on the ankle with the knee at +Y
export function shin(f,s,length){
  const shell=new Shell('y',[[.24,ridge(.68,-.74,.8,.2)],[.62,ridge(.86,-.92,.9,.26)],[1.55,ridge(.88,-.98,.86,.26)],[2.2,ridge(.74,-.78,.76,.22)],[2.5,ridge(.58,-.5,.6,.18)]]),e=edges(shell)
  shell.piece(f,A,.24,.54,{bevel:.026,grow:.015}).piece(f,L,.59,1.3,{bevel:.045}).piece(f,G,1.35,1.95,{bevel:.03}).piece(f,A,2.0,2.5,{bevel:.035})
  // The greave: two halves that meet like the bow of a ship, over a dark core with a light in the joint.
  f.hull(D,'y',[[.42,0,.8,.5,.5,.12],[1.0,0,.9,.66,.72,.14],[1.9,0,.9,.66,.66,.14],[2.4,0,.78,.46,.5,.12]],.02)
  f.pad(F,[0,1.72,1.25],.12,1.1,.12,.03,.01);f.pad('glow',[0,2.02,1.31],.05,.36,.03,.016,.005);for(const y of [1.36,1.6])f.pad(M,[0,y,1.31],.1,.12,.05,.02,.008)
  for(const k of [-1,1]){
    const a=f.flip(k),upper=a.at([.39,1.74,1.19],[-.03,.6,0]),lower=a.at([.385,.76,1.12],[.14,.6,0])
    slab(upper,L,[[-.33,-.52],[-.33,.9],[.06,.9],[.42,.44],[.42,-.28],[.2,-.52]],{t:.2,c:.06})
    upper.slash(-.02,-.34,0,.045,.16,A,2);pin(upper,[[-.2,.76],[.28,.34],[-.2,-.38]],0,.026)
    if(k*s>0){upper.panel(A,[[-.18,-.12],[-.18,.42],[-.02,.42],[.22,.14],[.22,-.02],[.13,-.12]],-.04,.03,.02,.024,.008);upper.grille([-.01,.1,.03],.24,.2,3,M,.045)}
    slab(lower,A,[[-.32,-.38],[-.32,.4],[.18,.4],[.34,.22],[.26,-.2],[.02,-.38]],{t:.2,c:.06});lower.slash(-.14,.08,0,.05,.2,W,3);pin(lower,[[-.2,-.24],[.22,.2]],0,.024)
  }
  for(const k of [e.upout,e.upin]){const a=shell.on(f,k,.94,.3);a.panel(M,shape(.3,.46,.08),-.05,.035,.022,.026,.009);a.grille([0,.0,.035],.19,.32,4,F,.05);shell.rivets(f,k,.4,[.22,.78],.03).rivets(f,k,1.65,[.2],.028).rivets(f,k,2.12,[.24],.028)}
  // Outer face: a broad plate with the number, standing off the graphite core.
  const o=shell.on(f,e.out,1.18,.48);o.pad(F,[0,.1,0],.7,.9,.1,.1,.02)
  const plate=o.at([0,.12,.17]);slab(plate,L,[[-.5,-.62],[-.62,-.3],[-.56,.44],[-.34,.7],[.36,.7],[.6,.4],[.56,-.36],[.4,-.62]],{t:.13,c:.06});plate.panel(A,[[-.4,-.28],[-.38,.26],[-.24,.42],[.26,.42],[.4,.24],[.38,-.24],[.26,-.36],[-.3,-.36]],-.05,.03,.024,.026,.009)
  const read=s<0?plate.flip(-1):plate;read.code(0,.05,.03,.36,W,'27');read.slash(-.1,-.24,.03,.045,.1,W,3);pin(plate,[[-.42,-.5],[.36,-.5],[-.38,.54],[.4,.54]],0,.026)
  shell.on(f,e.in,.96,.5).grille(O,.86,.5,4,M,.07)
  // A ground spade folded behind the calf, for firing the big salvo.
  const back=shell.on(f,e.down,1.42,.5);back.pad(F,O,.84,1.0,.2,.14,.03);back.grille([0,.26,.1],.62,.34,3,M,.07)
  const spade=f.at([0,.98,-1.16],[.1,PI,0]);slab(spade,A,mirrorX([[.3,.56],[.44,.3],[.44,-.36],[.22,-.68]]),{t:.16,c:.06});spade.slash(-.16,-.2,0,.05,.2,W,4);for(const x of [-.26,.26])spade.bolt(x,.36,0,.034)
  for(const k of [-1,1]){f.ram([k*.24,1.86,-.94],[k*.2,1.2,-1.18],.06);f.ram([k*.5,.3,-.7],[k*.48,1.0,-.98],.075);shell.rivets(f,k>0?e.out:e.in,2.14,[.15,.85],.028)}
}
// ---------------------------------------------------------------- foot, on the floor under the ankle
export function foot(f){
  const z=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+.02],[-w+.04,y0],[w-.04,y0],[w,y0+.02],[w,y1-c],[w-c,y1]]
  f.disk(D,[0,.84,0],'x',.42,1.1,.035,36);f.disk('bronze',[0,.88,0],'x',.3,1.24,.022,32)
  const sole=new Shell('z',[[-1.2,z(.54,0,.22,.06)],[-.9,z(.74,0,.24,.06)],[.6,z(.72,0,.24,.06)],[1.5,z(.9,0,.24,.06)],[2.2,z(.68,.02,.2,.06)]]);sole.stack(f,'rubber',[-.3,.6,1.38],{gap:.08,bevel:.02})
  const body=new Shell('z',[[-1.15,z(.5,.2,.6,.16)],[-.8,z(.72,.2,.92,.2)],[-.1,z(.72,.2,.96,.22)],[.7,z(.68,.2,.86,.24)],[1.15,z(.74,.2,.62,.2)]]);body.piece(f,A,-1.15,-.42,{bevel:.03}).piece(f,F,-.37,1.15,{bevel:.03})
  // Three toes: a broad white one between two navy ones.
  const mid=new Shell('z',[[1.0,[[-.4,.188],[.4,.188],[.4,.6],[.26,.76],[-.26,.76],[-.4,.6]]],[1.6,[[-.42,.188],[.42,.188],[.42,.5],[.26,.66],[-.26,.66],[-.42,.5]]],[2.36,[[-.3,.17],[.3,.17],[.3,.26],[.2,.36],[-.2,.36],[-.3,.26]]]]),me=edges(mid)
  mid.piece(f,L,1.0,2.36,{bevel:.035});const lid=mid.on(f,me.up,1.44,.5);lid.panel(A,shape(.36,.46,.07),-.04,.026,.018,.02,.007);lid.slash(-.08,0,.026,.04,.16,W,3);mid.rivets(f,me.up,1.92,[.24,.76],.024)
  for(const k of [-1,1]){
    const a=f.flip(k),toe=new Shell('z',[[1.0,[[.46,.176],[.84,.176],[.84,.42],[.68,.62],[.46,.62]]],[1.5,[[.48,.176],[.92,.176],[.92,.38],[.72,.54],[.48,.54]]],[2.1,[[.42,.18],[.72,.18],[.72,.26],[.6,.34],[.42,.34]]]]);toe.piece(a,A,1.0,2.1,{bevel:.028});toe.rivets(a,edges(toe).up,1.42,[.5],.026)
    a.panel(L,[[-.76,.34],[-.62,.78],[-.26,.9],[.45,.78],[.8,.56],[.8,.34]],.66,.79,.03,.045,.013,'x');a.face([.79,.58,-.12],'x').hub(O,.2,M,6);a.face([.79,.54,.46],'x').grille(O,.32,.18,3,M,.05)
    a.ram([.42,.58,-.92],[.4,1.45,-.58],.08);a.hose('nickel',[[.34,.6,.36],[.38,.95,.55],[.32,1,.8],[.26,.86,1]],.04)
    for(let i=0;i<3;i++)a.pad('rubber',[.75,.12,-.6+i*.6],.1,.15,.38,.04,.01)
  }
  const ins=f.at([0,.99,.72],[-.92,0,0]);slab(ins,L,mirrorX([[.42,.4],[.56,.05],[.44,-.46]]),{t:.3,c:.09});ins.grille([0,.08,0],.5,.28,3,M,.05);ins.slash(-.09,-.26,0,.05,.14,A,3)
  f.face([0,.4,-1.17],'z',-1).grille(O,.7,.26,3,D,.06)
}
