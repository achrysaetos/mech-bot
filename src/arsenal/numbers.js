// What the three crane guns do in a fight. Their models are in breach.js, cutter.js and siege.js.
// The armory has a gun of each of these kinds too, with other numbers, and one mech can meet both in a fight. So a crane gun
// has an id of its own, such as `craneBreach`, and its `like` names the kind: it sounds and is held like that one.
// `weapon` takes the fields of src/combat/README.md, without slot, mount and name.
// `kick` is in kN s a shot and `mass` in tonnes. `breach` is how much harder a hit bites into cover, `round` how the shot looks in the air. `after` gives the gun's own signals: [seconds since the shot, level] in turn.
export const breach={
  id:'breach',name:'Shotgun',text:'Six blasts from both barrels, more than twice as fast as the armory’s. Then your mech throws it away.',good:'whoever rushes you, corners',cost:'distance, and your footing',family:'stream',shots:6,kick:30,mass:7,hp:170,
  weapon:{kind:'shell',damage:21,pellets:8,burst:2,gap:.05,spread:.2,speed:260,range:56,cooldown:1.7,shove:.1,heat:12,radius:.12,kick:.45,breach:4,round:'canister'},
  after:{open:[[.25,0],[.45,1],[1.1,1],[1.3,0]],case:[[.45,0],[.7,1],[1.3,1],[1.31,0]],lift:[[.66,0],[.8,1],[1.3,1],[1.31,0]],load:[[.8,0],[1.05,1],[1.3,1],[1.31,0]],
    tray:[[.66,0],[.8,1],[1.14,1],[1.28,0]],ram:[[.8,0],[1.05,1],[1.07,1],[1.14,0]]}
}
// `cut` is how many times harder a pulse bites once the beam has stayed on one part to the end. The core is too thick for that.
export const cutter={
  id:'cutter',name:'Laser',text:'Five short, fierce burns. Hold one on a part without plate, and the part comes off.',good:'bare parts, fast mechs',cost:'smoke, whole plate, your own heat',family:'stream',shots:5,kick:0,mass:4.5,hp:130,
  weapon:{kind:'beam',damage:11,burst:18,gap:1/12,cut:4,range:75,windup:.5,cooldown:1.6,heat:34,radius:.1,kick:.12,breach:2,round:'cutter'},
  // The prongs, the flaps over the core, and the heat in it.
  after:{open:[[0,0],[.3,1],[1.95,1],[2.35,0]],case:[[0,0],[.3,1],[2.5,1],[2.9,0]],load:[[0,.78],[1.4,1],[1.8,.97],[6,0]]}
}
// `blast` is what comes out of the back: metres, half angle in radians and damage at the tube.
export const siege={
  id:'siege',name:'Bazooka',text:'One rocket, and only one. It flattens a wall together with whoever hides behind it.',good:'whoever stays in cover, light walls',cost:'open ground, a sidestep while it winds up',family:'explosive',shots:1,kick:0,mass:9,hp:150,
  weapon:{kind:'shell',damage:640,splash:11,speed:120,range:180,windup:1.2,cooldown:3,heat:10,shove:2,radius:.4,stun:1.2,kick:.5,breach:6,armoured:true,round:'siege',blast:{length:20,angle:.46,damage:70}},
  // Heat in the bell.
  after:{load:[[0,0],[.12,1],[.6,.97],[8,0]]}
}
export const craned=numbers=>({...numbers,id:'crane'+numbers.id[0].toUpperCase()+numbers.id.slice(1),like:numbers.id})
const KINDS=Object.fromEntries([breach,cutter,siege].map(craned).map(g=>[g.id,g.like]))
// The kind of a gun from its id, whoever brings it.
export const kindOf=id=>KINDS[id]??id
