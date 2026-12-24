// Submachine gun. Stiletto holds one in its left hand and carries one on the coupling of its right
// forearm, where any other mech can carry it too.
import {O, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {barrel} from '../../mech/fittings.js'
import {chute, louvre, pin, seam} from './detail.js'
import {paint} from './paint.js'

const L='light',A='armor',M='mid',F='frame',D='dark',G='graphite',E='edge',T='tint',S='straw'
const {PI}=Math

// What both guns share. +z is the muzzle, the barrel is at y = .86, and s is the side of the ejection port.
// Upper receiver with a stepped top.
const w=.25,R=[[-w,.44],[-w,1.02],[-w+.12,1.2],[w-.12,1.2],[w,1.02],[w,.44],[w-.07,.36],[-w+.07,.36]]
const u=new Shell('z',[[-.86,fit(R,.84,.84,0,.12)],[-.7,R],[1.2,R],[1.36,fit(R,.86,.84,0,.13)]]),e=edges(u)
export function body(f,s){
  u.piece(f,G,-.86,-.04,{bevel:.018}).piece(f,L,.0,.98,{bevel:.022}).piece(f,G,1.02,1.36,{bevel:.018})
  for(const k of [e.out,e.in]){
    const q=u.on(f,k,.48,.5);q.panel(A,[[-.36,-.15],[-.36,.1],[-.26,.19],[.36,.19],[.36,-.08],[.28,-.15]],-.04,.026,.016,.02,.007);louvre(q.at([.04,.02,.03]),.4,.24,5,{depth:.05,ajar:.7});pin(q,[[-.3,.1],[-.3,-.1],[.31,.14],[.3,-.05]],.026,.013)
    seam(u.on(f,k,.84,.5),[0,-.22],[0,.22],{w:.012,bolts:3,z:.002})
    u.rivets(f,k,-.78,[.15,.85],.014).rivets(f,k,1.18,[.2,.5,.8],.014)
  }
  // Ejection port on the outside with the bolt in it, and the charging handle on the inside.
  const port=u.on(f,s>0?e.out:e.in,-.38,.56);port.pad('gap',[0,.03,0],.46,.2,.03,.03,.006);port.border(M,shape(.5,.24,.03),-.01,.022,.022,.004);port.at([0,-.13,.02],[.9,0,0]).pad(D,O,.46,.1,.014,.012,.003)
  u.on(f,s>0?e.in:e.out,-.36,.62).pad('gap',O,.62,.05,.02,.01,.003)
  // Rail with a compact sight.
  f.pad(D,[0,1.23,.28],.16,.08,1.7,.02,.008);for(let i=0;i<14;i++)f.pad(M,[0,1.28,-.46+i*.115],.19,.045,.05,.012,.004)
  const o=f.at([0,1.47,.0]);o.pad(G,O,.24,.26,.52,.06,.014);o.pad(D,[0,-.15,0],.16,.08,.34,.02,.008);o.lens([0,.01,.27],.085,'glass');o.hoop(F,[0,.01,.33],'z',.115,.095,.12,.006,28)
  o.face([0,.13,0],'y').disk(M,[0,.1,.02],'z',.05,.05,.008,18);o.face([.12,0,-.05],'x').disk(M,[0,0,.02],'z',.055,.06,.01,18);for(const k of [-1,1])o.face([k*.085,-.15,.0],'x',k).bolt(0,0,0,.018)
  // Magazine well in front of the guard, raked forward.
  const m=f.at(WELL.at,WELL.turn);m.hull(G,'y',[[-.36,0,0,.3,.42,.06],[.0,0,0,.36,.5,.08],[.22,0,-.03,.38,.56,.08]],.016)
  for(const k of [-1,1]){const q=m.face([k*.18,-.02,0],'x',k);q.pad(L,O,.32,.22,.05,.05,.01);q.bolt(-.11,.05,.025,.012);q.bolt(.11,.05,.025,.012);q.pad(M,[k*.0,-.16,.0],.1,.07,.06,.015,.005)}
  f.at([0,1.12,-.86]).face(O,'z',-1).lens([0,0,.02],.04,'glass')
}
// The barrel in its shroud, and the fore grip.
export const FRONT=[0,.86,1.4]
export function front(f){
  // Six sided, open along its sides.
  const H=[[-.17,-.1],[-.17,.1],[-.08,.2],[.08,.2],[.17,.1],[.17,-.1],[.08,-.2],[-.08,-.2]],b=f.at([0,.86,0])
  b.disk(F,[0,0,1.42],'z',.2,.2,.016,28);b.disk('bronze',[0,0,1.54],'z',.17,.06,.01,28)
  const h=new Shell('z',[[1.5,H],[2.16,fit(H,.86)]]),he=edges(h);h.piece(b,A,undefined,undefined,{bevel:.014})
  for(const k of [he.out,he.in,he.upout,he.upin])for(let i=0;i<4;i++)h.on(b,k,1.62+i*.14,.5).pad('gap',O,.1,.07,.02,.02,.004)
  slab(b.at([0,.205,1.82],[-PI/2-.04,0,0]),L,[[-.09,-.38],[-.09,.3],[0,.42],[.09,.3],[.09,-.38]],{t:.06,c:.024})
  barrel(b,2.0,2.42,.105,{bore:.6,mat:T,rings:[[2.24,.13,.05,S],[2.29,.125,.04,'nickel']],n:28});muzzle(b,2.42,.4)
  // Fore grip that doubles as a light.
  const g=b.at([0,-.28,1.8]);g.pad(G,O,.17,.2,.5,.05,.014);g.lens([0,0,.26],.06);for(const k of [-1,1])g.face([k*.085,0,0],'x',k).grille(O,.3,.1,3,M,.03)
}

// The long curved magazine. Slots in its sides show the rounds.
const WELL={at:[0,.3,.94],turn:[-.2,0,0]}
export function magazine(f){
  let c=f.at(WELL.at,WELL.turn).at([0,-.34,0])
  for(let i=0;i<4;i++){
    c.pad(i%2?D:M,[0,-.16,0],.21,.33,.33,.04,.012);c.pad(D,[0,-.315,0],.235,.05,.35,.03,.008)
    for(const k of [-1,1]){
      const q=c.face([k*.106,-.16,0],'x',k);q.pad('gap',[-k*.03,0,.0],.1,.22,.012,.02,.003)
      for(let j=0;j<3;j++)q.link('bronze',[-k*.03-.036,-.07+j*.07,.004],[-k*.03+.036,-.07+j*.07,.004],.022,.004,10)
      q.pad(i%2?M:D,[k*.1,0,.0],.03,.26,.02,.008,.003)
    }
    c=c.at([0,-.315,0],[-.085,0,0])
  }
  c.pad(L,[0,-.05,0],.27,.12,.4,.04,.014);c.pad(E,[0,-.125,0],.2,.03,.3,.02,.006)
}
// Slotted brake with an open bore. The steel round the slots is burnt blue.
function muzzle(b,z,l){
  b.hoop(F,[0,0,z+l*.5],'z',.1,.068,l,.008,28);b.disk('gap',[0,0,z+l*.3],'z',.07,.02,.002,24)
  for(const [k,r,d] of [[0,.15,.08],[.5,.142,.05],[1,.15,.08]])b.hoop(k?T:D,[0,0,z+l*k],'z',r,.075,d,.01,32)
  for(let i=0;i<6;i++){const a=i*PI/3;b.at([.127*Math.cos(a),.127*Math.sin(a),z+l*.5],[0,0,a]).pad(T,O,.04,.055,l*.94,.01,.004)}
}
// What slides when a gun fires: the bolt behind the ejection port, and the charging handle on it.
export const THROW=.22
export function bolt(f,s){
  const q=u.on(f,s>0?e.out:e.in,-.38,.56);q.pad('nickel',[-s*.1,.03,.014],.2,.13,.03,.02,.006)
  const h=u.on(f,s>0?e.in:e.out,-.36,.62);h.link('nickel',[s*.2,0,0],[s*.2,0,.15],.026,.006);h.disk(D,[s*.2,0,.17],'z',.042,.06,.01,16)
}

// The right gun, in the frame of the coupling: the locking plate faces -x, and the forearm is at +x.
const AT=[-.58,-.84,.3]
export const right={
  id:'smgR',name:'Right submachine gun',good:'Shreds anything close.',cost:'Reaches only 40 metres.',family:'stream',shots:null,kick:.6,hp:110,finishes:paint,
  weapon:{kind:'shell',damage:3.05,burst:8,gap:.05,cooldown:.3,spread:.035,speed:170,range:42,heat:4,kick:.09},
  muzzle:[AT[0],AT[1]+.86,AT[2]+2.86],tip:'front',
  joints:{front:{at:FRONT.map((n,i)=>n+AT[i])},bolt:{at:[AT[0],.0,0],move:{z:{recoil:-THROW}}}},
  parts:{bolt:{joint:'bolt',draw:f=>bolt(f.at(AT),-1)},body:{
    draw(f,hold){
      const g=f.at(AT);body(g,-1);magazine(g)
      // Shoe that the claws close over, and the bracket from it to the receiver.
      f.pad(M,[-.1,0,0],.2,.66,.88,.05,.016);
      f.hull(G,'x',[[-.36,0,.0,.62,.5,.1],[-.19,0,0,.74,.56,.12]],.018)
      for(const y of [-.24,.24])f.link('nickel',[-.2,y,-.34],[-.2,y,.34],.03)
      for(const z of [-.52,.5])f.at([-.3,.02,z]).pad(F,O,.2,.3,.12,.03,.01)
      // Ammunition comes in at the back.
      f.pad(G,[AT[0],.16,-.74],.42,.46,.3,.07,.018);f.pad('gap',[AT[0],.42,-.74],.26,.1,.2,.03,.006)
      if(hold)chute(f,[[AT[0],.44,-.74],[AT[0]+.02,.78,-.86],[AT[0]+.22,.92,-1.04],[(AT[0]+hold.feed[0])/2+.1,hold.feed[1]+.12,hold.feed[2]-.04],hold.feed],{w:.24,h:.13})
      else chute(f,[[AT[0],.44,-.74],[AT[0],.62,-.6],[AT[0]+.02,.66,-.3],[AT[0]+.02,.6,.0]],{w:.24,h:.13})
      if(!hold)return
      // Handle: an upright bar in the fist, carried from the receiver under it.
      const [x,y,z]=hold.grip
      f.at(hold.grip).disk('rubber',O,'y',.08,.62,.02,20);for(const k of [-1,1])f.at(hold.grip).disk(M,[0,k*.3,0],'y',.1,.06,.012,20)
      f.link(F,[x,y-.34,z],[AT[0]+.1,y-.34,z],.055);f.pad(F,[x,y-.34,z],.2,.1,.2,.04,.012);f.pad(G,[AT[0]+.16,y-.2,z],.16,.42,.26,.04,.014)
    },
    hit:[{box:[[AT[0],.02,.55],[.6,.8,2.5]]}]
  },front:{joint:'front',draw:f=>front(f.at(AT)),hit:[{capsule:[[AT[0],.02,1.8],[AT[0],.02,3]],r:.24}]}}
}
