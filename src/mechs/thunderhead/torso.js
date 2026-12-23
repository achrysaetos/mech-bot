// Chest, collar, waist and the magazine on the back. All in model coordinates.
import {O, PI, shape} from '../../mech/forge.js'
import {slab, mirrorX, fit} from '../../mech/plating.js'
import {nozzle} from '../../mech/fittings.js'
import {pins, eye, tray, lamp, rungs, grab, seam, patch} from './kit.js'

// Bricks of reactive armour go on these four places. A frame's z axis points out of the armour.
export const BRICKS=[1,-1].flatMap(k=>[{at:[k*1.86,7.72,1.2],turn:[-.3,k*.92,k*.06],on:[-.02*k,.2,.055]},{at:[0,6.79,1.84],turn:[.52,0,0],on:[k*.44,.02,.055]}])
// The radiators on both sides of the shell drum. Three slats cover each, and open when the mech vents.
export const RADIATOR={at:[1.62,7.36,-1.875],turn:[.1,PI-.24,0],slats:[.33,.02,-.29],w:.78,h:.3}

export function chest(f){
  // Upper glacis: one wide plate, sloped like the front of a tank.
  const u=f.at([0,7.86,1.93],[-.52,0,0])
  slab(u,'light',mirrorX([[.98,.74],[1.42,.42],[1.5,-.1],[1.2,-.56],[.8,-.66]]),{t:.95,c:.14})
  u.panel('armor',mirrorX([[.3,.52],[.38,.4],[.38,-.32],[.24,-.46]]),-.05,.036,.022,.026,.009)
  u.pad('mid',[0,.28,.036],.36,.09,.05,.025,.008);u.grille([0,-.1,.036],.46,.4,5,'mid',.05)
  pins(u,[[-.29,.42],[.29,.42],[-.28,-.36],[.28,-.36]],.036,.022)
  u.code(.9,.16,0,.34,'ivory','60')
  seam(u,[.5,.7],[.5,.3],[.56,.2],[.56,-.62]);seam(u,[-.5,.7],[-.5,-.62]);seam(u,[.56,-.3],[1.32,-.3]);seam(u,[-1.4,-.3],[-.5,-.3])
  patch(u,.8,-.52,1.1,-.35,'shade');patch(u,.8,.4,1.12,.6);patch(u,-1.1,-.52,-.8,-.35)
  // Socket of the machine gun.
  u.disk('dark',[-.86,.04,.0],'z',.36,.1,.02,36);u.hoop('graphite',[-.86,.04,.05],'z',.39,.262,.13,.03,36);u.hoop('nickel',[-.86,.04,.115],'z',.3,.262,.03,.008,36)
  for(let i=0;i<8;i++)u.bolt(-.86+.335*Math.cos(i*PI/4+.39),.04+.335*Math.sin(i*PI/4+.39),.115,.02)
  u.warning([.86,-.22,0],1.5,'ivory')
  pins(u,[[-.74,.54],[.74,.54],[-1.22,.3],[1.22,.3],[-1.28,-.12],[1.28,-.12],[-.74,-.46],[.74,-.46]],0,.034)
  // The step between the plates: an air intake with a work lamp at each end.
  const lip=f.at([0,7.2,2.14],[.12,0,0])
  lip.pad('frame',[0,0,-.22],2.36,.34,.5,.1,.02);lip.pad('gap',[0,0,.02],2.1,.18,.06,.05,.01)
  lip.grille([0,0,.03],1.5,.17,2,'mid',.05);for(const x of [-.93,.93])lamp(lip.at([x,0,.06]),.085)
  // Lower glacis, with two trays for bricks.
  const l=f.at([0,6.79,1.84],[.52,0,0])
  slab(l,'armor',mirrorX([[1.26,.36],[1.16,-.02],[.66,-.5]]),{t:.85,c:.1})
  for(const k of [-1,1])tray(l.at([k*.44,.02,.055]))
  for(const k of [-1,1]){const h=l.at([k*.98,.08,0]);h.pad('mid',[0,0,.03],.18,.26,.08,.04,.012);h.at([0,-.04,.12],[0,PI/2,0]).hoop('frame',O,'z',.1,.055,.06,.012,20)}
  for(const k of [-1,1]){
    const a=f.flip(k)
    // Cheek plates wrap round to the flank.
    const c=a.at([1.86,7.72,1.2],[-.3,.92,.06])
    slab(c,'light',[[-.62,-.5],[-.66,.42],[-.4,.72],[.42,.72],[.66,.44],[.62,-.3],[.3,-.72],[-.34,-.72]],{t:.5,c:.13})
    tray(c.at([-.02,.2,.055]));c.hub([0,-.36,.0],.13,'mid',5);seam(c,[-.62,-.14],[.6,-.14]);grab(c,[-.42,-.18,.1],[-.42,-.5,.1]);pins(c,[[-.5,-.36],[.5,-.32],[-.24,.62],[.26,.62]],0,.028)
    // Under the cheek the ribs step down to the waist.
    for(let i=0;i<3;i++){
      const r=a.at([1.62-.2*i,6.98-.25*i,1.12-.1*i],[.42,.7,.18])
      slab(r,i?'graphite':'mid',[[-.52+.05*i,-.1],[-.46+.05*i,.11],[.46-.05*i,.11],[.52-.05*i,-.1]],{t:.42,c:.045});pins(r,[[-.3,0],[.3,0]],0,.022)
    }
    // Deck beside the neck.
    const d=a.at([1.42,8.72,.42],[-1.34,.06,-.12])
    slab(d,'light',[[-.52,-.6],[-.56,.66],[.52,.72],[.86,.36],[.84,-.34],[.5,-.66]],{t:.34,c:.1})
    d.panel('armor',shape(.84,.9,.14),-.05,.034,.022,.026,.009);d.grille([0,.12,.034],.6,.44,5,'mid',.055);d.warning([0,-.26,.034],1.2,'ivory');pins(d,[[-.32,.36],[.32,.36],[-.34,-.38],[.34,-.38]],.034,.022)
    eye(d.at([.66,-.32,0]),1)
    // Shoulder socket and flank intake.
    a.disk('frame',[2.3,8.2,-.1],'x',.7,.8,.03,40);a.disk('bronze',[2.62,8.2,-.1],'x',.63,.12,.02,40);a.disk('nickel',[2.5,8.2,-.1],'x',.72,.05,.01,40)
    const w=a.face([1.98,7.42,-.1],'x');w.pad('dark',O,1.5,1.1,.3,.18,.03);w.grille([0,.02,.15],1.16,.8,7,'mid',.09)
    const v=a.at([2.02,6.96,.2],[0,PI/2,0]).at(O,[.5,0,0]);slab(v,'graphite',[[-.7,.14],[.6,.14],[.46,-.16],[-.5,-.16]],{t:.2,c:.05});pins(v,[[-.44,0],[.36,0]],0,.026)
    a.ram([.72,6.1,.62],[1.42,6.95,.92],.1);a.ram([.95,6.05,-.2],[1.6,6.95,-.1],.1)
    a.hose('rubber',[[.5,6.05,.78],[.85,6.18,1.02],[1.35,6.5,1.08],[1.6,6.95,.86]],.07)
    a.hose('bronze',[[.7,6.0,.5],[1.2,6.2,.66],[1.6,6.6,.6],[1.78,7.0,.36]],.045)
  }
  collar(f)
}
// A raised ring of plates that the head sinks into. Low in front, high at the back.
function collar(f){
  f.hull('graphite','y',[[8.5,0,.62,1.86,1.76,.5],[8.66,0,.62,1.72,1.66,.46]],.02)
  const front=f.at([0,8.52,1.62],[-.62,0,0])
  slab(front,'light',mirrorX([[.5,.2],[.74,.06],[.7,-.2],[.4,-.28]]),{t:.24,c:.07});front.pad('mid',[0,-.02,0],.4,.12,.04,.03,.008);pins(front,[[-.46,-.02],[.46,-.02]],0,.026)
  for(const k of [-1,1]){
    const a=f.flip(k),c=a.at([1.04,8.72,.52],[-.2,PI/2,0])
    slab(c,'light',[[-1.02,-.3],[-.98,-.08],[-.5,.16],[.5,.4],[.86,.4],[1.02,.16],[1.0,-.3]],{t:.17,c:.06})
    c.slash(.28,.08,0,.06,.24,'ivory',3);c.panel('armor',[[-.6,-.2],[-.56,-.04],[-.06,.12],[.1,.04],[.1,-.2]],-.05,.026,.018,.022,.008);pins(c,[[-.84,-.16],[.82,.2],[.84,-.16]],0,.026)
    const n=a.at([.8,8.6,1.36],[-.36,.72,.1]);slab(n,'armor',[[-.32,-.22],[-.3,.12],[.26,.2],[.32,-.2]],{t:.18,c:.05});n.bolt(0,-.02,0,.028)
  }
}

