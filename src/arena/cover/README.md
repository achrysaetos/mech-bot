# Cover that breaks

A piece of cover is a grid of blocks of about two metres, two or three deep. A shot hurts the block that it meets. A broken block leaves a hole that later shots pass. What nothing holds up any more falls and hurts who stands there. A tall piece that loses one side of its foot topples towards that side and stays there as low cover. The floor and the outer wall never break, but they keep their marks for the whole match.

The rules are [cover.js](../../combat/cover.js) in `src/combat/`. `KINDS` there says which kinds break, how big a block is and how much it takes. A solid without a kind, or with any other kind, never breaks. `size` in [grounds.js](../grounds.js) may be anything.

## State

| Name | What |
| --- | --- |
| `battle.solids` | What stands now, for shots, mechs, pilots and the camera. A wall with a gap is several boxes. `height` sinks when the top goes. Read it again each time and keep no box |
| `battle.terrain` | A number that goes up when `battle.solids` changes. Routes are out of date then |
| `battle.cover` | The pieces. `id`, `kind`, `at`, `yaw`, `size`, `grid`, `hp` (one number per block, 0 when it is gone), `max`, `left` (share that stands, 1 to 0), `stamp` (goes up with every change), `lift` (0 below the floor, 1 up) and `fell` (a tower that lies: which block of the standing tower each block was) |
| `battle.falling` | Towers on their way down: `from` and `to` as `[x,z]`, `width`, `left` in seconds, `angle` in radians. Get out of that strip |
| `battle.sinking` | Pieces of the last round on their way into the floor |

`cast()` in [shapes.js](../../combat/shapes.js) knows the holes, so `battle.trace` and `battle.sees` do as well.

`battle.barrier(from,to,radius=.25)` tells a pilot what it takes to shoot through. It is null when the line is free. Otherwise it returns `at` (where the first wall begins), `hp` and `blocks` (what stands in the way, all pieces together) and `piece`. `hp` is Infinity when something on the line never breaks.

## Events

All have `piece`, `kind`, `material`, `at`, `count` (blocks), `size` in metres, `blocks` (their numbers), and `by`, the mech to blame or null.

| Event | When | More |
| --- | --- | --- |
| `crack` | A block has lost half of its health | `dir`, out of the surface |
| `crumble` | Blocks break out | `dir`, and `cause`: `shot`, `ram`, `trample` or `crash` |
| `drop` | Blocks without a hold come down, one event for each group that hangs together | `left`, seconds until they land. For the first `hang` of them they still hang on their steel and sag. `fall`, how many metres they fall |
| `topple` | A tower has lost its foot. After `thud` seconds it slams down on what is left of it, then it leans and goes over | `to`, `height`, `left` |
| `crash` | Blocks or a tower hit the floor | `tower`, and for a tower `from`, its foot, and `to`, its far end, as `[x,z]`. For a tower, `blocks` are those that shattered |

## Rules of thumb

- A block takes 32 to 56, on the scale of `damage`. `breach` on a weapon multiplies what it does to cover, and a shell with a `splash` over 3 m digs half as deep again. `splash` hurts every block in reach, less behind another block.
- What a blow has left when a block breaks goes on into the next block behind it, and tears at the blocks beside it.
- A mech that boosts into cover hurts it by its mass and the square of its speed. Where the wall gives way it goes through with the speed that is left. Remains under 2.4 m are trampled.
- A mech that a wall has stopped and that keeps its thrusters lit leans in and shoves every half second. Thunderhead gets through the thickest wall in about two seconds. A mech that only walks stays where it is.
- `Battle.restage(solids)` keeps the damage of pieces that stay, by `id`. The others sink or rise in six seconds.

## The drawing

Each piece is one mesh. [shape.js](shape.js) cuts it out of a lattice of `hp`, and [forms.js](forms.js) puts the steel of its kind on it. A new shape takes a few milliseconds, so [index.js](index.js) works on it for about one millisecond per picture and fills buffers that are used again. Each buffer holds the piece twice: with everything, and without cut edges, bolts and bars. Shadow maps and pictures from more than 46 m take the plain one, see `twofold` in [material.js](material.js). [rubble.js](rubble.js) throws what breaks off, [scars.js](scars.js) keeps the marks on the floor and on the pieces, and [dents.js](dents.js) those on steel and glass that never break. The dust comes from [effects.js](../effects.js).

- `npm run test:cover` tests the rules.
- `node tools/cover-sim.mjs` prints what breaks in fights between computer pilots.
- `node tools/cover-play.mjs list` names the staged scenes it can film, such as `wall`, `tower` and `charge`. Run `npm run page` first.
