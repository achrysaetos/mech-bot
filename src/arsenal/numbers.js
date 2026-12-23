// What the three crane guns do in a fight. Their models are in breach.js, cutter.js and siege.js.
// `weapon` takes the fields of src/combat/README.md, without slot, mount and name.
// `kick` is in kN s a shot and `mass` in tonnes. `breach` is how much harder a hit bites into cover, `round` how the shot looks in the air. `after` gives the gun's own signals: [seconds since the shot, level] in turn.
export const breach={
  id:'breach',name:'Breach cannon',good:'Deadly inside 25 metres.',cost:'Kicks so hard that it throws you back.',family:'stream',shots:6,kick:30,mass:7,hp:170,
  weapon:{kind:'shell',damage:21,pellets:8,burst:2,gap:.05,spread:.2,speed:260,range:56,cooldown:1.7,shove:.1,heat:12,radius:.12,kick:.45,breach:4,round:'canister'},
  after:{open:[[.25,0],[.45,1],[1.1,1],[1.3,0]],case:[[.45,0],[.7,1],[1.3,1],[1.31,0]],lift:[[.66,0],[.8,1],[1.3,1],[1.31,0]],load:[[.8,0],[1.05,1],[1.3,1],[1.31,0]],
    tray:[[.66,0],[.8,1],[1.14,1],[1.28,0]],ram:[[.8,0],[1.05,1],[1.07,1],[1.14,0]]}
}
// `cut` is how many times harder a pulse bites once the beam has stayed on one part to the end. The core is too thick for that.
export const cutter={
  id:'cutter',name:'Cutting beam',good:'Cuts off an arm that stays in the beam.',cost:'Runs very hot.',family:'stream',shots:5,kick:0,mass:4.5,hp:130,
  weapon:{kind:'beam',damage:11,burst:18,gap:1/12,cut:4,range:75,windup:.5,cooldown:1.6,heat:34,radius:.1,kick:.12,breach:2,round:'cutter'},
  // The prongs, the flaps over the core, and the heat in it.
  after:{open:[[0,0],[.3,1],[1.95,1],[2.35,0]],case:[[0,0],[.3,1],[2.5,1],[2.9,0]],load:[[0,.78],[1.4,1],[1.8,.97],[6,0]]}
}
// `blast` is what comes out of the back: metres, half angle in radians and damage at the tube.
export const siege={
  id:'siege',name:'Siege tube',good:'One rocket that flattens cover and whoever hides behind it.',cost:'Burns everything 20 metres behind you.',family:'explosive',shots:1,kick:0,mass:9,hp:150,
  weapon:{kind:'shell',damage:640,splash:11,speed:120,range:180,windup:1.2,cooldown:3,heat:10,shove:2,radius:.4,stun:1.2,kick:.5,breach:6,armoured:true,round:'siege',blast:{length:20,angle:.42,damage:70}},
  // Heat in the bell.
  after:{load:[[0,0],[.12,1],[.6,.97],[8,0]]}
}

// Three guns for the armory. No crane brings them: a mech wears one from the start, and it never runs out.
// They fill what the five guns of the mechs leave open: over cover, against legs, and without a kick.
export const drum={
  id:'drum',name:'Drum launcher',good:'Lobs grenades over cover, at whoever hides behind it.',cost:'Slow in the air, so a runner walks out from under it.',family:'explosive',shots:null,kick:7,mass:5,hp:150,
  weapon:{kind:'shell',damage:24,splash:5.5,burst:2,gap:.28,cooldown:1.5,speed:62,drop:30,range:95,spread:.012,heat:13,radius:.16,shove:.15,kick:.4,breach:2,round:'grenade'}
}
export const spike={
  id:'spike',name:'Spike driver',good:'A spike in the leg slows them to a crawl.',cost:'Short reach, a hard kick and a long reload.',family:'big',shots:null,kick:21,mass:5.5,hp:190,
  weapon:{kind:'shell',damage:84,cooldown:2.1,speed:125,range:58,spread:.004,heat:14,radius:.22,shove:.5,slow:{factor:.6,time:1.8},kick:.6,breach:2.5,round:'spike'},
  after:{open:[[.2,0],[.45,1],[1.5,1],[1.8,0]],load:[[.6,0],[1.4,1],[1.8,1],[1.85,0]]}
}
export const pulse={
  id:'pulse',name:'Pulse laser',good:'Hits the moment you fire, and never kicks.',cost:'Runs hot, and steel soaks it up.',family:'stream',shots:null,kick:0,mass:3,hp:110,
  weapon:{kind:'beam',damage:5.2,burst:6,gap:.07,cooldown:.55,range:90,heat:15,spread:.002,radius:.08,kick:.1,breach:.5,round:'pulse'},
  after:{load:[[0,.5],[.4,1],[2.2,0]]}
}
