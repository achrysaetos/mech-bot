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
| `guns/<mech>.js`, `guns.js` | `GUNS[id]={charge,shot,after,more}`. `more` holds what else a gun does, by name, and so does every other field: a recipe for each `act` that the rules of an item report. A `burn` plays for as long as a gun is held, a `land` where its round ends. `guess(spec)` makes a voice for a gun without an entry |
| `machines.js` | `CHARACTERS[id]`: feet, joints, engine and thrusters of each mech. Without an entry the weight decides |
| `impacts.js` | Hits, explosions, breaking cover, parts that tear off, shots in flight |
| `wounds.js` | Broken machinery: shots that go in, plates that tear off, pieces that fail, jammed guns, joints that grind |
| `place.js` | The arena's machines, weather, crane, crews and echo |
| `stands.js` | The crowd and the horns |
| `ui.js`, `garage.js` | Menus and the garage |
| `support.js` | Armour bricks, vents, and the change of guns |
| `guns/gear.js` | What hangs at the hip: smoke, charges and the anti-missile gun |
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

## Damage

Nothing here has a chance of its own. Every sound follows from what the rules in `src/combat/wear.js` say about the machinery of that mech, so it is gone when the crew has mended it.

- A hit on armour plate rings (`hit.*`). A hit on a side whose plate has gone is dull and crunches (`hurt.nick`, `gut`, `maul`). What the person's own shots do sounds louder than its distance, see `dealt` in `moments.js`, because he listens for the difference.
- `breach` is heard twice: where the plate tears off, and where it lands. `fail` is silent while a piece is only worn. Its wear is heard in what the piece does.
- `step` puts the weight of the mech on a leg. The worst joint of that leg speaks, as `strain` in `score.js` says, and the mech puts a bad leg down softly and drops onto the good one.
- A worn drive grates for as long as its turret or arm turns, and groans when it comes loose. Bad thrusters and a bad reactor run in gulps, see `gulp`.
- A jammed gun is struck when the `jam` motion in the mech's `handling.js` strikes it: the times of its keys with `ease:'hit'`. Move the keys and the sound follows.
- The alarms in the cockpit share one loudspeaker. Call `warn(name)`, never `tell('pit.<alarm>')`. A more urgent alarm cuts in, and any other is left out while one speaks. The order and the lengths are in `ALARMS`.

Do not bend the pitch of a creak or a scrape: it turns into a spring from a cartoon. Play the recording slower instead.

## Listen and measure

```sh
npm run sound                                   # every sound of a duel, its level and length
npm run sound -- wav gun.howitzer               # checks/sound/gun.howitzer.shot-1.wav ...
npm run page && npm run sound -- fight          # 30 s of a real fight as the page mixes it
npm run sound -- fight --film --seconds=20      # with the picture
npm run sound -- fight --scene=ending           # the finishing blow and the victory, or --scene=entrance
npm run sound -- fight --player --watch=0 --from=5 --stage=file.mjs
npm run test:sound
```

A stage hurts a mech at a set moment, so that the same fight can be heard before and after a change. `--from=5` skips the countdown, in which nothing can be hit. `--solo='^hurt'` leaves out every sound whose name does not match.

```js
// file.mjs: called before each picture
export default function(t,match){const f=match.battle.fighters[0];if(t>4&&f.works['knee.L'].wear<.6)f.wound({'knee.L':.6})}
```
