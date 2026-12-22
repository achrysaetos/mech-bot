import {O} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin, ridge, gauntlet} from '../../mech/fittings.js'
import {hatch, taper, round} from './fittings.js'

const L='light',A='armor',B='bone',M='mid',F='frame',D='dark',G='graphite',PI=Math.PI

// Three thick bands that overlap down the arm. Each one is an outline across the shoulder, drawn out along Z.
const BANDS=[
  [[[-.95,.1],[-1,.85],[-.45,1.48],[.72,1.5],[1.44,.98],[1.66,.28],[1.44,.0],[-.6,-.02]],-1.55,1.62],
  [[[.0,.12],[.16,.4],[1.46,.48],[1.8,-.14],[1.56,-.64],[.2,-.42]],-1.36,1.42],
  [[[.32,-.56],[.46,-.28],[1.56,-.36],[1.78,-.9],[1.46,-1.32],[.5,-1.02]],-1.1,1.2]
]
function mantle(f,k,bands=BANDS){
  f.disk(F,[-.1,0,0],'x',.66,1.2,.03,40);f.disk('bronze',[-.66,0,0],'x',.56,.1,.014,36)
  const g=f.at(O,O,[k,k,k]),all=[]
  bands.forEach(([p,z0,z1],i)=>{
    const sh=new Shell('z',[[z0,taper(p,.74)],[z0+.34,p],[z1-.55,p],[z1,taper(p,.66,-.04,-.05)]]),e=edges(sh),mid=(z0+z1-.2)/2
    sh.piece(g,i%2?A:L,z0,mid+.5,{bevel:.034}).piece(g,i%2?A:L,mid+.545,z1,{bevel:.03})
    const out=sh.on(g,e.out,mid,.5)
    sh.rivets(g,e.out,mid-.55,[.25,.78],.03).rivets(g,e.out,z1-.36,[.5],.028)
    all.push({sh,e,mid,out,g})
  })
  return all
}
// Left: the shoulder that goes in first, with a rack of spare shells on top.
export function breacher(f){
  const [a,b,c]=mantle(f,1.18),g=a.g
  const face=a.sh.on(g,a.e.upout,a.mid-.02,.5)
  // Rack: five shells in clips on a dark tray.
  face.pad(D,[0,.02,.02],1.72,.72,.12,.08,.018)
  for(let i=0;i<5;i++){const q=face.at([(i-2)*.325,-.36,.2]);round(q,.145,.76);for(const y of [.2,.54])q.pad(F,[0,y,-.05],.33,.07,.2,.025,.008)}
  for(const x of [-1,1])face.pad(B,[x*.91,.02,.06],.09,.8,.2,.03,.01)
  // Outer face: a bone edge, then the marks on the bands below.
  a.out.pad(B,[0,-.27,.006],1.9,.1,.035,.025,.008)
  const n=b.sh.on(g,b.e.out,b.mid,.5)
  const top=a.sh.on(g,a.e.up,a.mid,.5);hatch(top.at([0,-.02,0]),1.3,.72,{bolts:.026}).grille(O,.86,.4,5,M,.06)
  n.pad(D,O,1.5,.2,.05,.06,.01);for(let i=0;i<7;i++)n.pad(M,[-.6+i*.2,0,.03],.09,.12,.03,.02,.005)
  c.sh.on(g,c.e.out,c.mid,.5).slash(-.34,0,0,.09,.34,B,5)
  // Prow: one thick bone plate that takes the hits when it charges.
  const p=g.at([.36,.62,1.76],[-.1,0,0])
  slab(p,B,[[-.84,-.46],[-.92,.36],[-.6,.8],[.56,.8],[1.02,.4],[1.08,-.16],[.7,-.66],[-.36,-.74]],{t:.46,c:.16})
  p.code(.03,.12,0,.74,D,'88');p.slash(-.2,-.46,0,.07,.2,D,4);pin(p,[[-.72,.36],[.82,.38],[.6,-.46],[-.6,-.38]],0,.034)
  g.face([.4,.5,-1.58],'z',-1).hub(O,.34,M,8)
}
// Right: smaller, open in front for the gun arm, with a recoil brace.
export function brace(f){
  const [a,b]=mantle(f,.84,BANDS.slice(0,2)),g=a.g
  const face=a.sh.on(g,a.e.upout,a.mid-.1,.5);const h=hatch(face,1.3,.56,{bolts:.026});h.grille([.2,0,0],.62,.32,4,M,.06);h.slash(-.5,0,0,.06,.24,B,3)
  a.out.pad(B,[0,-.27,.006],1.9,.1,.035,.025,.008);b.sh.on(g,b.e.out,b.mid,.5).slash(-.3,0,0,.07,.24,B,5)
  const top=a.sh.on(g,a.e.up,a.mid,.5);hatch(top,1.1,.66,{bolts:.026}).warning([0,0,0],1.8,B)
  const p=g.at([.34,.62,1.74],[-.1,0,0]);slab(p,A,[[-.7,-.34],[-.76,.3],[-.44,.66],[.5,.66],[.86,.3],[.84,-.14],[.5,-.44]],{t:.4,c:.13});p.hub([.04,.12,0],.34,M,8);pin(p,[[-.56,.24],[.62,.3]],0,.03)
  g.face([.4,.5,-1.58],'z',-1).hub(O,.32,M,8)
}
// Left forearm, elbow at the origin and wrist at y = -l.
export function forearm(f,s,l){
  f.hull(F,'y',[[-l-.05,.02,0,.8,.86,.22],[-1.7,.02,0,1.05,1.15,.28],[-.3,.02,0,1.05,1.15,.3],[.1,.02,0,.8,.9,.22]],.03)
  const h=new Shell('y',[[-l+.12,ridge(.6,-.62,.78,.2)],[-1.75,ridge(.8,-.82,1.0,.25)],[-.7,ridge(.74,-.76,.92,.24)],[-.12,ridge(.54,-.56,.6,.2)]])
  h.piece(f,B,-l+.12,-1.8,{bevel:.026,grow:.02}).piece(f,L,-1.75,-.72,{bevel:.04}).piece(f,A,-.67,-.12,{bevel:.03})
  const e=edges(h)
  for(const k of [e.upout,e.upin]){const q=hatch(h.on(f,k,-1.24,.5),.54,.8);q.grille([0,.08,0],.34,.42,5,M,.05);q.slash(-.12,-.27,0,.045,.12,B,3);h.rivets(f,k,-.42,[.25,.75],.028);h.on(f,k,-l+.25,.5,.02).slash(-.14,0,0,.06,.16,D,3)}
  const inn=hatch(h.on(f,e.in,-1.22,.5),.96,.8);inn.grille([.16,0,0],.44,.5,5,M,.055);inn.slash(-.32,0,0,.05,.22,B,2)
  h.on(f,e.down,-1.2,.5).grille(O,.6,.8,7,F,.07)
  f.disk(D,[0,-l+.02,0],'y',.46,.34,.03,36);f.disk('bronze',[0,-l-.12,0],'y',.42,.08,.014,32)
  const sp=f.at([0,-.2,-.82],[.22,PI,0]);slab(sp,L,[[-.32,-.62],[-.42,.1],[-.14,.86],[.14,.86],[.42,.1],[.32,-.62]],{t:.26,c:.08});sp.slash(-.1,.06,0,.05,.24,B,3);pin(sp,[[-.2,-.44],[.2,-.44]],0,.028)
}
export const hand=(f,s)=>{gauntlet(f,1.4);const b=f.at([.575,-.5,0],[0,PI/2,0]);slab(b,L,[[-.44,-.3],[-.5,.2],[-.3,.4],[.3,.4],[.5,.2],[.44,-.3]],{t:.14,c:.05});pin(b,[[-.32,-.14],[.32,-.14]],0,.024)}

