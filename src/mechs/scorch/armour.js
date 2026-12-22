// The torso and the head: a furnace on legs, with a welding mask sunk in a blast collar.
// Drawn in Scorch's own proportions, in metres. Paired pieces are written for the left side.
import {O, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, oct, edges} from '../../mech/plating.js'
import {plan, pin, hazard, port, gauge} from './trim.js'

const PI=Math.PI,Y='light',A='armor',M='mid',F='frame',D='dark',G='graphite'

export function chest(f){
  f.hull(D,'y',[[6.74,0,-.05,1.7,1.5,.4],[7.25,0,-.05,2.5,2.0,.5],[8.0,0,0,3.4,2.3,.6],[8.75,0,0,4.1,2.4,.6],[9.08,0,-.1,3.1,1.9,.5]],.04)
  // Deck between the collar and the breast plates.
  const deck=new Shell('y',[[8.5,plan(1.1,1.7,2.1,.9,1.6,-1.05)],[8.86,plan(1.02,1.5,2.0,.75,1.5,-1.02)],[9.14,plan(.84,1.04,1.6,.5,1.3,-.95)]])
  deck.piece(f,G,8.5,9.14,{bevel:.04})
  // Boiler: a deep box that carries the furnace, narrow at the belly.
  const box=new Shell('y',[[6.96,plan(.62,1.6,.92,1.2,.9,-.1)],[7.3,plan(.98,2.08,1.32,1.45,1.2,-.1)],[8.1,plan(1.06,2.36,1.48,1.6,1.2,-.1)],[8.34,plan(.98,2.2,1.4,1.45,1.2,-.1)],[8.74,plan(.8,1.5,1.2,1.0,1.1,-.1)]])
  box.piece(f,G,6.96,7.27,{bevel:.03,grow:-.07}).piece(f,A,7.26,8.74,{bevel:.04})
  const e=edges(box)
  furnace(box.on(f,e.up,7.68,.5))
  // Yellow brow that hoods the fire.
  const brow=box.on(f,e.up,8.2,.5).at([0,0,.2],[.16,0,0])
  slab(brow,Y,mirrorX([[.96,.17],[1.12,-.04],[1.02,-.2]]),{t:.42,c:.06})
  hazard(brow.at([0,-.01,0]),1.5,.17)
  pin(brow,[[-.9,-.02],[.9,-.02]],0,.028)
  const plate=deck.on(f,edges(deck).up,8.98,.5)
  plate.panel(M,[[-.62,-.13],[-.54,.13],[.54,.13],[.62,-.13]],-.05,.03,.022,.024,.008)
  plate.grille([-.24,0,.03],.4,.17,3,F,.045)
  plate.warning([.26,0,.03],1.1)
  const d=edges(deck)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // Hatches on the deck, over the fuel mains.
    const hatch=deck.on(a,d.upout,8.98,.42)
    hatch.panel(G,[[-.34,-.15],[-.34,.1],[-.24,.17],[.24,.17],[.34,.06],[.34,-.15]],-.05,.026,.022,.022,.008)
    hatch.grille([.06,0,.026],.34,.16,3,F,.04)
    pin(hatch,[[-.24,.06],[-.24,-.08]],.026,.02)
    // Breast plate. Its lower edge climbs outwards, so that the chest is a V over a narrow waist.
    const pec=a.at([1.3,8.52,1.58],[-.3,.38,.04])
    slab(pec,A,[[-1.06,-.3],[-1.06,.34],[-.84,.54],[.6,.5],[1.02,.24],[1.06,-.08],[.62,-.46],[-.4,-.5]],{t:.85,c:.13})
    const inlay=[[-.3,-.3],[-.3,.24],[-.18,.36],[.5,.33],[.8,.14],[.82,-.04],[.52,-.3]]
    pec.panel(Y,inlay,-.06,.05,.026,.034,.014)
    if(s>0){gauge(pec.at([-.02,.03,.05]),.19);pec.at([.46,0,.05]).slash(-.1,0,0,.05,.24,'soot',3)}
    else{pec.grille([-.02,.03,.05],.36,.4,5,M,.05);pec.at([.46,0,.05]).slash(-.1,0,0,.05,.24,'soot',3)}
    pin(pec,[[-.7,.3],[-.7,-.3],[.88,.18]],0,.03)
    // Side of the boiler, and the steam pipes that leave it.
    const cheek=box.on(a,e.upout,7.72,.5)
    cheek.panel(M,[[-.2,-.28],[-.2,.24],[.18,.32],[.2,-.2]],-.05,.035,.02,.026,.009)
    cheek.grille([0,0,.035],.24,.34,4,F,.045)
    for(let i=0;i<2;i++)a.hose('bronze',[[1.32,7.86-i*.2,1.42],[1.6+i*.05,7.76-i*.2,1.36],[1.66,7.4-i*.16,1.0],[1.3,7.06-i*.1,.72],[.95,6.86,.5]],.06)
    // Ribs step down from the breast plate to the belly.
    for(let i=0;i<3;i++){
      const r=a.at([1.86-.25*i,7.9-.3*i,.84-.06*i],[.16,.95,.16])
      slab(r,i===1?M:G,[[-.5+.05*i,-.13],[-.44+.05*i,.13],[.5-.06*i,.13],[.58-.06*i,0],[.44-.06*i,-.13]],{t:.4,c:.05})
      pin(r,[[.32-.05*i,0],[-.3+.04*i,0]],0,.024)
    }
    const flank=a.face([1.82,7.98,-.3],'x')
    flank.pad(D,O,.9,.9,.3,.14,.03)
    flank.grille([0,0,.15],.7,.66,6,M,.08)
    a.disk(F,[2.2,8.55,0],'x',.56,.9,.03,36)
    a.disk('bronze',[2.42,8.55,0],'x',.6,.12,.02,36)
    a.disk('nickel',[2.27,8.55,0],'x',.61,.05,.01,36)
    a.ram([.72,6.7,.55],[1.28,7.5,.75],.09)
    a.ram([1.0,6.7,-.2],[1.55,7.6,-.1],.095)
    a.hose('rubber',[[.7,6.66,-.6],[1.2,6.9,-.75],[1.6,7.35,-.7],[1.75,7.8,-.55]],.075)
    collar(a)
  }
  slab(f.at([0,9.4,-.9],[0,PI,0]).at(O,[.12,0,0]),A,mirrorX([[.3,.66],[.5,.52],[.52,-.4]]),{t:.2,c:.07})
  f.at([0,9.38,-.66],[-.12,0,0]).pad(D,O,.94,.94,.1,.16,.02)
}
// The grate: glowing coals behind heavy bars, in a riveted iron mouth.
function furnace(f){
  const mouth=mirrorX([[.94,.42],[1.02,.2],[.78,-.42]]),inner=mirrorX([[.76,.27],[.81,.13],[.63,-.27]])
  f.border(F,mouth,-.1,.17,.15,.03)
  f.plate('gap','z',inner,-.06,.03,.004)
  f.pad('ember',[0,.17,.035],1.46,.12,.03,.03,.006)
  f.pad('signal',[0,.02,.035],1.42,.13,.03,.03,.006)
  f.pad('hot',[0,-.15,.035],1.26,.14,.03,.03,.006)
  for(let i=0;i<7;i++)f.at([(i-3)*.205,0,.1],[0,0,(i-3)*-.045]).pad(D,O,.085,.64,.1,.022,.012)
  f.pad(D,[0,.08,.12],1.6,.06,.05,.018,.008)
  pin(f,[[-.8,.345],[-.4,.345],[0,.345],[.4,.345],[.8,.345],[-.88,.05],[.88,.05],[-.6,-.345],[-.2,-.345],[.2,-.345],[.6,-.345]],.17,.03)
  // Hinges on one side and a latch on the other.
  for(const [x,y] of [[1.0,.2],[.9,-.2]]){
    f.disk(M,[x,y,.17],'y',.08,.2,.014,20)
    f.pad(M,[x-.13,y,.19],.26,.1,.05,.025,.01)
  }
  f.at([-.93,.02,.2],[0,0,.24]).pad(M,O,.11,.4,.08,.03,.012)
  f.disk('nickel',[-.96,.13,.25],'z',.05,.06,.01,16)
}
// One side of the blast collar: high at the nape, cut down towards the front so that the mask can see.
function collar(a){
  const side=a.at([1.06,9.3,.05],[0,PI/2,0]).at(O,[.24,0,0])
  slab(side,A,[[-.84,-.3],[-.9,-.08],[-.5,.12],[.2,.56],[.66,.62],[.8,.5],[.8,-.3]],{t:.17,c:.06})
  side.panel(M,[[-.3,-.14],[.1,.3],[.5,.38],[.56,-.14]],-.05,.026,.02,.022,.008)
  side.slash(.2,.06,.026,.05,.22,'ivory',3)
  pin(side,[[-.6,-.16],[.68,-.2],[.68,.46]],0,.024)
  a.at([.9,9.34,-.05],[0,-PI/2,0]).at(O,[-.24,0,0]).pad(D,[.15,.02,0],.96,.62,.08,.14,.02)
  const nape=a.at([.76,9.4,-.7],[0,PI*.75,0]).at(O,[.2,0,0])
  slab(nape,Y,[[-.36,-.36],[-.4,.44],[-.24,.6],[.24,.6],[.4,.46],[.36,-.36]],{t:.18,c:.07})
  nape.grille([0,.1,0],.4,.42,4,M,.05)
  const lip=a.at([.6,9.14,.98],[-.55,.62,0])
  slab(lip,A,[[-.36,-.14],[-.36,.1],[.36,.2],[.46,-.14]],{t:.18,c:.045})
  pin(lip,[[-.22,-.02],[.3,0]],0,.022)
}

