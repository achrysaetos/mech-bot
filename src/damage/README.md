# Battle damage

Every hit leaves something behind, and it stays for the whole match. The rules count plate per side of a zone, and wear per piece of machinery ([combat](../combat/README.md), "Armour and machinery"). This folder makes the steel say the same, so that nobody needs a bar. It changes nothing in the rules.

| File | What |
| --- | --- |
| `survey.js` | Which pieces of a mech are armour plates, which side each one guards, what is bolted to it, and which plates lie on others |
| `touch.js` | Whether the metal of two pieces is really close. `survey.js` asks it once for each kind of mech, while the arena loads, to learn what holds what |
| `shell.js` | A copy of the fight model whose triangles can be dented, holed, cut and hung on other bones. Every change can be undone for each piece. Cables and struts are grafts: new metal that is given back when they go |
| `scars.js` | Bullet holes, gouges, burns, bare steel, primer and soot, drawn by the material on top of the worn paint |
| `kit.js` | Torn cables and bent struts |
| `hull.js` | `Hull` listens to the hits and decides what they do to the plates |

`src/arena/wreck.js` owns the `Hull` of a mech, moves what comes off, and lets it bleed and burn. `src/arena/ailing.js` shows what the broken machinery behind the armour does.

## What a hit does

1. `hull.hit(e,spec,worn)` follows the line of the shot from `e.at` along `e.dir` to the real armour, so a mark never floats and never misses. The body puts the spot on the event as `e.surface = {at,normal,part,bare}`. `bare` is true where the machinery is open. Effects, sound and camera get the event after that.
2. The mark follows the weapon: small holes for bullets, craters for shells and rockets with soot around them, slag for beams, long scratches for shots that graze.
3. `worn(side)` says how much of the armour of a side is gone, from 0 to 1. The plates on that side follow it: they bend from .25, tear open from .55, and one of them hangs by its last bolts from .85. They never look worse than the rules say. A side that still counts as armoured keeps its plates.
4. A `breach` event means that a side has no plate left. `hull.breach(e)` takes the plates of that side off. What is within 1.3 m of the hit flies off at once, the rest follows, and some of it hangs on for a moment. A thick hull stays and is blown open. The rules count both flanks as one side: here only the flank that was hit loses its plates, and the other one when it is hit. Most heads and some guns have no plate on a side: there the shell is torn open in front of its machinery. `e.fell` is the number of plates that go, and without one the sound lets nothing land.
5. Armour that is `bolted` on in one piece, wherever it sits, takes marks, dents and holes by the health that it has left. It loses no plates. From .55 on it hangs askew by its last bolt and swings with the steps (`body.hang()`), and it leaves as a whole.
6. A lost arm tears through above the elbow and leaves a stump that bleeds. A lost leg stays on, without most of its armour. Guns, racks and heads tear out of their mounts.
7. When the core goes, it bursts from the chest and burns for a minute or two. The body stays one machine and is posed by `drive` as before.
8. A `thud` event, sent when a part of a falling mech strikes something hard, dents that spot.

## What broken machinery shows

`Ailing` in `src/arena/ailing.js` keeps a `sore` for every piece of machinery that has begun to wear. The sore lies on the metal in front of the piece (`hull.mouth(work,side)`), on a side without armour if a shot from there gets that deep, or else on the one with the least. It stays there while that side is open. While its armour holds, a third of everything gets out through the gaps. Once it is gone, there is a hole with a torn edge. The material looks into it (`hollow()` in `scars.js`): the glowing vessel of the reactor, the fins of the radiator, or the shaft of a joint, behind broken pipes. It costs only the pixels of the hole. All of it follows the load.

Oil from a joint of a leg runs down over the metal below and over the foot, further with each stage, and stays there until the crew comes. `hull.course(m,zone,far)` finds its way, and `ailing` puts one `RUN` mark on each part and moves its front with `scars.heat()`.

