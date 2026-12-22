import {O, PI} from '../../mech/forge.js'
import {slab, mirrorX} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {cowl} from './shapes.js'

// A deep pointed hood. The face inside it is dark, with one burning arc in its shadow.
export function head(f){
  // Points of the hood opening from the chin round to the peak: x, y, and how far each reaches forward.
  const ring=(k,z,peak,brow,cheek,chin,lift=0)=>[[-.2*k,.02,chin],[.2*k,.02,chin],[.46*k,.3,cheek],[.52*k,.84,brow],[.27*k,1.24+lift,brow+(peak-brow)*.55],[0,1.42+lift,peak],[-.27*k,1.24+lift,brow+(peak-brow)*.55],[-.52*k,.84,brow],[-.46*k,.3,cheek]].map(([x,y,d])=>[x,y,z+d])
  cowl(f,'light',[ring(.86,-.42,0,0,0,0,-.1),ring(1.06,0,0,0,0,.06),ring(1.04,.46,.42,.18,-.02,.14,.0)],.085)
  // A second, darker hood stands inside the first.
  const inner=ring(1,.0,0,0,0,0).map(([x,y,z])=>[x*.78,.09+y*.84,z])
  cowl(f,'graphite',[inner.map(([x,y])=>[x,y,-.1]),inner.map(([x,y],i)=>[x,y,.4+(y>1?.14:0)])],.06)
  f.hull('gap','z',[[-.5,0,.62,.6,.86,.2],[.12,0,.62,.72,.98,.22],[.2,0,.62,.6,.86,.2]],.02)
  arc(f.at([0,.64,.22]))
  // The skull behind the hood.
  f.hull('dark','z',[[-.92,0,.56,.4,.5,.12],[-.7,0,.6,.72,.84,.2],[-.3,0,.64,.84,.98,.22]],.02)
  f.face([0,.56,-.92],'z',-1).grille(O,.28,.34,3,'mid',.05)
  const ridge=f.at([0,1.44,-.06],[-PI/2,0,0])
  slab(ridge,'armor',mirrorX([[.05,.36],[.085,.0],[.04,-.42]]),{t:.1,c:.022,under:null})
  for(const k of [-1,1]){
    const a=f.flip(k)
    const side=a.at([.545,.62,.02],[0,PI/2-.02,0])
    side.disk('graphite',[.1,.0,-.03],'z',.2,.12,.02,28);side.hub([.1,0,.05],.15,'mid',6)
    slab(a.at([.58,.28,.22],[0,PI/2-.1,0]),'armor',[[-.24,-.14],[-.3,.08],[-.2,.18],[.24,.12],[.28,-.04],[.08,-.2]],{t:.09,c:.03})
    pin(a.at([.545,.9,.12],[0,PI/2,0]),[[-.16,0],[.14,0]],0,.018)
    a.hose('copper',[[.36,.3,-.5],[.44,.08,-.42],[.42,-.06,-.2],[.32,-.1,.06]],.036)
    a.hose('rubber',[[.22,.34,-.8],[.3,.1,-.7],[.3,-.08,-.46]],.045)
  }
}
// A bright filament between two electrodes, in the fold of a copper reflector.
function arc(f){
  f.pad('dark',[0,0,-.02],.56,.86,.06,.14,.012)
  for(const k of [-1,1]){
    const a=f.flip(k).at([.125,0,.06],[0,-.62,0])
    a.pad('copper',O,.2,.66,.03,.05,.008)
    for(let i=0;i<4;i++)a.at([.0,-.225+i*.15,.02]).pad('dark',O,.21,.022,.03,.008,.003)
  }
  f.turn('hot',[0,0,.1],'y',[[.014,-.25],[.04,-.12],[.05,0],[.04,.12],[.014,.25]],16)
  for(const e of [-1,1]){f.link('nickel',[0,e*.4,.1],[0,e*.25,.1],.04,.008,14);f.disk('ceramic',[0,e*.33,.1],'y',.085,.06,.012,20)}
}
