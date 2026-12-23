// Shoulders, forearms and hands.
import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {pins, hatch, eye, spaced, seam, grab, rungs, lamp, patch} from './kit.js'

// Where a support box stands on the shoulder, in the frame of the pauldron: the middle of its underside.
export const DECK={at:[.16,.93,.06],tilt:.1}
export function pauldron(f,s){
  f.disk('frame',[-.2,0,0],'x',.62,1.2,.03,40);f.disk('bronze',[-.66,0,0],'x',.56,.1,.014,40)
  // A flat-topped box with a deep outer chamfer, in three bolted sections.
  const P=[[-.66,.02],[-.7,.5],[-.44,.88],[.76,.78],[1.22,.34],[1.24,-.4],[1.0,-.72],[.1,-.6]]
  const h=new Shell('z',[[-1.62,fit(P,.78,.74,.05,.04)],[-1.2,P],[.95,P],[1.62,fit(P,.76,.7,.07,-.02)]]),e=edges(h)
  h.piece(f,'light',-1.62,-.62,{bevel:.04}).piece(f,'light',-.575,.72,{bevel:.04}).piece(f,'light',.765,1.62,{bevel:.04})
  h.band(f,'ivory',.52,.63,.014,.005)
  for(const k of [e.up,e.upout,e.out])h.rivets(f,k,-.74,[.14,.86],.028).rivets(f,k,.9,[.14,.86],.028)
  h.on(f,e.up,1.1,.5).warning(O,1.5,'ivory')
  for(const [k,x] of [[e.upout,.3],[e.out,.36]])seam(h.on(f,k,-1.0,.5),[-.01,-x],[.01,x])
  patch(h.on(f,e.upout,1.3,.5),-.2,-.16,.2,.17,'shade');patch(h.on(f,e.out,1.3,.5),-.22,-.02,.2,.26)
  patch(h.on(f,e.upout,.1,.5),-.46,-.21,.02,.2);patch(h.on(f,e.upin,-.1,.5),-.3,-.13,.42,.13,'shade');patch(h.on(f,e.upin,-1.05,.5),-.16,-.13,.2,.12)
  eye(h.on(f,e.up,-1.12,.25),1.1);eye(h.on(f,e.up,-1.12,.78),1.1)
  // The deck for a support box: a level ring of steel with four locks, a guide rail on each side and a data plug.
  const d=f.at([DECK.at[0],DECK.at[1],DECK.at[2]],[-PI/2,DECK.tilt,0])
  d.plate('graphite','z',shape(1.04,1.12,.14),-.2,0,.02);d.border('mid',shape(.92,1.0,.12),-.002,.028,.07,.008)
  for(const x of [-1,1])for(const y of [-1,1]){const q=d.at([x*.43,y*.46,.01]);q.pad('dark',[0,0,.03],.13,.13,.08,.03,.01);q.bolt(0,0,.07,.036)}
  d.disk('nickel',[0,-.24,.012],'z',.09,.05,.01,20);d.disk('gap',[0,-.24,.03],'z',.06,.03,.004,16)
  // Side armour that stands off the box, with the number of the mech.
  const plate=f.at([1.44,-.1,-.12],[0,PI/2,0])
  spaced(plate,g=>{
    slab(g,'light',[[-1.12,-.5],[-1.2,.36],[-.98,.56],[1.0,.56],[1.24,.3],[1.12,-.36],[.86,-.62],[-.94,-.62]],{t:.12,c:.05,under:null})
    const t=s<0?g.flip(-1):g
    t.code(.1*s,-.02,0,.56,'ivory','60');t.slash(-.82*s-.12,-.02,0,.07,.36,'ivory',2)
    seam(g,[-.62,-.6],[-.62,.1],[-.72,.2],[-.72,.54]);seam(g,[.64,-.6],[.64,.54]);seam(g,[-.62,-.35],[.64,-.35]);rungs(g.at([-.92,0,0]),3,-.36,{w:.3,out:.1});patch(g,.71,-.28,1.02,.2,'shade')
  },[[-.94,.36],[.98,.3],[-.88,-.42],[.8,-.42]])
  // Riders hold on to a bar along the outer edge of the roof.
  const r=h.on(f,e.upout,-.0,.32);grab(r,[-1.05,0,.16],[-.2,0,.16],{feet:3});grab(r,[.2,0,.16],[.86,0,.16],{feet:2})
  // Work lamp and a towing eye on the front, a vent behind.
  const n=f.at([.36,.02,1.6]);n.pad('graphite',[0,0,-.02],1.0,.62,.14,.1,.02);n.border('mid',shape(.96,.58,.09),.04,.07,.05,.008)
  lamp(n.at([-.24,.06,.1]),.13);n.grille([.2,.0,.05],.38,.38,4,'mid',.05);eye(n.at([-.24,-.2,.05]),.8)
  f.face([.34,.04,-1.62],'z',-1).grille(O,.92,.6,5,'mid',.07)
  // Two lames cover the top of the upper arm.
  for(let i=0;i<2;i++){
    const q=f.at([1.02-.06*i,-.92-.38*i,0],[0,PI/2,0]).at(O,[.14,0,0])
    slab(q,i?'armor':'graphite',[[-.98+.12*i,.22],[.98-.12*i,.22],[.9-.12*i,-.14],[.6,-.28],[-.6,-.28],[-.9+.12*i,-.14]],{t:.17,c:.055});pins(q,[[-.72+.08*i,.02],[.72-.08*i,.02]],0,.03);if(i)q.slash(-.16,-.04,0,.06,.18,'ivory',3)
    for(const k of [-1,1]){const g=f.at([.36,-.86-.34*i,k*(1.0-.08*i)],[k*.16,k<0?PI:0,0]);slab(g,'graphite',[[-.56,.2],[.56,.2],[.48,-.14],[.28,-.24],[-.28,-.24],[-.48,-.14]],{t:.17,c:.05});pins(g,[[-.36,.0],[.36,.0]],0,.026)}
  }
}