export function back(f){
  f.hull(F,'y',[[6.9,0,-.85,1.6,.9,.3],[7.4,0,-1.15,2.7,1.0,.34],[8.9,0,-1.2,3.1,1.1,.34],[9.3,0,-1.0,2.3,.8,.26]],.036)
  // Spine cover between the tanks.
  const spine=f.at([0,8.62,-2.3],[-.05,PI,0])
  slab(spine,A,mirrorX([[.26,1.02],[.42,.8],[.42,-.72],[.24,-.98]]),{t:.6,c:.09})
  spine.grille([0,.36,0],.5,.72,7,M,.07)
  spine.code(0,-.32,0,.3,'ivory','16')
  spine.pad('signal',[0,-.62,.004],.34,.055,.03,.016,.005)
  pin(spine,[[-.28,.82],[.28,.82],[-.29,-.74],[.29,-.74]],0,.03)
  // Pump box under the spine cover, with its return lines.
  const pump=f.at([0,7.28,-1.6],[.18,PI,0])
  slab(pump,G,mirrorX([[.44,.26],[.5,-.06],[.3,-.3]]),{t:.5,c:.07})
  pump.grille([0,.02,0],.56,.26,3,F,.06)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // Saddles that carry the tank: a shelf below, a yoke above.
    for(const [y,w] of [[7.82,.3],[9.22,.24]]){
      a.hull(D,'z',[[-2.7,1.16,y,.7,w*.8,.06],[-2.0,1.12,y,1.0,w,.08],[-1.3,1.0,y,1.1,w*1.5,.1]],.024)
      a.face([1.7,y,-1.85],'x').hub(O,.17,M,5)
    }
    a.hull(M,'y',[[7.8,1.7,-1.42,.4,.8,.1],[8.45,1.86,-1.4,.44,.9,.12],[9.1,1.74,-1.3,.36,.7,.1]],.024)
    a.face([2.08,8.45,-1.4],'x').grille(O,.6,.6,5,F,.07)
    a.ram([1.25,7.05,-1.25],[1.7,8.05,-1.75],.09)
    a.hose('rubber',[[.45,7.2,-1.75],[.8,7.12,-2.05],[1.3,7.28,-2.3],[1.4,7.6,-2.4]],.075)
    a.hose('bronze',[[.4,7.45,-1.85],[.62,7.7,-2.2],[.62,8.1,-2.25],[.5,8.4,-2.1]],.05)
    const {at,tilt,size}=THRUSTER
    thruster(a.face(at,'z',-1).at(O,[tilt,0,0],[size,size,size]))
  }
}
export const THRUSTER={at:[.78,7.06,-1.35],tilt:.62,size:.8}
function thruster(q){
  q.disk(D,[0,0,-.12],'z',.5,.46,.03,40)
  q.hoop('bronze',[0,0,.114],'z',.429,.281,.153,.014,40)
  q.disk('gap',[0,0,.126],'z',.29,.078,.009,36)
  q.hoop('signal',[0,0,.167],'z',.199,.168,.017,.003,32)
  q.disk(F,[0,0,.178],'z',.096,.169,.016,20)
  q.turn('temper',O,'z',[[.405,.082],[.42,.245],[.5,.52],[.485,.56],[.42,.56],[.35,.36],[.283,.207],[.274,.068]],40)
  q.hoop('nickel',[0,0,.5],'z',.52,.45,.04,.006,40)
  for(let i=0;i<12;i++)q.at(O,[0,0,PI*i/6]).at([0,.45,.32],[-.2,0,0]).pad(i%2?D:M,O,.15,.055,.29,.014,.006)
}

