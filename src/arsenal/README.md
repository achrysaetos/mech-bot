# Guns that change hands

The gun on the right arm comes off. Any mech can carry any gun: its own, the rival's, or one of the three that a crane brings into the fight. The left arm, the shoulders and the back stay as they are.

| File | What |
| --- | --- |
| `numbers.js` | What the three crane guns do: shots, damage, kick, health |
| `breach.js`, `cutter.js`, `siege.js` | Their models |
| `coupling.js` | The locking plate, the four claws and the feed socket that every mech gets |
| `carry.js` | Turns a gun and a coupling into joints, parts, mounts, a weapon and a zone of a blueprint |
| `index.js` | The list of guns, and `carrying(mech,'breach')`: that mech with another gun in its hand |
| `../combat/hands.js`, `../combat/racks.js` | The rules of the swap and of the racks |

## The coupling of a mech

```js
coupling:{joint:'elbow.R',at:[x,y,z],turn:[x,y,z],feed:[x,y,z],grip:[x,y,z],fist:.4},
gun:{...pike,slot:'primary'},
swap:{pace:.5,zone:'shield'}      // half the time for a swap, as long as that zone is alive. Optional
```

- One frame, the same on every mech. The origin is the centre of a flat locking plate on the **outer** side of the right forearm, just behind the hand. **+z is the line of fire, +y is up, +x points inboard to the forearm.** The gun is everything on x < 0. It is not mirrored, so numbers read correctly.
- `at` is a model position, and `turn` works as in `parts`. `pointing(elbow,wrist)` from `carry.js` gives the turn of a gun that lies along the forearm.
- `feed` is the mouth of the socket at the elbow, which opens towards -x. `grip` is the middle of the closed fist, and `fist` half its height, .4 when left out. Both points are in the frame of the coupling.
- The mech draws its forearm, a ring band with a flat seat .8 m high (y) and 1 m long (z) at x = .16, and a fist round an upright bar at `grip`. `biped()` adds the plate, the claws and the socket.

## A gun

```js
export default {
  id:'breach',name:'Breach cannon',family:'stream',    // 'big', 'explosive' or 'stream'
  shots:6,                                             // null for a gun that never runs out
  kick:30,mass:7,hp:170,                               // kN s a shot, tonnes. A gun is a zone of its own and breaks off
  finishes:{light:[0x908981,.28,.51]},                 // its own paint, which it keeps on any mech
  weapon:{kind:'shell',damage:10,...},                 // src/combat/README.md, without slot, mount and name
  muzzle:[-.75,.1,4.2],                                // or a list. It fires along +z
  tip:'barrels',                                       // the part that the muzzle is on. Leave it out for the body
  joints:{barrels:{at:[-.75,-.3,1],turn:{x:{open:.6}},move:{z:{recoil:-.4}}}},
  parts:{body:{draw(f,fit){...},hit:[...]},barrels:{joint:'barrels',draw,hit}}
}
```

- The mech reaches for a gun with its right arm straight, to the point `stance(mech)` in `coupling.js`. A pose that swings the arm off that line misses the gun.
- Everything is in the frame of the coupling. `fit` is `{feed,grip,fist}` of the mech that carries it. It is `null` when the gun hangs in a rack: leave out the handle and stow the hose.
- The shoe of the gun fills x from -.2 to 0, y to ±.34 and z to ±.45. Keep the space round it free down to x = -.3, because the claws close over it.
- The handle is an upright bar round `grip`, .16 m thick, `fit.fist`+.12 long to each side. The arm that carries it joins it there, clear of the fist.
- `glow`, `signal`, `hot` and `glass` take the colour of the mech that carries the gun.
- A joint moves with `move`, on any axis, and turns about one axis with `turn` or `spin`. It may hang from another joint of the gun with `parent`. The signals are the gun's own: `recoil`, `raise`, `spun`, `burn` (1 while it fires), `spent` (1 once empty), `used` (shots fired so far: 0 to 6, not 0 to 1), `open`, `case` and `load`.
- Up to 7,000 triangles in the fight version (`f.lite`), about 25,000 in the full one.

```sh
npm run page && npm run render -- --mech=thunderhead --gun=breach main:final upper:final
```
