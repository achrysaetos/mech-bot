# The garage

Everything around a fight: the title, the hangar with the five mechs, the fitting, the way out, the result.

| File | What it does |
| --- | --- |
| `plan.js` | Where everything stands, as plain data in metres. The camera, the walking and the place all read it |
| `garage.js` | The mode of the page: its phases, the camera, walking, the hand-over to the arena and back |
| `save.js` | What the browser remembers, what the fitting screen shows, and what a fight starts with. Needs no browser |
| `matchup.js` | Which words about an item apply to the mech across from you |
| `fitted.js`, `tackle.js` | A mech that changes what it carries while you watch, and the hooks that bring it |
| `menu.js`, `menu.css.js` | The screens, as text over the picture |
| `life.js`, `poses.js` | How a mech behaves in its berth: it sleeps, wakes, looks at you, walks out |
| `hangar.js` | Puts the pieces of the place together, and owns the light and the door |
| `hall.js` | The building: frames, roof, launch door, tunnel, overhead cranes, lamps |
| `berth.js` | The six service berths, with clamps, walkways, locks and hoses that let go of a mech |
| `wall.js` | The gun wall, and the hoist that brings a gun to a berth or a won gun to its place |
| `props.js`, `things.js` | What stands around: shells, carts, tools, a lift, a coffee corner |
| `works.js` | Steelwork, one mesh for all moving parts, hoses that swing, signs, and how heavy things move |
| `kit.js`, `surfaces.js`, `air.js` | Drawing tools, what the hall and the floor are made of, dust and halos |

## The way through

`title` -> `walk` -> `fit` -> `launch` -> the arena -> the result over the arena -> `prize` if you won a gun -> `walk`.

`launch` calls `select('arena', setupOf(...))`, which starts `arena.start({entrance:true, entries})`. At the end of a duel the arena calls `over(match)`. The garage reads the winner, the tally and `match.prize`, stores them, and shows the result over the arena's picture. While the arena runs, the garage stands still.

## Fitting

`sheetOf()` in `save.js` turns a loadout into plain data: the weight, and one row for each slot with all its choices. `menu.js` draws just that. The crane's gun and the rival are rows too.

Every item says what it is good against and what beats it, in short phrases. `matchup.js` knows which kinds of mech a phrase means, and `nature()` says what kind a mech is with the gear it wears. A phrase that fits the rival is lit, and the item gets a mark in the list. A phrase with a new word needs a line in the table there. Without one it is shown and never lit.

`mech.wear(loadout)` draws a whole new body, which takes one to two seconds. So the first body stays, and `Fitted` hides and shows its parts. An item it does not have comes from a small body of its own, drawn from a blueprint of only those parts and moved by the same joints. That holds for any item that `wear()` can fit, so a new model needs nothing here.

`SHOW` in `poses.js` turns the mech so that you see the slot you are choosing for. The towers of a berth stand close, so the camera goes round by one radian at most, and for the back the mech turns too.

## Light

`hangar.js` hands the renderer one key light, which comes through the gap of the launch door, and twelve floodlights. Each berth has a warm one in front and a cold one behind. The two of the empty sixth berth light the gun wall while the camera looks that way. `berth(i, mood)` changes the lamps of a berth: `off`, `idle`, `you` or `foe`.

Small lamps on the berths and the wall do not count as lights. `gear({near})` works them out in the material of the steel that they hang on.

## What it costs

`refine()` in `garage.js` gives a mech its fight body when you are near it or fit it out, and the crowd body otherwise. Both are built while the title shows. `cast()` lets only the launch door throw a shadow, because the key light comes in nowhere else. Once the door opens, the berths and the mech that walks out do too. The title draws 1.75 million triangles in all passes together, the fitting 1.33 million.

On an M1 the title takes 17 ms with the fewest pixels, which is too long for 60 pictures a second, so `steady.rest()` lets it run at an even 30 with every pixel. Everything after it runs at 60.

## Moving parts

All moving parts of the berths are one skinned mesh, a `Rig`. Each copy of a part is a bone that hangs on nothing: `place(i, matrix)` writes where it is in the world. The last row of that matrix holds the levels of its four lamp circuits.

A gun is made once. `wall.js` moves it between the wall and the hoist.

## Check it

```sh
npm run page
node tools/garage-shots.mjs title walk near fit --mech=1    # pictures in checks/garage/
node tools/garage-shots.mjs fit:shoulders fit:back:drones     # choosing for a slot, and right after something new was put on
node tools/garage-shots.mjs gun prize --guns=3              # the wall, with guns that were won
node tools/berth-strip.mjs                                  # a berth letting go, as a strip of pictures
node tools/garage-film.mjs --mech=1                         # a film: walk up to a mech, take it, walk out (needs ffmpeg)
npm run test:garage                                         # choices and saves, then the whole way through in a real page
```