export function back(f){
  f.hull('frame','y',[[6.35,0,-.95,1.9,.9,.3],[6.85,0,-1.2,2.8,1.1,.4],[8.1,0,-1.25,3.2,1.2,.4],[8.7,0,-1.1,2.8,1.0,.34]],.036)
  // Yoke round the magazine: top cover, cradle below and a lock on each side.
  const c=f.at([0,9.0,-2.12],[-PI/2-.1,0,0])
  slab(c,'light',mirrorX([[.62,.78],[.78,.56],[.78,-.5],[.56,-.74]]),{t:.24,c:.09});c.grille([0,-.18,0],.86,.62,5,'mid',.07);c.slash(-.2,.42,0,.09,.22,'ivory',4);pins(c,[[-.62,.4],[.62,.4],[-.62,-.4],[.62,-.4]],0,.032)
  f.hull('graphite','z',[[-2.9,0,6.72,1.2,.24,.08],[-2.7,0,6.74,1.5,.36,.12],[-1.6,0,6.8,1.7,.5,.14]],.024)
  for(const k of [-1,1]){
    const a=f.flip(k)
    const g=a.at([1.06,7.86,-2.1],[0,PI/2,0]);slab(g,'graphite',[[-.42,-.86],[-.5,.7],[-.3,.92],[.52,.92],[.62,.7],[.62,-.6],[.4,-.86]],{t:.16,c:.05});g.grille([.05,-.3,0],.62,.6,5,'mid',.05);rungs(g.at([.06,0,0]),3,.12,{w:.36,out:.1});pins(g,[[-.34,.6],[.44,.6],[-.3,-.7]],0,.03)
    // Pylon: two cheeks that hold the trunnion of the gun.
    for(const [x,t,mat] of [[1.12,.18,'graphite'],[2.415,.13,'light']]){
      const p=a.at([x,8.9,-1.32],[0,PI/2,0])
      slab(p,mat,[[-.78,-.95],[-.56,.5],[-.3,.98],[.28,.98],[.56,.62],[.86,-.95]],{t,c:.06})
      if(x>2){p.hub([0,.65,0],.27,'mid',8);p.panel('armor',[[-.46,-.7],[-.36,.08],[-.2,.22],[.26,.22],[.44,.06],[.54,-.7]],-.05,.03,.022,.026,.009);p.grille([.04,-.4,.03],.56,.36,4,'mid',.05);p.slash(-.1,.05,.03,.045,.16,'ivory',3);pins(p,[[-.32,-.56],[.38,-.56]],.03,.022);pins(p,[[-.52,.2],[.62,-.14]],0,.026)}
    }
    a.pad('frame',[1.7,8.36,-1.32],1.16,.5,1.36,.12,.024)
    a.hull('dark','y',[[7.4,1.5,-1.25,.9,1.0,.2],[8.3,1.66,-1.3,1.1,1.2,.22]],.03)
    // Radiator pack under the pylon.
    const r=a.at(RADIATOR.at,RADIATOR.turn)
    radiator(r)
    nozzle(a.with({paint:n=>n==='signal'?'ember':n}).face([.78,6.42,-1.36],'z',-1).at(O,[.5,0,0]),.8)
    a.hose('rubber',[[1.02,7.1,-2.3],[1.4,6.62,-2.2],[1.7,6.5,-1.8],[1.62,6.75,-1.3]],.07)
    a.hose('bronze',[[.7,6.84,-2.3],[1.25,6.5,-2.3],[1.4,6.4,-1.75],[.95,6.6,-1.1]],.045)
    a.hose('rubber',[[1.1,8.42,-2.4],[1.02,8.66,-2.62],[1.02,8.78,-2.2],[1.2,8.4,-1.8]],.05)
    a.link('dark',[2.1,8.2,-1.96],[2.16,9.1,-2.02],.045);if(k>0)a.link('nickel',[2.16,9.1,-2.02],[2.34,11.0,-2.4],.016,.002,10)
  }
  f.disk('frame',[0,7.86,-1.6],'z',.5,.5,.03,36)
  // A deck between the guns, where the crew climbs in: hatch, hand rails and steps.
  const p=f.at([0,8.76,-.98],[-PI/2,0,0]);p.plate('graphite','z',shape(1.72,1.1,.12),-.1,0,.014)
  for(let i=0;i<5;i++)p.pad('mid',[-.66+i*.33,-.36,.008],.24,.03,.016,.008,.004)
  p.disk('light',[0,.1,.03],'z',.36,.12,.03,32);p.hoop('nickel',[0,.1,.1],'z',.19,.16,.03,.008,24)
  for(let i=0;i<3;i++)p.at([0,.1,.08],[0,0,i*PI/3]).pad('mid',O,.34,.035,.03,.01,.005)
  for(const k of [-1,1]){grab(p,[k*.82,-.5,.42],[k*.82,.5,.42],{feet:3});grab(p,[k*.82,-.5,.22],[k*.82,.5,.22],{feet:0})}
}
// A thick frame round hot cooling fins. The slats in front of it are parts of their own.
function radiator(r){
  const O1=[[-.46,-.62],[-.52,.44],[-.32,.66],[.4,.66],[.52,.46],[.5,-.5],[.3,-.68]]
  r.border('light',O1,-.42,0,.075,.02);r.plate('dark','z',fit(O1,.96),-.44,-.3,.01)
  for(let i=0;i<9;i++)r.pad(i%2?'ember':'frame',[-.36+i*.09,0,-.24],.03,1.06,.12,.01,.003)
  for(const y of [-.2,.2])r.link('bronze',[-.42,y,-.19],[.42,y,-.19],.03,.005,12)
  pins(r,[[-.42,-.56],[.3,-.62],[-.34,.6],[.4,.6]],0,.024)
}
// One slat, hung from its upper edge, which is the origin.
export function slat(f){
  f.link('nickel',[-.43,0,0],[.43,0,0],.024,.004,12)
  f.plate('armor','z',[[-.4,-.3],[-.41,.0],[.41,.0],[.4,-.3]],-.018,.03,.01);f.pad('mid',[0,-.27,.03],.76,.05,.04,.012,.006)
  for(const x of [-.3,.3])f.pad('dark',[x,-.13,-.03],.05,.24,.05,.012,.005)
}
// The magazine: eight shells in a ring, bases to the rear. It turns by one shell when a gun fires.
export function magazine(f){
  f.disk('dark',[0,0,.62],'z',.98,.16,.03,48);f.disk('frame',[0,0,.0],'z',.4,1.5,.03,32);f.disk('mid',[0,0,-.3],'z',.96,.12,.024,48)
  f.disk('mid',[0,0,.3],'z',.97,.1,.02,48)
  for(let i=0;i<8;i++){
    const a=i*PI/4,g=f.at([.68*Math.cos(a),.68*Math.sin(a),0])
    g.turn('brass',O,'z',[[.05,-.74],[.235,-.74],[.25,-.72],[.25,-.67],[.225,-.64],[.232,.2],[.2,.55],[.05,.56]],28)
    if(f.crowd)continue
    g.disk('bronze',[0,0,-.745],'z',.085,.03,.006,18);if(!g.lite)g.hoop('dark',[0,0,-.742],'z',.19,.165,.014,.003,26)
    const b=(i+.5)*PI/4,c=f.at([.93*Math.cos(b),.93*Math.sin(b),0],[0,0,b])
    for(const z of [-.3,.3])c.pad('frame',[-.02,0,z],.16,.24,.2,.04,.014)
  }
  f.disk('graphite',[0,0,-.8],'z',.34,.16,.03,8);f.face([0,0,-.88],'z',-1).hub([0,0,.02],.24,'mid',8)
  for(let i=0;i<4;i++){const a=(i+.5)*PI/2;f.at([0,0,-.79],[0,0,a]).pad('graphite',[.5,0,0],.62,.13,.08,.03,.012)}
}

