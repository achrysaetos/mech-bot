// Everything that the armory offers, as plain data. `good` and `cost` are what the player reads: one true
// sentence each. What a piece weighs is in tonnes. How a fit changes a mech is in fit.js.
export const AREAS={chest:'Chest',back:'Back',armR:'Gun arm',armL:'Off arm',legs:'Legs'}
// The zones that the plates of an area belong to, and the share of the kit that hangs there.
export const COVERS={chest:['core'],back:['core'],armR:['armR'],armL:['armL'],legs:['legL','legR']}
// The sides of its zones that an area plates, where it does not plate all four, and the area that one side of a zone belongs to.
export const FACES={chest:['front','side'],back:['rear','top']}
export const areaOf=(zone,side)=>Object.keys(AREAS).find(a=>COVERS[a].includes(zone)&&(FACES[a]?.includes(side)??true))

// Plates bolted over the hull. `tonnes` is for a whole kit on a mech of 40 t, `hold` how much more the plates
// under them take, as a share of what the bare hull does, `cooling` a share of the mech's own cooling.
export const PLATES={
  none:{name:'Bare',good:'No weight at all.',cost:'Only the hull between them and the machinery.',tonnes:0,hold:0},
  steel:{name:'Steel',good:'Light guns barely scratch it.',cost:'Heavy.',tonnes:6,hold:1},
  cage:{name:'Cage',good:'Sets rockets and shells off before they reach the hull.',cost:'Bullets go straight through the gaps.',tonnes:2.6,hold:.3},
  skin:{name:'Cooling skin',good:'Sheds heat, so you can fire for longer.',cost:'Thin. Shot open, it cools nothing.',tonnes:2,hold:.12,cooling:.3}
}
// How much of a kit each area takes.
export const SHARE={chest:.27,back:.2,armR:.13,armL:.13,legs:.27}

// What goes on the muzzle of the gun in the right hand. `gun` multiplies fields of its weapon, `aim` how fast
// the arm follows, `hp` how much the gun itself takes.
export const BARRELS={
  none:{name:'Plain muzzle',good:'The gun as it left the works.',cost:'',tonnes:0},
  brake:{name:'Muzzle brake',good:'Takes two fifths off the kick, so a big gun fires without a stance.',cost:'The blast shakes the aim: shots scatter wider.',tonnes:.4,gun:{impulse:.6,spread:1.6},wide:.003},
  long:{name:'Long barrel',good:'Shots fly a third faster and further.',cost:'Heavy in front, so the arm follows slowly.',tonnes:.9,gun:{speed:1.33,range:1.33,spread:.7},aim:.6},
  jacket:{name:'Cooling jacket',good:'The gun makes a third less heat.',cost:'Thin pipes: the gun is shot off sooner.',tonnes:.6,gun:{heat:.67},hp:.65},
  hider:{name:'Flash hider',good:'Your shots do not give you away in smoke.',cost:'Every shot hits a tenth softer.',tonnes:.3,gun:{damage:.9},quiet:true}
}

// What the mech fires. It goes for every weapon with shells, bullets or rockets, and does nothing for a beam.
// How a round meets a plate is in ../combat/rounds.js.
export const ROUNDS={
  standard:{name:'Standard',good:'Good against everything, best against nothing.',cost:''},
  piercing:{name:'Piercing',good:'Goes through a plate that still holds and hurts what is behind it.',cost:'Leaves the plate on, and does less where there is none.',damage:.86,splash:.7},
  crushing:{name:'Crushing',good:'Tears plates off in half the time and shoves harder.',cost:'Hits softly where the plate is already gone.',damage:.92,shove:1.5},
  burning:{name:'Burning',good:'Heats the mech it hits, until its guns stop.',cost:'Does less damage.',damage:.8,burns:.3}
}

// One machine on the back of the frame. It is a part like any other: shot off, it is gone.
// `works` is the machinery that it adds, in the format of the damage system.
export const FRAMES={
  none:{name:'Nothing',good:'Nothing to carry and nothing to lose.',cost:'',tonnes:0},
  loader:{name:'Fast loader',good:'Every gun loads a seventh faster.',cost:'More shots, more heat.',tonnes:1.2,loads:.86},
  gyro:{name:'Gyroscope',good:'Steady aim on the move, and hard to knock over.',cost:'Does nothing for a mech that stands still.',tonnes:1.1},
  boosters:{name:'Boosters',good:'An eighth faster on thrusters, and quicker off the mark.',cost:'Lighting them costs more heat.',tonnes:1,boost:1.13,push:1.3,light:4},
  radiator:{name:'Radiator',good:'Cools a quarter better.',cost:'Big, soft and easy to hit from behind.',tonnes:.9,cooling:.25}
}

// What each support system weighs. What they do is in ../combat/support.js.
export const BOXES={smoke:.8,bricks:1.6,interceptor:1.4,flush:.9,mines:1.2,sounder:.6}

// The pilot's trade. Any mech can be any of them. Each one pays for one thing that a pilot can get good at.
// The rules are in ../combat/classes.js.
export const CLASSES={
  breaker:{name:'Breaker',skill:'Hold your aim on one part.',good:'Every hit on the same limb or gun bites deeper than the last.',cost:'Hit something else and it starts again. The core is too thick for it.'},
  marksman:{name:'Marksman',skill:'Pick the moment.',good:'Stand still and hold your fire for two seconds, and the next shot flies true and goes through the plate.',cost:'Move or fire and you wait again.'},
  skirmisher:{name:'Skirmisher',skill:'Get beside them.',good:'Hits on the side or the back while you are moving cool your own mech.',cost:'From the front it gives you nothing.'},
  bulwark:{name:'Bulwark',skill:'Take it on the chin.',good:'A blow on your front makes your guns load faster for three seconds.',cost:'A blow anywhere else gives you nothing.'},
  engineer:{name:'Engineer',skill:'Plan the whole match.',good:'One more charge in every support system, and your crew does two jobs in each break.',cost:'Nothing that helps in the next ten seconds.'}
}
