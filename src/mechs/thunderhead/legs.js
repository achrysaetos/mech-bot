// Thighs, knees, greaves and boots, and the recoil spades.
import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {box, pins, spaced} from './kit.js'

export function thigh(f,s,length){
  const h=new Shell('y',[[.62,box(.68,-.54,.74,.22)],[.94,box(.84,-.68,.92,.26)],[length-.62,box(.88,-.7,.94,.26)],[length-.12,box(.68,-.54,.66,.22)]]),e=edges(h),cut=length-.8
  h.piece(f,'light',.62,cut,{bevel:.036}).piece(f,'graphite',cut+.045,length-.12,{bevel:.03}).band(f,'ivory',.7,.79,.014,.005)
  const q=h.on(f,e.up,1.18,.5);q.panel('armor',shape(.92,.56,.13),-.05,.034,.022,.026,.009);q.grille([-.16,0,.034],.42,.36,4,'mid',.05);q.slash(.2,0,.034,.055,.24,'ivory',2);pins(q,[[-.38,.18],[.38,.18],[-.38,-.18],[.38,-.18]],.034,.022)
  h.on(f,e.down,1.2,.5).grille(O,.7,.62,5,'frame',.07)
  for(const k of [e.upout,e.upin])h.rivets(f,k,1.0,[.5],.03).rivets(f,k,cut-.1,[.5],.03)
  h.on(f,e.in,1.2,.5).grille(O,.6,.5,4,'mid',.06)
}
export function knee(f){
  f.hull('dark','y',[[-.62,0,.12,.9,.64,.16],[-.2,0,.24,1.14,.94,.2],[.4,0,.14,1.04,.82,.2]],.024)
  // A pointed cap with a heavy brow.
  const k=f.at([0,.02,1.06],[-.04,0,0]);slab(k,'light',mirrorX([[.26,.74],[.66,.42],[.62,-.24],[.26,-.78]]),{t:.55,c:.14})
  k.panel('armor',mirrorX([[.14,.44],[.4,.24],[.36,-.16],[.14,-.48]]),-.05,.036,.022,.026,.009);k.slash(-.13,.06,.036,.07,.26,'ivory',3);pins(k,[[0,.36],[0,-.36]],.036,.024)
  const b=f.at([0,.68,.98],[-.72,0,0]);slab(b,'graphite',mirrorX([[.36,.2],[.44,-.02],[.28,-.18]]),{t:.2,c:.05});b.grille([0,.01,0],.4,.16,2,'mid',.035)
  for(const a of [-1,1]){
    const q=f.flip(a);q.panel('armor',[[-.52,-.22],[-.4,.34],[0,.5],[.4,.36],[.58,.04],[.42,-.36],[0,-.52],[-.38,-.42]],.64,.82,.036,.05,.014,'x');q.face([.82,0,.02],'x').hub(O,.29,'mid',8)
  }
}
export function shin(f,s,length){
  const h=new Shell('y',[[.0,box(.88,-.9,1.0,.28)],[.5,box(.98,-1.0,1.1,.32)],[1.5,box(.86,-.88,.92,.28)],[length-.22,box(.7,-.62,.72,.22)]]),e=edges(h)
  h.piece(f,'ivory',.0,.2,{bevel:.026,grow:.016}).piece(f,'light',.245,1.36,{bevel:.04}).piece(f,'graphite',1.405,length-.22,{bevel:.032})
  // Greave plate over the front with a vent, stepped like added armour.
  const g=f.at([0,1.04,1.13],[-.17,0,0]);slab(g,'light',mirrorX([[.34,.84],[.6,.52],[.68,-.36],[.46,-.66]]),{t:.24,c:.1})
  g.panel('armor',mirrorX([[.2,.56],[.38,.32],[.44,-.22],[.3,-.44]]),-.05,.034,.022,.026,.009);g.grille([0,.1,.034],.48,.4,5,'mid',.055);g.pad('gap',[0,-.27,.036],.42,.1,.03,.025,.004);g.pad('hot',[0,-.27,.05],.33,.045,.02,.012,.003);pins(g,[[-.24,.42],[.24,.42],[-.3,-.1],[.3,-.1]],.034,.022)
  // Side skirt that stands off the calf.
  const o=h.on(f,e.out,.86,.5,.2),t=s<0?o.flip(-1):o
  spaced(o,p=>{slab(p,'light',[[-.62,-.46],[-.7,.24],[-.46,.52],[.42,.52],[.68,.28],[.6,-.34],[.44,-.5],[-.5,-.5]],{t:.1,c:.045,under:null})},[[-.46,.32],[.46,.3],[-.44,-.34],[.44,-.32]],.13)
  t.code(0,.0,0,.36,'ivory','60')
  h.on(f,e.in,.82,.5).grille(O,.96,.56,4,'mid',.07)
  for(const k of [e.upout,e.upin,e.downout,e.downin])h.rivets(f,k,1.2,[.5],.032).rivets(f,k,1.56,[.5],.028).on(f,k,.1,.5,.016).bolt(0,0,0,.034)
  // Lugs that carry the hinge of the spade.
  const [x,y,z]=f.joint('spade.'+(s<0?'R':'L'))
  for(const k of [-1,1]){f.link('frame',[x+k*.36,y-.42,-.6],[x+k*.36,y,z],.12,.014,20);f.link('mid',[x+k*.36,y+.1,-.45],[x+k*.36,y,z],.075,.01,16)}
  // Calf radiator above the spade.
  const c=h.on(f,e.down,1.5,.5);c.pad('frame',O,1.1,.9,.16,.12,.024);c.grille([0,0,.08],.86,.66,6,'mid',.07)
}
// Recoil spade on the back of the calf. The hinge is the origin and the blade hangs down behind it.
export function spade(f){
  f.disk('frame',O,'x',.15,1.5,.02,28)
  for(const k of [-1,1]){
    const a=f.flip(k);a.disk('bronze',[.62,0,0],'x',.2,.1,.014,28);a.face([.76,0,0],'x').hub(O,.17,'mid',5)
    a.hull('graphite','y',[[-1.16,.5,-.1,.18,.24,.05],[-.5,.5,-.1,.18,.32,.05],[.02,.5,0,.16,.26,.05]],.016)
    a.ram([.24,-.02,-.02],[.3,-.98,-.12],.085)
  }
  const b=f.at([0,-1.3,-.16],[.12,PI,0])
  slab(b,'light',[[-.74,.36],[-.52,.56],[.52,.56],[.74,.36],[.78,-.28],[-.78,-.28]],{t:.15,c:.055});b.slash(-.36,.18,0,.08,.24,'ivory',2);b.slash(.3,.18,0,.08,.24,'ivory',2)
  for(const x of [-.5,0,.5])b.pad('mid',[x,.08,.03],.12,.8,.1,.03,.01)
  b.pad('graphite',[0,-.3,-.07],1.6,.24,.12,.03,.014)
  for(let i=0;i<5;i++)b.hull('frame','y',[[-.62,(i-2)*.34,-.07,.08,.04,.01],[-.4,(i-2)*.34,-.07,.22,.15,.03],[-.22,(i-2)*.34,-.07,.22,.17,.03]],.012)
}
// Wide, flat boots. Drawn on the floor under the ankle.
export function foot(f){
  f.disk('dark',[0,.84,0],'x',.44,1.3,.035,40);f.disk('bronze',[0,.88,0],'x',.32,1.46,.022,36)
  const S=(w,c)=>box(w,.0,.24,c),sole=new Shell('z',[[-1.36,S(.66,.06)],[-1.06,S(.84,.06)],[.5,S(.82,.06)],[1.5,S(1.0,.06)],[1.98,S(.96,.06)]])
  sole.stack(f,'rubber',[-.62,.12,.86,1.46],{gap:.07,bevel:.02})
  const H=(w,y1,c)=>box(w,.21,y1,c),body=new Shell('z',[[-1.3,H(.6,.6,.15)],[-1.0,H(.8,.92,.22)],[-.2,H(.8,1.02,.24)],[.6,H(.78,.94,.26)],[1.16,H(.88,.68,.2)]]),e=edges(body)
  body.piece(f,'graphite',-1.3,-.42,{bevel:.03}).piece(f,'graphite',-.375,1.16,{bevel:.03})
  // Three toes with their own caps.
  for(const [x,w] of [[-.64,.27],[0,.3],[.64,.27]]){
    const T=(k,y1,c)=>box(w*k,.2,y1,c).map(([u,v])=>[u+x,v]),toe=new Shell('z',[[1.02,T(1,.7,.1)],[1.76,T(1,.54,.1)],[2.08,T(.97,.44,.08)],[2.24,T(.93,.31,.04)]]),q=edges(toe)
    toe.piece(f,'ivory',1.02,1.14,{bevel:.014}).piece(f,'light',1.175,1.8,{bevel:.018}).piece(f,'graphite',1.835,2.24,{bevel:.016})
    toe.on(f,q.up,1.5,.5).pad('armor',O,w*1.1,.34,.05,.05,.01);toe.rivets(f,q.up,1.24,[.2,.8],.022)
  }
  const n=f.at([0,1.02,.74],[-.98,0,0]);slab(n,'light',mirrorX([[.5,.46],[.7,.12],[.56,-.46]]),{t:.3,c:.1});n.grille([0,.1,0],.62,.3,3,'mid',.055);n.slash(-.12,-.27,0,.055,.15,'ivory',3);pins(n,[[-.46,.08],[.46,.08]],0,.028)
  for(const k of [-1,1]){
    const a=f.flip(k)
    const p=a.at([.98,.56,-.24],[-.1,PI/2,0]);slab(p,'light',[[-.72,-.3],[-.78,-.04],[-.42,.42],[.34,.46],[.82,.18],[.84,-.3]],{t:.16,c:.06});p.hub([-.0,.08,0],.21,'mid',6);p.grille([.5,-.04,0],.36,.22,3,'mid',.045);pins(p,[[-.56,-.16],[-.36,.22]],0,.026)
    a.ram([.46,.62,-1.02],[.44,1.5,-.62],.085);a.hose('nickel',[[.38,.64,.36],[.42,1.0,.55],[.36,1.04,.8],[.3,.9,1.0]],.042)
    for(let i=0;i<4;i++)a.pad('rubber',[.87,.13,-.84+i*.52],.1,.15,.32,.04,.01)
  }
  f.face([0,.42,-1.31],'z',-1).grille(O,.44,.26,3,'mid',.06)
}
