// The armor that a mech wears over its own: thick plates, and bricks that blow outward. One file for each class says where.
//
//   slabs:{thighplate:{pair:true,joint:'hip',hp:80,draw:f=>{},hit:[...]}}
//     Drawn in model coordinates, for the left side. With `pair` there is one on each side, and `joint` goes without its side.
//     The part is called 'thighplate.L' and its zone 'thighplateL', and the display reads that as 'Left thighplate'.
//     Where the sides differ, `draw` gets 'L' or 'R' after f, `hit` can be a function of it, and `hp` {L,R}.
//   bricks:[{joint,at,turn,scale}]     the frames of the bricks, +z out of the hull
import {O} from '../../mech/forge.js'
import {broadside} from './broadside.js'
import {kestrel} from './kestrel.js'
import {longreach} from './longreach.js'
import {stiletto} from './stiletto.js'
import {thunderhead} from './thunderhead.js'

export const PLATES={kestrel,thunderhead,broadside,longreach,stiletto}

const OVER=1.4                      // metres that a plate may lie inside the hit volume of the hull and still be struck first
// The plates of a class as parts and zones of its blueprint. `tonnes` is what the mech weighs with all of them, and `mass`
// what they weigh together. Each has its share of that by its health, and the mech is that much quicker without it.
export function wearSlabs(spec,{id,mass,tonnes,lag}){
  const rows=Object.entries(PLATES[id].slabs).flatMap(([name,{pair,joint,hp,draw,hit}])=>(pair?['L','R']:['']).map(side=>({
    part:name+(side&&'.'+side),zone:name+side,side,joint:joint+(side&&'.'+side),hp:hp[side]??hp,draw:f=>draw(f,side),hit:hit.call?hit(side):hit})))
  const whole=rows.reduce((s,r)=>s+r.hp,0),parts={},zones={}
  for(const {part,zone,side,joint,hp,draw,hit} of rows){
    parts[part]={joint,at:O,mirror:side==='R',zone,draw,hit}
    zones[zone]={hp,sheds:true,bolted:true,over:OVER,lost:{speed:(tonnes/(tonnes-mass*hp/whole))**lag}}
  }
  return {...spec,parts:{...spec.parts,...parts},zones:{...spec.zones,...zones}}
}
