// The attack drones and the rack that throws them. A drone is a gun with two fans: the drum of its cannon sits
// under the turntable, a small turbine in the tail drives the fans through the beam. On the rack the beam lies along
// the body, as on a folded tiltrotor, so all four fans face backwards.
//
// A drone is drawn in a frame of its own: the origin on the turntable, +z the nose, +y up. `dock(n)` lays that frame
// on the rack, nose up and belly to the mech. The rack is drawn in the frame of the seat, leaning back by LEAN.
import {Matrix4, Quaternion, Euler, Vector3} from 'three'
import {PI, O, Shell, slab, edges, pipe, stencil, chevrons, rail, plaque, far} from '../../../arsenal/gunsmith.js'

export const LEAN=-.1                       // radians that the rack leans away from the mech
export const SIDE=.7,HIGH=1.44,OUT=-1.18    // where the turntables sit on the rack
export const SPAN=.95                       // metres from the turntable to the middle of a fan
export const THROW=1.15                     // metres that a sled runs up its rail
export const BORE=-.6,MUZZLE=2.06           // height of the barrel, and its tip
const RAIL=2.62,DRUM=[0,-.6,-.04],WIDE=.38  // top of a rail, the drum, and where its trunnions stick out
const lean=new Matrix4().makeRotationX(LEAN)
export const dock=n=>lean.clone().multiply(new Matrix4().compose(new Vector3(n?-SIDE:SIDE,HIGH,OUT),new Quaternion().setFromEuler(new Euler(-PI/2,0,0)),new Vector3(1,1,1)))
const on=(n,p)=>new Vector3(...p).applyMatrix4(dock(n)).toArray(),along=(n,d)=>new Vector3(...d).transformDirection(dock(n)).toArray()
export const upright=p=>new Vector3(...p).applyMatrix4(lean).toArray()
const flyer=(f,n)=>f.at(on(n,O),new Quaternion().setFromRotationMatrix(dock(n)))
const rack=f=>f.at(O,[LEAN,0,0])
// Edges that nobody sees in a fight are cut sharp there.
const cut=(f,b)=>f.lite?0:b
// The rack and its drones have to share what one gun may cost, so their bolts, rams and eye are plainer than a gun's.
const stud=(f,x,y,z,r)=>f.lite?0:f.disk('steel/mid',[x,y,z+r*.4],'z',r*1.2,r*.9,r*.16,6)
const bolts=(f,pts,z,r)=>{for(const [x,y] of pts)stud(f,x,y,z,r)}
function ram(f,p,q,r){
  const at=k=>p.map((v,i)=>v+(q[i]-v)*k)
  f.link('cast/frame',at(0),at(.94),r,.012,22);if(far(f))return
  f.link('steel/mid',at(.84),at(1),r*1.2,.014,22);f.link('dark',at(-.04),at(.1),r*1.2,.014,22)
  if(!f.lite)for(const k of [.33,.58])f.link('dark',at(k),at(k+.035),r*1.08,.006,22)
}
const both=draw=>{for(const s of [-1,1])draw(s)}
const arc=(r0,r1,a,b,n=8)=>{const l=(r,i)=>{const t=a+(b-a)*i/n;return [r*Math.cos(t),r*Math.sin(t)]};return [...Array.from({length:n+1},(_,i)=>l(r1,i)),...Array.from({length:n+1},(_,i)=>l(r0,n-i))]}

