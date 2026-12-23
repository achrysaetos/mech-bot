# Mech Bot

Five walking mechs, twelve to thirteen and a half metres tall, fight each other in a closed arena with guns, beams, rockets and missiles. The game runs in the browser from a single HTML file. Everything you see is built by code in Three.js when the page opens.

![A fight in the first round: Kestrel 07 has fetched the breach cannon and closes in on Thunderhead 60](render/arena.jpg)

## Play

```sh
npm ci
npm run page
```

Then open `index.html` in a browser with WebGL 2. The page works offline. [docs/index.html](docs/index.html) is the same page as of the last release, so you can also download that file and open it.

You walk through the garage, pick a mech, one gun that a crane may bring you, two support systems and a rival. A duel has up to three rounds, and damage carries over. Between rounds your crew has time for one job. The winner keeps the loser's right-arm gun.

| Key | Action |
| --- | --- |
| Mouse | Aim at the part you want to break |
| Left and right button, F | Fire the three weapon groups. F also fires the finishing blow |
| W A S D | Move |
| Q E | Turn the view |
| V | Raised or low camera |
| Shift, Space | Boost, jump |
| C | Hold the mech's own stance, such as bracing or kneeling |
| R | Hold to open the vents and lose heat |
| G | Take a gun from a rack |
| 1, 2 | Support systems |
| Tab | Next enemy |
| Wheel | Closer, further |
| P, M, H | Pause, sound, hide the display |
| N | Set up another fight: a duel, two teams or a brawl of everyone |

On a touch screen the same controls are buttons.

### What decides a fight

- **Heat.** Guns, thrusters and jumps share one budget. At 100 the mech overheats and stands helpless until it has cooled. Open vents cool it fast, but it cannot shoot meanwhile and takes half as much damage again.
- **Parts.** Arms, legs, guns and support boxes break one by one. A mech that has lost every weapon is out after ten seconds.
- **Cover.** Concrete breaks, steel does not.
- **The crane.** It sets down a rack with a stronger gun for whoever gets there first. The swap takes two and a half seconds, and the open arm takes double damage.
- **The rivals.** Each one fights with a plan and says it on the radio. [The arena guide](src/arena/README.md) lists what beats every plan.

![Between two rounds: the crew of Longreach 44 works on its arms while the player chooses the one job](render/crew.jpg)

## The mechs

| Mech | How it fights |
| --- | --- |
| Kestrel 07 | All-rounder with a long rifle, twin shoulder guns, a missile rack and a shield |
| Thunderhead 60 | Low, wide artillery with two howitzers, a mortar box and an autocannon |
| Longreach 44 | Tall sniper with a thirteen metre rail rifle that it fires from one knee |
| Broadside 12 | Heavy gunner with a rotary cannon on each arm and two rocket pods |
| Stiletto 05 | Light and quick, with two submachine guns and micro missiles |

[![The garage: Longreach 44 in its berth, with the choice of guns, support systems and rivals](render/garage.jpg)](src/garage/README.md)

## The older pages

`index.html#arena` opens a fight at once. `index.html#gallery` is the inspector: it shows a mech from every side as paint, clay, wireframe, normals or ambient occlusion, and `?mech=<id>#gallery` picks the mech. `index.html#pilot` is the test hall, where Kestrel can be walked around without an enemy.

[Kestrel-07.glb](Kestrel-07.glb) holds Kestrel's original pose with its materials and named assemblies, and [Kestrel-07-Motion.glb](Kestrel-07-Motion.glb) an eight-second walk.

## Work on it

Read [src/PARTS.md](src/PARTS.md) first. It explains how the parts fit together: the rules run 120 times a second without a browser, and the picture and the sound only read them. The same seed and the same input always give the same fight.

| Path | Purpose |
| --- | --- |
| [src/combat](src/combat/) | The rules: weapons, damage, heat, collisions, support systems, events |
| [src/arena](src/arena/) | Match rules, rival pilots, the place, effects, camera, controls and display |
| [src/mechs](src/mechs/) | One folder per mech, and how to build another. [kestrel](src/mechs/kestrel/) is the reference |
| [src/mech](src/mech/) | What all mechs share: the skeleton, walking, stances, falling, geometry and materials |
| [src/arsenal](src/arsenal/) | The guns that the crane brings, the rack, and how an arm takes a gun |
| [src/damage](src/damage/) | Dents, holes, torn plates and lost arms |
| [src/scenes](src/scenes/) | Entrances, finishing blows and the trophy |
| [src/garage](src/garage/) | Title, garage, fitting, result, and what the browser remembers |
| [src/render](src/render/) | Lighting, shadows, haze, anti-aliasing and scanned surfaces |
| [src/sound](src/sound/) | Sound and music, made by code |
| [src/speed](src/speed/) | What a frame may cost, and how to measure it |
| [tools](tools/) | The build, the tests, and the tools that take pictures and films |
| [geometry-quality-kit](geometry-quality-kit/) | Modeling and audit utilities from the Three.js procedural geometry skill |

## Build and test

The project uses Node.js 22, npm and Three.js. A local build reproduces the standalone page at `index.html` and the GitHub Pages entry at `docs/index.html`.

```sh
npm ci
npm run build
npx playwright install chromium
npm test
```

| Command | Output |
| --- | --- |
| `node tools/build.mjs --view` | Rebuild both HTML files and leave the static GLB as it is |
| `npm run page` | Rebuild only `index.html`, which Git ignores |
| `npm run check -- <id>` | Run everything one mech must pass: meshes, movement, hit volumes, weapons and triangle budgets |
| `npm test` | Run every test. It takes about half an hour, most of it for whole fights |
| `npm run test:battle` | Check the combat rules |
| `npm run test:arena` | Check the match rules, the computer pilots and the arena page |
| `npm run test:garage` | Check the garage: choices, saves, and the way to the arena and back |
| `npm run arena -- duel 2` | Run every pairing twice without a browser, and print win rates, fight lengths and damage per weapon. `brawl 12` runs twelve fights of everyone |
| `npm run crowd -- 6` | Draw six mechs moving at once and time a frame |
| `npm run check:mesh` | Check topology, assembly contacts and overlapping faces before and after batching |
| `npm run motion` | Export the animated GLB and compare playback with the simulation |
| `npm run render -- main:final upper:final back:clay` | Save deterministic inspection views under `checks/`. Add `--mech=<id>` for another mech |
| `npm run film` | Film Kestrel's eight-second walk as GIF and MP4 using FFmpeg on the system path |
| `npm run speed` | Time a frame, part by part. It fails when a limit in [src/speed](src/speed/README.md) is passed |

`docs/index.html` is ten megabytes, so it is built once per release with `node tools/build.mjs`, as the last commit before the merge into `main`. Branches leave it alone.

## Where it comes from

This is a fork of [Riyoway/astra-6.3-threejs-modeling-test](https://github.com/Riyoway/astra-6.3-threejs-modeling-test), a modeling test that built Kestrel 07 and its hall. Kestrel's body became the kit that all five mechs are built from.
