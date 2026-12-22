import {O, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {pin, barrel, brake, nozzle} from '../../mech/fittings.js'
import {blade} from './blade.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'
const {PI}=Math

// Submachine gun. The hand closes around the origin, +z is the muzzle and +y is up.
export const MUZZLE=[0,.86,2.86]
export function smg(f,s){
  f.at([0,.02,0],[.14,0,0]).pad('rubber',O,.2,.86,.27,.05,.014)
  f.at([0,-.42,-.06],[.14,0,0]).pad(M,O,.24,.09,.34,.03,.01)
  // Trigger guard, and the trigger in it.
  f.border(F,[[-.16,-.02],[-.16,.44],[-.72,.44],[-.72,.12],[-.56,-.02]].map(([z,y])=>[z,y]),-.05,.05,.05,.01,'x')
  // Upper receiver with a stepped top.
  const w=.25,R=[[-w,.44],[-w,1.02],[-w+.12,1.2],[w-.12,1.2],[w,1.02],[w,.44],[w-.07,.36],[-w+.07,.36]]
  const u=new Shell('z',[[-.86,fit(R,.84,.84,0,.12)],[-.7,R],[1.2,R],[1.36,fit(R,.86,.84,0,.13)]]),e=edges(u)
  u.piece(f,G,-.86,-.04,{bevel:.018}).piece(f,L,.0,.98,{bevel:.022}).piece(f,G,1.02,1.36,{bevel:.018})
  for(const k of [e.out,e.in]){
    const q=u.on(f,k,.48,.5);q.panel(A,[[-.36,-.15],[-.36,.1],[-.26,.19],[.36,.19],[.36,-.08],[.28,-.15]],-.04,.026,.016,.02,.007);q.grille([.02,.02,.026],.4,.2,3,M,.04);pin(q,[[-.29,.06],[.29,.1]],.026,.017)
    const r=u.on(f,k,-.38,.5);r.pad('gap',[0,.06,0],.4,.17,.03,.03,.006);r.pad('nickel',[k===e.out?.06:-.06,.06,.014],.24,.11,.03,.02,.006);u.rivets(f,k,-.62,[.2,.8],.018).rivets(f,k,1.18,[.3,.7],.018)
    u.on(f,k,.84,.2).pad('glow',[0,.02,.0],.16,.04,.024,.012,.004)
  }
  // Rail with a compact sight.
  f.pad(D,[0,1.23,.28],.16,.08,1.7,.02,.008);for(let i=0;i<9;i++)f.pad(M,[0,1.28,-.44+i*.18],.19,.045,.08,.012,.005)
  const o=f.at([0,1.45,.0]);o.pad(G,O,.24,.26,.52,.06,.014);o.pad(D,[0,-.15,0],.16,.08,.34,.02,.008);o.lens([0,.01,.27],.085);o.face([0,.13,0],'y').slash(-.05,0,0,.03,.12,W,2)
  // Magazine well in front of the guard, raked forward, and the long curved magazine.
  const m=f.at([0,.3,.94],[-.2,0,0]);m.hull(G,'y',[[-.36,0,0,.3,.42,.06],[.0,0,0,.36,.5,.08],[.22,0,-.03,.38,.56,.08]],.016)
  for(const k of [-1,1]){const q=m.face([k*.18,-.02,0],'x',k);q.pad(L,O,.32,.22,.05,.05,.01);q.bolt(-.09,0,.025,.017);q.bolt(.09,0,.025,.017)}
  let c=m.at([0,-.34,0])
  for(let i=0;i<4;i++){
    c.pad(i%2?D:M,[0,-.16,0],.21,.33,.33,.04,.012);c.pad(D,[0,-.315,0],.235,.05,.35,.03,.008)
    for(const k of [-1,1])c.face([k*.106,-.16,0],'x',k).pad(i===3?W:'glow',O,.05,.2,.014,.012,.003)
    c=c.at([0,-.315,0],[-.085,0,0])
  }
  c.pad(L,[0,-.05,0],.27,.12,.4,.04,.014)
  // Shroud over the barrel: six sided, open along its sides.
  const S=[[-.17,-.1],[-.17,.1],[-.08,.2],[.08,.2],[.17,.1],[.17,-.1],[.08,-.2],[-.08,-.2]],b=f.at([0,.86,0])
  b.disk(F,[0,0,1.42],'z',.2,.2,.016,28);b.disk('bronze',[0,0,1.54],'z',.17,.06,.01,28)
  const h=new Shell('z',[[1.5,S],[2.16,fit(S,.86)]]),he=edges(h);h.piece(b,A,undefined,undefined,{bevel:.014})
  for(const k of [he.out,he.in,he.upout,he.upin])for(let i=0;i<3;i++)h.on(b,k,1.66+i*.17,.5).pad('gap',O,.1,.075,.02,.02,.004)
  slab(b.at([0,.205,1.82],[-PI/2-.04,0,0]),L,[[-.09,-.38],[-.09,.3],[0,.42],[.09,.3],[.09,-.38]],{t:.06,c:.024})
  barrel(b,2.0,2.42,.105,{bore:.6,rings:[[2.24,.13,.05,'bronze'],[2.29,.125,.04,'nickel']],n:28});brake(b,2.42,.13,.4)
  // Fore grip that doubles as a light.
  const g=b.at([0,-.28,1.8]);g.pad(G,O,.17,.2,.5,.05,.014);g.lens([0,0,.26],.06)
  // Folded stock, held above the forearm.
  for(const k of [-1,1])f.link(M,[k*.14,.98,-.8],[k*.14,.94,-1.42],.04);f.pad('rubber',[0,.86,-1.48],.4,.52,.12,.06,.016);f.pad(G,[0,.9,-1.4],.34,.4,.08,.05,.012)
}

// Folded wing, hung from a trunnion on the back. +y runs along the raised blade and -z is aft.
// Micro missiles sit in a cell block at the root, and the thruster is under it.
export const CELLS={cols:2,rows:4,at:[0,.62,.36],turn:[-.2,.6,0]}
export const NOZZLE={at:[-.3,-.46,-.42],turn:[.95,.42]}
export function wing(f,s){
  f.disk(F,O,'x',.36,.62,.03,36);f.face([.31,0,0],'x').hub(O,.27,M,8)
  f.hull(D,'y',[[-.78,.02,-.06,.4,.5,.12],[-.2,.02,-.04,.52,.66,.16],[.7,.02,-.02,.5,.62,.14],[1.24,.02,-.04,.34,.4,.1]],.024)
  // Cell block.
  const {cols,rows}=CELLS,c=f.at(CELLS.at,CELLS.turn),pitch=.235,w=cols*pitch+.15,h=rows*pitch+.15
  const P=shape(w,h,.1),b=new Shell('z',[[-.62,fit(P,.8)],[-.44,P],[.1,P]]),e=edges(b)
  b.piece(c,G,-.62,-.18,{bevel:.018}).piece(c,L,-.14,.1,{bevel:.02});c.pad('gap',[0,0,.1],w-.09,h-.09,.03,.07,.005)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const q=c.at([(i-(cols-1)/2)*pitch,(j-(rows-1)/2)*pitch,.12])
    q.hoop(M,O,'z',.1,.078,.08,.008,24);q.turn('warhead',[0,0,-.01],'z',[[.06,-.02],[.06,.05],[.045,.1],[.02,.135],[.006,.145]],18);q.disk(W,[0,0,.012],'z',.064,.022,.003,18)
  }
  b.rivets(c,e.out,-.02,[.12,.88],.018).rivets(c,e.in,-.02,[.12,.88],.018);b.on(c,e.out,-.31,.5).grille(O,.2,h-.34,6,M,.045)
  // Raised blades: a long one and, behind it, a shorter feather.
  const hi=f.at([.08,.5,0],[0,0,-.3]),down=f.at([.1,-.35,0],[0,0,.34])
  const up=hi.at([.1,.15,-.32],[0,PI/2,0]).at(O,[-.05,0,0])
  const flat=blade(up,L,[[-.3,-.5],[-.42,.3],[-.2,1.1],[.5,2.1],[1.34,2.9],[.98,1.5],[.62,.4],[.3,-.5]],[[-.02,0],[.55,1.6]],{t:.17,k:.42,rim:.05})
  flat.panel(A,[[-.16,-.14],[-.2,.34],[-.06,.88],[.18,1.2],[.36,1.08],[.26,.5],[.16,-.14]],-.05,.028,.018,.022,.008);flat.grille([.03,.36,.028],.22,.6,6,M,.045);pin(flat,[[.12,1.02],[-.04,-.04]],.028,.018)
  const c1=flat.at([.52,1.42,0],[0,0,-.5]);if(s>0)c1.code(0,0,0,.36,'ivory','05');else c1.flip(-1).slash(0,0,0,.05,.18,W,3)
  // The inner face, which shows from the other side of the body.
  const inner=flat.at([0,0,-.17],[0,PI,0]);inner.panel(A,[[.16,-.1],[.2,.34],[.06,.86],[-.2,1.18],[-.35,1.06],[-.26,.5],[-.16,-.1]],-.05,.028,.018,.022,.008);inner.grille([-.02,.3,.028],.22,.42,4,M,.045);pin(inner,[[-.12,1.0],[.04,-.02]],.028,.018)
  inner.at([-.5,1.62,0],[0,0,.5]).slash(0,0,0,.05,.18,W,3)
  blade(hi.at([-.04,-.05,-.74],[0,PI/2,0]),G,[[-.24,-.4],[-.3,.3],[.0,.94],[1.0,1.94],[.74,.84],[.26,-.4]],[[-.02,0],[.4,.95]],{t:.12,k:.42,rim:.036,lit:[3,5]})
  // Lowered blades: the mirror of the raised pair, longer and slimmer.
  const lo=down.at([.1,-.15,-.3],[0,PI/2,0]).at(O,[-.06,0,0])
  const low=blade(lo,L,[[-.26,.5],[-.4,-.2],[-.24,-1.1],[.3,-2.3],[1.02,-3.3],[.76,-1.8],[.52,-.5],[.3,.5]],[[.0,.1],[.46,-1.8]],{t:.17,k:.42,rim:.05})
  low.at([0,0,-.17],[0,PI,0]).grille([0,-.3,0],.24,.62,6,M,.05);low.panel(A,[[-.15,.14],[-.2,-.3],[-.1,-.94],[.1,-1.36],[.24,-1.28],[.24,-.5],[.16,.14]],-.05,.028,.018,.022,.008);pin(low,[[0,.0],[.06,-1.1]],.028,.018);low.pad('glow',[.02,-.5,.03],.035,.5,.018,.012,.004)
  blade(down.at([-.05,-.25,-.78],[0,PI/2,0]),A,[[-.2,.36],[-.28,-.3],[.02,-1.1],[.8,-2.3],[.62,-1.0],[.24,.36]],[[-.02,0],[.34,-1.1]],{t:.12,k:.42,rim:.036})
  const n=f.at(NOZZLE.at,[0,NOZZLE.turn[1],0]).face(O,'z',-1).at(O,[NOZZLE.turn[0],0,0]);n.disk(F,[0,0,-.16],'z',.34,.3,.024,36);nozzle(n,.9);n.hoop('glow',[0,0,.27],'z',.315,.255,.05,.006,36);n.hoop('glow',[0,0,.4],'z',.385,.345,.03,.005,36)
  f.ram([-.16,-.1,-.36],[-.14,1.0,-.42],.05);f.hose('rubber',[[-.2,.1,-.3],[-.3,-.2,-.42],[-.24,-.5,-.5],[-.1,-.7,-.45]],.045)
}
