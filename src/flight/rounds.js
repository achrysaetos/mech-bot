// What leaves a barrel. One entry for each kind of round, in real sizes: metres, seconds, and light in
// the units of src/render/world.js. A weapon may name its round with `round:'rocket'`. Otherwise its
// combat numbers decide, so a new gun needs no entry here.
//
// body     a model from models.js. `size` scales it for the hitting power of the gun
// spin     turns a second about its own axis. With 0 it flies level, and its marks stay upright
// tumble   turns a second end over end, for what has no fins
// sway     how far it swings off its line, and how often a second. A rocket never flies quite straight
// tracer   the burning pellet in its base: hue, power, width, and how wide and bright its tail is as a
//          share of the head. Only one round in `every` carries one,
//          the others glow faintly from the barrel, by `dull`. A round without a hue has the colour of its mech
// motor    the flame: length, width, power, seconds until it lights, speed of the gas in metres a second
// smoke    the trail: width at the start, how fast it spreads, how dense, seconds, colour, how lumpy,
//          metres between two points of it, and how far it curls out of line
// ember    seconds that fresh smoke still glows
// beam     a line of light: hue if not that of the mech, width, power, seconds it lasts, seconds its air stays hot, and whether one
//          stays on while the trigger is held
// wake     what a very fast round leaves: glowing air along the whole path, for `life` seconds
// sheds    a part that falls away at the muzzle, and how many
// glow     light on everything near it: power and radius
// own      a layer in src/arena/fx/ draws what it does at the muzzle and where it ends
// flash    how big the fire and smoke at the muzzle are, as a heft. Without it the damage of the gun decides
const HOT=[1,.4,.1],RED=[1,.16,.02],PLASMA=[.6,.82,1]
const GREY=[.36,.36,.37],PALE=[.52,.51,.5],DARK=[.2,.19,.185]

