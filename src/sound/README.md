# Sound

Every sound is made in code, as layers: noise, tones and struck metal that `dsp.js` computes, and short recordings of real things from `clips/`. All recordings are in the public domain (CC0) and are packed into the page, so nothing is downloaded and the page stays one file.

```
recipes          bake.js            bank.js           score.js, moments.js      mixer.js
guns, machines   turned into        kept as audio     which sound, when,        where it is, how far,
impacts, place   samples once a     buffers           and how hard              behind which wall, and
support, cockpit match, in a worker                                             how loud everything is
```

| File | What it holds |
| --- | --- |
| `dsp.js` | The tools: noise, tones, struck metal, blasts, filters, loops |
| `clips/` | The recordings, and `credits.json` with where each one is from |
| `parts.js` | What guns, mechs and machines share: clacks, rams, casings, shots, launches, charges |
| `guns/<mech>.js`, `guns.js` | `GUNS[id]={charge,shot,after}`. `guess(spec)` makes a voice for a gun without an entry |
| `machines.js` | `CHARACTERS[id]`: feet, joints, engine and thrusters of each mech. Without an entry the weight decides |
| `impacts.js` | Hits, explosions, breaking cover, parts that tear off, shots in flight |
| `place.js` | The arena's machines, weather, crane, crews and echo |
| `stands.js` | The crowd and the horns |
| `ui.js`, `garage.js` | Menus and the garage |
| `support.js` | Smoke, armour bricks, interceptor, vents, and the change of guns |
| `cockpit.js` | Warnings, and the hull around the pilot. Only heard by the person who plays |
| `moments.js` | One entry for each event of a fight. An event without an entry is silent |
| `score.js` | Everything that goes on for a while: engines, joints, missiles, crowd, warnings |
| `mixer.js` | Distance, walls, echo, left and right, slow motion, voice limit, limiter |
| `bank.js`, `oven.js` | The worker that bakes, and the store |
| `index.js`, `panel.js` | The layer in `src/arena/layers.js`, the first click, the button and the M key |

## Change or add a sound

```js
shield:{db:-3,takes:3,make:rnd=>drive(stack([[ring(1.9,plate(rnd,{low:96,life:1.25})),0,.9],[blast(rnd,{size:1.5}),0,.8]]),1.8)}
```

- `make(rnd,take,seconds)` returns samples at 44.1 kHz. Use `rnd`, never `Math.random()`, so that a sound can be made again.
- `db` is how loud it is in the mix, 24 m away. Every take is brought to the same loudness first, so only this number decides.
- `takes` is how many versions there are. The same one never plays twice in a row.
- `loops:true` goes round without a click. `wide:true` is stereo.
- Names are `<group>.<sound>`: `hit.shield`, `kestrel.step`, `gun.howitzer.shot`, `place.roar`. `bake.js` has the list.

To give an event a sound, add an entry with the name of the event to `moments.js`:

```js
bite({who,at},{when}){this.say('hit.rubble',at,{when,gain:-4})}
```

`when` is the moment within the picture, so that a burst keeps its rhythm at any frame rate. Pass it on. `say` plays at a place in the world, and `tell` in the cockpit of the player.

## Listen and measure

```sh
npm run sound                                   # every sound of a duel, its level and length
npm run sound -- wav gun.howitzer               # checks/sound/gun.howitzer.shot-1.wav ...
npm run page && npm run sound -- fight          # 30 s of a real fight as the page mixes it
npm run sound -- fight --film --seconds=20      # with the picture
npm run sound -- fight --scene=ending           # the finishing blow and the victory, or --scene=entrance
npm run test:sound
```
