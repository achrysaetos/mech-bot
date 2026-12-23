// The two guns on the back. Each has its trunnion at the origin and fires along +z.
import {O, PI} from '../../mech/forge.js'
import {Shell, fit, edges} from '../../mech/plating.js'
import {box, pins, hatch, eye} from './kit.js'

export const MUZZLE=6.62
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
  f.pad('frame',[0,-.3,-3.37],1.02,.14,.16,.04,.014)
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
    for(const z of [-.7,.05,.8,1.55])f.disk(z===.8?'nickel':'dark',[x,y,z],'z',r*1.1,.07,.012,26)
    f.disk('dark',[x,y,2.13],'z',r*1.14,.13,.016,26);f.disk('nickel',[x,y,2.21],'z',r*.5,.05,.01,14)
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
// Tube, breech and brake. This half also slides back when the gun fires.
export function tube(f){
  // Breech ring, sliding block and the spent case behind it.
  const B=box(.37,-.42,.4,.1)
  f.hull('graphite','z',[[-2.12,0,0,0,0,fit(B,.9)],[-1.98,0,0,0,0,B],[-1.3,0,0,0,0,B],[-1.17,0,0,0,0,fit(B,.86)]],.024)
  f.pad('mid',[0,-.04,-2.1],.5,.58,.12,.07,.016);f.hoop('nickel',[0,-.04,-2.17],'z',.225,.15,.06,.012,30);f.disk('brass',[0,-.04,-2.165],'z',.148,.04,.008,28);f.disk('bronze',[0,-.04,-2.19],'z',.05,.02,.005,16)
  for(const k of [-1,1]){f.pad('frame',[k*.3,0,-2.13],.08,.66,.12,.02,.008);for(const y of [-.24,.24])f.face([k*.3,y,-2.19],'z',-1).bolt(0,0,0,.024)}
  f.link('nickel',[.3,.27,-2.0],[.62,.5,-2.16],.035);f.disk('dark',[.64,.515,-2.17],'x',.06,.13,.014,16)
  // The tube tapers in steps from the sleeve to the brake.
  // Its rear third is ground steel, because that is what runs through the sleeve when the gun fires.
  f.turn('frame',O,'z',[[.2,-1.3],[.33,-1.27],[.33,1.2],[.32,1.22],[.32,3.58],[.3,3.62],[.29,4.7],[.27,4.76],[.245,5.6],[.2,5.62]],40)
  f.turn('steel',O,'z',[[.3,1.0],[.329,1.02],[.329,3.5],[.3,3.52]],40)
  // Crosshead: it ties the rods of the three cylinders to the breech.
  for(const [x,y,r] of [[-.23,.71,.145],[.23,.71,.145],[0,-.69,.18]]){
    f.link('chrome',[x,y,-1.7],[x,y,.6],r*.5,.01,20)
    f.disk('nickel',[x,y,-1.84],'z',r*.62,.1,.014,6)
    f.hull('frame','y',(y>0?[[.38,x*.8,-1.7,.24,.2,.04],[.86,x,-1.7,.24,.2,.05]]:[[-.88,x,-1.7,.3,.2,.06],[-.38,x,-1.7,.4,.2,.05]]),.016)
  }
  // Fume extractor: a fat painted drum with bolted ends. It stops short of the sleeve at full recoil.
  f.turn('light',O,'z',[[.31,3.7],[.4,3.78],[.43,3.87],[.43,4.4],[.4,4.49],[.29,4.57]],40)
  for(const z of [3.71,4.56]){f.disk('dark',[0,0,z],'z',.37,.1,.016,36);f.disk('bronze',[0,0,z],'z',.385,.035,.008,36)}
  for(const z of [3.93,4.34])f.disk('armor',[0,0,z],'z',.438,.055,.01,40)
  for(let i=0;i<8;i++)f.at(O,[0,0,(i+.5)*PI/4]).at([.43,0,4.135]).face(O,'x').bolt(0,0,0,.03)
  for(const z of [4.86,5.02,5.18])f.disk('ivory',[0,0,z],'z',.282-.012*(z-4.86)/.16,.08,.008,36)
  f.disk('dark',[0,0,5.36],'z',.275,.1,.014,36)
  brake(f.at([0,0,5.5]))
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