// Legs. Local Y runs up the bone.
export function thigh(f,s,l){
  const t=new Shell('y',[[.72,ridge(.62,-.5,.74,.22)],[1.02,ridge(.8,-.66,.96,.27)],[1.85,ridge(.86,-.7,.96,.27)],[l-.08,ridge(.66,-.54,.66,.22)]])
  t.piece(f,L,.72,1.6,{bevel:.038}).piece(f,A,1.65,l-.08,{bevel:.032});const e=edges(t)
  for(const k of [e.upout,e.upin]){const q=hatch(t.on(f,k,1.26,.5),.56,.5,{out:.032});q.ticks([-.1,.06,0],.2,B);t.rivets(f,k,1.78,[.25,.75],.026)}
  t.band(f,B,.8,.92,.016,.005)
  const o=t.on(f,e.out,1.22,.5);o.grille(O,.66,.5,5,M,.07);f.face([.83,1.98,.06],'x').hub(O,.36,M,8);t.on(f,e.down,1.3,.5).grille(O,.62,.6,5,F,.07);t.on(f,e.in,1.3,.5).grille(O,.6,.44,4,M,.06)
}
// Kneecap: a blunt ram of bone on a dark carrier.
export function knee(f,s){
  f.hull(D,'y',[[-.62,0,.12,.86,.7,.18],[-.2,0,.24,1.14,1.0,.24],[.4,0,.16,1.06,.9,.22]],.024)
  // A tombstone of bone with a steel wear bar down the middle and a dark chin plate below it.
  const p=f.at([0,.1,1.06],[-.08,0,0])
  slab(p,B,mirrorX([[.24,.8],[.56,.5],[.66,-.06],[.4,-.52]]),{t:.5,c:.17})
  p.panel(A,mirrorX([[.13,.5],[.24,.34],[.24,-.2],[.13,-.36]]),-.05,.05,.022,.03,.012);p.slash(-.1,.07,.05,.055,.3,B,3)
  for(const x of [-1,1])p.slash(x*.4,-.1,0,.05,.14,D);pin(p,[[-.36,.36],[.36,.36],[-.26,-.36],[.26,-.36]],0,.026)
  const c=f.at([0,-.5,.9],[.34,0,0]);slab(c,G,mirrorX([[.42,.2],[.46,-.02],[.24,-.3]]),{t:.3,c:.08});c.grille([0,-.02,0],.42,.16,3,M,.04)
  for(const a of [-1,1]){const q=f.flip(a);q.panel(A,[[-.54,-.22],[-.42,.36],[0,.52],[.42,.38],[.6,.06],[.44,-.36],[0,-.54],[-.4,-.44]],.64,.82,.038,.055,.015,'x');q.face([.82,0,.02],'x').hub(O,.29,M,6)}
}
export function shin(f,s,l){
  // Boot shaft: narrow under the knee, very wide over the ankle.
  const b=new Shell('y',[[.12,ridge(.86,-.92,.56,.24)],[.36,ridge(.94,-1.0,.86,.27)],[.62,ridge(.98,-1.04,1.16,.3)],[1.5,ridge(.84,-.92,1.0,.27)],[2.2,ridge(.7,-.7,.84,.23)],[l-.28,ridge(.56,-.5,.64,.19)]])
  b.piece(f,B,.12,.34,{bevel:.026,grow:.02}).piece(f,L,.39,1.36,{bevel:.042}).piece(f,A,1.41,l-.28,{bevel:.034});const e=edges(b)
  // Two plates that meet on the front edge.
  for(const k of [e.upout,e.upin]){
    const q=hatch(b.on(f,k,.9,.5),.66,.66,{bolts:.024});q.grille([0,.06,0],.42,.32,4,M,.055);q.slash(-.14,-.2,0,.045,.1,B,3)
    b.rivets(f,k,1.26,[.12,.88],.028).rivets(f,k,.23,[.3,.7],.03).rivets(f,k,1.56,[.2,.8],.026)
  }
  const keel=f.at([0,1.52,1.08],[-.17,0,0]);slab(keel,L,mirrorX([[.16,.62],[.36,.2],[.3,-.42],[.1,-.86]]),{t:.4,c:.11});keel.pad('glow',[0,-.06,.004],.07,.42,.03,.025,.005);pin(keel,[[0,.4],[0,-.58]],0,.024)
  for(const k of [e.out,e.in]){
    const o=hatch(b.on(f,k,.88,.5),1.16,.66,{bolts:.026});if(k===e.out){o.hub([.3,0,0],.21,M,6);const t=s<0?o.flip(-1):o;t.code(s<0?.2:-.2,0,0,.34,B,'88')}else o.grille(O,.8,.42,5,M,.06)
    b.on(f,k,1.85,.5).grille(O,.6,.5,5,M,.06);b.rivets(f,k,1.26,[.1,.9],.026)
  }
  // Calf: ram pair and a recoil damper.
  const c=b.on(f,e.down,1.3,.5);c.pad(F,O,.86,1.2,.2,.12,.03);c.grille([0,.1,.1],.6,.7,6,M,.08)
  for(const z of [-1,1])f.ram([z*.56,.3,-.95],[z*.44,1.9,-.86],.085)
}
export function foot(f,s){
  const z=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+.02],[-w+.04,y0],[w-.04,y0],[w,y0+.02],[w,y1-c],[w-c,y1]]
  f.disk(D,[0,.8,0],'x',.46,1.2,.035,36);f.disk('bronze',[0,.84,0],'x',.33,1.34,.022,32)
  new Shell('z',[[-1.2,z(.56,0,.22,.06)],[-.9,z(.76,0,.24,.06)],[1.05,z(.74,0,.24,.06)]]).stack(f,'rubber',[-.3,.5],{gap:.08,bevel:.02})
  const body=new Shell('z',[[-1.15,z(.52,.2,.62,.16)],[-.8,z(.74,.2,.92,.2)],[-.1,z(.74,.2,.96,.22)],[.7,z(.72,.2,.88,.24)],[1.12,z(.7,.2,.66,.2)]])
  body.piece(f,F,-1.15,-.3,{bevel:.03}).piece(f,F,-.25,1.12,{bevel:.03})
  // Three blunt toes, each on its own knuckle.
  for(let i=-1;i<2;i++){
    const q=f.at([i*.46,0,.98],[0,i*.2,0]),w=i?.23:.25,long=i?1.12:1.3
    q.disk('bronze',[0,.42,.06],'x',.23,w*1.7,.02,28);q.disk(D,[0,.42,.06],'x',.17,w*2.1,.016,24)
    new Shell('z',[[.02,z(w-.02,.003,.2,.04)],[long-.22,z(w,.003,.2,.04)],[long-.04,z(w-.05,.03,.18,.04)]]).piece(q,'rubber',undefined,undefined,{bevel:.014})
    const t=new Shell('z',[[.12,z(w,.17,.72,.1)],[.55,z(w+.015,.17,.64,.1)],[long-.2,z(w,.17,.46,.09)],[long,z(w-.06,.17,.32,.06)]])
    t.piece(q,L,.12,long-.34,{bevel:.022}).piece(q,B,long-.31,long,{bevel:.018});const e=edges(t);t.rivets(q,e.up,.3,[.25,.75],.02);t.on(q,e.up,.62,.5).pad(D,O,.2,.24,.03,.04,.006)
  }
  for(const a of [-1,1]){
    const q=f.flip(a);q.panel(A,[[-.84,.34],[-.7,.82],[-.3,.94],[.45,.82],[.84,.6],[.84,.34]],.68,.82,.03,.045,.013,'x');q.face([.82,.6,-.2],'x').hub(O,.21,M,6);q.face([.82,.57,.42],'x').grille(O,.34,.2,3,M,.05)
    q.ram([.46,.6,-.96],[.44,1.5,-.74],.08);q.hose('nickel',[[.36,.6,.36],[.4,.98,.55],[.34,1.02,.8],[.28,.86,1.0]],.04)
  }
  const ins=f.at([0,.9,.86],[-1.0,0,0]);slab(ins,L,mirrorX([[.42,.24],[.6,.02],[.5,-.4]]),{t:.3,c:.09});ins.grille([0,-.06,0],.52,.26,3,M,.05)
  // Heel spur that digs in when the gun fires.
  slab(f.at([0,.46,-1.18],[-.2,PI,0]),A,mirrorX([[.24,.44],[.34,.1],[.2,-.36]]),{t:.3,c:.08})
}
