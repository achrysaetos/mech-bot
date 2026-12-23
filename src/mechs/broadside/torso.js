import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {boss, text} from './trim.js'

// Side view of the breast armour, z and y: under-slope, main face, brow and deck.
const bust=(front,lo,hi,depth)=>[[front-depth,lo+.12],[front-.42,lo],[front,lo+.34*(hi-lo)],[front-.07,lo+.72*(hi-lo)],[front-.44,hi],[front-depth,hi]]

export function chest(f){
  f.hull('dark','y',[[7.02,0,-.1,1.8,1.5,.4],[7.6,0,0,2.7,2.05,.55],[8.7,0,.05,4.1,2.4,.7],[9.3,0,-.1,3.4,2,.6]],.04)
  sternum(f)
  for(const s of [-1,1]){
    const a=f.flip(s)
    breast(a,s);ribs(a);collar(a);yoke(a,s)
    // Flank intake and the shoulder socket.
    const flank=a.face([1.86,8.12,-.1],'x')
    flank.pad('dark',O,1.36,1.02,.34,.18,.03);flank.border('graphite',shape(1.2,.88,.16),.14,.23,.1,.012);flank.grille([0,0,.16],.92,.62,6,'mid',.07)
    a.disk('frame',[2.36,9,-.05],'x',.68,.8,.03,40);a.disk('nickel',[2.5,9,-.05],'x',.7,.05,.01,40)
    a.ram([.66,6.9,.6],[1.24,7.72,.9],.1);a.ram([1,6.85,-.2],[1.62,7.74,0],.1)
    a.hose('rubber',[[.5,6.95,.86],[.88,7.02,1.06],[1.4,7.36,.96],[1.76,7.86,.44]],.07)
    a.hose('bronze',[[.8,6.86,.45],[1.27,7.05,.58],[1.64,7.44,.46],[1.77,7.88,.2]],.045)
    a.hose('rubber',[[.72,6.84,-.62],[1.2,7,-.86],[1.62,7.4,-.8],[1.8,7.9,-.62]],.06)
  }
}
// The furnace: three stacked slots behind armoured slats, between a gorget and a keel.
function sternum(f){
  f.hull('frame','y',[[7.5,0,1.1,.34,.7,.08],[7.86,0,1.34,.62,.9,.12],[8.3,0,1.44,.78,1,.14],[8.95,0,1.32,.8,.9,.14],[9.2,0,1.12,.66,.7,.12]],.03)
  const c=f.at([0,8.5,1.9],[-.09,0,0])
  c.panel('graphite',mirrorX([[.33,.42],[.35,-.3],[.2,-.56]]),-.12,.05,.026,.04,.014)
  c.pad('gap',[0,-.03,.05],.44,.72,.03,.07,.006)
  for(let i=0;i<3;i++){
    const y=.2-i*.23
    c.pad('glow',[0,y,.062],.31,.05,.03,.016,.005)
    c.at([0,y+.085,.1],[.62,0,0]).pad('mid',O,.42,.13,.045,.02,.008)
  }
  c.at([0,-.45,.05],[0,0,0]).slash(-.07,0,0,.035,.09,'amber',3)
  pin(c,[[-.27,.33],[.27,.33],[-.27,-.27],[.27,-.27]],.05,.022)
  // Gorget: one wedge that ties both breast plates together.
  const g=f.at([0,9.12,1.66],[-.62,0,0])
  slab(g,'light',mirrorX([[.5,.3],[.56,.12],[.4,-.2],[.2,-.32]]),{t:.34,c:.07})
  g.panel('armor',mirrorX([[.3,.18],[.34,.08],[.24,-.1],[.12,-.18]]),-.05,.026,.018,.02,.007)
  g.pad('signal',[0,.02,.03],.2,.035,.02,.012,.004)
  // Keel, pointing down over the belly.
  const k=f.at([0,7.62,1.72],[.3,0,0])
  slab(k,'light',mirrorX([[.3,.3],[.38,.14],[.15,-.42]]),{t:.5,c:.075})
  k.slash(-.09,.1,0,.045,.13,'ivory',3);pin(k,[[0,-.2]],0,.024)
}
function breast(a,s){
  const under=new Shell('x',[[.5,bust(1.78,7.78,8.7,1.3)],[1.3,bust(1.72,7.88,8.8,1.3)],[2.1,bust(1.36,8.26,8.95,1.1)],[2.46,bust(1.08,8.5,8.95,.8)]])
  under.piece(a,'graphite',.5,2.46,{bevel:.03})
  const plate=new Shell('x',[[.45,bust(1.98,8.04,9.24,1.5)],[1.3,bust(1.9,8.12,9.3,1.45)],[2.12,bust(1.5,8.48,9.28,1.15)],[2.56,bust(1.14,8.74,9.16,.8)]])
  plate.piece(a,'light',.45,1.64,{bevel:.04}).piece(a,'light',1.685,2.56,{bevel:.04})
  const e=edges(plate)
  // Bolted cover with the intake of the coolant pump.
  const face=plate.on(a,e.out,.98,.5)
  face.panel('armor',[[-.36,-.2],[-.36,.1],[-.24,.21],[.4,.21],[.5,.1],[.5,-.05],[.34,-.2]],-.06,.045,.024,.032,.012)
  face.grille([-.08,.005,.045],.4,.26,3,'mid',.05)
  pin(face,[[-.29,-.13],[-.21,.14],[.38,.14],[.3,-.13]],.045,.021)
  const brow=plate.on(a,e.upout,.98,.5)
  brow.panel('armor',[[-.42,-.16],[-.42,.1],[-.32,.17],[.32,.17],[.42,.08],[.42,-.16]],-.05,.026,.018,.022,.008)
  const note=text(brow);note.warning([-.2,0,.026],1.15,'ivory');note.ticks([.16,.03,.026],.2,'ivory')
  const mark=plate.on(a,e.out,1.98,.52)
  if(s>0)mark.code(-.02,.02,0,.38,'ivory','12');else mark.slash(-.13,.01,0,.07,.24,'ivory',3)
  const deck=plate.on(a,e.up,1.05,.42)
  deck.grille(O,.56,.34,4,'mid',.055)
  for(const [t0,us] of [[.6,[.16,.84]],[1.5,[.16,.84]],[1.82,[.2,.8]],[2.4,[.5]]])plate.rivets(a,e.out,t0,us,.026)
  for(const t0 of [.62,1.48,1.86,2.36])plate.rivets(a,e.upout,t0,[.5],.022)
  // Running lamps in the shadow under the lip.
  const lip=edges(under)
  for(const x of [1,1.36,1.72]){
    const l=under.on(a,lip.downout,x,.52)
    l.pad('frame',O,.3,.15,.05,.03,.01);l.pad('glow',[0,0,.024],.2,.045,.02,.014,.004)
  }
  under.rivets(a,lip.downout,.72,[.5],.024).rivets(a,lip.downout,2.1,[.5],.024)
}
// Each rib is shorter than the one above, down to the belly.
function ribs(a){
  for(let i=0;i<3;i++){
    const r=a.at([.98-.12*i,7.74-.25*i,1.22-.12*i],[.24,.42,.3])
    slab(r,i?'graphite':'armor',[[-.58+.05*i,-.1],[-.52+.05*i,.11],[.64-.1*i,.11],[.76-.1*i,.01],[.62-.1*i,-.11]],{t:.42,c:.045})
    pin(r,[[.44-.08*i,0],[-.38+.04*i,0]],0,.022);if(!i)r.slash(-.06,0,0,.035,.1,'ivory',3)
  }
}
// Armoured collar. The head sits low behind it.
function collar(a){
  const c=a.at([1.06,9.3,-.12],[0,Math.PI/2,0]).at(O,[-.16,0,0])
  slab(c,'light',[[-.86,-.12],[-.76,.2],[-.1,.52],[.62,.7],[.98,.5],[.98,-.12]],{t:.2,c:.055})
  c.panel('armor',[[-.24,.02],[-.1,.32],[.54,.48],[.8,.36],[.8,.02]],-.05,.03,.02,.024,.009)
  c.slash(.1,.2,.03,.05,.19,'ivory',3);pin(c,[[-.62,.06],[-.42,.24],[.9,.42],[.9,0]],0,.024);pin(c,[[.7,.1],[-.13,.1]],.03,.02)
  // Inner lining, seen past the cheeks.
  c.pad('graphite',[.1,.12,-.26],1.5,.46,.1,.12,.02)
  for(let i=0;i<5;i++)c.pad('dark',[-.42+i*.26,.14,-.32],.07,.34,.05,.02,.006)
}
// The deck from the collar out to the shoulder.
function yoke(a,s){
  const side=(lo,hi,d)=>[[-d,lo],[.42,lo],[.56,lo+.22],[.24,hi],[-d+.24,hi],[-d-.06,hi-.26]]
  const deck=new Shell('x',[[1.12,side(8.9,9.52,1)],[1.9,side(8.9,9.46,1)],[2.44,side(8.92,9.3,.84)]])
  deck.piece(a,'graphite',1.12,1.44,{bevel:.03}).piece(a,'light',1.48,2.44,{bevel:.036})
  const e=edges(deck),top=deck.on(a,e.up,1.71,.56)
  top.panel('armor',shape(.44,.72,.1),-.05,.034,.022,.026,.009);top.grille([0,.06,.034],.3,.4,5,'mid',.055);text(top).warning([0,-.25,.034],.7,'ivory')
  pin(top,[[-.17,.3],[.17,.3]],.034,.02)
  if(s>0){
    // Rangefinder mast on the left, below the line of the rockets, smoke dischargers on the right.
    a.disk('frame',[1.5,9.52,.2],'y',.13,.16,.02,20);a.link('dark',[1.5,9.52,.2],[1.5,9.72,.3],.06);a.link('nickel',[1.5,9.7,.29],[1.5,9.93,.44],.022)
  }else for(let i=0;i<4;i++){
    const t=a.at([1.36+i*.2,9.4,.5+(i%2)*.02],[-.72,.12*(i-1.5),0])
    t.disk('frame',[0,0,.1],'z',.085,.34,.012,18);t.disk('dark',[0,0,-.02],'z',.1,.12,.012,18);t.disk('bronze',[0,0,.19],'z',.092,.03,.006,18);t.disk('gap',[0,0,.273],'z',.06,.012,.003,16)
  }
}

