// The two guns on the back. Each has its trunnion at the origin and fires along +z.
import {O, PI} from '../../mech/forge.js'
import {Shell, fit, edges} from '../../mech/plating.js'
import {box, pins, hatch, eye} from './kit.js'

export const MUZZLE=6.62
// A tray on the inboard rail swings the next shell from behind the drum up to the breech. HINGE is on
// the rail, BORE is the middle of the tube seen from there, SWING is how far the tray turns, RAM is how
// far the shell runs from the tray into the chamber, DROP is how far the breech block falls.
export const HINGE=[-.64,-.55,-3],BORE=[.64,.51,0],SWING=1.62,RAM=1.84,DROP=.62
// Cradle, recoil cylinders and sleeve. This half only elevates.
export function cradle(f,s){
  f.disk('frame',O,'x',.4,1.34,.03,36)
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.disk('bronze',[.6,0,0],'x',.44,.08,.014,36)
    // Guide rails that the breech runs back on, with holes to save weight and a stop at the end.
    a.hull('frame','z',[[-3.46,.485,-.13,.1,.24,.03],[-3.2,.485,-.12,.1,.36,.04],[-.9,.485,-.1,.1,.5,.04]],.014)
    for(let i=0;i<5;i++)a.face([.536,-.11,-1.5-i*.4],'x').pad('gap',O,.22,.16,.012,.05,.003)
    a.link('chrome',[.4,-.2,-3.38],[.4,-.2,-.6],.045,.008,18)
    a.pad('mid',[.47,.06,-3.34],.15,.14,.2,.03,.01);a.disk('rubber',[.4,-.2,-3.3],'z',.075,.1,.014,16)
  }
  // The end of the rails, deep enough for a shell to pass, and the hinge of the loading tray.
  f.pad('frame',[0,-.52,-3.37],1.07,.12,.16,.04,.014)
  for(const k of [-1,1])f.pad('frame',[k*.475,-.34,-3.37],.11,.42,.15,.03,.012)
  for(const z of [-3.24,-2.5]){f.hull('frame','x',[[-.74,z,-.55,.16,.22,.05],[-.62,z,-.52,.16,.3,.05],[-.5,z,-.2,.16,.3,.05]],.014);f.face([-.74,-.55,z],'x',-1).bolt(0,0,0,.034)}
  f.link('nickel',[HINGE[0],HINGE[1],-3.42],[HINGE[0],HINGE[1],-2.3],.055,.008,18)
  f.link('mid',[-.6,-.34,-2.42],[-.6,-.34,-1.55],.075,.012,18);f.link('chrome',[-.6,-.34,-2.62],[-.6,-.34,-2.4],.04,.006,14)
  const P=box(.52,-.52,.56,.16),shell=new Shell('z',[[-1.15,fit(P,.86)],[-.98,P],[1.02,P],[1.3,fit(P,.9)]]),e=edges(shell)
  shell.piece(f,'graphite',-1.15,-.2,{bevel:.026}).piece(f,'light',-.155,1.3,{bevel:.03})
  for(const k of [e.out,e.in]){
    const o=shell.on(f,k,.62,.5)
    o.panel('armor',[[-.42,-.28],[-.42,.16],[-.3,.28],[.42,.28],[.42,-.16],[.3,-.28]],-.05,.034,.022,.026,.009)
    o.grille([.12,0,.034],.4,.34,4,'mid',.05);o.slash(-.29,-.02,.034,.045,.2,'ivory',2)
    pins(o,[[-.35,.18],[.35,-.18]],.034,.02)
    shell.on(f,k,-.66,.5).grille(O,.5,.5,5,'mid',.06)
    shell.rivets(f,k,-.08,[.1,.9],.024).rivets(f,k,1.12,[.1,.9],.024)
  }
  const top=shell.on(f,e.up,.42,.5);hatch(top,.5,.7,{rows:0});top.code(0,.02,.034,.2,'ivory','60')
  // Sleeve that the tube slides in, eight-sided and stepped.
  const Q=box(.46,-.46,.46,.27),sleeve=new Shell('z',[[1.26,Q],[2.05,fit(Q,.93)],[2.32,fit(Q,.82)]]),q=edges(sleeve)
  sleeve.piece(f,'light',1.34,2.32,{bevel:.026}).band(f,'ivory',2.0,2.1,.014,.005)
  for(const k of [q.upout,q.upin,q.downout,q.downin])sleeve.rivets(f,k,1.52,[.5],.028)
  f.disk('dark',[0,0,2.34],'z',.39,.16,.02,36);f.disk('bronze',[0,0,2.43],'z',.365,.07,.012,36);f.disk('nickel',[0,0,2.49],'z',.385,.06,.012,36)
  // Two recuperators above the tube and the buffer below it. Their rods come out behind, with the breech.
  for(const [x,y,r] of [[-.23,.71,.145],[.23,.71,.145],[0,-.69,.18]]){
    f.link('mid',[x,y,-1.05],[x,y,2.12],r,.024,26)
    f.disk('frame',[x,y,-1.08],'z',r*1.12,.16,.018,26);f.disk('bronze',[x,y,-1.18],'z',r*.72,.08,.012,18)
    if(!f.crowd)for(const z of [-.7,.05,.8,1.55])f.disk(z===.8?'nickel':'dark',[x,y,z],'z',r*1.1,.07,.012,26)
    f.disk('dark',[x,y,2.13],'z',r*1.14,.13,.016,26);f.disk('mid',[x,y,2.21],'z',r*.5,.05,.01,6)
  }
  for(const z of [-.32,1.18]){
    f.pad('frame',[0,.66,z],.82,.2,.17,.05,.014)
    f.pad('frame',[0,-.6,z],.5,.24,.17,.05,.014)
    for(const x of [-.35,.35])f.at([x,.76,z]).face(O,'y').bolt(0,0,0,.03)
  }
  // Panoramic sight outboard and its cable.
  const d=f.at([.62,.42,-.42]);d.pad('graphite',O,.22,.3,.44,.05,.014);d.lens([0,.03,.225],.085)
  d.disk('dark',[0,.2,-.04],'y',.075,.16,.012,20);d.pad('mid',[0,.33,-.02],.17,.14,.22,.035,.01);d.pad('signal',[0,.34,.092],.09,.05,.02,.012,.003)
  f.hose('rubber',[[.62,.3,-.64],[.72,.1,-.95],[.62,-.3,-.85],[.5,-.52,-.4]],.045)
  f.hose('bronze',[[-.23,.86,-1.02],[-.12,.98,-1.0],[.12,.98,-1.0],[.23,.86,-1.02]],.034)
  for(const z of [-.62])eye(f.at([0,.57,z]).face(O,'y'),.9)
  if(s>0)f.face([-.05,-.53,.5],'y',-1).grille(O,.5,.6,4,'mid',.05)
}
// Tube and breech. This half also slides back when the gun fires.
export function tube(f){
  // Breech ring, sliding block and the spent case behind it.
  const B=box(.37,-.42,.4,.1)
  f.hull('graphite','z',[[-1.5,0,0,0,0,B],[-1.3,0,0,0,0,B],[-1.17,0,0,0,0,fit(B,.86)]],.02)
  f.border('graphite',B,-1.98,-1.48,.1,.022)
  // The chamber: a steel ring round a black hole, which shows when the block has dropped.
  f.turn('steel',O,'z',[[.33,-1.52],[.33,-1.93],[.31,-1.95],[.25,-1.95],[.235,-1.92],[.235,-1.56]],36)
  f.disk('bore',[0,0,-1.56],'z',.24,.05,.006,30)
  // Guides that the block slides in, longer below than above, with the lever that opens it.
  for(const k of [-1,1]){
    f.pad('frame',[k*.345,-.26,-2.07],.07,1.26,.17,.02,.01)
    for(const y of [-.76,-.42,.22])f.face([k*.345,y,-2.155],'z',-1).bolt(0,0,0,.024)
  }
  f.pad('frame',[0,-.9,-2.07],.62,.09,.15,.02,.01);f.pad('frame',[0,.39,-2.03],.74,.09,.12,.03,.01)
  // The tube tapers in steps from the sleeve to the brake.
  // Its rear third is ground steel, because that is what runs through the sleeve when the gun fires.
  f.turn('frame',O,'z',[[.2,-1.3],[.33,-1.27],[.33,1.2],[.32,1.22],[.32,3.59],[.24,3.61]],40)
  f.turn('steel',O,'z',[[.3,1.0],[.329,1.02],[.329,3.5],[.3,3.52]],40)
  // Crosshead: it ties the rods of the three cylinders to the breech.
  for(const [x,y,r] of [[-.23,.71,.145],[.23,.71,.145],[0,-.69,.18]]){
    f.link('chrome',[x,y,-1.7],[x,y,.6],r*.5,.01,20)
    f.disk('nickel',[x,y,-1.84],'z',r*.62,.1,.014,6)
    f.hull('frame','y',(y>0?[[.38,x*.8,-1.7,.24,.2,.04],[.86,x,-1.7,.24,.2,.05]]:[[-.88,x,-1.7,.3,.2,.06],[-.38,x,-1.7,.4,.2,.05]]),.016)
  }
}
// The front half: extractor and brake.
export const FRONT=3.56
export function front(f){
  f.turn('frame',O,'z',[[.2,3.5],[.3,3.52],[.3,3.62],[.29,4.7],[.27,4.76],[.245,5.6],[.2,5.62]],40)
  // Fume extractor: a fat painted drum with bolted ends. It stops short of the sleeve at full recoil.
  f.turn('light',O,'z',[[.31,3.7],[.4,3.78],[.43,3.87],[.43,4.4],[.4,4.49],[.29,4.57]],40)
  for(const z of [3.71,4.56]){f.disk('dark',[0,0,z],'z',.37,.1,.016,36);f.disk('bronze',[0,0,z],'z',.385,.035,.008,36)}
  if(!f.crowd)for(const z of [3.93,4.34])f.disk('armor',[0,0,z],'z',.438,.055,.01,40)
  for(let i=0;i<8;i++)f.at(O,[0,0,(i+.5)*PI/4]).at([.43,0,4.135]).face(O,'x').bolt(0,0,0,.03)
  if(!f.crowd)for(const z of [4.86,5.02,5.18])f.disk('ivory',[0,0,z],'z',.282-.012*(z-4.86)/.16,.08,.008,36)
  f.disk('dark',[0,0,5.36],'z',.275,.1,.014,36)
  brake(f.at([0,0,5.5]))
}
// The block that shuts the breech. It drops in its guides to open.
export function block(f){
  f.hull('steel','z',[[-2.2,0,-.02,.5,.6,.06],[-2.15,0,-.02,.6,.66,.05],[-1.99,0,-.02,.6,.66,.05]],.014)
  f.disk('dark',[0,-.02,-2.205],'z',.17,.04,.008,30);f.hoop('bronze',[0,-.02,-2.225],'z',.15,.09,.024,.006,28);f.disk('nickel',[0,-.02,-2.23],'z',.06,.04,.008,16)
  for(const x of [-1,1])for(const y of [-.26,.22])f.face([x*.21,y,-2.2],'z',-1).bolt(0,0,0,.022)
  f.link('nickel',[.2,-.26,-2.22],[.2,-.02,-2.29],.024,.004,12);f.link('dark',[.1,-.02,-2.29],[.3,-.02,-2.29],.032,.006,14)
}
// The tray, seen from its hinge as it stands behind the breech: a half pipe on two arms, with a chain
// rammer behind the shell.
export function tray(f){
  const g=f.at([...BORE.slice(0,2),0])
  for(const [z,l] of [[-.36,.2],[.34,.2]]){
    f.hull('graphite','z',[[z-l/2,.02,0,.2,.22,.06],[z+l/2,.02,0,.2,.22,.06]],.014)
    for(const p of [[[0,0,z],[.32,.12,z]],[[.32,.12,z],[.6,.2,z]]])f.link('graphite',...p,.085,.014,12)
  }
  for(let i=-3;i<=3;i++){
    const a=i*.36,r=.285
    g.at(O,[0,0,a]).pad(i%2?'mid':'light',[0,-r,-.04],.108,.04,1.36,.012,.007)
  }
  for(const z of [-.62,-.04,.56])for(let i=-3;i<=3;i++)g.at(O,[0,0,i*.36]).pad('dark',[0,-.318,z],.12,.036,.07,.008,.005)
  // Beam under the tray, with the housing of the chain and its motor at the end.
  g.hull('graphite','z',[[-1.0,0,-.33,.2,.12,.03],[.5,0,-.345,.14,.07,.02]],.012)
  g.hull('graphite','z',[[-1.12,0,-.14,.36,.34,.07],[-1.04,0,-.12,.46,.46,.08],[-.86,0,-.12,.46,.46,.08]],.016)
  g.disk('mid',[.06,-.36,-.98],'x',.13,.4,.014,20);g.face([0,-.12,-1.12],'z',-1).hub([0,0,.01],.12,'mid',6)
  g.slash(-.1,.0,-1.045,.03,.1,'ivory',1)
}
// The head of the rammer.
export function ram(f){
  const g=f.at([...BORE.slice(0,2),0]);g.disk('rubber',[0,0,-.79],'z',.17,.05,.012,24);g.disk('nickel',[0,0,-.835],'z',.13,.05,.01,20);g.pad('dark',[0,-.18,-.82],.09,.18,.06,.012,.006)
}
// The next shell, with its base at the back of the tray.
export function round(f){
  const g=f.at([...BORE.slice(0,2),0])
  g.turn('brass',O,'z',[[.05,-.76],[.23,-.76],[.238,-.74],[.238,-.69],[.215,-.66],[.222,.06],[.205,.12],[.205,.16]],30)
  g.turn('armor',O,'z',[[.2,.12],[.212,.16],[.212,.3],[.17,.5],[.09,.64],[.03,.68]],30);g.disk('amber',[0,0,.25],'z',.217,.05,.006,30);g.turn('steel',O,'z',[[.075,.62],[.05,.71],[.02,.735]],18)
  g.disk('bronze',[0,0,-.765],'z',.085,.03,.006,18)
}
// Three baffles with open sides, wider than they are tall.
function brake(f){
  f.disk('dark',[0,0,.04],'z',.33,.2,.02,36);f.disk('nickel',[0,0,.16],'z',.35,.06,.012,36)
  f.turn('frame',O,'z',[[.2,.1],[.225,.12],[.225,1.09],[.18,1.09],[.18,.24]],36)
  f.turn('bore',O,'z',[[.185,.2],[.185,1.105],[.168,1.105],[.16,1.06],[.16,.26]],36)
  const B=[[-.52,-.13],[-.52,.13],[-.34,.36],[.34,.36],[.52,.13],[.52,-.13],[.34,-.36],[-.34,-.36]]
  for(const [z,k] of [[.28,.9],[.64,1],[1.0,1]])f.border('dark',fit(B,k),z-.075,z+.075,.17,.02)
  for(const y of [-1,1]){
    f.hull('graphite','z',[[.2,0,y*.335,.34,.1,.03],[.6,0,y*.37,.42,.1,.03],[1.08,0,y*.37,.42,.1,.03]],.014)
    for(const [z,x,h] of [[.32,.09,.396],[.64,.13,.42],[1.0,.13,.42]])for(const k of [-x,x])f.face([k,y*h,z],'y',y).bolt(0,0,0,.026)
  }
  for(const x of [-1,1])for(const z of [.46,.82]){const g=f.at([x*.37,0,z],[0,x*.5,0]);g.pad('frame',O,.045,.42,.2,.012,.006)}
  f.hoop('mid',[0,0,1.095],'z',.32,.2,.08,.016,36);f.hoop('nickel',[0,0,1.13],'z',.21,.19,.03,.006,32)
}