export const ROUNDS={
  cannon:{body:'cannon',spin:40,every:2,tracer:{hue:HOT,power:34,width:.068,dull:.14},
    smoke:{from:.03,spread:.12,dense:.25,life:.25,tone:GREY,ragged:.5,gap:3,curl:.3},glow:{power:26,radius:8}},
  // The machine gun: thin lines close behind each other, so that whoever fires sees the stream bend onto its target.
  stream:{body:'cannon',spin:40,every:2,tracer:{hue:[1,.5,.12],power:44,width:.05,tail:[.45,.3],dull:.3},
    smoke:{from:.02,spread:.06,dense:.1,life:.16,tone:GREY,ragged:.5,gap:3,curl:.2},glow:{power:20,radius:7}},
  // The autocannon: each shell burns by itself, big and red, with a pause behind it.
  slug:{body:'cannon',spin:22,every:1,tracer:{hue:[1,.27,.05],power:46,width:.12},
    smoke:{from:.05,spread:.13,dense:.4,life:.45,tone:GREY,ragged:.6,gap:2.6,curl:.3},glow:{power:50,radius:11}},
  canister:{every:3,tracer:{hue:HOT,power:16,width:.036,dull:.3},
    smoke:{from:.025,spread:.1,dense:.2,life:.2,tone:GREY,ragged:.5,gap:3,curl:.25},glow:{power:12,radius:6}},
  drone:{body:'cannon',spin:40,every:2,tracer:{hue:HOT,power:26,width:.05,dull:.16},
    smoke:{from:.02,spread:.1,dense:.18,life:.18,tone:GREY,ragged:.5,gap:3,curl:.3},glow:{power:16,radius:7}},
  ap:{body:'ap',spin:30,every:1,tracer:{hue:HOT,power:42,width:.075},
    smoke:{from:.05,spread:.035,dense:.5,life:.7,tone:GREY,ragged:.75,gap:2.4,curl:.3},ember:.03,glow:{power:60,radius:11}},
  he:{body:'he',spin:9,every:1,tracer:{hue:RED,power:3,width:.03},
    smoke:{from:.08,spread:.07,dense:.15,life:.5,tone:DARK,ragged:.85,gap:2.2,curl:.4},glow:{power:6,radius:6}},
  dart:{body:'dart',spin:0,every:1,tracer:{hue:PLASMA,power:40,width:.03,tail:[3,.15]},
    smoke:{from:.06,spread:.05,dense:.6,life:.8,tone:PALE,ragged:.9,gap:2.2,curl:.35},
    wake:{life:.5,width:.028,power:22},sheds:{body:'petal',count:3},glow:{power:160,radius:16}},
  bomb:{body:'bomb',spin:2,every:1,tracer:{hue:RED,power:2.5,width:.03},
    smoke:{from:.05,spread:.04,dense:.1,life:.4,tone:GREY,ragged:.8,gap:2,curl:.25},glow:{power:3,radius:5}},
  missile:{body:'missile',spin:0,sway:[.16,1.4],motor:{length:2.6,width:.13,power:8,lights:.05,flow:28},
    smoke:{from:.17,spread:.2,dense:2,life:1.1,tone:PALE,ragged:1,gap:1.7,curl:.75},ember:.06,glow:{power:150,radius:16}},
  // Thrown out by a charge, and its motor lights in the air.
  guided:{body:'missile',spin:0,sway:[.12,1.4],motor:{length:2.6,width:.13,power:8,lights:.17,flow:28},
    smoke:{from:.17,spread:.2,dense:2,life:1.1,tone:PALE,ragged:1,gap:1.7,curl:.75},ember:.06,glow:{power:150,radius:16}},
  rocket:{body:'rocket',spin:7,sway:[.3,2.1],motor:{length:2.9,width:.12,power:8,lights:.035,flow:34},
    smoke:{from:.17,spread:.16,dense:.85,life:.75,tone:[.5,.48,.46],ragged:1,gap:1.8,curl:.7},ember:.06,sheds:{body:'cap',count:1},glow:{power:150,radius:16}},
  micro:{body:'micro',spin:3,sway:[.28,2.6],motor:{length:1.6,width:.075,power:8,lights:.04,flow:34},
    smoke:{from:.08,spread:.075,dense:1.3,life:.7,tone:PALE,ragged:1,gap:1.6,curl:.5},ember:.07,glow:{power:60,radius:11}},
  siege:{body:'siege',spin:0,sway:[.12,.9],motor:{length:7,width:.36,power:11,lights:.06,flow:22},
    smoke:{from:.3,spread:.42,dense:2.3,life:1.1,tone:PALE,ragged:1,gap:2,curl:1},ember:.07,glow:{power:900,radius:30},flash:.4},
  // It bounces and tumbles, so src/arena/fx/grenades.js draws the shell itself and the fuse that burns in it.
  // A weak charge in a short barrel: one puff at the muzzle, no cloud.
  grenade:{every:1,tracer:{hue:RED,power:4,width:.05},
    smoke:{from:.09,spread:.07,dense:.55,life:.6,tone:GREY,ragged:.8,gap:1.4,curl:.3},glow:{power:9,radius:7},flash:.7},
  // The bombs of the shoulder mortar, as thick as its pipes, and the shells of the flak gun.
  mortar:{body:'bomb',spin:1.2,every:1,tracer:{hue:HOT,power:7,width:.05},
    smoke:{from:.08,spread:.05,dense:.2,life:.6,tone:GREY,ragged:.8,gap:2,curl:.3},glow:{power:8,radius:6}},
  flak:{body:'cannon',spin:30,every:1,tracer:{hue:[1,.6,.22],power:26,width:.055},
    smoke:{from:.03,spread:.08,dense:.2,life:.22,tone:GREY,ragged:.5,gap:3,curl:.3},glow:{power:22,radius:8}},
  // Burning fuel is drawn by src/arena/fx/fire.js, the stream and what flies out of a canister.
  fuel:{own:true},
  napalm:{body:'drum',spin:.3,tumble:1.1,every:1,tracer:{hue:HOT,power:5,width:.05},
    smoke:{from:.06,spread:.06,dense:.2,life:.6,tone:DARK,ragged:.85,gap:2,curl:.3},glow:{power:10,radius:7}},
  // `layer` draws this one, in src/arena/fx/: the harpoon with its cable.
  harpoon:{layer:'harpoon'},
  // Any slow, fat shell that fits nothing else.
  bolt:{every:1,tracer:{power:40,width:.2},glow:{power:150,radius:16}},
  beam:{beam:{width:.04,power:2.5,life:.13,hot:.5}},
  cutter:{own:true,beam:{hue:[.55,.72,1],width:.03,power:3.4,hot:.25,held:true}},
  plasma:{own:true}
}

// How big a weapon looks: 1 for a rifle round of 38 points.
const heft=damage=>Math.min(2.3,Math.max(.34,Math.sqrt(damage/38)))
const SIZE={mortar:()=>1.5,flak:()=>1.25,dart:k=>Math.max(.6,.8*k-.57),cannon:k=>.62+.8*k,ap:k=>.6+.4*k,he:k=>.55+.32*k,bomb:k=>.7+.4*k,missile:k=>.7+.5*k,guided:k=>.7+.5*k,rocket:k=>.7+.5*k}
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