// The neck is the origin. A welding mask on two hinges, over a dark skull.
export function head(f){
  for(const [y,r,t,m] of [[-.19,.5,.34,'gap'],[-.03,.45,.13,'bronze'],[.05,.42,.1,D]])f.disk(m,[0,y,0],'y',r,t,.013,36)
  const skull=new Shell('y',[[.06,oct(.44,.3,-.52,.14)],[.36,oct(.53,.36,-.7,.18)],[.96,oct(.53,.3,-.7,.2)],[1.24,oct(.42,.14,-.52,.16)]])
  skull.piece(f,M,.06,.46,{bevel:.02}).piece(f,G,.5,1.24,{bevel:.03})
  skull.on(f,edges(skull).down,.76,.5).grille(O,.44,.32,4,F,.05)
  // One tall flat plate with folded sides, cut by a single slit. The jaw runs down to a narrow chin.
  const bent=(w,z,c)=>[[c,.76+z],[w,.42+z],[w,.04+z],[-w,.04+z],[-w,.42+z],[-c,.76+z]]
  const mask=new Shell('y',[[-.26,bent(.34,-.04,.2)],[.08,bent(.58,.06,.34)],[.56,bent(.66,.05,.43)],[.8,bent(.67,.03,.44)],[1.06,bent(.66,-.03,.44)],[1.32,bent(.55,-.2,.36)]])
  mask.piece(f,Y,-.26,.575,{bevel:.022}).piece(f,'gap',.54,.86,{grow:-.09}).piece(f,Y,.775,1.32,{grow:.045,bevel:.026})
  const e=edges(mask)
  for(const [side,w] of [[e.up,.8],[e.upout,.36],[e.upin,.36]])mask.on(f,side,.675,.5,-.09).pad('signal',O,w,.06,.04,.01,.005)
  // Bars across the window.
  for(const x of [-.2,.2])mask.on(f,e.up,.675,.5,-.03).pad(M,[x,0,0],.045,.24,.07,.01,.005)
  // Breather and brow.
  const chin=mask.on(f,e.up,.2,.5)
  chin.panel(M,mirrorX([[.15,.22],[.18,.08],[.1,-.26]]),-.05,.05,.02,.03,.01)
  for(let i=0;i<5;i++)chin.pad('soot',[0,.145-i*.08,.052],.22-i*.025,.04,.02,.01,.004)
  const brow=mask.on(f,e.up,.93,.5,.045)
  brow.panel(A,mirrorX([[.2,.1],[.24,0],[.18,-.1]]),-.04,.03,.016,.02,.008)
  brow.slash(-.05,0,.03,.03,.12,'ivory',3)
  mask.rivets(f,e.up,.5,[.1,.9],.02)
  for(const [s,side] of [[1,e.upout],[-1,e.upin]]){
    const a=f.flip(s)
    mask.rivets(f,side,.5,[.2,.8],.02)
    mask.rivets(f,side,.9,[.5],.045)
    const fold=mask.on(f,side,.93,.5,.045)
    fold.bolt(-.14,0,0,.022)
    fold.bolt(.14,0,0,.022)
    // Filter canister on the jaw.
    const can=mask.on(f,side,.2,.55).at([0,0,.02],[.1,0,0])
    can.disk(D,[0,0,.03],'z',.17,.18,.02,28)
    can.disk(M,[0,0,.15],'z',.155,.12,.016,28)
    can.hoop('nickel',[0,0,.21],'z',.15,.115,.04,.008,28)
    can.disk('soot',[0,0,.212],'z',.116,.02,.004,24)
    for(let i=-1;i<2;i++)can.pad(F,[0,i*.06,.224],.18-Math.abs(i)*.04,.026,.016,.006,.003)
    // Hinge arm at the temple.
    a.face([.55,.72,-.2],'x').hub(O,.18,M,6)
    a.plate(M,'x',[[-.3,.62],[-.32,.82],[.2,.9],[.4,.86],[.4,.62],[.18,.56]],.66,.74,.014)
    a.face([.74,.75,-.12],'x').hub([0,0,.02],.12,F,4)
    a.face([.74,.74,.26],'x').bolt(0,0,0,.03)
    a.hose('bronze',[[.44,.1,.36],[.56,.0,.2],[.52,-.08,-.1],[.34,-.14,-.26]],.036)
  }
  // Ridge along the crown, and a stub aerial.
  f.hull(M,'z',[[-.6,0,1.08,.18,.22,.03],[-.24,0,1.28,.24,.18,.03],[.38,0,1.3,.22,.12,.03]],.012)
  for(let i=0;i<4;i++)f.pad(D,[0,1.375-i*.008,.2-i*.13],.15,.07,.07,.014,.005)
  f.link(D,[.42,.9,-.5],[.48,1.34,-.62],.036)
  f.link('nickel',[.42,.9,-.5],[.52,1.7,-.7],.016)
}

