# Speed

The game has to show 60 pictures a second in a duel on a MacBook Air with an Apple M1, in a window of 1440 x 900 at pixel ratio 2. That machine has no fan, so a fight may use 11 ms of the graphics card and 5 ms of the processor for each picture, out of 16.7.

| File | What it does |
| --- | --- |
| [watch.js](watch.js) | What the page talks to. Picks the level of quality behind the loading screen, sets the picture size, and writes down how each fight ran |
| [quality.js](quality.js) | The values of `pipeline.quality` for low, medium and high, and the `steps` of each: the size of the smoothed picture and the share of its width that solids are drawn at |
| [pacer.js](pacer.js) | Goes down the `steps` of the level while pictures come late, and up again once they are on time. The last step is the floor. The canvas always has the size of the screen |
| [thin.js](thin.js) | Draws a mech with fewer triangles while it is far away: `prepare(view)` where it is built, `reset(cast)`, and `during(camera,rows,draw)` round the picture |
| [carve.js](carve.js) | Makes these thinner bodies from the fight model, which takes .3 s for each mech on an M1 |
| [warm.js](warm.js) | Starts all shaders at once while the mechs are built, then draws everything once behind the loading screen, so that a fight compiles and uploads nothing |
| [log.js](log.js) | How evenly the pictures of a fight came, and what happened before each late one |
| [bench.js](bench.js), [meter.js](meter.js) | The speed test, only with `?verify` |

## See how fast it runs

Press the key left of the 1 (`` ` ``) in a fight. A line at the top shows pictures a second, the time that the page works on each, the size of the screen, how many million pixels the smoothed picture has, the share of its width that solids are drawn at, and the level.

`arena.steady.fights` holds the last fights. If the page is an artifact that declares a database, each fight is also saved there under `speed/`. It is never sent anywhere else.

## A picture that hardly moves

`steady.rest(true)` draws it 30 times a second with the pixels that this leaves time for, and `steady.due(gap)` says when the next one is due. The title of the garage uses it. A machine that can draw every pixel 60 times a second goes on doing so.

## Check a change

```sh
npm run speed                              # counts against the budget, in any browser
npm run speed -- --mechs=longreach,stiletto
npm run test:speed                         # the pacer and the thinner mechs, without a browser
```

`npm run speed` plays a whole duel and fails when a limit is passed: 600,000 triangles or 100 draw calls in the busiest pass, 400 MB on the card, a 10 MB page, or any shader, geometry or texture made during the fight. These counts are right on every machine. Times are only true on a real graphics card.

Don't trust the timer of the graphics card (`EXT_disjoint_timer_query_webgl2`) on an Apple chip. It slows its clock when it has little to do, so the timer says 12 to 16 ms for a picture that needs 9. Draw several pictures and wait for them with `readPixels`, as `speed.cost()` does.

There, open the page with `?verify#arena` and use the console:

| Call | Answer |
| --- | --- |
| `await speed.begin(['kestrel','thunderhead'],7);speed.skip(9)` | Goes to the same moment of the same fight every time, at medium with every pixel |
| `speed.cost(10)` | Milliseconds for one picture of this moment |
| `speed.steps(20)` | The same picture pass by pass. The card waits after each pass, so read these as shares and not as times |
| `await speed.fight()` | The cost of a picture for every second of a fight |
| `await speed.smooth()` | Every picture of a fight, and the moments that would stutter |
| `speed.loading()` | How long each step of loading took |

[tools/speed/boot.js](../../tools/speed/boot.js) runs any pushed commit in a blank page. That way a branch can be timed before it is merged. [tools/speed/mac.js](../../tools/speed/mac.js) holds the timings that were used for this game, and says at its top how to run them.

## Thinner mechs

A fight model has 84,000 to 137,000 triangles, several for each pixel from the raised camera. There are three thinner bodies, whose surface is off by up to 1.5, 3 and 6 cm. They have about 65%, 50% and 33% of the triangles. A mech wears one of them as soon as its error is no wider than a pixel of the solids, so the change can't be seen. On an M1 this saves about 1 ms of a picture.

- Painted signs and lamps keep all their triangles. A piece shorter than twice the error is left out.
- The bodies are only another index on the buffers of the fight model. New corners, where a side needs a normal or a distance to a worn edge (`rim`) of its own, go to the end of the buffers. So `prepare()` has to run before a `Shell` copies them.
- A piece that is dented, cut or gone is drawn from the `Shell`, with every triangle.
- Shadows and the depth pass use the same body as the picture.

## Rules for the other parts

- Take shots, debris, lights and sprites from a pool of fixed size that hangs under the arena's `root` from the start. `warm.js` finds them there, also when they are hidden.
- Never change the number of lights, `material.defines`, `fog`, `transparent` or shadows during a fight. Each compiles shaders again.
- Draw to a canvas that becomes a texture without `willReadFrequently`. With it, a canvas of 1280 x 640 took 21 ms to reach the card of the M1, and without it 0.5 ms.
- Read `pipeline.quality.detail` for anything that can be left out: 0 on low, otherwise 1.
