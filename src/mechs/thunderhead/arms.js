// Shoulders, forearms and hands.
import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {pins, hatch, eye, spaced} from './kit.js'

export function pauldron(f,s){
  f.disk('frame',[-.2,0,0],'x',.62,1.2,.03,40);f.disk('bronze',[-.66,0,0],'x',.56,.1,.014,40)
  f.hull('dark','z',[[-1.2,.27,.0,1.0,.8,.22],[-.9,.27,.0,1.5,1.1,.36],[.9,.27,-.02,1.5,1.1,.36],[1.2,.27,-.05,1.0,.8,.22]],.03)
  // A flat-topped box with a deep outer chamfer, in three bolted sections.
  const P=[[-.66,.02],[-.7,.5],[-.44,.88],[.76,.78],[1.22,.34],[1.24,-.4],[1.0,-.72],[.1,-.6]]
  const h=new Shell('z',[[-1.62,fit(P,.78,.74,.05,.04)],[-1.2,P],[.95,P],[1.62,fit(P,.76,.7,.07,-.02)]]),e=edges(h)
  h.piece(f,'light',-1.62,-.62,{bevel:.034}).piece(f,'light',-.575,.72,{bevel:.034}).piece(f,'light',.765,1.62,{bevel:.034})
  h.band(f,'ivory',.52,.63,.014,.005)
  const top=h.on(f,e.up,.0,.52);hatch(top,.92,.84,{rows:5,c:.13})
  eye(h.on(f,e.up,-1.0,.25),1.1);eye(h.on(f,e.up,-1.0,.78),1.1)
  for(const k of [e.up,e.upout,e.out])h.rivets(f,k,-.74,[.14,.86],.028).rivets(f,k,.9,[.14,.86],.028)
  h.on(f,e.up,1.1,.5).warning(O,1.5,'ivory')
  // Side armour that stands off the box, with the number of the mech.
  const plate=f.at([1.44,-.1,-.12],[0,PI/2,0])
  spaced(plate,g=>{
    slab(g,'light',[[-1.12,-.5],[-1.2,.36],[-.98,.56],[1.0,.56],[1.24,.3],[1.12,-.36],[.86,-.62],[-.94,-.62]],{t:.12,c:.05,under:null})
    const t=s<0?g.flip(-1):g
    t.code(.1*s,-.02,0,.56,'ivory','60');t.slash(-.82*s-.12,-.02,0,.07,.36,'ivory',2)
  },[[-.94,.36],[.98,.3],[-.88,-.42],[.8,-.42]])
  // Smoke dischargers on the front, a vent behind.
  const n=f.at([.36,.02,1.6]);n.pad('graphite',[0,0,-.02],1.0,.62,.14,.1,.02)
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const q=n.at([(i-1)*.3,(j-.5)*.28,.04],[-.24,.1*(i-1)+.16,0])
    q.disk('mid',[0,0,.09],'z',.12,.3,.016,24);q.hoop('frame',[0,0,.25],'z',.128,.085,.06,.01,24);q.disk('gap',[0,0,.243],'z',.088,.02,.004,20);q.disk(i===1?'amber':'ivory',[0,0,.05],'z',.124,.04,.008,24)
  }
  f.face([.34,.04,-1.62],'z',-1).grille(O,.92,.6,5,'mid',.07)
  // Two lames cover the top of the upper arm.
  for(let i=0;i<2;i++){
    const q=f.at([1.02-.06*i,-.92-.38*i,0],[0,PI/2,0]).at(O,[.14,0,0])
    slab(q,i?'armor':'graphite',[[-.98+.12*i,.22],[.98-.12*i,.22],[.9-.12*i,-.14],[.6,-.28],[-.6,-.28],[-.9+.12*i,-.14]],{t:.17,c:.055});pins(q,[[-.72+.08*i,.02],[.72-.08*i,.02]],0,.03);if(i)q.slash(-.16,-.04,0,.06,.18,'ivory',3)
    for(const k of [-1,1]){const g=f.at([.36,-.86-.34*i,k*(1.0-.08*i)],[k*.16,k<0?PI:0,0]);slab(g,'graphite',[[-.56,.2],[.56,.2],[.48,-.14],[.28,-.24],[-.28,-.24],[-.48,-.14]],{t:.17,c:.05});pins(g,[[-.36,.0],[.36,.0]],0,.026)}
  }
}

// Elbow at the origin, wrist at y=-length.
export function forearm(f,s,length){
  const L=length
  f.hull('frame','y',[[-L-.02,0,0,.7,.72,.18],[-L+.4,0,0,.96,1.04,.26],[-.3,0,0,1.0,1.06,.28],[.08,0,0,.76,.86,.22]],.03)
  const P=(w,z0,z1,c)=>[[-w,z1-c*1.2],[-w*.42,z1],[w*.42,z1],[w,z1-c*1.2],[w,z0+c],[w-c,z0],[-w+c,z0],[-w,z0+c]]
  const h=new Shell('y',[[-L+.1,P(.62,-.64,.8,.22)],[-L+.48,P(.76,-.8,.98,.26)],[-.72,P(.7,-.74,.9,.26)],[-.12,P(.54,-.56,.62,.22)]]),e=edges(h),m=-(L+.24)/2
  h.piece(f,'armor',-L+.1,-L+.2,{bevel:.02}).piece(f,'ivory',-L+.215,-L+.31,{bevel:.012}).piece(f,'light',-L+.345,-.74,{bevel:.038}).piece(f,'graphite',-.69,-.12,{bevel:.028})
  const v=h.on(f,e.up,m,.5);v.panel('armor',shape(.5,.74,.09),-.05,.034,.022,.026,.009);v.grille([0,.12,.034],.34,.32,4,'mid',.05);v.pad('gap',[0,-.22,.036],.32,.08,.03,.02,.004);v.pad('hot',[0,-.22,.048],.25,.035,.02,.01,.003)
  for(const k of [e.upout,e.upin]){const q=h.on(f,k,m-.02,.5);q.pad('armor',O,.2,.86,.05,.04,.01);pins(q,[[0,.3],[0,-.3]],.03,.026);h.rivets(f,k,-.42,[.5],.03)}
  const i=h.on(f,e.in,m,.5);i.grille(O,.66,.66,5,'mid',.07);h.rivets(f,e.in,-L+.4,[.15,.85],.026)
  h.on(f,e.down,m,.5).grille(O,.62,.78,6,'frame',.07)
  // Elbow guard.
  const g=f.at([0,-.1,-.76],[.2,PI,0]);slab(g,'light',[[-.34,-.56],[-.44,.06],[-.2,.72],[.2,.72],[.44,.06],[.34,-.56]],{t:.26,c:.085});g.slash(-.1,.1,0,.055,.22,'ivory',3);pins(g,[[-.2,-.38],[.2,-.38]],0,.03)
  f.disk('dark',[0,-L-.08,0],'y',.4,.3,.02,32);f.disk('bronze',[0,-L-.02,0],'y',.425,.06,.012,32)
}
export function hand(f){
  // A plate over the back of the fist.
  const b=f.at([.42,-.32,0],[0,PI/2,0]);slab(b,'light',[[-.34,-.24],[-.4,.12],[-.26,.27],[.26,.27],[.4,.12],[.34,-.24]],{t:.09,c:.04});b.slash(-.07,.02,0,.04,.14,'ivory',2);pins(b,[[-.26,.08],[.26,.08]],0,.022)
}
