// The armor that a mech wears over its own: thick plates, and bricks that blow outward. One file for each class says where.
//
//   slabs:{thighplate:{pair:true,joint:'hip',hp:80,draw:f=>{},hit:[...]}}
//     Drawn in model coordinates, for the left side. With `pair` there is one on each side, and `joint` goes without its side.
//     The part is called 'thighplate.L' and its zone 'thighplateL', and the display reads that as 'Left thighplate'.
//     Where the sides differ, `draw` gets 'L' or 'R' after f, `hit` can be a function of it, and `hp` {L,R}.
//     `of:'thighplate'` makes it a piece of that plate, on a joint of its own, that comes and goes with it.
//     `hinge:{at,parent,follow,by}` hangs it from a pin at `at` on `parent`, and it swings `by` times as far as `follow`.
//   opens:['hullgun']               parts of the mech that look through a plate, for tools/plates-test.mjs
//   hangers:{hanger:{pair:true,joint:'waist',draw}}      what stays on the mech when the plates have gone
//   bricks:[{joint,at,turn,scale}]     the frames of the bricks, +z out of the hull
import {O} from '../../mech/forge.js'
import {broadside} from './broadside.js'
import {kestrel} from './kestrel.js'
import {longreach} from './longreach.js'
import {thunderhead} from './thunderhead.js'

export const PLATES={kestrel,thunderhead,broadside,longreach}
// The limb that a joint belongs to, or the core. A brick guards what it hangs on, and a plate goes when its arm goes.
const HOME={neck:'head',shoulder:'arm',pauldron:'arm',elbow:'arm',wrist:'arm',hip:'leg',knee:'leg',kneecap:'leg',ankle:'leg'}
export function limbOf(joints,joint){
  for(let n=joint;n;n=joints[n]?.parent){
    const [name,side]=n.split('.')
    if(HOME[name]&&(side||name==='neck'))return HOME[name]+(side||'')
  }
  return 'core'
}
// Limbs come in pairs, the trunk does not: 'hip' on the left side is 'hip.L', and 'waist' stays 'waist'.
const sided=(joint,side)=>side&&/^(pauldron|shoulder|elbow|wrist|hip|knee|kneecap|ankle)$/.test(joint)?joint+'.'+side:joint
// Every row of a table as {part,zone,side,...row}, both sides of a pair.
const each=rows=>Object.entries(rows??{}).flatMap(([name,{pair,of=name,draw,hit,hp,...row}])=>(pair?['L','R']:['']).map(side=>({...row,draw:f=>draw(f,side),hit:hit?.call?hit(side):hit,hp:hp?.[side]??hp,side,part:name+(side&&'.'+side),zone:of+side,joint:sided(row.joint,side)})))

// ---- Heavy armor ----
const OVER=1.2                      // metres that a plate may lie inside the hit volume of the hull and still be struck first
// The plates of a class as parts, joints and zones of its blueprint. `tonnes` is what the mech weighs with all of them, and
// `mass` what they weigh together. Each has its share of that by its health, and the mech is that much quicker without it.
export function wearSlabs(spec,{id,mass,tonnes,lag}){
  const {slabs,hangers}=PLATES[id]??{},rows=each(slabs),whole=rows.reduce((s,r)=>s+(r.hp??0),0),parts={},joints={},zones={}
  for(const {part,zone,side,joint,hinge,hp,draw,hit} of rows){
    if(hinge){const [x,...at]=hinge.at;joints[part]={parent:sided(hinge.parent,side),at:[side==='R'?-x:x,...at],follow:{joint:sided(hinge.follow,side),by:hinge.by}}}
    parts[part]={joint:hinge?part:joint,at:O,mirror:side==='R',zone,draw,hit}
    if(hp)zones[zone]={hp,sheds:true,bolted:true,over:OVER,lost:{speed:(tonnes/(tonnes-mass*hp/whole))**lag}}
  }
  for(const {part,side,joint,draw} of each(hangers))parts[part]={joint,at:O,mirror:side==='R',draw}
  return {...spec,parts:{...spec.parts,...parts},joints:{...spec.joints,...joints},zones:{...spec.zones,...zones}}
}
