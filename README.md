<h1 align="center">Mech Bot</h1>

<p align="center">You steer one of five giant walking mechs and fight a rival that the computer steers.<br>The game is a single HTML file that runs in your browser.</p>

<p align="center"><img src="render/game/storm.webp" width="100%" alt="Broadside 12 and Stiletto 05 trade rockets and tracer fire in the rain of the second round"></p>

<p align="center"><b><a href="render/game/film.mp4?raw=true">Download the film with sound</a></b> (38 seconds, 9 MB)</p>

The mechs stand twelve to thirteen and a half metres tall and weigh 28 to 60 tonnes. They fight with guns, beams, rockets and missiles. You aim at the part of the rival that you want to break, and you keep your own machine cool enough to shoot.

Code in Three.js builds the mechs and the arena while the page loads, so the game has no model files. Most surfaces and part of the sound come from public domain [scans](src/render/scans/LICENSES.md) and [recordings](src/sound/clips/README.md).

**On this page:** [Play](#play) · [A duel from start to end](#a-duel-from-start-to-end) · [What decides a fight](#what-decides-a-fight) · [The five mechs](#the-five-mechs) · [Three rounds, three skies](#three-rounds-three-skies) · [Controls](#controls) · [Look closer](#look-closer) · [Work on it](#work-on-it)

## Play

The quickest way is to download one file. Open [docs/index.html](docs/index.html) on GitHub, press **Download raw file**, and open the file in a browser with WebGL 2. It works offline.

To build the page from the newest code, you need Git and Node.js 22 or newer.

```sh
git clone https://github.com/achrysaetos/mech-bot
cd mech-bot
npm ci
npm run page
```

This writes `index.html`. Open that file in your browser.

![The title screen: the letters THE CRUCIBLE over the dark hangar, with mechs on both sides](render/game/title.jpg)

The page opens on this title screen. The Crucible is the name of the arena.

## A duel from start to end

A duel has up to three rounds, with a break of twenty seconds after the first and the second. You win when you destroy the core in the rival's body, and that can happen in any round. There are no points.

### 1. Choose in the garage

<img src="render/game/garage.webp" width="100%" alt="A walk through the garage: Thunderhead 60 wakes in its berth, its clamps open and it walks out">

All five mechs stand in the hangar. Walk up to the one that you want and take it. It wakes, looks at you, and its clamps open. Then you choose three things:

- one strong gun, which a crane sets down in the arena during the fight
- two support systems, such as smoke
- your rival

<table>
<tr>
<td width="50%"><img src="render/game/fitting.jpg" alt="The fitting screen of Longreach 44: its weight, speed and armour, four crane guns, three support systems and five rivals"></td>
<td width="50%"><img src="render/game/wall.jpg" alt="The gun wall at the end of the hangar, with three crane guns below and three guns won from rivals above"></td>
</tr>
<tr>
<td>The fitting. Here Longreach 44 asks for a breach cannon and goes out against Brandt.</td>
<td>The gun wall. The guns that you win from rivals hang here, and your other mechs can ask the crane for them.</td>
</tr>
</table>

### 2. Walk in

<img src="render/game/entrance.webp" width="100%" alt="Thunderhead 60 walks out of its gate, stops in front of the scoreboard and raises its autocannon">

Each mech has its own entrance, and its own way to finish a fight.

### 3. Fight

<img src="render/game/play.webp" width="100%" alt="The player's view: Kestrel 07 fights Thunderhead 60, first seen from above, then from behind its shoulders. The keys Q, E, F and V appear as they are used">

This is what you see. Q and E turn the view, F fires the missiles, and V switches to a lower camera. The crosshair rests on one part of the rival, and the display names that part. The arcs around the crosshair show your heat and how far your guns have reloaded. The two figures at the edges show which parts of both mechs are damaged. What the rival says on the radio tells you its plan.

### 4. Fetch a stronger gun

<img src="render/game/swap.webp" width="100%" alt="A crane sets down a rack, Kestrel 07 takes the siege tube into its right arm and fires it">

In each of the first two rounds, cranes set down two racks: one with the gun that you asked for, and one with the gun that your rival asked for. In the third round a single siege tube comes down. Any mech can take any of them, so you can take your rival's.

The swap takes two and a half seconds. For the first one and a half your feet stay planted, and the open arm takes double damage.

| Crane gun | Shots | Good for | The catch |
| --- | --- | --- | --- |
| Breach cannon | 6 | Deadly inside 25 metres | Its kick throws you back |
| Cutting beam | 5 | Cuts off an arm that stays in the beam | Runs very hot |
| Siege tube | 1 | Flattens cover and whoever hides behind it | Fires 1.2 seconds after you pull the trigger |

### 5. Use your support systems

Your mech carries two of these three. What you use up is gone until your crew refills it in a break.

<table>
<tr>
<td width="33%"><img src="render/game/smoke.jpg" alt="Kestrel 07 inside a cloud of smoke. The mech is hot, so its outline shows through"></td>
<td width="33%"><img src="render/game/brick.jpg" alt="A brick on the front of Thunderhead 60 blows outward"></td>
<td width="33%"><img src="render/game/interceptor.jpg" alt="The interceptor on the shoulder of Thunderhead 60 shoots down a rocket"></td>
</tr>
<tr>
<td><b>Smoke canisters.</b> Three clouds that hide you for nine seconds each. The rival still sees you when your mech is hot or has just fired.</td>
<td><b>Reactive bricks.</b> Four bricks. Each one blows outward and stops one big shot or one volley of rockets.</td>
<td><b>Interceptor.</b> Eight rounds that shoot down rockets, missiles and explosive shells. Bullets and beams get through.</td>
</tr>
</table>

### 6. Break things

<table>
<tr>
<td width="50%"><img src="render/game/cover.webp" alt="Thunderhead 60 runs through a concrete wall"></td>
<td width="50%"><img src="render/game/fall.webp" alt="A shell throws Longreach 44 on its back, and it gets up again on its rifle"></td>
</tr>
<tr>
<td>Concrete breaks, and a heavy mech on its thrusters runs straight through it. Steel holds.</td>
<td>Arms, legs, guns and support boxes break one by one. A big hit throws a mech off its feet.</td>
</tr>
</table>

### 7. Give your crew one job

<img src="render/game/crew.webp" width="100%" alt="The crew hangs a new arm, still in green primer, onto Kestrel 07, while the storm of the second round comes in">

Damage carries over from round to round. In a break your crew has time for one job. It can repair a part that is broken or badly damaged, refill the support systems, or change one of them. Nobody can repair the core. The rival's crew does one job too, and you can see which.

![The screen of the break: Broadside 12 has lost its right arm, and the crew chief recommends to patch it](render/game/choice.jpg)

### 8. Finish it, and take the gun

<img src="render/game/finish.webp" width="100%" alt="Kestrel 07 fires its long rifle through the kneeling Thunderhead 60">

The winner of a duel takes the loser's right-arm gun, unless it was shot to pieces. From then on it hangs on your wall, and your browser remembers it.

<table>
<tr>
<td width="50%"><img src="render/game/trophy.webp" alt="Kestrel 07 takes the autocannon of Thunderhead 60 and raises it"></td>
<td width="50%"><img src="render/game/result.jpg" alt="The result screen: Brandt is down, with the damage and the hits of both sides, and the autocannon that you keep"></td>
</tr>
<tr>
<td>The winner drops its own gun and takes the loser's.</td>
<td>The result compares your damage and your hits with your rival's.</td>
</tr>
</table>

## What decides a fight

- **Heat.** Guns, thrusters and jumps heat your mech on a scale from 0 to 100. At 100 it overheats and can't shoot, boost or jump until it is down to 40. You can open the vents to cool it fast, but it can't shoot while they are open. In both cases it takes one and a half times the damage.
- **Aim.** The circle around the crosshair is small while you walk or stand. It opens when you boost, jump, get hit or fire a gun that kicks. If you only shoot at the middle, you seldom take off an arm.
- **Weight.** Most guns kick the mech that fires them, and a heavy mech can take a harder kick than a light one. If the kick is too strong, the mech slides back and stumbles. A stance, such as kneeling or digging in, lets it take more.
- **Parts.** A mech that has no working weapon for ten seconds loses the fight.
- **The rival's plan.** Computer pilots fight with a plan, say it on the radio, and keep to it for a few seconds. [The arena guide](src/arena/README.md#what-they-do-and-what-beats-it) lists every plan and what beats it.

## The five mechs

The speeds are top speeds on thrusters. On foot the mechs walk at 14 to 22 km/h. The last line of each mech tells you what to expect from the rival who steers it.

<table>
<tr>
<td width="50%"><img src="render/game/kestrel.webp" alt="Kestrel 07 walks through the rain, boosts and comes to a stop next to the reactor"></td>
<td><b>Kestrel 07</b>, the all-rounder<br>40 t · 63 km/h<br><br>A long rifle, twin shoulder guns, a rack that fires six missiles at a time, and a shield. Its stance slides the shield across its body, so it can trade shots face to face.<br><br><i>Ibarra steps out from a corner, lets the rifle do the work, and is gone again.</i></td>
</tr>
<tr>
<td><img src="render/game/thunderhead.webp" alt="Thunderhead 60 walks through the rain, with its two howitzers raised"></td>
<td><b>Thunderhead 60</b>, the artillery<br>60 t · 45 km/h<br><br>Two howitzers, a mortar box, an autocannon and a machine gun in the hull. Its stance drives spades into the floor. Without them, both howitzers together throw it back.<br><br><i>Brandt digs in far away and shells whatever you hide behind.</i></td>
</tr>
<tr>
<td><img src="render/game/longreach.webp" alt="Longreach 44 walks, goes down on one knee and fires its rail rifle"></td>
<td><b>Longreach 44</b>, the sniper<br>34 t · 76 km/h<br><br>A rail rifle that is longer than the mech is tall, and light guns on the left wrist. On one knee it can overcharge the rifle for a shot that does more than twice the damage.<br><br><i>Sable waits on one knee for you to stand still, then fires one shot.</i></td>
</tr>
<tr>
<td><img src="render/game/broadside.webp" alt="Broadside 12 walks out of the low sun and stops with both rotary cannons ready"></td>
<td><b>Broadside 12</b>, the heavy gunner<br>54 t · 50 km/h<br><br>A rotary cannon on each arm, and eighteen rocket tubes that it can empty in one ripple. It leans into its cannons to fire them faster. They reach only 46 metres, so stay further away than that.<br><br><i>Kessel fires rockets from behind cover until your guns are empty, then brings the cannons.</i></td>
</tr>
<tr>
<td><img src="render/game/stiletto.webp" alt="Stiletto 05 walks, then slides through a turn on its blades"></td>
<td><b>Stiletto 05</b>, the skater<br>28 t · 86 km/h<br><br>Two submachine guns, and micro missiles that it can fire as a swarm of sixteen. It slides on its thrusters and steers with its blades. It is too light for reactive bricks.<br><br><i>Wren runs circles until your big gun is empty, then goes for your back.</i></td>
</tr>
</table>

## Three rounds, three skies

The first two rounds of a duel last a minute each, unless a mech falls earlier. The third has no clock. If both mechs still stand after a minute and a half, a ring of fire starts to close in. Between the rounds some of the cover sinks into the floor, and other cover rises.

<table>
<tr>
<td width="33%"><img src="render/game/round1.jpg" alt="The arena in the first round, in low sunlight, with the harbour behind the wall"></td>
<td width="33%"><img src="render/game/round2.jpg" alt="Thunderhead 60 boosts through the rain of the second round, under floodlights"></td>
<td width="33%"><img src="render/game/round3.jpg" alt="The arena in the third round, at night, with the floor glowing where the reactor stood"></td>
</tr>
<tr>
<td><b>Round one.</b> Low sun over the harbour.</td>
<td><b>Round two.</b> A storm, and floodlights.</td>
<td><b>Round three.</b> Night. The reactor has sunk away, and the floor glows where it stood.</td>
</tr>
</table>

<img src="render/game/fire.webp" width="100%" alt="Longreach 44 and Stiletto 05 fight at night in front of the ring of fire">

## Controls

| Key | Action |
| --- | --- |
| Mouse | Aim at the part that you want to break |
| Left button, right button, F | Fire the three weapon groups. Each of them also fires the finishing blow |
| W A S D | Move |
| Q E | Turn the view |
| V | Switch between the raised and the low camera |
| Shift | Boost |
| Space | Jump |
| C | Hold the stance of Kestrel, Thunderhead or Longreach. Broadside and Stiletto take theirs by themselves |
| R | Hold to open the vents and lose heat |
| G | Take a gun from a rack |
| 1 | Throw a smoke canister |
| 2 | Switch the interceptor off or on. It starts switched on. Reactive bricks need no key |
| Tab | Aim at the next enemy |
| Wheel | Move the raised camera closer or further away, or zoom in with the low one |
| N | Set up another fight: a duel, two teams or a brawl of everyone |
| P, M, H | Pause, mute, hide the display |
| Escape | Free the mouse and pause |

On a touch screen you walk with a stick, drag the picture to turn the view, and tap the part that you want to hit. Buttons do the rest.

![The game on a phone, with a stick for walking on the left and round buttons on the right](render/game/phone.jpg)

## Look closer

![The upper body of Kestrel 07 three times: painted, in plain clay, and with its surface directions as colours](render/game/inspector.jpg)

The page opens in the garage. Three other addresses open something else:

| Address | What it opens |
| --- | --- |
| `index.html#arena` | A brawl of all five mechs with computer pilots, which you watch. Press N to set up a fight of your own |
| `index.html?mech=stiletto#gallery` | The inspector: one mech from every side, as paint, clay, wireframe, normals or ambient occlusion |
| `index.html#pilot` | The test hall, where you walk Kestrel around without an enemy |

The repository also holds two exported 3D models, which the game does not load. [Kestrel-07.glb](Kestrel-07.glb) is Kestrel at rest, with its materials and named assemblies. [Kestrel-07-Motion.glb](Kestrel-07-Motion.glb) is an earlier Kestrel that walks, boosts, turns and jumps for eight seconds.

## Work on it

Read [src/PARTS.md](src/PARTS.md) first. It explains how the parts fit together. The rules decide what happens in a fight. They run 120 times a second and need no browser. The code for the picture and the sound shows what the rules have decided and never changes it. The same seed and the same input always give the same fight.

| Path | Purpose |
| --- | --- |
| [src/combat](src/combat/) | The rules: weapons, damage, heat, collisions, support systems, events |
| [src/arena](src/arena/) | Match rules, rival pilots, the place, effects, camera, controls and display |
| [src/mechs](src/mechs/) | One folder per mech, and how to build another. [kestrel](src/mechs/kestrel/) is the reference |
| [src/mech](src/mech/) | What all mechs share: the skeleton, walking, stances, falling, geometry and materials |
| [src/arsenal](src/arsenal/) | The guns that the crane brings, the rack, and how an arm takes a gun |
| [src/flight](src/flight/) | How shells, rockets, missiles and beams look in the air |
| [src/damage](src/damage/) | Dents, holes, torn plates and lost arms |
| [src/scenes](src/scenes/) | Entrances, crew breaks, finishing blows and taking the gun |
| [src/garage](src/garage/) | Title, garage, fitting, result, and what the browser remembers |
| [src/ui](src/ui/) | The typeface and the colours of all text on the screen |
| [src/render](src/render/) | Lighting, shadows, haze, anti-aliasing and scanned surfaces |
| [src/sound](src/sound/) | Every sound, which code mixes from tones, noise and short recordings |
| [src/speed](src/speed/) | What a frame may cost, and how to measure it |
| [tools](tools/) | The build, the tests, and the tools that take pictures and films |
| [geometry-quality-kit](geometry-quality-kit/) | Functions that build meshes and check them for faults |

### Build and test

Build the page as described under [Play](#play). To see a change, run `npm run page` again and reload `index.html`. The tests also need a browser, and the sound test needs FFmpeg on the system path.

```sh
npx playwright install chromium
npm run test:battle
```

The whole `npm test` takes about half an hour, so start with the tests for the part that you changed.

| Command | What it does |
| --- | --- |
| `npm run page` | Build `index.html`, which Git ignores |
| `npm test` | Run every test, most of the time on whole fights |
| `npm run test:battle` | Check the combat rules |
| `npm run test:arena` | Check the match rules, the computer pilots and the arena page |
| `npm run test:garage` | Check the garage: choices, saves, and the way to the arena and back |
| `npm run check -- <id>` | Run everything one mech must pass: meshes, movement, hit volumes, weapons and triangle budgets |
| `npm run check:mesh` | Check the topology, assembly contacts and overlapping faces of Kestrel. `npm run check` does the same for any mech |
| `npm run arena -- duel 2` | Run every pairing twice without a browser, and print win rates, fight lengths and damage per weapon. `brawl 12` runs twelve fights of everyone |
| `npm run speed` | Play a duel and count triangles, draw calls and memory on the graphics card. It fails when a limit in [src/speed](src/speed/README.md) is passed |
| `npm run crowd -- 6` | Draw six mechs moving at once and time a frame |
| `npm run render -- main:final upper:final back:clay` | Save inspection views under `checks/`. Add `--mech=<id>` for another mech |
| `npm run motion` | Export the animated GLB and compare its playback with the simulation |
| `npm run film` | Film Kestrel's twelve-second lap of the test hall as GIF and MP4. It needs FFmpeg |
| `node tools/readme.mjs swap` | Film a clip for this page from the real game. `list` prints the ones that it can film. `node tools/readme/cut.mjs swap` then makes the file in [render/game](render/game/). Both need FFmpeg |

Use only `npm run page` in your branch. `node tools/build.mjs` also writes `docs/index.html` and `Kestrel-07.glb`. `docs/index.html` is ten megabytes, so it is built once per release, as the last commit before the merge into `main`.

## Where it comes from

This is a fork of [Riyoway/astra-6.3-threejs-modeling-test](https://github.com/Riyoway/astra-6.3-threejs-modeling-test), a modelling test that built Kestrel 07 and its hall. The body of Kestrel became the kit that all five mechs are built from.
