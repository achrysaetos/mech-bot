// The boxes that the armory adds to a mech: three support systems and the machine on its back. Each one is
// drawn in its own frame: the origin is where it is bolted on, +y points away from the mech and +z to the front.
//   hp       what it takes before it falls off
//   hit      its hit volumes, as in a part of a blueprint
//   draw     the box, draw(forge, seat)
//   charge   optional: one charge, charge(i) gives draw(forge). Charges that are used up are hidden
//   moves    optional: {name:{at, turn, draw, hit}}, parts that swing. `turn` is a gain table of one axis
//   mount    optional: where something leaves it, {at, dir}
const box=(size,colour='light')=>f=>f.pad(colour,[0,size[1]/2,0],...size,.08,.03),solid=size=>[{box:[[0,size[1]/2,0],size]}]
const TANK=[.8,.9,.5],RACK=[1,.5,.6],MAST=[.4,.9,.4],MACHINE=[1.1,1,.7]

export const SYSTEM_BOXES={
  flush:{hp:55,hit:solid(TANK),draw:box(TANK)},
  mines:{hp:60,hit:solid(RACK),draw:box(RACK),mount:{at:[0,.1,0],dir:[0,-1,0]}},
  sounder:{hp:45,hit:solid(MAST),draw:box(MAST)}
}
export const MACHINES={
  loader:{hp:80,hit:solid(MACHINE),draw:box(MACHINE)},
  gyro:{hp:80,hit:solid(MACHINE),draw:box(MACHINE)},
  boosters:{hp:80,hit:solid(MACHINE),draw:box(MACHINE)},
  radiator:{hp:60,hit:solid(MACHINE),draw:box(MACHINE)}
}
// The job of each machine in the damage system.
export const WORKS={
  loader:{kind:'feed',load:.16,name:'Fast loader'},
  gyro:{kind:'gyro',load:.5,name:'Gyroscope'},
  boosters:{kind:'thruster',load:.13,name:'Boosters'},
  radiator:{kind:'cooling',load:.25,name:'Radiator'}
}
