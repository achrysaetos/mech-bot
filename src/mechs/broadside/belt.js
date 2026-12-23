// The feed of the right gun: a drum on the back, an armoured belt over the shoulder guard, and the box
// at the elbow where it ends.
import {Vector3, Euler, Quaternion, Matrix4} from 'three'
import {O, PI, shape} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {boss} from './trim.js'

const around=(n,draw,from=0)=>{for(let i=0;i<n;i++)draw(from+i*2*PI/n,i)}
const ring=(r,n=8,from=PI/8)=>Array.from({length:n},(_,i)=>[r*Math.cos(from+i*2*PI/n),r*Math.sin(from+i*2*PI/n)])

// The middle of the drum. It stands on edge, so that its round face looks backwards.
export const DRUM=[0,8.5,-2.92],EXIT=.95
const PITCH=.27

// Drum, seen from behind: +z backwards, and +x to the mech's right, where the belt leaves over the top.
export function drum(f){
  // Cradle on the spine, with rubber blocks.
  for(const k of [-1,1]){
    f.hull('frame','z',[[-1.35,k*.5,-.5,.26,.5,.06],[-.62,k*.5,-.5,.3,.9,.08]],.024);f.pad('rubber',[k*.5,-.5,-.6],.34,.96,.09,.05,.01)
    f.hull('frame','z',[[-1.35,k*.46,.55,.22,.3,.05],[-.62,k*.46,.52,.26,.5,.07]],.02);f.pad('rubber',[k*.46,.52,-.6],.3,.56,.09,.05,.01)
  }
  f.disk('dark',O,'z',.9,1.02,.03,48)
  for(const k of [-1,1]){f.disk('graphite',[0,0,k*.42],'z',1.05,.17,.03,48);f.hoop('mid',[0,0,k*.42],'z',1.075,1.03,.06,.01,48)}
  for(let i=0;i<9;i++){
    const a=PI*.86+i*PI*.18,q=f.at([1.08*Math.cos(a),1.08*Math.sin(a),0],[0,0,a-PI/2]).at(O,[-PI/2,0,0])
    slab(q,i%3===1?'armor':'light',shape(.56,.62,.09),{t:.13,c:.04,back:.02});pin(q,f.lite?[[-.2,.22],[.2,-.22]]:[[-.2,.22],[.2,-.22],[-.2,-.22],[.2,.22]],0,.026)
  }
  // Rear face: an eight-sided armour door on a ring of bolts, with the drive in the middle.
  f.plate('graphite','z',ring(.99),.49,.55,.014)
  slab(f.at([0,0,.68]),'light',ring(.86),{t:.16,c:.06,back:.03})
  for(let i=0;i<8;i++){const a=i*PI/4;f.at([0,0,.55],[0,0,a]).at([.935,0,0]).bolt(0,0,0,.05)}
  const face=f.at([0,0,.68])
  face.panel('armor',ring(.62),-.05,.035,.026,.034,.012);face.hoop('mid',[0,0,.05],'z',.4,.32,.07,.014,40)
  around(8,(a,i)=>{const q=face.at(O,[0,0,a]);q.bolt(.36,0,.085,.028);if(i%2)q.at([.5,0,.035]).pad('gap',O,.13,.05,.02,.015,.004)})
  face.code(-.01,.53,.036,.19,'ivory','12-30')
  for(const x of [-.56,.56]){const h=face.at([x,-.5,0],[0,0,x>0?.78:-.78]);h.link('nickel',[-.12,0,.1],[.12,0,.1],.02);for(const k of [-1,1])h.link('nickel',[k*.12,0,-.01],[k*.12,0,.1],.02)}
  // Drive motor and its cable, low on the left.
  f.disk('frame',[-.78,-.74,.2],'z',.2,.56,.03,28);f.disk('bronze',[-.78,-.74,.44],'z',.15,.12,.014,24);f.disk('nickel',[-.78,-.74,.52],'z',.07,.06,.01,12)
  f.hose('rubber',[[-.78,-.92,.3],[-.8,-1.2,.1],[-.7,-1.2,-.5],[-.56,-.95,-1.0]],.055);f.hose('bronze',[[-.94,-.7,.2],[-1.2,-.6,-.1],[-1.16,-.4,-.6],[-.9,-.3,-1.1]],.04)
  for(const x of [-.36,.3]){f.pad('frame',[x,1.1,-.3],.1,.2,.2,.03,.01);f.hoop('nickel',[x,1.26,-.3],'x',.1,.06,.05,.01,20)}
  chute(f)
}
// What turns inside the drum as the belt runs out: the rounds, seen through the gaps between the armour
// segments, and the end of the shaft in the middle of the door.
export function reel(f){
  around(f.lite?16:30,a=>round(f.at([.93*Math.cos(a),.93*Math.sin(a),0],[0,PI/2,0]),.6,f.lite?.09:.075))
  const end=f.at([0,0,.74]);end.disk('dark',O,'z',.31,.1,.014,32);boss(end,[0,0,.05],.2)
  around(3,a=>{const q=end.at(O,[0,0,a]);q.pad('frame',[.2,0,.08],.2,.09,.07,.02,.01);q.bolt(.25,0,.115,.026)})
}
// The fixed part of the belt's way, from the top of the drum to the right.
function chute(f){
  const y=EXIT-.02,x1=1.76
  f.hull('dark','x',[[-.42,0,y-.1,.7,.3,.06],[.1,0,y,.78,.38,.06],[x1-.1,0,y,.78,.38,.06]],.02)
  f.at([0,y,0]).border('mid',shape(.86,.46,.08),x1-.16,x1,.07,.012,'x')
  const lid=f.at([.62,y+.2,0],[-PI/2,0,0])
  slab(lid,'light',[[-.96,-.2],[-.8,-.36],[.98,-.36],[.98,.36],[-.8,.36],[-.96,.2]],{t:.1,c:.04,back:.02});lid.grille([-.3,0,0],.4,.44,4,'mid',.06);lid.code(.44,0,0,.22,'ivory','FEED');pin(lid,[[-.68,.26],[-.68,-.26],[.88,.27],[.88,-.27],[.16,.27],[.16,-.27]],0,.028)
  for(const k of [-1,1]){
    const s=f.at([.7,y,k*.39],[0,k>0?0:PI,0]);for(let i=0;i<5;i++)s.pad(i%2?'mid':'frame',[k*(-.62+i*.34),0,.02],.12,.4,.07,.03,.01)
    for(let i=0;i<4;i++)s.pad('gap',[k*(-.45+i*.34),0,.002],.18,.2,.02,.04,.005)
  }
}