// ---- the drone
// Eight corners: half width, top, bottom.
const skin=(w,t,b)=>[[-w*.5,t],[-w,t-.09],[-w,b+.17],[-w*.45,b],[w*.45,b],[w,b+.17],[w,t-.09],[w*.5,t]]
const HULL=new Shell('z',[[-1.24,skin(.12,-.4,-.68)],[-.86,skin(.185,-.3,-.76)],[-.4,skin(.255,-.23,-.82)],[.38,skin(.255,-.23,-.82)],[.82,skin(.215,-.29,-.82)],[1.16,skin(.15,-.4,-.77)]])
function hull(f,n){
  const e=edges(HULL)
  HULL.piece(f,'dark',-1.2,1.1,{bevel:cut(f,.012),grow:-.025})
  HULL.piece(f,'light',-1.0,-.45,{bevel:cut(f,.016)}).piece(f,'light',.36,.86,{bevel:cut(f,.016)}).piece(f,'graphite',.885,1.16,{bevel:.02})
  HULL.piece(f,'cast/frame',-1.24,-1.02,{bevel:cut(f,.014)})
  // Two cheeks of armour over the drum, and the bridge that carries the turntable.
  f.hull('light','z',[[-.42,0,-.27,.36,.1,.03],[.33,0,-.27,.36,.1,.03]],cut(f,.014))
  drum(f.at(DRUM))
  f.disk('cast/frame',[0,-.23,0],'y',.25,.09,.016,26)
  if(!far(f))for(let i=0;i<6;i++)stud(f.at([0,-.185,0],[-PI/2,0,0]),.215*Math.cos(i*PI/3+.4),.215*Math.sin(i*PI/3+.4),0,.02)
  // The turbine: an intake on each side, and a nozzle in the tail.
  pipe(f.at([0,-.54,0]),'steel/mid',[[.1,-1.42],[.13,-1.44],[.155,-1.41],[.165,-1.2],[.12,-1.18]],22)
  if(!far(f))pipe(f.at([0,-.54,0]),'soot/dark',[[.02,-1.3],[.1,-1.32],[.112,-1.43],[.128,-1.445],[.13,-1.3]],18)
  both(s=>{
    const w=HULL.on(f,s>0?e.out:e.in,-.7,.5)
    w.pad('gap',[0,.02,0],.4,.17,.02,.03,.004)
    if(!f.lite)for(let i=0;i<3;i++)w.at([-.12+i*.12,.02,.012],[0,.55*s,0]).pad('steel/mid',O,.075,.15,.012,.008,.002)
    fin(f.at([s*.15,-.53,-.86],O,[s,1,1]).at(O,[0,0,-.62]))
    if(far(f))return
    // Handles for the crew that lifts it onto the rack, and the pins that a ground crew pulls.
    const c=HULL.on(f,s>0?e.out:e.in,.6,.5);rail(c,[0,.05,.005],.26,.055);c.disk('orange/light',[.17,-.1,.006],'z',.026,.02,.004,8)
    bolts(c,[[-.2,.1],[.2,.1]],.004,.017)
  })
  // The eye: one deep lens under a brow, right above the barrel.
  f.hull('cast/frame','z',[[.84,0,-.3,.3,.17,.05],[1.2,0,-.36,.27,.15,.045]],cut(f,.014))
  const lens=f.at([0,-.375,1.16]);if(!far(f))pipe(lens,'steel/mid',[[.075,-.06],[.098,-.06],[.104,.06],[.092,.075],[.075,.05]],22);lens.disk('gap',[0,0,-.03],'z',.08,.05,.004,16);lens.turn('optic/glass',[0,0,0],'z',[[.076,0],[.066,.016],[.045,.027],[.0,.032]],22)
  // The barrel's bearing, and the box that takes its kick.
  pipe(f.at([0,BORE,0]),'cast/frame',[[.115,1.02],[.17,1.02],[.18,1.06],[.18,1.24],[.165,1.28],[.115,1.28]],22)
  f.hull('cast/frame','z',[[.3,0,-.79,.2,.12,.03],[.98,0,-.77,.17,.1,.03]],cut(f,.012))
  const top=HULL.on(f,e.up,.63,.5);stencil(top.at([0,0,.004]),n?'B':'A',O,.2)
  if(!far(f)){const t=HULL.on(f,e.up,-.74,.5);chevrons(t,[0,0,.003],.2,.1,3,'ink');bolts(t,[[-.075,.2],[.075,.2]],.003,.016)}
}
function fin(g){
  g.plate('light','y',[[-.02,.36],[.3,.1],[.53,-.16],[.53,-.42],[.4,-.46],[-.02,-.2]],-.026,.026,.01)
  g.plate('orange/light','y',[[.42,-.03],[.537,-.157],[.537,-.422],[.42,-.46]],-.0285,.0285,.004)
  if(!far(g))stud(g.face([.06,.027,.06],'y'),0,0,0,.02)
}
// Sixty rounds. The two trunnions carry the drone in the forks of its sled.
function drum(f){
  f.turn('graphite',O,'x',[[.33,-.31],[.36,-.27],[.36,.27],[.33,.31]],32)
  both(s=>{
    const g=f.face([s*.31,0,0],'x',s)
    g.disk('light',[0,0,.012],'z',.285,.05,.014,30);g.disk('cast/frame',[0,0,.04],'z',.15,.05,.012,20)
    g.disk('nickel',[0,0,.1],'z',.072,.12,.012,18)
    for(let i=0;i<6;i++)stud(g.at(O,[0,0,i*PI/3]),.225,0,.036,.024)
  })
  if(!far(f))for(let i=0;i<12;i++)f.at(O,[i*PI/6,0,0]).pad('steel/mid',[0,.362,0],.5,.016,.036,.005,.003)
}
// A thick barrel with a brake: two big ports on each side.
function barrel(f){
  const g=f.at([0,BORE,0])
  pipe(g,'steel/mid',[[.058,.7],[.105,.7],[.105,1.3],[.092,1.34],[.086,1.74],[.058,1.74]],20)
  if(!far(f))for(let i=0;i<3;i++)pipe(g,'cast/frame',[[.08,1.34+i*.09],[.112,1.345+i*.09],[.112,1.385+i*.09],[.08,1.39+i*.09]],20)
  pipe(g,'soot/dark',[[.06,1.7],[.115,1.7],[.142,1.735],[.142,1.985],[.125,MUZZLE],[.074,MUZZLE],[.06,2.03]],24)
  g.disk('bore',[0,0,far(f)?1.85:1.45],'z',.0605,.3,.004,20)
  if(far(f))return
  pipe(g,'bore',[[.05,1.6],[.0615,1.6],[.0615,2.025],[.05,2.0]],20)
  both(s=>{for(const z of [1.8,1.92])g.face([s*.138,0,z],'x',s).pad('bore',O,.062,.13,.02,.01,.003)})
}
// The beam on its turntable, with a trunnion for a fan at each end.
function beam(f){
  f.disk('steel/mid',[0,-.155,0],'y',.225,.07,.014,26);f.disk('cast/frame',[0,-.1,0],'y',.17,.08,.012,20)
  f.hull('cast/frame','z',[[-.4,0,0,.15,.15,.03],[-.24,0,-.01,.25,.2,.045],[.24,0,-.01,.25,.2,.045],[.4,0,0,.15,.15,.03]],cut(f,.014))
  f.hull('light','y',[[.06,0,0,.32,.44,.07],[.125,0,0,.26,.36,.06]],cut(f,.016))
  both(s=>{f.disk('nickel',[0,0,s*.385],'z',.085,.09,.012,16);f.disk('dark',[0,0,s*.345],'z',.105,.04,.01,16)})
  if(f.lite)return
  const t=f.face([0,.125,0],'y');bolts(t,[[-.09,.13],[.09,.13],[-.09,-.13],[.09,-.13]],0,.02);t.pad('orange/light',[0,0,.002],.1,.1,.008,.02,.002)
  both(s=>f.hose('rubber',[[.07,-.1,s*.17],[.145,-.05,s*.28],[.09,-.04,s*.39]],.022))
}
// Everything of a fan is drawn with its axis along z, the intake in front. `s` says at which end of the beam it hangs.
const fan=(f,s)=>f.at([0,0,s*SPAN],[-PI/2,0,0])
function duct(f,s){
  const g=fan(f,s),in_=s>0?PI/2:-PI/2
  pipe(g,'frame',[[.455,-.15],[.475,-.19],[.53,-.2],[.555,-.17],[.555,.12],[.52,.17],[.465,.1]],f.lite?16:36,16)
  // The lip of the intake is worn bright.
  if(!far(f))pipe(g,'steel/mid',[[.462,.115],[.485,.185],[.515,.2],[.545,.185],[.56,.13],[.52,.12]],f.lite?16:36,16)
  // Four plates of armour round it, the outboard one with the owner's colour.
  for(let i=0;i<4;i++)g.at(O,[0,0,in_+PI/4+i*PI/2]).plate('light','z',arc(.548,.597,-.7,.7,far(f)?2:f.lite?4:7),-.155,.105,cut(f,.014))
  g.plate('orange/light','z',arc(.55,.602,in_+PI-.13,in_+PI+.13,4),-.12,.108,.006)
  // The bearing that it tilts in, and three struts that hold the gearbox behind the blades.
  const b=g.at(O,[0,0,in_]);b.hull('cast/frame','x',[[.455,-.03,0,.2,.26,.04],[.575,-.02,0,.17,.2,.04]],cut(f,.012));if(!far(f))b.disk('dark',[.585,0,0],'x',.1,.03,.008,16)
  for(let i=0;i<(far(f)?1:3);i++)g.at(O,[0,0,in_+i*2*PI/3]).hull('frame','x',[[.08,-.085,0,.13,.035,.012],[.475,-.085,0,.09,.035,.012]],0)
  g.turn('cast/frame',O,'z',[[.03,-.23],[.09,-.2],[.115,-.13],[.115,-.02]],18)
  if(far(f))return
  for(let i=0;i<4;i++)stud(g.at(O,[0,0,in_+i*PI/2+.2]).face([.597,0,-.03],'x'),0,0,0,.022)
}
function rotor(f,s,way){
  const g=fan(f,s)
  if(!far(f))g.turn('steel/mid',O,'z',[[.1,.0],[.108,.03],[.1,.08],[.07,.13],[.02,.155]],18)
  for(let i=0;i<5;i++){
    const b=g.at([0,0,.045],[0,0,i*PI*.4]).at([.07,0,0],[way*.5,0,0])
    b.plate('graphite','z',far(f)?[[-.07,-.045],[.345,-.08],[.345,.06],[-.07,.04]]:[[0,-.045],[.12,-.075],[.26,-.085],[.345,-.07],[.345,.055],[.24,.075],[.1,.06],[0,.04]],-.011,.011,.005,'blade')
    b.plate('hazard','z',[[.315,-.0765],[.3455,-.071],[.3455,.056],[.315,.062]],-.0125,.0125,.002,'blade')
  }
}