// Model coordinates, hips at y 5.6.
export function waist(f){
  for(let i=0;i<3;i++){
    const q=f.at([0,6.36+i*.22,.86+i*.05],[-.04,0,0]),w=.5+i*.06
    slab(q,i%2?M:G,mirrorX([[w*.74,.12],[w,.01],[w*.66,-.13]]),{t:.32,c:.04})
    for(const s of [-1,1]){
      const r=f.flip(s).at([.68+i*.07,6.4+i*.22,.55+i*.05],[0,.95,.1])
      slab(r,F,[[-.26,-.1],[-.22,.11],[.28,.12],[.32,-.07]],{t:.2,c:.035})
      r.bolt(.04,0,0,.022)
    }
  }
  // Belt and buckle, then a long apron of two plates.
  const belt=f.at([0,5.98,1.02],[-.1,0,0])
  slab(belt,Y,mirrorX([[.5,.24],[.66,.04],[.54,-.24]]),{t:.5,c:.08})
  belt.grille([0,.01,0],.5,.18,3,M,.045)
  pin(belt,[[-.46,0],[.46,0]],0,.028)
  const apron=f.at([0,5.36,1.04],[.06,0,0])
  slab(apron,A,mirrorX([[.5,.44],[.52,-.2],[.4,-.5]]),{t:.2,c:.07})
  hazard(apron.at([0,.2,0]),.74,.2)
  apron.panel(M,mirrorX([[.3,.02],[.32,-.2],[.24,-.36]]),-.04,.026,.02,.02,.008)
  apron.warning([0,-.16,.026],1.4)
  pin(apron,[[-.42,-.06],[.42,-.06]],0,.026)
  const hem=f.at([0,4.74,1.0],[.16,0,0])
  slab(hem,G,mirrorX([[.36,.3],[.36,-.1],[.16,-.36]]),{t:.13,c:.05})
  hem.slash(-.09,0,0,.05,.2,'ivory',3)
  f.disk('bronze',[0,4.94,.96],'x',.07,.56,.012,20)
  f.hull(F,'y',[[4.95,0,-.86,1.1,.6,.2],[5.4,0,-.96,1.6,.7,.24],[6.0,0,-.8,1.4,.6,.2]],.03)
  f.face([0,5.46,-1.31],'z',-1).grille(O,.95,.5,4,M,.08)
  const tail=f.at([0,4.86,-1.1],[.2,PI,0])
  slab(tail,A,mirrorX([[.44,.34],[.46,-.1],[.26,-.4]]),{t:.16,c:.06})
  pin(tail,[[-.3,.18],[.3,.18]],0,.028)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // Front lappet, short enough for the thigh to rise under it.
    const lap=a.at([1.0,5.8,.98],[-.26,.24,.08])
    slab(lap,G,[[-.32,.3],[.36,.32],[.46,.08],[.36,-.4],[.06,-.54],[-.28,-.42]],{t:.2,c:.07})
    lap.panel(M,[[-.16,.16],[.22,.18],[.28,.04],[.2,-.26],[.04,-.33],[-.14,-.26]],-.04,.028,.018,.02,.007)
    pin(lap,[[-.05,.06],[.1,-.18]],.028,.022)
    // A guard hangs behind the hip drum.
    const guard=a.at([1.34,5.62,-1.08],[0,PI-.1,0]).at(O,[.14,0,0])
    slab(guard,A,[[-.46,.42],[-.3,.58],[.36,.58],[.5,.4],[.46,-.3],[.24,-.54],[-.26,-.54],[-.42,-.34]],{t:.2,c:.08})
    guard.panel(Y,[[-.28,.12],[-.28,.3],[-.2,.4],[.24,.4],[.33,.28],[.32,.12]],-.05,.028,.02,.022,.009)
    guard.grille([0,-.2,0],.5,.3,3,F,.06)
    pin(guard,[[-.33,-.26],[.35,-.24]],0,.028)
    a.ram([.62,5.86,-.9],[1.1,5.92,-.98],.08)
    // Side apron: two long plates that hang outside the thigh.
    const hang=a.at([2.16,5.72,-.16],[0,PI/2,0]).at(O,[.1,0,0])
    slab(hang,Y,[[-.66,.36],[.66,.36],[.74,.06],[.68,-.34],[-.68,-.34],[-.74,.06]],{t:.2,c:.08})
    const low=a.at([2.27,5.08,-.16],[0,PI/2,0]).at(O,[.12,0,0])
    slab(low,A,[[-.68,.42],[.68,.42],[.64,-.24],[.4,-.52],[-.4,-.52],[-.64,-.24]],{t:.17,c:.07})
    hazard(low.at([0,-.12,0]),.86,.2)
    pin(low,[[-.5,.12],[.5,.12],[-.36,-.38],[.36,-.38]],0,.03)
    a.disk(F,[1.9,5.98,-.16],'z',.1,1.1,.02,24)
    a.link(M,[1.3,6.05,-.16],[1.95,5.98,-.16],.12,.01,20)
    if(s<0){hang.hub(O,.26,M,8);pin(hang,[[-.5,.02],[.5,.02]],0,.03);continue}
    // Spare grenades ride on the launcher's side.
    hang.pad(D,[0,.02,.05],1.16,.42,.12,.06,.014)
    for(let i=0;i<4;i++)grenade(hang.at([(i-1.5)*.27,-.02,.2],[-PI/2,0,0]),.115,.5)
    hang.pad(M,[0,-.02,.29],1.14,.09,.05,.02,.008)
    for(const x of [-.53,.53])hang.pad(M,[x,-.02,.18],.05,.07,.24,.012,.008)
  }
}
// A fire grenade, standing on +z: dark case, orange band, blunt nose. Origin at its middle.
export function grenade(f,r,l){
  f.turn('soot',O,'z',[[r*.9,-l/2],[r,-l/2+.02],[r,l*.12],[r*.94,l*.14]],24)
  f.disk('ivory',[0,0,-l*.28],'z',r*1.03,l*.08,.005,24)
  f.turn('shell',O,'z',[[r*.97,l*.13],[r*.97,l*.2],[r*.78,l*.38],[r*.42,l*.49],[r*.2,l*.5]],24)
}
