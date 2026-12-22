import {O, PI} from '../../mech/forge.js'
import {slab, mirrorX} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {arch, insulator} from './shapes.js'

// Two breast plates in a steep V round the arc column, under a high collar.
export function chest(f,s){
  column(f.at([0,7.86,1.84],[-.1,0,0]))
  f.hull('dark','z',[[.5,0,7.0,1.5,.62,.18],[1.3,0,6.98,1.2,.5,.16],[1.72,0,7.0,.7,.36,.12]],.03)
  for(const k of [-1,1]){
    const a=f.flip(k)
    const pec=a.at([1.12,8.3,1.62],[-.2,.42,0])
    slab(pec,'light',[[-.66,-.78],[-.66,.3],[-.38,.58],[.86,.62],[1.3,.3],[1.24,-.02],[.62,-.36],[-.3,-1.0]],{t:.7,c:.13})
    pec.panel('armor',[[-.44,-.5],[-.44,.18],[-.26,.36],[.24,.36],[.24,.04],[.02,-.2],[.02,-.42],[-.22,-.68]],-.05,.036,.022,.027,.01)
    pec.grille([-.2,.08,.036],.3,.36,4,'mid',.05)
    pec.hub([.62,.24,0],.14,'mid',5)
    pec.at([.46,-.06,0]).flip(k).warning(O,1.2)
    pin(pec,[[-.36,-.5],[-.36,.24],[.16,.28]],.036,.02)
    pin(pec,[[.98,.4],[1.08,.1],[.62,-.16]],0,.026)
    // The strap from the collar to the shoulder overlaps the breast plate.
    const strap=a.at([1.3,9.08,.72],[-.86,.2,-.12])
    slab(strap,'light',[[-.78,-.5],[-.7,.62],[.46,.74],[.94,.34],[.84,-.36],[.44,-.62]],{t:.36,c:.11})
    strap.panel('armor',[[-.5,-.26],[-.44,.36],[.28,.44],[.56,.2],[.5,-.2],[.26,-.36]],-.05,.032,.022,.024,.009)
    for(let i=0;i<4;i++)strap.at([-.2+i*.17,.04,.03],[0,0,-.12]).pad('gap',O,.07,.42,.02,.02,.004)
    pin(strap,[[-.58,-.34],[-.56,.46],[.7,.26]],0,.024)
    // Ribs step down and in to the belly.
    for(let i=0;i<3;i++){
      const r=a.at([1.06-.15*i,7.36-.26*i,1.5-.1*i],[.24,.5,.36])
      slab(r,i?'graphite':'armor',[[-.6+.06*i,-.12],[-.54+.06*i,.12],[.66-.1*i,.12],[.8-.1*i,0],[.64-.1*i,-.12]],{t:.4,c:.05})
      pin(r,[[.46-.08*i,0],[-.38+.05*i,0]],0,.022)
    }
    // Flank: an intake between the ribs and the back.
    const side=a.face([1.74,7.5,.05],'x')
    side.pad('graphite',O,1.24,.92,.26,.18,.03)
    side.grille([0,.02,.13],.9,.6,5,'mid',.09)
    a.disk('copper',[1.98,8.196,-.119],'x',.54,.1,.014,36)
    // Collar: a blade beside the head that climbs to the back.
    const blade=a.at([1.0,9.1,-.02],[.1,PI/2-.34,.1])
    slab(blade,'armor',[[-.86,-.36],[-.74,-.04],[.34,.34],[.84,.42],[.94,.2],[.9,-.36]],{t:.17,c:.05})
    blade.slash(.36,.0,0,.05,.18,'ceramic',3)
    pin(blade,[[-.56,-.2],[.74,.18]],0,.024)
    a.hose('rubber',[[.5,6.9,1.2],[.9,6.86,1.25],[1.3,7.05,1.0],[1.5,7.5,.72]],.062)
    a.hose('copper',[[.66,6.78,.92],[1.1,6.84,.95],[1.45,7.1,.72],[1.6,7.5,.5]],.045)
  }
  f.at([0,9.16,-.8],[.12,PI,0]).pad('armor',O,1.7,.62,.24,.18,.03)
}
// The arc burns in the open between two electrodes, inside a stack of coils.
function column(f){
  f.hull('graphite','y',[[-1.02,0,-.3,.5,.5,.1],[-.72,0,-.24,.86,.6,.16],[.62,0,-.24,.94,.6,.16],[.9,0,-.32,.62,.5,.12]],.03)
  f.pad('gap',[0,-.04,.06],.6,1.3,.08,.08,.012)
  f.turn('hot',[0,-.04,.2],'y',[[.05,-.46],[.082,-.3],[.095,0],[.082,.3],[.05,.46]],20)
  for(let i=0;i<5;i++)f.hoop('copper',[0,-.36+i*.16,.2],'y',.21,.15,.06,.012,28)
  for(const e of [-1,1]){
    const q=f.at([0,-.04+e*.62,.2])
    for(let i=0;i<3;i++)q.disk('ceramic',[0,e*(.0+i*.075),0],'y',.2-.022*i,.05,.014,28)
    q.link('nickel',[0,-e*.18,0],[0,e*.24,0],.075,.01,16)
  }
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.hull('mid','y',[[-.86,.33,.1,.15,.3,.04],[-.6,.36,.16,.17,.36,.05],[.5,.38,.16,.17,.36,.05],[.76,.34,.1,.15,.3,.04]],.018)
    for(const y of [-.48,-.04,.4])a.bolt(.36,y,.34,.026)
    a.pad('signal',[.27,-.04,.12],.03,.9,.03,.01,.004)
  }
}
// A finned condenser over Kestrel's four thrusters. It feeds the crown above it.
export function back(f){
  const spine=f.at([0,8.02,-2.06],[0,PI,0])
  slab(spine,'light',mirrorX([[.3,.92],[.52,.46],[.5,-.5],[.24,-.96]]),{t:.6,c:.1})
  spine.panel('armor',mirrorX([[.2,.6],[.32,.32],[.3,-.36],[.16,-.62]]),-.05,.036,.022,.027,.01)
  for(let i=0;i<5;i++)spine.pad('signal',[0,-.34+i*.17,.036],.3,.045,.03,.014,.004)
  pin(spine,[[0,.74],[0,-.76]],0,.03)
  for(const k of [-1,1]){
    const a=f.flip(k)
    // Vertical fins, longest beside the spine.
    for(let i=0;i<5;i++)a.at([.68+i*.17,8.34-.03*i,-1.72+.05*i],[0,-.05*i,0]).plate(i%2?'mid':'graphite','x',[[-.46+.05*i,-.6+.06*i],[-.56+.05*i,.36],[-.3+.03*i,.66-.05*i],[.4,.62-.05*i],[.4,-.6+.06*i]],-.035,.035,.012)
    a.hull('frame','y',[[7.72,1.06,-1.42,.96,.5,.14],[8.0,1.06,-1.5,1.06,.62,.16],[8.7,1.06,-1.4,1.06,.6,.16],[8.9,1.06,-1.34,.9,.46,.12]],.03)
    const flank=a.at([1.72,8.16,-1.26],[0,PI/2+.35,0])
    slab(flank,'armor',[[-.5,-.62],[-.56,.42],[-.3,.66],[.4,.62],[.5,.3],[.42,-.62]],{t:.26,c:.08})
    flank.grille([-.02,.06,0],.5,.62,5,'mid',.06);flank.slash(-.14,-.42,0,.05,.16,'ceramic',3)
    a.hose('copper',[[1.5,8.8,-1.5],[1.86,8.6,-1.62],[1.92,8.2,-1.6],[1.6,7.8,-1.55]],.055)
    a.hose('rubber',[[1.36,8.8,-1.75],[1.66,8.5,-1.86],[1.72,8.1,-1.8],[1.4,7.66,-1.66]],.065)
  }
}
// Seven insulators on half a ring, like a crown behind the head. Origin at the middle of the ring.
export const RING=1.8
export function crown(f){
  const bar=(r,w,d,c)=>[[r-w+c,-d],[r+w-c,-d],[r+w,-d+c],[r+w,d-c],[r+w-c,d],[r-w+c,d],[r-w,d-c],[r-w,-d+c]],R=RING
  arch(f,'graphite',bar(R,.15,.2,.05),-.1,PI+.1,28)
  for(let i=0;i<6;i++){
    const a=PI*(.06+.88*(i+.5)/6)
    arch(f,'light',bar(R+.02,.19,.26,.06),a-.13,a+.13,4)
    for(const e of [-1,1])arch(f,'copper',bar(R+.01,.17,.23,.05),a+e*.185-.025,a+e*.185+.025,1)
  }
  for(let i=0;i<7;i++){
    const a=PI*(.06+.88*i/6),h=.98-.045*Math.abs(i-3),g=f.at([(R+.12)*Math.cos(a),(R+.12)*Math.sin(a),0],[0,0,a-PI/2])
    insulator(g,.26,h)
    g.turn('hot',[0,h+.03,0],'y',[[.03,-.04],[.075,.02],[.075,.06],[.03,.13]],16)
  }
  // The stems that carry the ring down to the condenser.
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.at([R,-.2,0]).pad('armor',O,.52,.5,.6,.12,.03);a.face([R+.26,-.2,0],'x').hub(O,.17,'copper',6)
    a.link('frame',[R-.1,-.24,.05],[.96,-.9,.36],.12,.014,20)
    a.ram([1.28,1.22,-.02],[.62,-.6,.2],.075)
  }
  f.at([0,R,.2]).lens([0,0,.06],.12);f.at([0,R,-.2],[0,PI,0]).slash(-.06,0,0,.05,.18,'ceramic',2)
}
// A prow over the hips, and a belly of narrow bands.
export function waist(f){
  for(let i=0;i<4;i++){
    const w=.46+.06*i,q=f.at([0,6.0+i*.2,.72+.07*i],[-.06,0,0])
    slab(q,i%2?'mid':'graphite',mirrorX([[w*.7,.1],[w,.02],[w*.62,-.11],[.1,-.15]]),{t:.34,c:.035})
    for(const k of [-1,1]){
      const r=f.flip(k).at([.68+.07*i,6.03+i*.2,.44+.06*i],[0,.92,.14])
      slab(r,'frame',[[-.28,-.08],[-.24,.1],[.32,.1],[.36,-.06]],{t:.22,c:.03});r.bolt(.04,.01,0,.02)
    }
  }
  const prow=f.at([0,5.3,1.02],[.06,0,0])
  slab(prow,'light',mirrorX([[.4,.4],[.66,.14],[.46,-.3],[.16,-.74]]),{t:.62,c:.11})
  prow.panel('armor',mirrorX([[.24,.22],[.4,.06],[.27,-.2],[.1,-.46]]),-.05,.034,.022,.026,.009)
  prow.pad('signal',[0,.02,.034],.06,.34,.03,.02,.005)
  prow.slash(-.19,.04,.034,.035,.12,'ceramic',2);prow.slash(.15,.04,.034,.035,.12,'ceramic',2)
  pin(prow,[[-.44,.14],[.44,.14]],0,.026)
  f.hull('frame','y',[[4.86,0,-.84,1.1,.6,.2],[5.2,0,-.96,1.5,.72,.24],[5.75,0,-.86,1.3,.6,.2]],.03)
  f.face([0,5.3,-1.32],'z',-1).grille(O,.9,.46,4,'mid',.08)
  for(const k of [-1,1]){
    const a=f.flip(k)
    // Skirts in front of and beside the hip, clear of the thigh.
    const front=a.at([1.06,5.4,.86],[-.22,.26,.1])
    slab(front,'graphite',[[-.32,.36],[.34,.36],[.5,.1],[.36,-.4],[.06,-.66],[-.24,-.5]],{t:.18,c:.06})
    front.panel('mid',[[-.16,.2],[.2,.2],[.3,.04],[.2,-.28],[.05,-.42],[-.1,-.3]],-.04,.028,.018,.02,.007)
    front.bolt(.04,.08,.028,.022);front.bolt(.06,-.2,.028,.022)
    const side=a.at([1.62,5.56,-.18],[-.18,PI/2,0])
    slab(side,'light',[[-.56,.36],[.56,.36],[.62,.04],[.36,-.62],[-.36,-.62],[-.62,.04]],{t:.2,c:.08})
    side.hub([0,-.02,0],.24,'mid',8);side.slash(-.12,-.42,0,.05,.15,'ceramic',3)
  }
}