export function back(f){
  f.hull('frame','y',[[6.98,0,-.95,1.5,.9,.3],[7.5,0,-1.2,2.4,1.1,.36],[8.8,0,-1.28,3.2,1.2,.36],[9.35,0,-1.08,2.6,.96,.3]],.036)
  // Armoured rear wall of the collar.
  const wall=f.at([0,9.42,-1.02],[0,Math.PI,0]).at(O,[-.14,0,0])
  slab(wall,'light',mirrorX([[.94,-.2],[1.02,.28],[.72,.6],[.24,.68]]),{t:.2,c:.06})
  wall.panel('armor',mirrorX([[.6,-.04],[.66,.2],[.5,.38],[.16,.44]]),-.05,.03,.02,.024,.009);wall.grille([0,.16,.03],.62,.28,3,'mid',.05)
  pin(wall,[[-.84,.24],[.84,.24],[-.8,-.08],[.8,-.08]],0,.026)
  // Magazine spine with its feed rail.
  const spine=f.at([0,8.4,-1.98],[0,Math.PI,0])
  slab(spine,'graphite',mirrorX([[.17,.86],[.25,.6],[.25,-.72],[.14,-.96]]),{t:.4,c:.05})
  for(let i=0;i<7;i++)spine.pad(i%3?'mid':'bronze',[0,-.7+i*.22,.02],.3,.13,.08,.03,.008)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // Engine cover: a shell that leans out at the top.
    const box=(w,x,z0,z1)=>[[x-w,z1],[x-w,z0+.2],[x-w+.2,z0],[x+w-.26,z0],[x+w,z0+.3],[x+w,z1]]
    const cover=new Shell('y',[[7.62,box(.44,.8,-2.02,-1.3)],[7.9,box(.56,.86,-2.2,-1.2)],[8.9,box(.62,.94,-2.36,-1.2)],[9.24,box(.52,.92,-2.1,-1.2)]])
    cover.piece(a,'armor',7.62,7.98,{bevel:.03}).piece(a,'light',8.02,9.24,{bevel:.04})
    const e=edges(cover),r=cover.on(a,e.down,8.5,.46)
    r.panel('mid',shape(.8,.74,.13),-.06,.045,.03,.04,.012);r.grille([0,0,.045],.62,.56,6,'frame',.08);pin(r,[[-.33,-.3],[.33,-.3],[-.33,.3],[.33,.3]],.045,.022)
    cover.rivets(a,e.down,7.82,[.14,.86],.026).rivets(a,e.down,9.08,[.16,.84],.026).rivets(a,e.downout,8.2,[.5],.024).rivets(a,e.downout,8.9,[.5],.024)
    const flank=cover.on(a,e.out,8.52,.45);flank.grille(O,.5,.62,5,'mid',.06)
    // Foot of the launcher.
    a.hull('dark','y',[[8.7,1.72,-1.42,.8,.8,.16],[9.3,1.82,-1.52,.74,.72,.14],[9.72,1.86,-1.6,.6,.62,.12]],.03)
    a.hull('mid','y',[[9.26,1.82,-1.52,.84,.84,.16],[9.46,1.84,-1.55,.8,.8,.16]],.02)
    for(const x of [1.6,2.04])a.face([x,9.36,-1.96],'z',-1).bolt(0,0,0,.04)
    a.hose('rubber',[[1.5,8.66,-1.72],[1.78,8.34,-1.86],[1.74,7.9,-1.84],[1.3,7.56,-1.7]],.075);a.hose('bronze',[[1.42,8.78,-1.6],[1.72,8.2,-1.66],[1.62,7.7,-1.56],[1.1,7.34,-1.44]],.05)
    a.ram([.4,6.84,-.9],[.52,7.6,-1.3],.09)
  }
  for(let i=0;i<4;i++)f.pad(i%2?'frame':'mid',[0,6.94+i*.13,-1.24-i*.08],.84,.32,.11,.05,.012,'y')
}