// A brass round of length l across x: case, shoulder and bullet.
function round(f,l,r){
  if(f.level?.bevel>1)return f.turn('bronze',O,'x',[[r,-l/2],[r*.7,l/2]],4)
  if(f.lite)return f.turn('bronze',O,'x',[[r,-l/2],[r,l*.2],[r*.45,l/2]],6)
  f.turn('bronze',O,'x',[[r*.9,-l/2],[r,-l/2+.012],[r*.86,-l/2+.03],[r,-l/2+.05],[r,l*.12],[r*.66,l*.2]],16)
  f.turn('nickel',O,'x',[[r*.62,l*.19],[r*.6,l*.3],[r*.4,l*.42],[r*.1,l*.5]],14)
}
// One link: two rounds between hinge plates, under a plate of armour that leaves their ends in view.
// +z is the way the belt runs, +y its outer face.
export function link(f,i){
  f.plate(i%6===2?'light':'mid','y',[[-.2,-.09],[-.16,-.122],[.16,-.122],[.2,-.09],[.2,.07],[.16,.112],[-.16,.112],[-.2,.07]],.07,.12,.014)
  for(const z of f.lite?[-.004]:[-.069,.06])round(f.at([0,-.01,z]),.64,f.lite?.1:.058)
  if(f.lite){f.pad('graphite',[0,-.01,.02],.44,.07,.2,.02,0,'z');return}
  for(const k of [-1,1]){f.pad('graphite',[k*.17,-.005,0],.225,.17,.04,.04,.008,'x');f.disk('nickel',[k*.195,.02,.0],'x',.026,.03,.005,8)}
  f.disk('frame',[0,.045,.135],'x',.03,.4,.006,10);f.pad('dark',[0,.05,0],.3,.17,.05,.02,.006,'y')
}
// A saddle that the belt runs through, in the frame of a link.
export function guide(f){
  f.pad('frame',[0,-.2,0],.94,.62,.09,.08,.014,'y')
  for(const k of [-1,1]){
    f.plate('graphite','x',[[-.3,-.24],[-.3,.06],[-.2,.24],[.2,.24],[.3,.06],[.3,-.24]],k*.4-.045,k*.4+.045,.014)
    const c=f.face([k*.446,0,0],'x',k);pin(c,[[-.2,-.13],[.2,-.13]],0,.034);c.hub([0,.04,0],.13,'mid',5)
    for(const z of [-.24,.24])f.bolt(k*.3,-.155,z,.03)
  }
  for(const z of [-.17,.17])f.disk('nickel',[0,.21,z],'x',.05,.76,.01,16)
  f.pad('light',[0,.27,0],.84,.5,.05,.08,.014,'y')
}
// The end of the belt, on top of the forearm at the elbow. In the frame of the right forearm.
export const INLET=[.3,-.04,.86]
export function inlet(f){
  const [x,y,z]=INLET
  f.hull('graphite','z',[[.3,x,y-.06,.9,.66,.14],[.62,x,y,.84,.56,.1],[.84,x,y,.8,.46,.08]],.022)
  f.at([x,y,0]).border('mid',shape(.86,.5,.09),.76,.92,.08,.012);f.pad('gap',[x,y,.845],.7,.34,.012,.05,.004);for(const q of [[-.36,-.2],[.36,-.2],[-.36,.2],[.36,.2]])f.at([x,y,.9]).bolt(...q,0,.026)
  f.hull('dark','y',[[-.62,x+.1,.34,.52,.42,.1],[-.2,x+.08,.44,.62,.5,.1]],.02)
}

