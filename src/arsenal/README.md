# Guns that change hands

The gun in one hand comes off in a fight. Which hand that is depends on the class: [Guns that change hands](../combat/README.md#guns-that-change-hands). Any mech can pick up any gun: its own, the rival's, or one of the three that a crane brings. What a mech carries from the start, in both hands and everywhere else, is its loadout: [src/armory](../armory/README.md). This page is about the coupling and the models of guns.

| File | What |
| --- | --- |
| `numbers.js` | What the three crane guns do: shots, damage, kick, health. Their ids start with `crane`, because the armory has a shotgun, a laser and a bazooka too, with other numbers |
| `breach.js`, `cutter.js`, `siege.js` | Their models |
| `gunsmith.js` | What those models share: paint, open pipes, stencil letters, handle, hose, shot counter, mount shoe |
| `coupling.js` | The locking plate, the four claws and the feed socket that every mech gets |
| `carry.js` | Turns a gun and a coupling into joints, parts, mounts, a weapon and a zone of a blueprint |
| `view.js` | A gun without a mech: in a rack, on the floor, on a wall of the garage |
| `stand.js` | The rack and its loader arm |
| `index.js` | The list of guns, and `carrying(mech,'craneBreach')`: that mech with another gun in its hand |
| `../combat/hands.js`, `../combat/racks.js` | The rules of the swap and of the racks |

## The coupling of a mech

```js
coupling:{joint:'elbow.R',at:[x,y,z],turn:[x,y,z],feed:[x,y,z],grip:[x,y,z],fist:.4},
gun:{...pike,slot:'primary'},
swap:{pace:.5,zone:'shield'}      // half the time for a swap, as long as that zone is alive. Optional
```

- One frame, the same on every mech. The origin is the centre of a flat locking plate on the **outer** side of the right forearm, just behind the hand. **+z is the line of fire, +y is up, +x points inboard to the forearm.** The gun is everything on x < 0. It is not mirrored, so numbers read correctly.
- `at` is a model position, and `turn` works as in `parts`. `pointing(elbow,wrist)` from `carry.js` gives the turn of a gun that lies along the forearm.
- The left hand takes the mirror image of this. `seatOf(hand)` from `carry.js` is the turn of either one, and `mech.hands` has both: `{side,home,guns,takes,mounts,main,zone,joint,at,turn,mirror}`, or null for an arm that can't hold a gun. `guns` are the ones that it can hold, by the name that they have there. `left:{pitch:[-1.7,1.35]}` in the coupling changes how far that arm can aim, for a mech that holds it in another way.
- `feed` is the mouth of the socket at the elbow, which opens towards -x. `grip` is the middle of the closed fist, and `fist` half its height, .4 when left out. Both points are in the frame of the coupling.
- The mech draws its forearm, a ring band with a flat seat .8 m high (y) and 1 m long (z) at x = .16, and a fist round an upright bar at `grip`. `biped()` adds the plate, the claws and the socket.

## A gun

```js
export default {
  id:'craneBreach',name:'Shotgun',family:'stream',     // 'big', 'explosive' or 'stream'
  shots:6,                                             // null for a gun that never runs out
  kick:30,mass:7,hp:170,                               // kN s a shot, tonnes. A gun is a zone of its own and breaks off
  finishes:{light:[0x908981,.28,.51]},                 // its own paint, which it keeps on any mech
  weapon:{kind:'shell',damage:10,...},                 // src/combat/README.md, without slot, mount and name
  muzzle:[-.75,.1,4.2],                                // or a list. It fires along +z
  tip:'barrels',                                       // the part that the muzzle is on, and that bends when the barrel is hit. Leave it out for the body, or give a list with one for each muzzle
  joints:{barrels:{at:[-.75,-.3,1],turn:{x:{open:.6}},move:{z:{recoil:-.4}}}},
  parts:{body:{draw(f,fit){...},hit:[...]},barrels:{joint:'barrels',draw,hit}}
}
```

- The mech reaches for a gun with its arm straight, to the point `stance(mech)` in `coupling.js`. A pose that swings the arm off that line misses the gun.
- Everything is in the frame of the coupling. `fit` is `{feed,grip,fist}` of the mech that carries it. It is `null` when the gun hangs in a rack: leave out the handle and stow the hose.
- The shoe of the gun fills x from -.2 to 0, y to ±.34 and z to ±.45. Keep the space round it free down to x = -.3, because the claws close over it.
- The handle is an upright bar round `grip`, .16 m thick, `fit.fist`+.12 long to each side. The arm that carries it joins it there, clear of the fist.
- `glow`, `signal`, `hot` and `glass` take the colour of the mech that carries the gun.
- A joint moves with `move`, on any axis, and turns about one axis with `turn` or `spin`. It may hang from another joint of the gun with `parent`. The signals are the gun's own: `recoil`, `raise`, `spun`, `burn` (1 while it fires), `spent` (1 once empty), `used` (shots fired so far: 0 to 6, not 0 to 1), and `open`, `case`, `lift`, `load`, `tray` and `ram`, which follow the curves in `after`. Several signals on one joint add up.
- Up to 20,000 triangles in the fight version (`f.lite`) and 80,000 in the full one. The crowd version (`f.kit.lite==='crowd'`) takes about 6,000, and every part has to draw something in it.
- Barrels are open pipes. `turn` and `revolve` close their ends, so use `pipe()` from `gunsmith.js`.
- In a rack the gun lies on two saddles, at z = .2 and z = 3.15. They rise to its underside by themselves, as long as that is between 1.38 and .08 m below the barrel's axis (y = 0). The middle of the gun at z = 3.15 lies over the middle of the rack.

These fields are optional:

| Field | What |
| --- | --- |
| `like` | The id of its kind, when another gun is of the same one. Sounds, muzzle blasts, the way it is held and the plans of the pilots go by it. Without it, a gun is of its own kind |
| `after` | `{open:[[.25,0],[.45,1]]}`: what a signal does after a shot, as seconds since the first shot of the burst and a level |
| `signals` | `{lid:level=>smoothstep(level('raise'),.2,.7)}`: signals that the gun works out from its other ones. Use them to let parts move one after the other, and to keep a sum between 0 and 1 |
| `heats` | `{core:'heat'}`: the bare metal of that part glows as far as the signal says. .4 is still dark, .6 dull red, .7 orange, 1 nearly white. A finish with a metalness of .7 or more glows fully and one of .3 not at all, so two or three finishes make a hot throat and a dark lip |
| `chambers`, `casing` | Where the rounds sit, one for each muzzle, and `{part,draw,long,wide,way}` for a fired one: the part that the chambers are in, its drawing, its length, half of its rim, and the way it is thrown, backwards when left out. It leaves as `case` starts |
| `vents` | Points that blow off steam after a burn |
| `tail` | Where the blast out of the back starts |
| `clasp` | Where the loader takes the gun, if not in the middle of its outer side at z = .3 |
| `good`, `cost` | One line each for the garage |

The last word in the name of a finish says how it wears. `'steel/mid'` is rubbed bright at its edges like `mid`, `'brass/bore'` stays clean like `bore`, and any name that is not metal in `src/mech/worn.js` is paint that chips.

```sh
npm run page && npm run render -- --mech=thunderhead --gun=craneBreach main:final upper:final
```
