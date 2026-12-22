// The commander's helmet: a low, thick lid over three periscopes, a breathing mask, and a
// rangefinder that runs through it from ear to ear. The neck joint is the origin.
import {O, PI} from '../../mech/forge.js'
import {Shell, slab, mirrorX, fit, edges} from '../../mech/plating.js'

const PLAN=[[-.27,.9],[-.66,.56],[-.74,-.24],[-.44,-.72],[.44,-.72],[.74,-.24],[.66,.56],[.27,.9]]
export function head(f){
  for(const [y,r,t,m] of [[-.12,.58,.3,'gap'],[.0,.54,.1,'bronze'],[.08,.52,.08,'dark'],[.13,.57,.05,'nickel']])f.disk(m,[0,y,0],'y',r,t,.013,40)
  const jaw=new Shell('y',[[.14,fit(PLAN,.82,.8)],[.32,fit(PLAN,.96,.94)],[.42,fit(PLAN,.95,.93)]])
  jaw.piece(f,'armor',.14,.42,{bevel:.02})
  f.hull('gap','y',[[.4,0,0,0,0,fit(PLAN,.86,.86)],[.68,0,0,0,0,fit(PLAN,.86,.86)]],.01)
  // The lid overhangs like a brim, steep in front and flat on top.
  const lid=new Shell('y',[[.64,fit(PLAN,1.06,1.08)],[.76,fit(PLAN,1.05,1.05)],[1.0,fit(PLAN,.8,.76,0,-.07)],[1.1,fit(PLAN,.62,.58,0,-.11)]]),e=edges(lid)
  lid.piece(f,'light',.64,1.1,{bevel:.022})
  lid.band(f,'armor',.655,.72,.016,.006)
  const n=lid.on(f,e.up,.88,.5);n.pad('mid',[0,0,0],.2,.26,.05,.04,.01);n.pad('hot',[0,.0,.03],.05,.15,.02,.015,.004)
  for(const k of [e.upout,e.upin]){const p=lid.on(f,k,.89,.45);p.slash(-.1,0,0,.04,.15,'ivory',3);lid.rivets(f,k,.79,[.12,.88],.02)}
  for(const k of [e.out,e.in])lid.rivets(f,k,.79,[.2,.8],.02)
  // Three periscopes that follow the faces of the prow.
  for(const [x,z,r,w] of [[0,.83,0,.44],[.455,.66,.85,.44],[-.455,.66,-.85,.44]]){
    const p=f.at([x,.535+.003*Math.sign(x),z],[0,r,0])
    p.pad('dark',[0,0,-.09],w+.08,.2,.2,.035,.012);p.pad('nickel',[0,0,.0],w,.15,.03,.03,.006);p.pad('hot',[0,0,.018],w-.07,.095,.03,.025,.006)
    for(const y of [-.095,.095])p.pad('frame',[0,y,.03],w+.06,.03,.09,.01,.005)
  }
  // Mask: a grille between two filters.
  const m=f.at([0,.2,.8],[.16,0,0])
  slab(m,'frame',mirrorX([[.22,.17],[.27,.0],[.16,-.22]]),{t:.3,c:.05})
  for(let i=0;i<3;i++)m.pad('dark',[0,.07-.085*i,.004],.27-.05*i,.04,.03,.01,.004)
  // Sight on the lid, whip aerial behind.
  f.hull('graphite','y',[[1.05,.2,-.12,.34,.46,.08],[1.22,.2,-.12,.3,.4,.07]],.014);const s=f.at([.2,1.15,.1]);s.lens([0,0,0],.075);s.pad('mid',[0,.1,-.12],.2,.05,.26,.03,.008)
  f.disk('frame',[-.22,1.12,-.16],'y',.17,.08,.014,28);f.pad('mid',[-.22,1.17,-.16],.18,.04,.05,.012,.005)
  for(const k of [-1,1]){
    const a=f.flip(k)
    const c=a.at([.36,.2,.7],[.12,.62,0]);c.disk('dark',O,'z',.15,.26,.016,30);c.hoop('bronze',[0,0,.13],'z',.155,.12,.05,.01,30);c.disk('mid',[0,0,.14],'z',.115,.04,.01,28)
    for(let i=0;i<6;i++){const t=i*PI/3;c.disk('gap',[.07*Math.cos(t),.07*Math.sin(t),.162],'z',.02,.01,.002,10)}
    // Ear plate, swept forward to a point beside the mask.
    const g=a.at([.75,.42,.05],[-.04,PI/2-.02,0])
    slab(g,'light',[[-.72,-.18],[-.46,-.32],[.16,-.3],[.5,-.06],[.54,.24],[-.3,.24],[-.5,.02]],{t:.1,c:.04});g.bolt(-.46,-.16,0,.022);g.bolt(.4,-.02,0,.022)
    // Rangefinder: tube, end housing and lens.
    a.link('mid',[.6,.86,-.16],[1.0,.86,-.16],.13,.014,28);a.disk('bronze',[.84,.86,-.16],'x',.15,.05,.01,28)
    a.hull('graphite','x',[[.93,-.16,.86,.3,.3,.07],[1.0,-.14,.86,.42,.36,.09],[1.16,-.14,.86,.42,.36,.09],[1.22,-.14,.86,.34,.28,.07]],.014)
    a.pad('light',[1.08,1.05,-.12],.24,.05,.44,.05,.014);a.lens([1.085,.86,.09],.105);a.face([1.22,.86,-.14],'x').hub(O,.1,'mid',4)
    a.hose('rubber',[[.4,.3,-.6],[.5,.05,-.62],[.44,-.1,-.4],[.3,-.12,-.1]],.045);a.hose('bronze',[[.6,.34,-.5],[.68,.1,-.42],[.55,-.06,-.2],[.4,-.1,.05]],.03)
  }
  f.link('dark',[-.5,.9,-.5],[-.55,1.35,-.62],.026,.004,12);f.link('nickel',[-.55,1.35,-.62],[-.66,2.35,-.9],.013,.002,8)
}