// A frame with +z along `dir` and +y towards `up`, as the turn of a part.
export function along(dir,up){
  const z=new Vector3(...dir).normalize(),y=new Vector3(...up).addScaledVector(z,-z.dot(new Vector3(...up))).normalize()
  const e=new Euler().setFromQuaternion(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z)))
  return [e.x,e.y,e.z]
}
// The two saddles on the right shoulder guard, in its frame, x outwards.
export const GUIDES=[{at:[.46,1.5,-.66],dir:[.8,.2,.56],up:[-.3,.95,0]},{at:[1.56,.66,-.12],dir:[.06,-1,.06],up:[1,.06,0]}]
// Points that the belt runs through, in the model. shoulder and forearm are the frames of the right side.
export function route(shoulder,forearm){
  const on=({at,turn},p,way)=>{
    const v=new Vector3(...p).applyEuler(new Euler(...turn))
    return [-v.x-(way?0:at[0]),v.y+(way?0:at[1]),v.z+(way?0:at[2])]
  }
  const knot=(joint,frame,at,dir,up)=>({joint,at:on(frame,at),dir:on(frame,dir,true),up:on(frame,up,true)})
  return [
    {joint:'chest',at:[-1.62,DRUM[1]+EXIT-.02,DRUM[2]],dir:[-1,0,0],up:[0,1,0]},
    ...GUIDES.map(({at,dir,up})=>knot('pauldron.R',shoulder,at,dir,up)),
    knot('elbow.R',forearm,INLET.map((n,i)=>i===2?n-.34:n),[0,0,-1],[1,0,0])
  ]
}
// Metres of belt that one turn of the barrels pulls through.
export const FEED=1.7
export const belt=through=>({zone:'belt',pitch:PITCH,slack:.05,run:{'spun.rotaryR':FEED},through,draw:link,hit:i=>i%3===1?[{capsule:[[0,0,-.3],[0,0,.3]],r:.32}]:[]})
