// Overdrive: a second reactor in a drum, for a few seconds of far too much power. Four rods hold the reaction down.
// When they jump out of the lid the core goes white, the rotor round it spins up and the seven shutters turn on their
// pins to let the heat out. It ends when the rods drop. Metres, in the frame of the seat: +y up, +z ahead, the plate
// on the back at z = 0.
//   rods > core > rotor > shutters, and an exhaust stack on each side
import {O, PI, pipe, ringOf, bolts, plaque, stencil, far} from '../../../arsenal/gunsmith.js'
import {bracket} from '../bracket.js'

// The axis of the drum, the circle of shutter pins, how far a shutter turns, how far the rods jump, and the mouths of
// the stacks with the way they blow.
export const AXIS=[0,.3,-.95],PINS=.56,OPEN=1.32,RISE=.46,LOW=-.4,HIGH=.98
export const STACK=[[.98,1.62,-.62],[-.98,1.62,-.62]],BLOW=[0,.94,-.34]
export const SHUTTERS=Array.from({length:7},(_,i)=>(i-3)*.545)
const [,,Z]=AXIS
// Where the frame behind it stands on each back.
const FOOT={kestrel:[-.1,.9],broadside:[-.6,0],thunderhead:[-.5,.4],longreach:[-.4,.3],stiletto:[-.2,.9]}
// The pin of a shutter. Angle 0 looks straight back.
export const pin=a=>[PINS*Math.sin(a),0,Z-PINS*Math.cos(a)]
export const paint={
  skin:[0x74776f,.26,.55],'band/light':[0x9a7a24,.2,.56],'cast/frame':[0x3a3b3f,.55,.56],'burnt/dark':[0x1b1a1b,.5,.7],'copper/bronze':[0x6a4030,.8,.42],
  'core/glass':[0x4a2010,.8,.6,0xff5a18,.3],'rod/glass':[0x8a4a20,.8,.5,0xffb060,1.6],'blade/dark':[0x26262a,.75,.45]
}
// What stays on the back: the plate, the frame with its pot and lid, the closed half of the drum and the stacks.
export function frame(f){
  const lite=far(f),d=f.at([0,0,Z])
  bracket(f,FOOT)
  if(lite){
    d.turn('cast/frame',O,'y',[[.02,LOW-.4],[.7,LOW-.12],[.7,LOW],[.02,LOW]],10);d.turn('cast/frame',O,'y',[[.02,HIGH],[.7,HIGH],[.7,HIGH+.13],[.02,HIGH+.3]],10)
    f.hull('skin','z',[[Z+.2,0,.3,1.24,HIGH-LOW+.5,.1],[0,0,.3,1.1,1.7,.1]],0)
    for(const s of [-1,1])f.hull('burnt/dark','y',[[LOW-.2,s*.9,STACK[0][2],.34,.34,.08],[STACK[0][1],s*STACK[0][0],STACK[0][2],.34,.34,.08]],0)
    return
  }
  f.plate('cast/frame','z',[[-.5,-.72],[-.66,-.55],[-.66,1.02],[-.5,1.2],[.5,1.2],[.66,1.02],[.66,-.55],[.5,-.72]],-.17,.02,.025)
  if(!lite){const g=f.face([0,0,-.17],'z',-1);bolts(g,[[-.56,-.46],[.56,-.46],[-.56,.26],[.56,.26],[-.56,.94],[.56,.94]],0,.045)}
  // Pot and lid are two castings on a keel each.
  f.hull('cast/frame','z',[[Z+.2,0,LOW-.16,.9,.3,.07],[-.14,0,LOW-.14,1.04,.4,.08]],.022)
  f.hull('cast/frame','z',[[Z+.2,0,HIGH+.13,.9,.26,.07],[-.14,0,HIGH+.02,1.04,.42,.08]],.022)
  d.turn('cast/frame',O,'y',[[.02,LOW-.4],[.34,LOW-.4],[.46,LOW-.34],[.66,LOW-.16],[.7,LOW-.12],[.7,LOW-.03],[.66,LOW],[.02,LOW]],56)
  d.turn('cast/frame',O,'y',[[.02,HIGH],[.66,HIGH],[.7,HIGH+.03],[.7,HIGH+.13],[.66,HIGH+.17],[.52,HIGH+.26],[.44,HIGH+.29],[.02,HIGH+.29]],56)
  d.disk('band/light',[0,LOW-.075,0],'y',.706,.06,.004,56)
  d.disk('steel/mid',[0,LOW-.42,0],'y',.24,.12,.02,28);d.disk('dark',[0,LOW-.5,0],'y',.13,.08,.012,8)
  if(!lite)for(const y of [LOW-.03,HIGH+.03])ringOf(d.face([0,y<0?LOW:HIGH,0],'y',y<0?1:-1),[0,0,-.005],.675,28,.016,.05)
  // The closed half, towards the mech: a thick shell with a rib up each edge.
  const arc=(r,from,to,n)=>Array.from({length:n+1},(_,i)=>{const a=from+(to-from)*i/n;return [r*Math.sin(a),-r*Math.cos(a)]})
  const from=1.98,to=2*PI-1.98,wall=(m,r,t,y0,y1,b,cut=0,n=10)=>d.plate(m,'y',[...arc(r,from+cut,to-cut,n),...arc(r-t,from+cut,to-cut,n).reverse()],y0,y1,b)
  wall('skin',.62,.07,LOW-.01,HIGH+.01,.012);wall('steel/mid',.645,.04,.62,.7,.01,.02);wall('steel/mid',.645,.04,-.1,-.02,.01,.02)
  for(const s of [-1,1])d.hull('steel/mid','y',[[LOW-.01,s*.595,.235,.12,.14,.03],[HIGH+.01,s*.595,.235,.12,.14,.03]],.012)
  if(!lite){
    stencil(d.face([0,LOW-.235,-.605],'z',-1).at(O,[.86,0,0]),'C0RE',O,.12,'stencil')
    plaque(d.face([.34,HIGH+.09,-.615],'z',-1).at(O,[0,.5,0]),O,.17,.1)
  }
  lid(d);for(const s of [-1,1])stack(f,s)
  // Two lines bring the coolant that it boils off.
  for(const s of [-1,1]){f.hose('rubber',[[s*.42,LOW-.18,-.2],[s*.6,LOW-.3,-.34],[s*.58,LOW-.46,-.62],[s*.3,LOW-.46,-.86]],.07);f.link('copper/bronze',[s*.4,LOW-.44,-.78],[s*.26,LOW-.46,-.89],.095,.012,20)}
}
// Four guide tubes for the rods, a guard rail round them and the hand wheel that drops them if all else fails.
const RODS=[[.21,.21],[-.21,.21],[.21,-.21],[-.21,-.21]]
function lid(d){
  const y=HIGH+.29
  for(const [x,z] of RODS){d.disk('steel/mid',[x,y+.02,z],'y',.115,.06,.012,24);d.disk('cast/frame',[x,y+.13,z],'y',.085,.22,.014,24);d.disk('copper/bronze',[x,y+.25,z],'y',.095,.04,.008,24)}
  if(far(d))return
  ringOf(d.face([0,y,0],'y'),O,.4,14,.02,.1)
  const w=d.face([0,HIGH+.09,-.7],'z',-1)
  w.disk('steel/mid',[0,0,.05],'z',.06,.12,.01,18);w.hoop('band/light',[0,0,.12],'z',.15,.115,.03,.01,28)
  for(const a of [0,PI/2])w.at([0,0,.12],[0,0,a]).pad('steel/mid',O,.25,.03,.022,.006,.004)
}
// Exhaust: out of the pot, up beside the drum behind a pierced guard, and back at the mouth.
function stack(f,s){
  const [x,y,z]=STACK[0],lite=far(f),r=.135
  f.hose('burnt/dark',[[s*.5,LOW-.2,Z+.18],[s*.8,LOW-.22,-.68],[s*x,LOW+.02,z],[s*x,.3,z],[s*x,1.0,z],[s*x,y-.34,z],[s*x,y-.12,z-.05]],r)
  f.link('cast/frame',[s*.55,LOW-.21,-.76],[s*.72,LOW-.225,-.71],r+.05,.016,26)
  const m=f.at([s*x,y,z]).face(O,'y').at(O,[.35,0,0])
  pipe(m,'burnt/dark',[[.115,-.26],[.15,-.26],[.17,-.2],[.17,-.03],[.19,0],[.19,.05],[.165,.07],[.135,.05],[.115,-.02]],32,18)
  m.disk('core/glass',[0,0,-.2],'z',.12,.02,.003,20)
  // The guard: a half round of steel on two straps.
  const g=f.at([s*x,0,z]),half=(R,n=8)=>Array.from({length:n+1},(_,i)=>{const a=-.35*PI+i*1.35*PI/n;return [s*R*Math.cos(a),-R*Math.sin(a)]})
  g.plate('skin','y',[...half(r+.075),...half(r+.045).reverse()],-.05,1.0,.008)
  for(const h of [.08,.87]){g.disk('steel/mid',[0,h,0],'y',r+.04,.07,.01,28);f.hull('cast/frame','x',[[.6,z-.1,h,.16,.12,.03],[x-.08,z,h,.14,.1,.03]].map(([u,...t])=>[s*u,...t]).sort((a,b)=>a[0]-b[0]),.012)}
  if(!lite)for(let i=0;i<6;i++)g.face([s*(r+.076),.17+i*.13,-.02],'x',s).pad('dark',O,.09,.05,.008,.02,.002)
}
// The core: a bundle of fuel round a middle column, white hot when the rods are out.
export function core(f){
  const d=f.at([0,0,Z])
  if(far(f)){d.disk('core/glass',[0,(LOW+HIGH)/2,0],'y',.24,HIGH-LOW+.02,.003,8);return}
  d.disk('core/glass',[0,(LOW+HIGH)/2,0],'y',.14,HIGH-LOW+.02,.003,24)
  for(let i=0;i<8;i++){const a=i*PI/4;d.disk('rod/glass',[.19*Math.cos(a),(LOW+HIGH)/2,.19*Math.sin(a)],'y',.032,HIGH-LOW+.02,.003,10)}
  for(const y of [LOW+.24,.29,HIGH-.24])d.disk('burnt/dark',[0,y,0],'y',.235,.05,.01,28)
}
// The rotor turns round the core and pumps the coolant past it. Its blades chop the light.
export function rotor(f){
  const d=f.at([0,0,Z]),n=6
  if(far(f)){d.disk('blade/dark',[0,.29,0],'y',.3,.1,0,6);return}
  for(const y of [LOW+.05,HIGH-.05]){d.hoop('steel/mid',[0,y,0],'y',.36,.25,.07,.012,36)}
  d.hoop('steel/mid',[0,.29,0],'y',.365,.315,.05,.01,36)
  for(let i=0;i<n;i++){
    const b=d.at(O,[0,i*2*PI/n,0]),k=.42
    b.hull('blade/dark','y',Array.from({length:5},(_,j)=>{const t=j/4,a=(t-.5)*k*2;return [LOW+.05+t*(HIGH-LOW-.1),.32*Math.sin(a),.32*Math.cos(a),.13,.03,.01]}),.004)
  }
}
// One shutter on its pin, drawn shut. +z looks outward and a is where it stands on the drum.
export function shutter(f,a){
  const g=f.at([pin(a)[0],(LOW+HIGH)/2,pin(a)[2]],[0,PI-a,0]),h=HIGH-LOW-.05,lite=far(f)
  if(lite){g.at(O,[0,.13,0]).pad('cast/frame',O,.38,h,.08,.01,0);return}
  g.disk('steel/mid',O,'y',.045,h+.04,.008,16)
  // A cast blade, thick at the pin and thin at both edges, so that each one laps over the next.
  g.at(O,[0,.13,0]).hull('cast/frame','y',[[-h/2,0,0,.36,.1,[[-.185,-.018],[-.06,-.05],[.06,-.05],[.185,.0],[.185,.024],[.06,.055],[-.06,.055],[-.185,.01]]],[h/2,0,0,.36,.1,[[-.185,-.018],[-.06,-.05],[.06,-.05],[.185,.0],[.185,.024],[.06,.055],[-.06,.055],[-.185,.01]]]],.008)
  const q=g.at(O,[0,.13,0])
  q.pad('skin',[0,0,.058],.13,h-.24,.03,.02,.008)
  if(lite)return
  for(const y of [-.42,-.14,.14,.42])q.pad('steel/mid',[0,y*h,.07],.2,.05,.04,.012,.006)
}
// The rods hang from one cross head and go up together.
export function rods(f){
  const d=f.at([0,0,Z]),y=HIGH+.29,top=y+.4
  if(far(f)){d.hull('chrome','y',[[y-.4,0,0,.5,.5,.1],[top+.1,0,0,.5,.5,.1]],0);return}
  for(const [x,z] of RODS){
    d.disk('chrome',[x,y-.02,z],'y',.05,.84,.006,20)
    if(!far(f))for(const h of [-.33,-.21,-.09])d.disk('band/light',[x,y+h,z],'y',.0535,.06,.002,20)
    d.disk('steel/mid',[x,top+.07,z],'y',.075,.06,.01,20);d.disk('nickel',[x,top+.12,z],'y',.045,.05,.008,6)
  }
  for(const a of [PI/4,-PI/4])d.at([0,top,0],[0,a,0]).plate('cast/frame','y',[[-.4,-.07],[-.36,-.1],[.36,-.1],[.4,-.07],[.4,.07],[.36,.1],[-.36,.1],[-.4,.07]],-.045+a*.012,.045+a*.012,.014)
  d.disk('cast/frame',[0,top+.05,0],'y',.15,.1,.018,28);d.disk('band/light',[0,top+.105,0],'y',.1,.03,.006,24)
  if(!far(f))d.at([0,top+.1,0]).hoop('steel/mid',[0,.1,0],'z',.09,.055,.04,.01,20)
}
