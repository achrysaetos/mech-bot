// The shared half of every gun mount: a locking plate on the outer side of the right forearm, four
// claws that close over the shoe of a gun, and the feed socket at the elbow. +z is the line of fire,
// +y up and -x outwards. The plate fills x from 0 to .16, y to +-.35 and z to +-.45.
import {O, PI} from '../mech/forge.js'

// Hinge of each claw, and the side of the plate that it sits on.
export const CLAWS=[[[.08,.43,.28],1],[[.08,.43,-.28],1],[[.08,-.43,.28],-1],[[.08,-.43,-.28],-1]]
export const OPEN=1.15

export function coupler(f,{feed}){
  const p=f.face([0,0,0],'x',-1)
  f.plate('mid','x',[[-.36,-.35],[-.45,-.26],[-.45,.26],[-.36,.35],[.36,.35],[.45,.26],[.45,-.26],[.36,-.35]],.03,.16,.014)
  f.plate('frame','x',[[-.3,-.29],[-.38,-.21],[-.38,.21],[-.3,.29],[.3,.29],[.38,.21],[.38,-.21],[.3,-.29]],.005,.04,.01)
  // The bayonet socket that takes the load, with its lock ring and guide pins.
  p.hoop('nickel',[0,0,.002],'z',.215,.15,.03,.008,36);p.disk('gap',[0,0,-.01],'z',.15,.03,.004,30)
  for(let i=0;i<6;i++){const a=i*PI/3+.26;p.at([.182*Math.cos(a),.182*Math.sin(a),.012],[0,0,a]).pad('bronze',O,.05,.036,.02,.006,.003)}
  for(const [u,v] of [[-.31,.2],[.31,.2],[-.31,-.2],[.31,-.2]])p.turn('chrome',[u,v,0],'z',[[.036,-.02],[.036,.05],[.02,.075]],16)
  for(const u of [-.31,.31]){p.pad('dark',[u,0,.002],.05,.22,.02,.012,.004);for(let i=0;i<4;i++)p.pad('bronze',[u,-.07+i*.047,.012],.03,.024,.012,.004,.002)}
  // Hinge blocks with their rams.
  for(const [[x,y,z],s] of CLAWS){
    for(const k of [-1,1])f.pad('dark',[x+.01,y-s*.03,z+k*.115],.15,.14,.05,.03,.01)
    f.disk('nickel',[x,y,z],'z',.042,.31,.008,18)
    f.link('chrome',[x+.03,y-s*.16,z],[x+.02,y-s*.04,z],.026)
  }
  // Feed socket: it opens outwards, and the hose of the gun ends in it.
  const e=f.face(feed,'x',-1)
  e.disk('dark',[0,0,-.2],'z',.2,.22,.03,28);e.disk('mid',[0,0,-.08],'z',.235,.1,.02,28)
  e.hoop('nickel',[0,0,-.02],'z',.2,.13,.05,.01,28);e.disk('gap',[0,0,-.03],'z',.13,.02,.004,24)
  for(let i=0;i<6;i++){const a=i*PI/3;e.bolt(.205*Math.cos(a),.205*Math.sin(a),-.026,.018)}
}
// One claw, shut: from its hinge outwards and over the shoe. `s` is 1 above the plate and -1 below.
export function claw(f,s){
  const g=f.at(O,O,[1,s,1])
  g.disk('frame',O,'z',.082,.17,.012,20);g.hoop('bronze',O,'z',.06,.044,.19,.004,18)
  // Profile in x and y: the arm, then the hook that turns in over the shoe.
  g.plate('mid','z',[[.07,-.03],[.05,.075],[-.3,.075],[-.41,.0],[-.41,-.21],[-.3,-.17],[-.27,-.05],[-.06,-.045]],-.075,.075,.016)
  g.plate('light','z',[[-.02,.082],[-.29,.082],[-.385,.02],[-.385,-.02],[-.29,.05],[-.02,.05]],-.09,.09,.008)
  g.pad('chrome',[-.34,-.165,0],.09,.04,.13,.01,.006,'z')
}