const P=(w,z0,z1,c)=>[[-w,z1-c*1.2],[-w*.42,z1],[w*.42,z1],[w,z1-c*1.2],[w,z0+c],[w-c,z0],[-w+c,z0],[-w,z0+c]]
function guard(f){
  const g=f.at([0,-.1,-.76],[.2,PI,0]);slab(g,'light',[[-.34,-.56],[-.44,.06],[-.2,.72],[.2,.72],[.44,.06],[.34,-.56]],{t:.26,c:.085});g.slash(-.1,.1,0,.055,.22,'ivory',3);pins(g,[[-.2,-.38],[.2,-.38]],0,.03)
}
// Left forearm. Elbow at the origin, wrist at y=-length.
export function forearm(f,s,length){
  const L=length
  const h=new Shell('y',[[-L+.1,P(.62,-.64,.8,.22)],[-L+.48,P(.76,-.8,.98,.26)],[-.72,P(.7,-.74,.9,.26)],[-.12,P(.54,-.56,.62,.22)]]),e=edges(h),m=-(L+.24)/2
  h.piece(f,'armor',-L+.1,-L+.2,{bevel:.02}).piece(f,'ivory',-L+.215,-L+.31,{bevel:.012}).piece(f,'light',-L+.345,-.74,{bevel:.04}).piece(f,'graphite',-.69,-.12,{bevel:.032})
  const v=h.on(f,e.up,m,.5);hatch(v,.5,.74,{rows:0,c:.09});v.grille([0,.06,.034],.34,.42,5,'mid',.05)
  for(const k of [e.upout,e.upin]){const q=h.on(f,k,m-.02,.5);q.pad('armor',O,.2,.86,.05,.04,.01);pins(q,[[0,.3],[0,-.3]],.03,.026);h.rivets(f,k,-.42,[.5],.03)}
  const i=h.on(f,e.in,m,.5);i.grille(O,.66,.66,5,'mid',.07);h.rivets(f,e.in,-L+.4,[.15,.85],.026)
  h.on(f,e.down,m,.5).grille(O,.62,.78,6,'frame',.07);patch(h.on(f,e.out,m,.5),-.3,-.3,.32,.32,'shade')
  guard(f)
  f.disk('dark',[0,-L-.08,0],'y',.4,.3,.02,32);f.disk('bronze',[0,-L-.02,0],'y',.425,.06,.012,32)
}