export function waist(f){
  // Three overlapping bands over the bellows, narrower than the chest and the hips.
  for(let i=0;i<4;i++){
    const y=6.33-.2*i,w=.72-.03*i,q=f.at([0,y,.72-.03*i],[.06,0,0])
    slab(q,i%2?'mid':'graphite',mirrorX([[w*.7,.1],[w,.02],[w*.86,-.1],[.18,-.13]]),{t:.32,c:.035});q.pad('dark',[0,-.01,0],.16,.1,.03,.025,.006)
    for(const k of [-1,1]){const r=f.flip(k).at([.84-.03*i,y,.36],[0,1.05,0]);slab(r,i%2?'graphite':'frame',[[-.36,-.09],[-.34,.1],[.34,.1],[.38,-.09]],{t:.22,c:.03});r.bolt(.04,0,0,.022)}
  }
  f.hull('dark','y',[[4.2,0,-.22,1.2,1.0,.32],[4.6,0,-.27,2.0,1.6,.46],[5.2,0,-.25,2.5,1.65,.46],[5.62,0,-.22,1.8,1.25,.36]],.036)
  // Front apron: a narrow keel plate between two tow hooks.
  const c=f.at([0,5.22,.98],[-.14,0,0])
  slab(c,'light',mirrorX([[.44,.4],[.64,.16],[.5,-.3],[.28,-.62]]),{t:.55,c:.11});c.panel('armor',mirrorX([[.26,.22],[.38,.08],[.3,-.18],[.17,-.38]]),-.05,.034,.022,.026,.009);c.grille([0,-.0,.034],.36,.26,3,'mid',.05);pins(c,[[-.46,.14],[.46,.14],[0,-.5]],0,.028)
  const g=f.at([0,4.62,.62],[.3,0,0]);slab(g,'graphite',mirrorX([[.36,.22],[.3,-.16],[.12,-.34]]),{t:.4,c:.07});g.slash(-.1,-.02,0,.055,.18,'amber',3)
  // Tail plate, and one over the back of each hip.
  const r=f.at([0,5.12,-1.3],[.1,PI,0]);slab(r,'light',mirrorX([[.36,.5],[.6,.26],[.52,-.36],[.28,-.66]]),{t:.5,c:.11});r.grille([0,.08,0],.6,.44,4,'mid',.07);r.slash(-.1,-.32,0,.055,.18,'ivory',3);pins(r,[[-.42,.2],[.42,.2],[0,-.54]],0,.03)
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.disk('frame',[1.2,5.28,-.25],'x',.62,.76,.036,40);a.disk('bronze',[1.36,5.28,-.25],'x',.66,.1,.016,40)
    a.face([.6,4.55,.52],'z').hub(O,.2,'bronze',5)
    const b=a.at([1.42,5.2,-1.14],[.2,PI-.2,-.06])
    slab(b,'light',[[-.6,-.56],[-.66,.3],[-.44,.52],[.4,.52],[.62,.3],[.56,-.34],[.24,-.7]],{t:.2,c:.085});b.panel('armor',[[-.4,-.32],[-.44,.18],[-.3,.32],[.28,.32],[.42,.18],[.36,-.22],[.14,-.44]],-.04,.03,.02,.022,.008);b.grille([-.02,.04,.03],.5,.32,4,'mid',.05);pins(b,[[-.5,.34],[.46,.34],[-.46,-.44],[.2,-.54]],0,.03)
    a.link('nickel',[1.0,5.5,.7],[1.9,5.46,.5],.06,.01,20);a.link('mid',[1.5,5.62,-.24],[2.2,5.5,-.24],.13,.016,20)
    a.ram([.5,5.3,-.9],[.95,6.3,-.75],.09)
  }
}
// Plate over the side of the hip. It hinges on its top edge too, and is pushed out by the thigh.
export function guard(f){
  f.disk('frame',[0,.02,0],'z',.07,1.2,.012,20)
  const h=f.at([.42,-.46,0],[0,0,.44]).at(O,[-.26,PI/2,0])
  for(const z of [-.34,.34])f.hull('frame','y',[[-.2,.2,z,.24,.16,.04],[.06,.0,z,.2,.16,.05]],.012)
  slab(h,'light',[[-.78,.5],[.7,.5],[.84,.16],[.66,-.7],[-.56,-.78],[-.84,-.06]],{t:.2,c:.085})
  h.panel('armor',[[-.52,.28],[.46,.28],[.56,.08],[.44,-.46],[-.38,-.52],[-.58,-.04]],-.04,.03,.02,.022,.008);h.hub([-.02,-.06,.034],.24,'mid',8);h.slash(.24,-.3,.03,.05,.18,'ivory',3);pins(h,[[-.6,.36],[.56,.36],[-.44,-.64],[.52,-.58]],0,.03)
}
// Plate in front of the hip. It hinges on its top edge and lifts with the thigh.
export function skirt(f){
  f.disk('frame',[0,.02,-.08],'x',.075,1.0,.012,20)
  const s=f.at([0,-.42,.15],[-.08,0,0])
  slab(s,'light',[[-.42,.44],[.44,.46],[.56,.24],[.46,-.44],[.18,-.68],[-.38,-.56]],{t:.18,c:.075});s.panel('armor',[[-.26,.26],[.3,.28],[.38,.12],[.3,-.32],[.12,-.48],[-.24,-.4]],-.04,.03,.02,.022,.008);s.warning([.05,.08,.03],1.2,'ivory');s.slash(-.06,-.22,.03,.045,.16,'ivory',2);pins(s,[[-.16,.18],[.24,-.2]],.03,.024)
}
