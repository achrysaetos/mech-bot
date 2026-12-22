// Fuel tanks, flame projector and grenade launcher, in metres. Drawn for the left side; the
// projector hangs on the right arm as a mirror image.
import {O, shape} from '../../mech/forge.js'
import {Shell, slab, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {hazard, port, gauge, feedline} from './trim.js'
import {grenade} from './armour.js'

const PI=Math.PI,Y='light',A='armor',M='mid',F='frame',D='dark',G='graphite'

// A pressure cylinder that stands on y, 4 m from seat to shoulder. +x is outwards, +z forwards.
export function tank(f,s){
  f.turn(Y,O,'y',[[.2,-2],[.42,-1.95],[.58,-1.82],[.66,-1.6],[.66,1.56],[.62,1.72],[.5,1.86],[.24,1.98]],44)
  f.disk(F,[0,-1.98,0],'y',.5,.2,.03,36)
  f.disk(D,[0,-1.72,0],'y',.72,.2,.03,44)
  for(const [y,w] of [[-.42,.18],[1.0,.2]]){
    f.disk(D,[0,y,0],'y',.7,w,.02,44)
    for(let i=0;i<8;i++)f.at([0,y,0],[0,i*PI/4+.2,0]).at([0,0,.7]).bolt(0,0,0,.028)
  }
  f.hoop('ivory',[0,1.36,0],'y',.674,.6,.16,.006,44)
  f.disk('soot',[0,-.02,0],'y',.668,.44,.006,44)
  const round=a=>f.at(O,[0,a,0])
  for(let i=0;i<14;i++)round(i*PI/7).at([0,-.02,.668]).slash(0,0,0,.075,.34,'ivory',1)
  // Sight glasses: the level of the fuel, seen from the front and from behind.
  for(const a of [.35,PI-.5]){
    const g=round(a).at([0,.5,.64])
    g.pad(F,[0,0,.03],.24,.66,.12,.06,.02)
    g.pad('gap',[0,0,.088],.13,.54,.02,.03,.005)
    g.pad('signal',[0,-.07,.1],.085,.38,.03,.025,.008)
    for(let i=0;i<4;i++)g.pad('nickel',[.085,-.2+i*.13,.095],.04,.014,.014,.003,.002)
    pin(g,[[0,.29],[0,-.29]],.09,.02)
  }
  // The figures are too small to survive in the fight version.
  if(!f.lite){
    const back=round(PI+.45).at([0,-1.02,.655]),label=s<0?back.flip(-1):back
    label.pad(A,[0,0,.01],.5,.5,.05,.06,.012)
    label.code(0,.05,.036,.2,'ivory','16')
    label.slash(-.1,-.15,.036,.04,.08,'ivory',3)
  }
  // Valve, hand wheel and guard rail.
  f.disk('bronze',[0,2.06,0],'y',.2,.2,.02,24)
  f.disk(F,[0,2.2,0],'y',.14,.16,.016,20)
  f.disk(M,[0,2.31,0],'y',.05,.14,.01,14)
  f.hoop(M,[0,2.36,0],'y',.24,.18,.06,.012,28)
  f.disk(M,[0,2.36,0],'y',.06,.1,.01,12)
  for(let i=0;i<2;i++)f.at([0,2.36,0],[0,i*PI/2,0]).link(M,[-.21,0,0],[.21,0,0],.022,.004,8)
  f.link('bronze',[0,2.1,0],[-.34,2.1,.06],.08,.01,18)
  f.disk(D,[-.24,2.1,.04],'x',.12,.06,.01,6)
  for(let i=0;i<3;i++){
    const g=round(PI/2+i*PI*2/3)
    g.link(F,[0,1.5,.68],[0,2.12,.62],.05,.01,14)
    g.link(F,[0,2.1,.63],[0,2.46,.38],.05,.01,14)
    g.pad(M,[0,1.52,.68],.18,.2,.1,.03,.012)
  }
  f.hoop(F,[0,2.46,0],'y',.45,.33,.11,.02,32)
}
// The main line from the feeding tank into the shoulder, and the bridge between the tanks.
// Model coordinates.
export function plumbing(f){
  feedline(f,[[-.9,11.5,-2.5],[-1.3,11.86,-2.0],[-2.0,11.66,-1.35],[-2.6,10.9,-.62],[-2.85,9.72,-.2]],.16,{pitch:.19})
  for(const s of [-1,1]){
    const a=f.flip(s)
    a.link('bronze',[.98,11.5,-2.5],[.12,11.5,-2.5],.085,.012,20)
    for(const x of [.72,.36])a.disk(D,[x,11.5,-2.5],'x',.12,.08,.012,6)
  }
  f.disk(F,[0,11.5,-2.5],'x',.19,.3,.024,28)
  f.face([0,11.5,-2.33],'z').hub(O,.14,M,5)
  f.link('nickel',[0,11.5,-2.5],[0,11.82,-2.5],.04,.008,14)
  f.disk(M,[0,11.84,-2.5],'y',.13,.05,.012,20)
}

// The bore runs along +z from the elbow. This is the whole forearm.
export function projector(f){
  f.disk(F,O,'x',.5,1.3,.03,36)
  const P=(k,h=k)=>[[-.62*k,-.62*h],[-.44*k,-.8*h],[.44*k,-.8*h],[.62*k,-.62*h],[.62*k,.28*h],[.36*k,.54*h],[-.36*k,.54*h],[-.62*k,.28*h]]
  const body=new Shell('z',[[-1.06,P(.7)],[-.82,P(.94)],[.2,P(1)],[1.3,P(1)],[1.58,P(.8)]])
  body.piece(f,G,-1.06,-.5,{bevel:.03}).piece(f,A,-.45,1.02,{bevel:.045}).piece(f,G,1.07,1.58,{bevel:.03})
  const e=edges(body)
  for(const k of [e.out,e.in]){
    const o=body.on(f,k,.42,.5)
    o.panel(M,[[-.44,-.28],[-.5,.14],[-.38,.28],[.46,.28],[.5,-.16],[.4,-.28]],-.05,.036,.022,.026,.009)
    o.grille([(k===e.out?-1:1)*.2,0,.036],.42,.34,4,F,.05)
    pin(o,[[-.42,.2],[.42,.2]],.036,.022)
    body.rivets(f,k,-.32,[.15,.85],.028).rivets(f,k,1.3,[.2,.8],.028)
    f.face([k===e.out?.62:-.62,-.06,-.06],'x',k===e.out?1:-1).hub([0,0,.02],.3,M,8)
  }
  const top=body.on(f,e.up,.34,.5)
  top.pad('signal',[0,-.36,.01],.3,.06,.05,.016,.006)
  port(body.on(f,e.up,-.66,.5),.14)
  gauge(body.on(f,e.upin,.52,.5).at([0,0,.03]),.15,2.1)
  // Igniter gas in two bottles under the receiver.
  for(const x of [-.31,.31]){
    f.turn(Y,[x,-.98,.5],'z',[[.08,-.92],[.18,-.88],[.25,-.74],[.25,.66],[.2,.8],[.1,.86]],28)
    f.disk('bronze',[x,-.98,1.42],'z',.09,.14,.014,18)
    for(const z of [-.06,.94])f.disk(D,[x,-.98,z],'z',.272,.1,.014,28)
  }
  for(const z of [-.06,.94])f.pad(M,[0,-.8,z],.98,.2,.13,.05,.014)
  // Burner tube inside a slotted heat jacket.
  // It is drawn at the size of the receiver and then made a quarter bigger, so that the fire leads.
  const g=f.at([0,-.1,-.8],O,[1.25,1.25,1.25])
  g.disk('bronze',[0,0,1.86],'z',.48,.1,.014,40)
  g.disk('temper',[0,0,2.5],'z',.31,1.5,.02,36)
  for(let i=0;i<5;i++)g.disk(i%2?'straw':'ember',[0,0,2.02+i*.22],'z',.36,.11,.012,32)
  for(const z of [1.94,2.5,3.06]){
    g.hoop(D,[0,0,z],'z',.56,.42,.11,.016,40)
    for(let i=0;i<8;i++)g.at([0,0,z],[0,0,(i+.5)*PI/4]).at([.56,0,0],[0,PI/2,0]).bolt(0,0,0,.024)
  }
  for(let i=0;i<8;i++)g.at(O,[0,0,i*PI/4]).pad(i%2?G:A,[0,.535,2.5],.23,1.26,.07,.05,.016,'y')
  // Nozzle, blued and strawed by heat, with a liner that still glows from the last burst.
  g.turn('temper',O,'z',[[.4,3.0],[.42,3.2],[.5,3.42],[.68,3.84],[.7,4.02],[.63,4.04],[.55,3.86],[.38,3.46],[.3,3.3],[.3,3.02]],44)
  g.turn('ember',O,'z',[[.4,3.44],[.545,3.78],[.505,3.8],[.35,3.46]],44)
  g.hoop('straw',[0,0,3.98],'z',.72,.62,.09,.014,44)
  g.hoop(D,[0,0,3.3],'z',.52,.4,.1,.014,40)
  g.disk('ember',[0,0,3.36],'z',.35,.05,.01,36)
  g.hoop('signal',[0,0,3.41],'z',.325,.19,.05,.01,32)
  for(let i=0;i<3;i++)g.at([0,0,3.445+i*.006],[0,0,i*PI/3]).pad(F,O,.68,.055,.05,.012,.008)
  for(let i=0;i<12;i++)g.at(O,[0,0,i*PI/6]).at([0,.445,3.63],[-.4,0,0]).pad(D,O,.09,.07,.4,.014,.008)
  g.disk(F,[0,0,3.46],'z',.13,.13,.02,20)
  for(let i=0;i<10;i++)g.at(O,[0,0,i*PI/5]).at([0,.565,3.6],[-.4,0,0]).pad(i%2?'straw':M,O,.1,.05,.36,.014,.006)
  // Three pilot burners round the rim.
  for(const a of [0,PI*.68,-PI*.68]){
    const p=g.at(O,[0,0,a])
    p.link(F,[0,.62,2.96],[0,.84,3.86],.055,.01,18)
    p.link('nickel',[0,.82,3.8],[0,.85,4.02],.075,.01,18)
    p.pad(M,[0,.66,3.42],.14,.2,.16,.03,.012)
    p.turn('pilot',[0,.85,4.02],'z',[[.05,-.02],[.057,.05],[.036,.15],[.011,.24]],14)
  }
  // Heat shield over the jacket, held off it by two brackets.
  const roof=f.face([0,.84,2.16],'y').at(O,[-.03,0,0])
  slab(roof,Y,[[-.54,-1.0],[-.36,-1.2],[.36,-1.2],[.54,-1.0],[.58,.7],[.38,.94],[-.38,.94],[-.58,.7]],{t:.14,c:.06})
  hazard(roof.at([0,-.78,0]),.76,.22)
  roof.panel(A,shape(.64,.76,.12),-.04,.03,.02,.022,.008)
  roof.grille([0,.06,.03],.44,.46,4,M,.045)
  pin(roof,[[-.36,.68],[.36,.68],[-.4,-.46],[.4,-.46]],0,.026)
  for(const z of [1.62,3.02])f.pad(M,[0,.66,z],.46,.28,.12,.03,.012)
  // Fuel lines loop from the back of the receiver to the burner.
  feedline(f,[[.45,-.36,-.8],[.86,-.5,-.52],[1.02,-.52,.3],[.98,-.32,1.0],[.62,-.14,1.5]],.11)
  f.hose('bronze',[[-.4,.4,-.8],[-.78,.36,-.4],[-.82,.0,.5],[-.8,-.1,1.05],[-.56,-.1,1.52]],.065)
  f.hose('bronze',[[.31,-.98,1.46],[.4,-.94,1.72],[.34,-.6,1.86],[.2,-.3,1.8]],.05)
  f.hose('bronze',[[-.31,-.98,1.46],[-.4,-.94,1.72],[-.34,-.6,1.86],[-.2,-.3,1.8]],.05)
  // Pressure regulator at the elbow end.
  const r=f.face([0,-.12,-1.06],'z',-1)
  r.pad(F,O,.7,.7,.2,.12,.024)
  r.grille([0,.0,.1],.5,.46,4,M,.07)
}

// Revolver launcher. The bore runs along +z, beside the forearm. The origin is the middle of the drum's back.
export const BORE=.33
export function launcher(f){
  // Cradle against the forearm.
  f.hull(D,'z',[[-.3,-.46,-.1,.5,.5,.1],[1.5,-.46,-.1,.5,.5,.1]],.03)
  for(const z of [-.1,1.3]){
    f.pad(M,[-.42,-.1,z],.56,.72,.16,.06,.016)
    f.disk('bronze',[-.42,.28,z],'z',.08,.22,.012,18)
  }
  // Breech and frame: the drum turns between two plates tied by a strap.
  const P=k=>[[-.5*k,-.4*k],[-.34*k,-.58*k],[.34*k,-.58*k],[.5*k,-.4*k],[.5*k,.42*k],[.32*k,.62*k],[-.32*k,.62*k],[-.5*k,.42*k]]
  const breech=new Shell('z',[[-.72,P(.74)],[-.5,P(1)],[-.14,P(1.06)]])
  breech.piece(f,A,-.72,-.14,{bevel:.035})
  const e=edges(breech)
  breech.on(f,e.out,-.36,.5).grille(O,.26,.5,4,M,.05)
  const back=f.face([0,.02,-.72],'z',-1)
  back.hub(O,.24,M,6)
  f.disk(F,[0,0,.5],'z',.13,1.5,.02,20)
  // Drum with six chambers.
  f.disk(D,[0,0,-.06],'z',.6,.1,.02,40)
  f.turn(G,O,'z',[[.52,.0],[.62,.05],[.62,.86],[.56,.92]],36)
  for(const z of [.12,.8])f.disk('bronze',[0,0,z],'z',.632,.05,.01,36)
  for(let i=0;i<6;i++){
    const q=f.at(O,[0,0,i*PI/3])
    q.pad(A,[0,.615,.46],.34,.62,.09,.08,.018,'y')
    if(i%2)q.face([0,.66,.46],'y').slash(-.05,0,0,.035,.16,'ivory',2)
    q.at(O,[0,0,PI/6]).pad('gap',[0,.62,.46],.13,.56,.03,.05,.008,'y')
    if(i)grenade(q.at([0,BORE,.88]),.13,.3)
    q.hoop('nickel',[0,BORE,.92],'z',.165,.135,.05,.008,24)
  }
  // The front plate only holds the barrel, so that the loaded chambers stay in view.
  f.plate(A,'z',[[-.18,-.2],[.18,-.2],[.3,.24],[.28,.62],[.18,.74],[-.18,.74],[-.28,.62],[-.3,.24]],1.06,1.2,.024)
  f.hub([0,0,1.2],.12,M,4)
  f.pad(A,[0,.72,.5],.34,.12,1.5,.04,.02)
  hazard(f.face([0,.785,.42],'y'),.24,.62,2)
  // Barrel over the top chamber.
  const b=f.at([0,BORE,0])
  b.turn(F,O,'z',[[.14,1.0],[.24,1.04],[.24,1.6],[.21,1.66],[.21,2.5],[.24,2.54],[.24,2.86],[.17,2.86],[.17,2.6]],36)
  b.disk('gap',[0,0,2.64],'z',.175,.03,.005,28)
  b.hoop('straw',[0,0,2.8],'z',.262,.18,.09,.014,36)
  for(const [z,r,l,m] of [[1.3,.27,.14,D],[1.72,.235,.05,'bronze'],[2.02,.24,.12,D],[2.48,.25,.06,'nickel']])b.disk(m,[0,0,z],'z',r,l,.012,36)
  for(let i=0;i<6;i++)b.at(O,[0,0,i*PI/3+PI/6]).pad(M,[0,.225,2.25],.08,.34,.05,.02,.008,'y')
  const sight=f.at([.02,.86,-.2])
  sight.pad(M,O,.16,.2,.34,.03,.012)
  sight.face([0,.02,.17],'z').lens(O,.06)
}