// ---- the rack
function stand(f){
  const g=rack(f)
  // Two rails, each with a slot for the sled, and the cylinder that throws it.
  both(s=>{
    const r=g.at([s*SIDE,0,0])
    both(k=>{
      r.hull('cast/frame','y',[[-.3,k*.2,-.1,.1,.2,.02],[RAIL-.12,k*.2,-.1,.1,.2,.02],[RAIL+.12,k*.25,-.12,.08,.15,.02]],cut(f,.014))
      r.hull('steel/mid','y',[[-.1,k*.2,-.205,.075,.022,.007],[RAIL-.14,k*.2,-.205,.075,.022,.007]],cut(f,.004))
      if(!far(f))for(let i=0;i<4;i++)stud(r.face([k*.252,.15+i*.68,-.1],'x',k),0,0,0,.028)
    })
    r.pad('dark',[0,1.14,-.02],.34,2.8,.06,.04,.01)
    ram(r,[0,-.3,-.12],[0,.98,-.12],.075)
    if(!far(f))for(const y of [.18,2.2])r.hull('cast/frame','z',[[-.09,0,y,.4,.14,.03],[.02,0,y,.4,.14,.03]],cut(f,.01))
    // Where the tail stands: a spring, and the pipe that leads the exhaust away.
    tail(r)
  })
  spine(g)
  // The saddle that takes it all to the back of the mech, and two struts from the foot.
  g.hull('cast/frame','z',[[-.02,0,.98,1.7,1.15,.16],[.22,0,.94,1.5,.95,.16],[.42,0,.9,1.2,.75,.14]],cut(f,.02))
  both(s=>{ram(g,[s*.42,-.14,-.02],[s*.42,.38,.26],.08);g.link('chrome',[s*.42,.3,.22],[s*.42,.6,.38],.05,.006,20)})
  // The sill that ties the rails and the cheeks together.
  g.hull('cast/frame','x',[[-1.32,-.12,-.3,.26,.2,.05],[1.32,-.12,-.3,.26,.2,.05]],cut(f,.016))
  g.hull('light','x',[[-1.26,-1.02,-.33,.13,.3,.045],[1.26,-1.02,-.33,.13,.3,.045]],cut(f,.016))
  if(!far(f))chevrons(g.at([0,-.33,-1.09],[0,PI,0]),O,.62,.17,6,'ink')
  if(!far(f)){for(const x of [-1.1,1.1])stud(g.face([x,-.33,-1.085],'z',-1),0,0,0,.034);if(!f.lite)rail(g.at([0,-.17,-1.02],[-PI/2,0,PI]),[0,0,0],.5,.09)}
  both(s=>cheek(g,s))
}
function tail(r){
  const y=.02,z=OUT+.54
  r.hull('cast/frame','y',[[-.34,0,z,.42,.46,.09],[-.2,0,z,.46,.5,.1]],cut(r,.014))
  if(far(r))return
  // Two arms from the sill carry it.
  both(s=>r.hull('cast/frame','z',[[-1.0,s*.215,-.28,.07,.11,.02],[-.2,s*.215,-.28,.07,.11,.02]],cut(r,.01)))
  pipe(r.at([0,0,z],[-PI/2,0,0]),'soot/dark',[[.17,-.42],[.215,-.44],[.225,-.2],[.225,-.05],[.2,y-.04],[.17,-.08]],22)
  r.hoop('steel/mid',[0,-.1,z],'y',.262,.222,.07,.008,22)
}
// The magazine between the rails. It fills the drums through a neck on each side.
function spine(g){
  const box=new Shell('y',[[.3,[[-.17,-.02],[-.2,-.5],[-.12,-.62],[.12,-.62],[.2,-.5],[.17,-.02]]],[.46,[[-.24,-.02],[-.24,-.62],[-.14,-.76],[.14,-.76],[.24,-.62],[.24,-.02]]],[2.02,[[-.24,-.02],[-.24,-.62],[-.14,-.76],[.14,-.76],[.24,-.62],[.24,-.02]]],[2.2,[[-.18,-.02],[-.18,-.44],[-.1,-.54],[.1,-.54],[.18,-.44],[.18,-.02]]]])
  box.stack(g,['cast/frame','light','light','cast/frame'],[.56,1.3,1.92],{bevel:cut(g,.016),gap:.03})
  box.band(g,'dark',.5,.62,-.02);box.band(g,'dark',1.24,1.36,-.02);box.band(g,'dark',1.86,1.98,-.02)
  if(!far(g))both(s=>{
    const n=g.face([s*.24,1.02,-.44],'x',s)
    n.hull('cast/frame','z',[[-.02,0,0,.3,.36,.06],[.06,0,0,.24,.3,.05]],cut(g,.012));n.disk('copper/bronze',[0,0,.075],'z',.1,.05,.01,24)
  })
  // The eye that a crane lifts the rack by.
  g.hull('cast/frame','y',[[2.18,0,-.27,.2,.42,.05],[2.27,0,-.27,.12,.3,.03]],0);g.hoop('steel/mid',[0,2.37,-.27],'x',.17,.09,.09,.016,18)
  if(far(g))return
  const b=g.face([0,0,-.76],'z',-1)
  stencil(b.at([0,1.62,.003]),'60',O,.2);plaque(b,[0,.74,.003],.2,.13);bolts(b,[[-.1,1.84],[.1,1.84],[-.1,.62],[.1,.62]],.002,.022)
  for(let i=0;i<4;i++)b.pad('bore',[0,1.12-i*.075,.002],.14,.032,.01,.01,.002)
}
// The big calm plates outside. They cover the lower fans from the side.
function cheek(g,s){
  const o=g.face([s*1.37,0,0],'x',s).flip(-s)       // now +x runs to the mech, +y up and +z out, on both sides
  slab(o,'light',[[.1,-.42],[-1.02,-.42],[-1.3,-.16],[-1.36,.5],[-1.12,.86],[-.5,1.12],[-.3,1.56],[-.02,1.72],[.1,1.6]],{t:.12,c:.05,b:.014})
  o.hull('cast/frame','z',[[-.2,-.12,.5,.24,1.7,.06],[-.11,-.12,.5,.24,1.7,.06]],cut(g,.012))
  stencil(o.flip(-s).at([s*.66,.3,.004]),s>0?'A':'B',O,.46)
  chevrons(o.flip(-s).at([s*.62,-.24,.003]),O,.78,.12,6,'orange/light')
  if(far(g))return
  bolts(o,[[-.92,-.32],[-1.25,.48],[-1.05,.75],[-.42,1.05],[-.22,1.48],[0,.6]],0,.034)
  if(!g.lite)for(let i=0;i<2;i++)rail(o.at([-.13,.5+i*.4,0]),O,.28,.085)
}
// The sled: two forks, open at the top, under the trunnions of the drum. Its rod sits in the cylinder.
function sled(f,n){
  const g=rack(f).at([n?-SIDE:SIDE,HIGH+DRUM[2],0]),z=OUT-DRUM[1]
  g.pad('steel/mid',[0,-.02,-.155],.29,.62,.1,.05,.014)
  g.hull('cast/frame','y',[[-.36,0,-.24,.9,.12,.03],[-.16,0,-.24,.9,.14,.03]],cut(f,.014))
  g.link('chrome',[0,-.4,-.12],[0,-1.66,-.12],.048,.006,20);g.disk('cast/frame',[0,-.38,-.12],'y',.085,.1,.012,24)
  both(s=>{
    g.plate('cast/frame','x',[[-.2,-.36],[z-.02,-.3],[z-.13,-.17],[z-.13,.05],[z-.075,.09],[z-.075,-.03],[z,-.1],[z+.075,-.03],[z+.075,.09],[z+.14,.04],[z+.2,-.1],[-.2,-.14]],s*.425-.04,s*.425+.04,.012)
    if(!far(f))for(const [y,q] of [[-.25,z+.24],[-.24,z+.02]])stud(g.face([s*.466,y,q],'x',s),0,0,0,.024)
  })
}
// The hook that shuts over a trunnion.
export const HOOK=[.425,.03,.12]            // from the middle of the sled: outwards, up and towards the mech
function hook(f,n,s){
  const g=rack(f).at([(n?-SIDE:SIDE)+s*(HOOK[0]+.075),HIGH+DRUM[2]+HOOK[1],OUT-DRUM[1]+HOOK[2]])
  g.plate('orange/light','x',[[.05,-.05],[.05,.05],[-.02,.14],[-.17,.16],[-.22,.09],[-.2,.02],[-.165,.03],[-.15,.075],[-.06,.055],[-.05,-.05]],-.028,.028,.008)
  if(!f.lite)g.disk('nickel',O,'x',.045,.09,.008,14)
}
export const hinge=(n,s)=>upright([(n?-SIDE:SIDE)+s*HOOK[0],HIGH+DRUM[2]+HOOK[1],OUT-DRUM[1]+HOOK[2]])