// Right forearm: an armoured cowl over the elbow, and in front of it the steel ring that a gun locks to.
// RING is the way from the elbow to the middle of the ring, SEAT from the axis of the arm to its flat face,
// and FEED the middle of the hole for the ammunition socket: along the arm, up, and out from the axis.
export const RING=1.42, SEAT=.86, FEED=[.44,.04,.74]
export function gunarm(f,s,length){
  const L=length
  const h=new Shell('y',[[-.86,P(.7,-.74,.9,.26)],[-.66,P(.74,-.78,.95,.28)],[-.12,P(.54,-.56,.62,.22)]]),e=edges(h)
  h.piece(f,'light',-.86,-.3,{bevel:.04}).piece(f,'graphite',-.255,-.12,{bevel:.026})
  const v=h.on(f,e.up,-.58,.5);hatch(v,.5,.42,{rows:3,c:.08})
  for(const k of [e.upout,e.upin])h.rivets(f,k,-.4,[.5],.03).rivets(f,k,-.74,[.5],.03)
  h.on(f,e.in,-.56,.5).grille(O,.62,.4,3,'mid',.07);h.on(f,e.down,-.56,.5).grille(O,.6,.4,3,'frame',.07)
  // The hole for the ammunition, with a thick rim.
  const [along,up,out]=FEED,q=f.at([out,-along,up],[0,PI/2,0])
  q.disk('graphite',[0,0,-.08],'z',.33,.18,.03,32);for(let i=0;i<8;i++){const a=(i+.5)*PI/4;q.bolt(.285*Math.cos(a),.285*Math.sin(a),.01,.026)}
  guard(f)
  // The ring: two flanges, teeth between them and a flat seat on the outer side.
  for(const y of [-RING-.44,-RING+.44]){
    f.disk('graphite',[0,y,0],'y',.79,.13,.03,40);f.disk('nickel',[0,y+(y<-RING?.075:-.075),0],'y',.72,.03,.008,40)
    for(let i=0;i<10;i++){const a=(i+.5)*PI/5;f.at([.755*Math.cos(a),y+(y<-RING?-.065:.065),.755*Math.sin(a)]).face(O,'y',y<-RING?-1:1).bolt(0,0,0,.03)}
  }
  f.disk('dark',[0,-RING,0],'y',.64,.8,.02,40)
  for(let i=0;i<18;i++){const a=i*PI/9;f.at([.66*Math.cos(a),-RING,.66*Math.sin(a)],[0,-a,0]).pad('mid',O,.1,.7,.12,.02,.01)}
  const t=f.at([SEAT,-RING,0],[0,PI/2,0])
  t.plate('graphite','z',shape(.82,1.02,.1),-.32,0,.022)
  t.slash(-.3,.445,0,.03,.07,'ivory',4);t.slash(.12,.445,0,.03,.07,'ivory',4)
  // Armour over the top and the inner side of the ring, on posts.
  const top=f.at([0,-RING,1.0]);spaced(top,g=>{
    slab(g,'light',[[-.42,-.5],[-.5,-.36],[-.5,.34],[-.36,.48],[.36,.48],[.5,.34],[.5,-.36],[.42,-.5]],{t:.12,c:.05,under:null});g.flip(s).code(0,.12,0,.24,'ivory','60');g.flip(s).warning([0,-.2,0],1.6,'ivory')
  },[[-.34,.34],[.34,.34],[-.34,-.36],[.34,-.36]],.14)
  const inner=f.at([-1.0,-RING,.0],[0,-PI/2,0]);spaced(inner,g=>{
    slab(g,'light',[[-.44,-.5],[-.52,-.36],[-.52,.34],[-.38,.48],[.38,.48],[.52,.34],[.52,-.36],[.44,-.5]],{t:.12,c:.05,under:null});g.grille(O,.5,.5,4,'mid',.05)
  },[[-.36,.34],[.36,.34],[-.36,-.36],[.36,-.36]],.14)
  f.disk('dark',[0,-L-.02,0],'y',.42,.3,.02,32);f.disk('bronze',[0,-L-.12,0],'y',.445,.06,.012,32)
}
export function hand(f){
  // A plate over the back of the fist.
  const b=f.at([.42,-.32,0],[0,PI/2,0]);slab(b,'light',[[-.34,-.24],[-.4,.12],[-.26,.27],[.26,.27],[.4,.12],[.34,-.24]],{t:.09,c:.04});b.slash(-.07,.02,0,.04,.14,'ivory',2);pins(b,[[-.26,.08],[.26,.08]],0,.022)
}
