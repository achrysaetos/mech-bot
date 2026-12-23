// The boxes that the armory adds to a mech: three support systems and the machine on its back, one file each in boxes/.
// A box is drawn in its own frame: the origin is where it is bolted on, +y points away from the mech and +z to the front.
//   name     what it is called
//   hp       what it takes before it falls off
//   hit      its hit volumes, as in a part of a blueprint
//   draw     the box, draw(forge, seat)
//   charge   optional: one charge, charge(i) gives draw(forge). The last one goes first, and those that are used up are hidden
//   on       optional: the name of the move that the charges ride on. Its own place is their origin
//   moves    optional: {name:{at, turn, slide, on, draw, hit}}, parts that move, drawn from `at`. `turn` is a gain table of
//            one axis, `slide` of any, and `on` is another move that carries this one
//   signals  optional: {name:(s,drive)=>number}. In a fight they read the cues of ../combat/workings.js, in the garage they
//            make do with the time, s.time
//   heats    optional: {move:signal}, bare metal that glows. '' is the box itself
//   jets     optional: flames of thrusters, {part, at, dir, radius, length}. part is a move, or '' for the box
//   mount    optional: where something leaves it, {part, at, dir}
import flush from './boxes/flush.js'
import mines from './boxes/mines.js'
import sounder from './boxes/sounder.js'
import loader from './boxes/loader.js'
import gyro from './boxes/gyro.js'
import boosters from './boxes/boosters.js'
import radiator from './boxes/radiator.js'

export const SYSTEM_BOXES={flush,mines,sounder},MACHINES={loader,gyro,boosters,radiator}
// How many charges are drawn in a box.
export const CHARGES={flush:2,mines:3,sounder:3}
// The job of each machine in the damage system.
export const WORKS={
  loader:{kind:'feed',load:.16,name:'Fast loader'},
  gyro:{kind:'gyro',load:.5,name:'Gyroscope'},
  boosters:{kind:'thruster',load:.13,name:'Boosters'},
  radiator:{kind:'cooling',load:.25,name:'Radiator'}
}
