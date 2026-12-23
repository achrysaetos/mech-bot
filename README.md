# Astra 6.3 modeling test — Kestrel 07

[**Pilot Kestrel 07**](https://riyoway.github.io/astra-6.3-threejs-modeling-test/) · [Inspect the model](https://riyoway.github.io/astra-6.3-threejs-modeling-test/#gallery) · [Watch the eight-second demo](render/Kestrel-07-preview.gif)

This Astra 6.3 test explores whether a procedurally modeled mech can hold up both in close inspection and in motion. Kestrel 07 is an original design built in Three.js. The shell seams, vents, joint housings, hydraulic lines, fingers and markings are modeled in 3D.

[![Kestrel 07 in the test hall with movement, jump and boost controls](render/pilot.png)](https://riyoway.github.io/astra-6.3-threejs-modeling-test/)

## Pilot the mech

Press **C** to move the camera behind the mech, then hold **W** to walk. Hold **Shift** to boost and tap **Space** to jump. You can also press the on-screen controls together on a touch display.

| Control | Action |
| --- | --- |
| W / S, or ↑ / ↓ | Move forward or backward |
| A / D | Strafe left or right relative to the mech |
| Q / E, or ← / → | Turn left or right |
| Shift | Boost in the current direction, or forward from rest |
| Space | Jump |
| C | Switch between orbit and chase cameras |
| Drag, scroll or pinch | Orbit or zoom |
| P or Esc | Pause or resume |
| R | Return to the starting position |
| G | Switch between pilot mode and the inspector |
| H | Hide or show the interface |
| ? | Open the controls guide |

Select **Demo** to run the scripted lap. Use a movement key to take over mid-lap. The outer boundary keeps the mech inside the test hall.

## Fight in the arena

Select **Arena** to watch every mech fight in a closed arena. They fight with guns, beams, rockets and missiles, and damaged arms and weapons break off. Click a name in the list to follow that mech.

Press **N** to set up another fight: a brawl, two teams or a duel, with rookie, veteran or ace pilots. Choose **Take the controls** to fight yourself.

| Control | Action |
| --- | --- |
| W / A / S / D | Move. The mech keeps facing its target |
| J / K / L, or the mouse buttons | Fire the first, second and third weapon group |
| Shift, Space | Boost, jump |
| Tab | Aim at the next enemy |
| Q / E | Turn by hand |
| P, N, H | Pause, set up a new fight, hide the interface |

The last side standing wins. If the clock runs out, a burning ring closes on whoever is left. A mech that has lost every weapon is out after ten seconds.

## Inspect the geometry

[![Kestrel 07 in the inspection studio with six camera presets](render/inspector.png)](https://riyoway.github.io/astra-6.3-threejs-modeling-test/#gallery)

Select **Inspect** or press **G** to switch to the studio. Keys **1–6** frame the full model, front, rear, torso, head and legs. Right-drag to pan. Switch between painted surfaces, clay, wireframe, normals and ambient occlusion. The camera button saves the current view as a PNG without the controls.

| Model property | Value |
| --- | ---: |
| Modeled parts before batching | 3,195 |
| Rigid assemblies | 25 |
| Render meshes | 262 |
| Triangles | 382,484 |
| Materials | 16 |
| Height including the dorsal modules | 13.49 m |

The working frame uses meters, +Y up and +Z forward. The model is assembled from closed parts with overlapping joints. It is designed for real-time viewing and animation.

- [Static GLB](Kestrel-07.glb) contains the original pose, materials and named assemblies.
- [Animated GLB](Kestrel-07-Motion.glb) contains one eight-second clip with root motion. Its 52 transform tracks animate the chassis and the rigid assemblies. The browser supplies the arena, plasma effects, surface wear, lighting and controls.
- [Standalone HTML](docs/index.html) includes Three.js and builds the model when it opens. Download the raw file and open it in a WebGL 2 browser to run offline.

## Build more mechs

Kestrel's body is a kit. A new mech starts from its skeleton, walk and inner mechanics, and brings its own proportions, armour, head, weapons, back unit and colours. Each one is a folder in `src/mechs/`, and the page, the checks and the battle find it there.

- [Building a mech](src/mechs/README.md) covers what can change, how to draw armour, and the quality bar.
- [The combat interface](src/combat/README.md) covers weapons, health, and how to run a fight without a browser.
- [The arena](src/arena/README.md) covers match rules, computer pilots and balancing.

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
| `npm run test:battle` | Check the combat rules |
| `npm run test:arena` | Check the match rules, the computer pilots and the arena page |
| `npm run test:garage` | Check the garage: choices, saves, and the way to the arena and back |
| `npm run arena -- duel 2` | Run every pairing twice without a browser, and print win rates, fight lengths and damage per weapon. `brawl 12` runs twelve fights of everyone |
| `npm run crowd -- 6` | Draw six mechs moving at once and time a frame |
| `npm run check:mesh` | Check topology, assembly contacts and overlapping faces before and after batching |
| `npm run motion` | Export the animated GLB and compare playback with the simulation |
| `npm run render -- main:final upper:final back:clay` | Save deterministic inspection views under `checks/`. Add `--mech=<id>` for another mech |
| `npm run film` | Render the demo to GIF and MP4 using FFmpeg on the system path |

### What the test measures

- **Form.** The geometry checks run before batching by assembly and material. The inspector exposes the same geometry under different shading modes.
- **Motion.** The simulation runs at 120 Hz. A two-link inverse kinematics solver keeps the planted foot in world space while the chassis moves. The gait tests measure ground clearance, foot drift and joint error.
- **Interaction.** Browser tests exercise keyboard controls, touch input, camera movement and layout at desktop and phone widths.

### Source map

| Path | Purpose |
| --- | --- |
| [src/mechs](src/mechs/) | One folder per mech. [kestrel](src/mechs/kestrel/) is the reference |
| [src/mech/biped.js](src/mech/biped.js) and [src/mech/blueprint.js](src/mech/blueprint.js) | The kit that fits Kestrel's body to a mech, and the format that checks the result |
| [src/mech/forge.js](src/mech/forge.js) and [src/mech/build.js](src/mech/build.js) | Geometry construction, materials and assembly batching, at full detail and for fights |
| [src/mech/drive.js](src/mech/drive.js) and [src/mech/legs.js](src/mech/legs.js) | Steering, jumps, boost, posture and aiming, and foot placement with hip and knee motion |
| [src/mech/view.js](src/mech/view.js) and [src/mech/wake.js](src/mech/wake.js) | One mech on screen, with its shadows and thruster flames |
| [src/combat](src/combat/) | Weapons, damage, collisions and events, without a browser |
| [src/arena](src/arena/) | The arena mode: match rules, computer pilots, scenery, effects, camera, controls and display |
| [src/viewer.js](src/viewer.js) and [src/lab.js](src/lab.js) | The inspector, the switch between stages, and the hooks for test pictures |
| [src/pilot.js](src/pilot.js) | Movement controls, camera tracking and demo playback |
| [src/deck.js](src/deck.js) | Hangar and floor markings |
| [src/hud.css](src/hud.css) and [src/page.html](src/page.html) | English interface and responsive controls |
| [src/studio.js](src/studio.js) and [src/surface.js](src/surface.js) | Lighting, procedural paint, ambient occlusion and bloom |
| [geometry-quality-kit](geometry-quality-kit/) | Portable modeling and audit utilities from the Three.js procedural geometry skill, with an adjustable spatial query cell size |

GitHub Pages serves `/docs` on `main`. After editing Kestrel or the interface, rebuild the page and commit the updated output with the source changes. Branches that only add a mech leave `docs/` alone, and the page is rebuilt once after merging.
