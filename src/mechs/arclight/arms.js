import {O, PI} from '../../mech/forge.js'
import {Shell, slab, fit} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {cowl, toward, windings} from './shapes.js'

// The shoulder is a lamp under a deep hood. The lens faces +z, and .3,.16 is its axis.
const RIM=[[-.6,-.7],[.5,-.8],[1.0,-.42],[1.14,.4],[.9,1.08],[.1,1.18],[-.62,.84],[-.74,-.2]]
const rim=k=>fit(RIM,k,k,.3,.16)
export function pauldron(f,s){
  const drum=new Shell('z',[[-1.42,rim(.6)],[-1.16,rim(.86)],[-.1,rim(1)],[.5,rim(1)]])
  drum.piece(f,'graphite',-1.42,-.92,{bevel:.03}).piece(f,'light',-.5,.3,{bevel:.035})
  const c=f.at([.3,.16,0])
  c.disk('dark',[0,0,-.7],'z',.8,.5,.02,40);windings(c,'copper',-.84,-.58,3,.88,.76,.09)
  // The hood reaches out over the top and the outer side, and stays short below.
  const reach=[-.42,-.4,-.16,.32,.74,.62,.02,-.34],mouth=(k,out=0)=>rim(k).map(([x,y],i)=>[x,y,.98+reach[i]+out])
  cowl(f,'light',[rim(1.04).map(p=>[...p,.34]),mouth(1.04)],.09)
  cowl(f,'graphite',[rim(.93).map(p=>[...p,.36]),mouth(.93,-.05)],.05)
  lamp(c.at([0,.02,.4]))
  // A plate on the outside carries the number, one on top the vents.
  const out=drum.on(f,toward(drum,[1,0]),-.1,.5,.13),mark=s<0?out.flip(-1):out
  slab(out,'armor',[[-.62,-.3],[-.62,.3],[-.5,.42],[.36,.42],[.56,.2],[.56,-.24],[.38,-.42],[-.5,-.42]],{t:.2,c:.06})
  mark.code(-.02,.0,0,.46,'ceramic','21');pin(out,[[-.5,.28],[.38,.26],[.36,-.28],[-.5,-.28]],0,.028)
  const top=drum.on(f,toward(drum,[.1,1]),-.1,.5,.1)
  slab(top,'armor',[[-.34,-.34],[-.34,.24],[-.2,.38],[.2,.38],[.34,.24],[.34,-.34]],{t:.16,c:.05});top.grille([0,0,0],.4,.42,4,'mid',.05)
  const edge=toward(drum,[.75,.65])
  drum.rivets(f,edge,-.36,[.15,.85],.026).rivets(f,edge,.18,[.15,.85],.026)
  drum.on(f,edge,-.1).flip(s).warning(O,1.3,'ceramic')
  f.face([.3,.16,-1.42],'z',-1).hub(O,.42,'mid',8)
  // Trunnion on the inner side, and two plates that hang over the upper arm.
  f.disk('frame',[-.42,0,0],'x',.46,.5,.03,32);f.disk('copper',[-.65,0,0],'x',.42,.1,.014,32)
  for(let i=0;i<2;i++){
    const q=f.at([1.2-.09*i,-.62-.34*i,-.08],[0,PI/2,0])
    slab(q,i?'graphite':'light',[[-.66+.08*i,.22],[.66-.08*i,.22],[.6-.08*i,-.12],[.4,-.26],[-.4,-.26],[-.6+.08*i,-.12]],{t:.16,c:.05})
    pin(q,[[-.46+.06*i,.04],[.46-.06*i,.04]],0,.028)
  }
}
// A stepped lens. Most of it is dark glass, so the burning point in the middle reads as a lamp.
function lamp(f){
  f.disk('dark',[0,0,-.06],'z',.78,.3,.02,40)
  f.hoop('ceramic',[0,0,.14],'z',.74,.62,.12,.02,40)
  for(let i=0;i<8;i++){const a=(i+.5)*PI/4;f.bolt(.68*Math.cos(a),.68*Math.sin(a),.2,.026)}
  f.disk('glass',[0,0,.1],'z',.63,.06,.01,40)
  f.hoop('signal',[0,0,.13],'z',.56,.525,.04,.006,40)
  for(const [r,w] of [[.45,.035],[.35,.03]])f.hoop('graphite',[0,0,.14],'z',r,r-w,.06,.01,36)
  f.hoop('copper',[0,0,.16],'z',.24,.17,.12,.014,32)
  f.disk('hot',[0,0,.15],'z',.14,.08,.02,28)
  for(let i=0;i<3;i++)f.at([0,0,.17],[0,0,PI/2+i*2*PI/3]).pad('frame',[.42,0,0],.38,.055,.08,.014,.006)
}
const cuff=(w,back,front,sweep,cut)=>[[-w,front-sweep],[0,front],[w,front-sweep],[w,back+cut],[w-cut,back],[-w+cut,back],[-w,back+cut]]
export function forearm(f){
  const h=new Shell('y',[[-1.56,cuff(.5,-.52,.66,.16,.16)],[-1.3,cuff(.62,-.64,.78,.2,.2)],[-.55,cuff(.58,-.62,.74,.2,.2)],[-.12,cuff(.42,-.44,.5,.14,.14)]])
  h.piece(f,'ceramic',-1.56,-1.34,{bevel:.024}).piece(f,'light',-1.29,-.56,{bevel:.036}).piece(f,'graphite',-.5,-.12)
  for(const k of [-1,1]){
    const a=f.flip(k),e=toward(h,[.45,.9]),q=h.on(a,e,-.92)
    q.panel('armor',[[-.19,-.26],[-.21,.16],[-.1,.28],[.19,.28],[.19,-.16],[.08,-.26]],-.045,.032,.02,.024,.008)
    q.grille([0,.05,.032],.24,.26,4,'mid',.045);q.pad('signal',[0,-.17,.032],.2,.036,.024,.011,.004)
    h.rivets(a,e,-.3,[.25,.75],.024);h.on(a,e,-1.45).slash(-.1,0,0,.045,.12,'graphite',3)
  }
  const out=h.on(f,toward(h,[-1,0]),-.92)
  out.panel('armor',[[-.4,-.26],[-.4,.18],[-.28,.28],[.28,.28],[.4,.18],[.4,-.26]],-.045,.032,.02,.024,.008);out.warning([0,.02,.032],1.4,'ceramic')
  h.on(f,toward(h,[0,-1]),-.9).grille(O,.6,.5,5,'frame',.07)
}
// In place of the right forearm. The elbow is the origin and the muzzle points along +z.
export const MUZZLE=4.6
export function cannon(f){
  f.hull('frame','z',[[-.34,0,0,.5,.62,.14],[-.1,0,0,.66,.8,.18],[.5,0,0,.72,.86,.2]],.03)
  const P=[[-.52,-.72],[.52,-.72],[.74,-.44],[.74,.42],[.44,.78],[-.44,.78],[-.74,.42],[-.74,-.44]]
  const box=new Shell('z',[[.2,fit(P,.74)],[.42,P],[1.3,P],[1.56,fit(P,.8)]])
  box.piece(f,'graphite',.2,.62,{bevel:.03}).piece(f,'light',.68,1.56,{bevel:.036})
  for(const k of [-1,1]){
    const a=f.flip(k),o=box.on(a,toward(box,[1,0]),1.02)
    o.panel('armor',[[-.27,-.3],[-.27,.2],[-.17,.3],[.27,.3],[.27,-.18],[.17,-.3]],-.05,.034,.022,.026,.009)
    o.grille([0,.06,.034],.36,.3,4,'mid',.05);o.pad('signal',[0,-.2,.034],.3,.045,.026,.013,.004)
    box.rivets(a,toward(box,[1,0]),.52,[.2,.8],.028).rivets(a,toward(box,[.6,.6]),1.4,[.25,.75],.024)
    box.on(a,toward(box,[.6,.6]),1.02).slash(-.1,0,0,.05,.16,'ceramic',3)
  }
  // A blade along the top, and capacitors slung underneath.
  const top=box.on(f,toward(box,[0,1]),1.0,.5,.16)
  slab(top,'light',[[-.26,-.62],[-.3,.3],[-.16,.66],[.16,.66],[.3,.3],[.26,-.62]],{t:.22,c:.07});top.grille([0,.0,0],.26,.56,5,'mid',.05)
  for(const k of [-1,0,1]){
    const c=f.at([k*.46,-.94-(k?0:.16),0])
    c.disk('graphite',[0,0,.24],'z',.24,1.3,.03,28)
    for(const z of [-.32,.8])c.disk('ceramic',[0,0,z],'z',.262,.2,.03,28)
    for(const z of [-.02,.24,.5])c.disk('copper',[0,0,z],'z',.256,.07,.012,28)
    c.disk('nickel',[0,0,-.46],'z',.13,.12,.014,20);c.disk('signal',[0,0,.92],'z',.12,.05,.01,20)
    f.pad('frame',[k*.4,-.76,.3],.26,.2,.5,.04,.012)
    c.hose('copper',[[0,-.0,-.5],[0,.08,-.74],[k*-.06,.42,-.72],[k*-.1,.78,-.3]],.05)
  }
  // Ceramic collar.
  f.disk('dark',[0,0,1.72],'z',.46,.5,.02,32)
  for(let i=0;i<3;i++)f.turn('ceramic',[0,0,1.62+i*.12],'z',[[.4,-.045],[.62,-.045],[.655,-.015],[.62,.02],[.46,.045],[.4,.045]],36)
  f.disk('graphite',[0,0,2.03],'z',.7,.16,.03,8);f.disk('nickel',[0,0,2.13],'z',.6,.05,.01,36)
  // The plasma burns inside the coils, between four rails that open towards the muzzle.
  f.turn('signal',O,'z',[[.16,2.1],[.27,2.35],[.29,3.6],[.36,3.95],[.28,4.26],[.06,4.44]],28)
  for(let i=0;i<8;i++)f.hoop('copper',[0,0,2.34+i*.2],'z',.55+.022*i,.4+.016*i,.125,.03,36)
  // The muzzle: an armoured ring that ties the rails together, with a ceramic throat.
  const ring=f.at(O,[0,0,PI/8])
  ring.hoop('graphite',[0,0,3.98],'z',.98,.66,.12,.03,8);ring.hoop('light',[0,0,4.24],'z',1.1,.74,.4,.075,8);ring.hoop('graphite',[0,0,4.48],'z',1.0,.72,.1,.025,8)
  f.hoop('dark',[0,0,4.24],'z',.78,.62,.44,.03,40);f.hoop('ceramic',[0,0,4.5],'z',.8,.66,.1,.03,40);f.hoop('signal',[0,0,4.4],'z',.64,.585,.04,.008,40)
  for(let i=0;i<4;i++){const q=f.at(O,[0,0,i*PI/2]);q.face([0,1.02,4.24],'y').panel('armor',[[-.24,-.12],[-.24,.12],[.24,.12],[.24,-.12]],-.03,.03,.02,.02,.008)}
  for(let i=0;i<4;i++){
    const g=f.at(O,[0,0,PI/4+i*PI/2])
    g.hull('graphite','z',[[1.98,0,.56,.3,.24,.05],[2.3,0,.62,.34,.26,.06],[4.0,0,.79,.3,.28,.06],[4.3,0,.82,.3,.3,.06]],.02)
    g.hull('light','z',[[2.2,0,.8,.42,.16,.05],[2.42,0,.86,.5,.2,.07],[3.06,0,.925,.5,.2,.07]],.022)
    g.hull('light','z',[[3.12,0,.93,.5,.2,.07],[3.66,0,.98,.46,.2,.07],[3.88,0,.98,.34,.16,.05]],.022)
    g.hull('ceramic','z',[[4.4,0,.88,.36,.3,.07],[4.66,0,.88,.34,.28,.07]],.02)
    g.hull('nickel','z',[[4.6,0,.88,.24,.18,.04],[4.76,0,.88,.22,.16,.04]],.012)
    g.pad('copper',[0,.63,3.3],.1,.1,1.5,.02,.01)
    g.face([0,.965,2.6],'y').bolt(0,0,0,.03);g.face([0,1.06,3.4],'y').bolt(0,0,0,.03)
  }
}
// On the outside of the left forearm. Same frame as the cannon. An arc jumps between its two tines.
export const TINES=3.2
export function projector(f){
  const p=f.at([.82,.04,0])
  p.hull('dark','z',[[.42,-.18,0,.4,.5,.1],[1.5,-.18,0,.4,.5,.1]],.024)
  const P=[[-.2,-.36],[.14,-.36],[.28,-.22],[.28,.22],[.14,.36],[-.2,.36]]
  const box=new Shell('z',[[.3,fit(P,.8)],[.46,P],[1.36,P],[1.52,fit(P,.8)]])
  box.piece(p,'graphite',.3,.7,{bevel:.022}).piece(p,'light',.75,1.52,{bevel:.026})
  const o=box.on(p,toward(box,[1,0]),1.08);o.grille(O,.42,.26,3,'mid',.05);o.pad('signal',[0,.17,0],.3,.036,.024,.011,.004)
  p.disk('frame',[0,0,1.58],'z',.38,.16,.02,24)
  for(const k of [-1,1]){
    const g=p.at([.02,k*.24,1.6])
    for(let i=0;i<4;i++)g.turn('ceramic',[0,0,.1+i*.11],'z',[[.1,-.04],[.205-.01*i,-.04],[.222-.01*i,-.015],[.205-.01*i,.012],[.125,.04],[.1,.04]],24)
    g.disk('nickel',[0,0,.27],'z',.108,.66,.012,20);g.disk('copper',[0,0,.54],'z',.15,.1,.014,20)
    p.hull('nickel','z',[[2.14,.02,k*.24,.15,.16,.035],[2.42,.02,k*.35,.17,.17,.04],[2.86,.02,k*.35,.14,.15,.035],[3.24,.02,k*.17,.06,.07,.015]],.01)
  }
  const spark=[[.02,-.29,2.76],[.1,-.15,2.88],[-.04,-.04,2.76],[.08,.1,2.9],[.02,.29,2.78]]
  for(let i=0;i<4;i++)p.link('hot',spark[i],spark[i+1],.03,.005,8)
  p.hose('copper',[[-.1,.3,.5],[-.12,.5,.36],[-.3,.52,.2],[-.46,.36,.1]],.045)
}
