// What leaves a barrel. One entry for each kind of round, in real sizes: metres, seconds, and light in
// the units of src/render/world.js. A weapon may name its round with `round:'rocket'`. Otherwise its
// combat numbers decide, so a new gun needs no entry here.
//
// body     a model from models.js. `size` scales it for the hitting power of the gun
// spin     turns a second about its own axis
// sway     how far it swings off its line, and how often a second. A rocket never flies quite straight
// tracer   the burning pellet in its base: hue, power, width. Only one round in `every` carries one,
//          the others glow faintly from the barrel, by `dull`
// motor    the flame: length, width, power, seconds until it lights, speed of the gas in lengths a second
// smoke    the trail: width at the start, how fast it spreads, how dense, seconds, colour, how lumpy,
//          metres between two points of it, and how far it curls out of line
// ember    seconds that fresh smoke still glows
// wake     what a very fast round leaves: glowing air along the whole path, for `life` seconds
// sheds    a part that falls away at the muzzle, and how many
// glow     light on everything near it: power and radius
const HOT=[1,.4,.1],WHITE=[1,.72,.42],STEEL=[.13,.13,.135]
const GREY=[.36,.36,.37],PALE=[.52,.51,.5],DARK=[.2,.19,.185]

export const ROUNDS={
  cannon:{body:'cannon',spin:40,every:2,tracer:{hue:HOT,power:34,width:.068,dull:.14},
    smoke:{from:.03,spread:.012,dense:.34,life:.7,tone:GREY,ragged:.5,gap:3,curl:.12},glow:{power:26,radius:8}},
  canister:{every:1,tracer:{hue:WHITE,power:16,width:.05,dull:1},
    smoke:{from:.025,spread:.01,dense:.25,life:.5,tone:GREY,ragged:.5,gap:3,curl:.1},glow:{power:12,radius:6}},
  ap:{body:'ap',spin:30,every:1,tracer:{hue:HOT,power:42,width:.075,dull:1},
    smoke:{from:.05,spread:.035,dense:.75,life:1.5,tone:GREY,ragged:.75,gap:2.4,curl:.3},ember:.03,glow:{power:60,radius:11}},
  he:{body:'he',spin:9,every:1,tracer:{hue:HOT,power:12,width:.06,dull:1},
    smoke:{from:.08,spread:.07,dense:1,life:2,tone:DARK,ragged:.85,gap:2.2,curl:.4},ember:.012,glow:{power:50,radius:10}},
  dart:{body:'dart',spin:0,every:1,tracer:{hue:WHITE,power:70,width:.07,dull:1},
    smoke:{from:.06,spread:.05,dense:.8,life:1.7,tone:PALE,ragged:.9,gap:2.2,curl:.35},ember:.04,
    wake:{life:.5,width:.028,power:22},sheds:{body:'petal',count:3},glow:{power:160,radius:16}},
  bomb:{body:'bomb',spin:2,every:1,tracer:{hue:HOT,power:12,width:.07,dull:1},
    smoke:{from:.05,spread:.04,dense:.6,life:1.4,tone:GREY,ragged:.8,gap:2,curl:.25},ember:.05,glow:{power:22,radius:8}},
  missile:{body:'missile',spin:.4,sway:[.16,1.4],motor:{length:2.6,width:.13,power:8,lights:.05,flow:5},
    smoke:{from:.17,spread:.2,dense:2.6,life:2.8,tone:PALE,ragged:1,gap:1.7,curl:.75},ember:.09,sheds:{body:'cap',count:1},glow:{power:150,radius:16}},
  rocket:{body:'rocket',spin:7,sway:[.3,2.1],motor:{length:2.9,width:.135,power:8,lights:.035,flow:6},
    smoke:{from:.17,spread:.22,dense:2.4,life:2.4,tone:[.5,.48,.46],ragged:1,gap:1.8,curl:.85},ember:.1,sheds:{body:'cap',count:1},glow:{power:150,radius:16}},
  micro:{body:'micro',spin:3,sway:[.28,2.6],motor:{length:1.6,width:.075,power:8,lights:.04,flow:6},
    smoke:{from:.08,spread:.075,dense:1.7,life:1.7,tone:PALE,ragged:1,gap:1.6,curl:.5},ember:.07,glow:{power:60,radius:11}},
  siege:{body:'siege',spin:1.5,sway:[.12,.9],motor:{length:7,width:.34,power:11,lights:.06,flow:4},
    smoke:{from:.42,spread:.8,dense:4,life:4.5,tone:PALE,ragged:1,gap:2,curl:1.4},ember:.16,glow:{power:900,radius:30}},
  bolt:{every:1,tracer:{power:40,width:.2,dull:1},glow:{power:150,radius:16}},
  beam:{beam:{width:.04,power:15,life:.13,glow:.5}},
  cutter:{beam:{width:.05,power:22,life:.13,glow:.7,held:true}}
}

export {STEEL}
// How big a weapon looks: 1 for a rifle round of 38 points.
export const heft=damage=>Math.min(2.3,Math.max(.34,Math.sqrt(damage/38)))
const SIZE={dart:k=>Math.max(.6,.8*k-.57),cannon:k=>.62+.8*k,ap:k=>.6+.4*k,he:k=>.55+.32*k,bomb:k=>.7+.4*k,missile:k=>.7+.5*k,rocket:k=>.7+.5*k}
const guess=s=>s.kind==='beam'?'beam':s.kind==='missile'?s.homing<1?'rocket':s.damage>10||s.splash>=2?'missile':'micro'
  :s.lob?'bomb':s.drop?'he':s.speed>=300?'dart':s.radius>=.3&&s.speed<240?'bolt':s.damage>=25?'ap':'cannon'
const known=new WeakMap()
// The round of a weapon: its entry, its name, and the size of this one.
export function roundOf(spec){
  if(!known.has(spec)){
    const name=ROUNDS[spec.round]?spec.round:guess(spec),k=heft(spec.damage)
    known.set(spec,{name,...ROUNDS[name],k,size:SIZE[name]?.(k)??1})
  }
  return known.get(spec)
}