| Machinery | Worn | Failing | Dead |
| --- | --- | --- | --- |
| Joints and turret drives | Drips, and leaves a trail | The hose has burst: it whips and sprays whenever the joint works | No pressure left. Oil runs out, and the steel grinds and glows at every step |
| Reactor | A dull glow. Lamps and eyes sag with it | They sag deeper, and go out when it stalls (`stutter`) | It burns in the open chest. This is the only steady smoke that a living mech makes |
| Radiator | Steams when the mech is hot, drips coolant | More | More, and the fins glow |
| Thruster | Shorter, redder flame | Sooty, with gaps | Coughs more than it burns |
| Loader | Sparks when the gun fires | Smoulders after each shot. A jammed one sparks at each blow with which the mech works it free | Glows for seconds |
| Barrel | Stays hot longer | Longer | Longest |
| Optics | A little dimmer | One eye is shot out, the other blinks out now and then | Dark, with a rare blink |
| Gyro | Plates that hang loose shake while it walks | More | More |

Nothing hangs in the air. Two pieces hold each other when their metal is within 3 cm in the rest pose, and the links of a belt always do. A plate that goes takes along what only it held, and stays on when that would be too much. An arm may go at any time, so what leans on an arm does not count as held by it. A plate that swings holds nothing, and falls as soon as something in it touches nothing on the mech any more. A cable or a fire sits on the metal that is left behind it, and goes with that metal. What hangs on a lost arm goes with the arm.

Some metal never comes off by itself: barrels, and the claws and the coupler around a gun, which stay as long as the gun or the arm does, and the two largest plates of each foot, on which the mech stands. A plate also stays while something that the rules count by itself sits on nothing else, such as a brick or a smoke box. When the crew brings a new one and the plate under it has gone, the plate comes back with it (`hull.seat()`).

Cutting metal takes time, so it is spread over the next pictures, 3 to 4 ms in each. Tasks wait in `hull.tasks`, and one task may be a generator that stops now and then. An arm that comes off takes about five pictures: until then `body.leaving` holds its parts. `body.work()` finishes everything at once, as repairs and saving do. A plate can be torn off while it is being cut, so check that after each `yield`.

## Body

| Call | What |
| --- | --- |
| `body.mend(zone)` | The crew has repaired a zone: its parts are back, whole, in bare green primer. Also takes the lost pieces off the floor |
| `body.save()`, `body.load(data)` | All damage as plain data, about 100 KiB after a long fight. Load it on a new body |
| `body.sweep(at,radius)` | Clear the floor |
| `body.hold()`, `body.fall({at,dir,power,by})` | Stop the death that has just begun, and let it happen later |
| `body.dim(level)` | Lights, from 1 to 0 |
| `body.gun()` | The gun in the right hand: `{id,at,turn,hide()}`, or null |
| `body.worn(zone,side)` | How much of the armour on this side is gone, from 0 to 1 |
| `body.stand` | The drive of a stand-in that poses the mech, as in a crew break, or null. Cables and hanging plates follow it |
| `body.ailing` | The broken machinery. `power` is what the reactor leaves for the lamps, `sight` the same for the eyes, and `burn(i)` how nozzle `i` burns |
| `body.hull.leaks` | Places that bleed (`oil`), spark or burn (`fire`), and those of the machinery (`work`): `{part,at,normal,kind,level,left}`. `on` is the piece that they sit on |

## The `wear` texture

One texture per mech, `WIDE` x `ROWS`, 32-bit floats.

| Row | Texels | Channels |
| --- | --- | --- |
| 0 | One per bone | char, flash, hot, the part that the bone belongs to, and .25 more for metal that has come loose. That metal has no light and no machinery |
| 1 | One per part | primer, lights out, and 1 for a part that is new |
| 2 to 5 | Four per wound, 255 wounds | place and radius, normal and kind, direction and stretch, part, seed, time and heat |

The last 64 bones belong to no part. Loose plates, stumps and cables hang on them.

Two volumes tell the material where the wounds are. One lists up to 8 wounds for each cell of .3 m. The hole over broken machinery is a wound too (`OPEN`), and whoever placed it sets its glow with `scars.heat()`. The other holds soot and stripped paint twice: once for the parts that the mech came with, and once for parts that the crew has put on since. So a new arm is clean although the chest next to it is black.

```sh
npm run test:damage                                  # whole fights, repairs and saved damage, no browser
node tools/damage-test.mjs 8 stiletto,longreach 1234 # one fight again, with the `luck` that a failure printed
node tools/damage.mjs script.mjs                     # hurt a mech in the arena and take pictures of it
```