// Two forged arms and two rams that carry the rack behind the hips of Thunderhead, in model coordinates.
export function hitch(f){
  both(s=>{
    f.hull('cast/frame','z',[[-2.55,s*.5,5.72,.3,.62,.08],[-1.9,s*.5,5.86,.3,.5,.08],[-1.05,s*.5,5.92,.36,.66,.1]],cut(f,.02))
    f.disk('nickel',[s*.5,5.8,-2.3],'x',.13,.42,.014,24);f.disk('nickel',[s*.5,5.92,-1.35],'x',.13,.46,.014,24)
    ram(f,[s*.5,4.95,-1.15],[s*.5,4.98,-1.8],.12);f.link('chrome',[s*.5,4.98,-1.75],[s*.5,5.0,-2.3],.075,.006,22)
  })
  f.hull('cast/frame','x',[[-.95,4.98,-2.3,.2,.2,.04],[.95,4.98,-2.3,.2,.2,.04]].map(([x,y,z,w,h,c])=>[x,z,y,w,h,c]),cut(f,.014))
}

// ---- joints and parts. Those of drone n are called hull0, beam0, ductL0... and hull1...
const [ax,up]=[[0,0,1],[0,1,0]]
const wing=n=>n?-1:1                       // the beams of the two turn opposite ways
export const joints=Object.fromEntries([0,1].flatMap(n=>{
  const s=wing(n)
  return [
    ['sled'+n,{at:upright([n?-SIDE:SIDE,HIGH,0]),move:{y:{['lift'+n]:THROW*Math.cos(LEAN)},z:{['lift'+n]:THROW*Math.sin(LEAN)}}}],
    ...[-1,1].map(k=>['hook'+n+(k>0?'a':'b'),{parent:'sled'+n,at:hinge(n,k),turn:{x:{['free'+n]:1.5}}}]),
    ['hull'+n,{parent:'sled'+n,at:on(n,O)}],
    ['barrel'+n,{parent:'hull'+n,at:on(n,[0,BORE,1]),move:Object.fromEntries('xyz'.split('').map((k,i)=>[k,{['kick'+n]:-.17*along(n,ax)[i]}]))}],
    ['beam'+n,{parent:'hull'+n,at:on(n,O),spin:{axis:along(n,up),by:{['fold'+n]:s*PI/2}}}],
    ...[1,-1].flatMap(k=>[
      ['duct'+n+(k>0?'a':'b'),{parent:'beam'+n,at:on(n,[0,0,k*SPAN]),spin:{axis:along(n,ax),by:{['tilt'+n+(k>0?'a':'b')]:s}}}],
      ['rotor'+n+(k>0?'a':'b'),{parent:'duct'+n+(k>0?'a':'b'),at:on(n,[0,0,k*SPAN]),spin:{axis:along(n,up),by:{['turn'+n]:k}}}]
    ])
  ]
}))
// The mouth of a barrel and the way it points, for the mounts.
export const mouth=n=>({part:'drones:barrel'+n,at:on(n,[0,BORE,MUZZLE]),dir:along(n,ax)})
const pill=(n,a,b,r)=>({capsule:[on(n,a),on(n,b)],r})
export const parts={
  body:{draw:stand,hit:[{box:[upright([0,.95,-.36]),[2.7,2.7,.7]]},{box:[upright([0,.05,-.75]),[2.8,1,1.1]]}]},
  ...Object.fromEntries([0,1].flatMap(n=>[
    ['sled'+n,{joint:'sled'+n,draw:f=>sled(f,n)}],
    ...[-1,1].map(k=>['hook'+n+(k>0?'a':'b'),{joint:'hook'+n+(k>0?'a':'b'),draw:f=>hook(f,n,k)}]),
    ['hull'+n,{joint:'hull'+n,draw:f=>hull(flyer(f,n),n),hit:[pill(n,[0,-.52,-1.1],[0,-.55,1],.36)]}],
    ['barrel'+n,{joint:'barrel'+n,draw:f=>barrel(flyer(f,n)),hit:[pill(n,[0,BORE,1.1],[0,BORE,MUZZLE],.14)]}],
    ['beam'+n,{joint:'beam'+n,draw:f=>beam(flyer(f,n))}],
    ...[1,-1].flatMap(k=>[
      ['duct'+n+(k>0?'a':'b'),{joint:'duct'+n+(k>0?'a':'b'),draw:f=>duct(flyer(f,n),k),hit:[pill(n,[-.24,0,k*SPAN],[.24,0,k*SPAN],.36)]}],
      ['rotor'+n+(k>0?'a':'b'),{joint:'rotor'+n+(k>0?'a':'b'),draw:f=>rotor(flyer(f,n),k,k)}]
    ])
  ]))
}