export function waist(f){
  // Belly plates overlap downwards in front of the bearing rings.
  for(let i=0;i<4;i++){
    const y=6.28+i*.26,w=.5+.05*i,q=f.at([0,y,.74+.07*i],[-.05,0,0])
    slab(q,i%2?'mid':'graphite',mirrorX([[w*.72,.13],[w,.02],[w*.62,-.14],[.12,-.19]]),{t:.3,c:.04});q.pad('dark',[0,-.02,0],.14,.12,.03,.03,.006)
    for(const s of [-1,1]){
      const r=f.flip(s).at([.68+.06*i,y+.05,.44+.06*i],[0,.95,.12])
      slab(r,'frame',[[-.28,-.11],[-.24,.12],[.3,.13],[.34,-.08]],{t:.2,c:.035});r.bolt(.04,0,0,.022)
    }
  }
  // Belt plate and the guard below it.
  const belt=f.at([0,5.86,1.02],[-.1,0,0])
  slab(belt,'light',mirrorX([[.46,.34],[.74,.12],[.56,-.18],[.3,-.36]]),{t:.62,c:.09})
  belt.panel('armor',mirrorX([[.3,.2],[.48,.07],[.34,-.11],[.18,-.21]]),-.05,.03,.02,.022,.008);belt.grille([0,.02,.03],.4,.15,2,'mid',.045)
  pin(belt,[[-.56,.08],[.56,.08],[-.34,.02],[.34,.02]],0,.026)
  const guard=f.at([0,5.26,.86],[.16,0,0])
  slab(guard,'armor',mirrorX([[.4,.34],[.36,-.06],[.13,-.46]]),{t:.42,c:.075})
  guard.panel('graphite',mirrorX([[.24,.2],[.2,-.04],[.07,-.24]]),-.05,.026,.018,.02,.007);guard.slash(-.09,.06,.026,.045,.14,'ivory',3);pin(guard,[[-.3,.22],[.3,.22]],0,.024)
  const stern=f.face([0,5.46,-1.2],'z',-1)
  stern.hull('frame','y',[[-.5,0,-.2,1.1,.5,.14],[-.14,0,-.12,1.5,.6,.2],[.44,0,-.2,1.3,.5,.16]],.03);stern.grille([0,-.14,.19],.8,.3,3,'mid',.07)
  const tail=f.at([0,6.02,-1.34],[-.1,PI,0])
  slab(tail,'light',mirrorX([[.44,.34],[.58,.1],[.36,-.3]]),{t:.5,c:.08});tail.panel('armor',mirrorX([[.27,.2],[.36,.05],[.22,-.17]]),-.05,.03,.02,.022,.008)
  tail.pad('signal',[0,.05,.034],.3,.045,.02,.014,.004);tail.slash(-.08,-.08,.03,.035,.1,'ivory',3);pin(tail,[[-.45,.12],[.45,.12]],0,.024)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // The side skirt hangs outside the thigh.
    const side=a.at([2.52,6.06,-.18],[-.16,Math.PI/2,0])
    slab(side,'armor',[[-.62,.42],[.62,.42],[.68,.08],[.42,-.62],[-.42,-.62],[-.68,.08]],{t:.2,c:.075})
    side.hub([0,.02,0],.3,'mid',8);side.slash(-.12,-.44,0,.05,.16,'ivory',3);pin(side,[[-.5,.28],[.5,.28]],0,.028)
    // Covers over the hip bearings.
    const cap=a.at([1.26,6.72,.22],[-.98,.1,-.12])
    slab(cap,'armor',[[-.34,-.4],[-.38,.3],[-.2,.46],[.4,.46],[.56,.24],[.52,-.3],[.36,-.44]],{t:.18,c:.06});cap.grille([.06,.06,0],.44,.3,3,'mid',.05);pin(cap,[[-.2,-.28],[.36,-.28]],0,.024)
    const roof=a.at([1.26,6.72,-.62],[-.95,PI,0])
    slab(roof,'graphite',[[-.46,-.36],[-.5,.3],[.3,.34],[.36,-.36]],{t:.18,c:.06});roof.grille([-.06,.02,0],.44,.26,3,'mid',.05);pin(roof,[[-.36,-.24],[.24,-.24]],0,.024)
    const rear=a.at([1.34,6.02,-1.1],[-.24,PI,0])
    slab(rear,'light',[[-.58,.16],[-.44,.4],[.4,.4],[.46,-.3],[.2,-.5],[-.36,-.42]],{t:.26,c:.075})
    rear.panel('armor',[[-.38,.08],[-.28,.24],[.24,.24],[.28,-.18],[.12,-.31],[-.23,-.26]],-.04,.03,.02,.024,.008);rear.grille([-.04,.04,.03],.36,.2,3,'mid',.045);rear.slash(-.11,-.17,.03,.032,.1,'ivory',3);pin(rear,[[-.44,.12],[.34,.3],[.06,-.4]],0,.024)
    boss(a.face([.76,5.2,-1],'x'),O,.2,'bronze')
  }
}

// Front hip skirt. It swings with the thigh. The origin is in front of the hip bearing.
export function skirt(f){
  const front=f.at([0,-.32,.16],[-.34,.2,.06])
  slab(front,'light',[[-.44,.36],[.46,.38],[.58,.14],[.46,-.24],[.12,-.44],[-.36,-.32]],{t:.24,c:.07})
  front.panel('graphite',[[-.26,.2],[.28,.22],[.36,.08],[.28,-.14],[.08,-.26],[-.22,-.18]],-.04,.03,.02,.024,.008)
  front.grille([.03,.06,.03],.34,.16,2,'mid',.045);front.slash(-.03,-.11,.03,.03,.09,'ivory',3);pin(front,[[-.33,.26],[.42,.24],[.11,-.33]],0,.024)
}
