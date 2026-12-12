# Astra 6.3 modeling test — Kestrel 07

[**Pilot Kestrel 07**](https://riyoway.github.io/astra-6.3-threejs-modeling-test/) · [Inspect the model](https://riyoway.github.io/astra-6.3-threejs-modeling-test/#gallery) · [Watch the eight-second demo](render/Kestrel-07-preview.gif)

This Astra 6.3 test explores whether a procedurally modeled mech can hold up both in close inspection and in motion. Kestrel 07 is an original design built in Three.js. The shell seams, vents, joint housings, hydraulic lines, fingers and markings are modeled in 3D.

[![Kestrel 07 in the test hall with two training drones, movement keys, a hit counter and a pulse control](render/pilot.png)](https://riyoway.github.io/astra-6.3-threejs-modeling-test/)

## Try the range

Press **C** to move the camera behind the mech, then hold **W** to walk. Hold **Shift** to boost and tap **Space** to jump. You can also press the on-screen controls together on a touch display.

Click or tap a hovering drone to attack it. **F** and the **Pulse** button select the drone inside the white brackets. Hold either to repeat. The ring around Pulse shows when the next attack is ready. Each hit adds one point and the drone returns after 2.5 seconds.

| Control | Action |
| --- | --- |
| W / S, or ↑ / ↓ | Move forward or backward |
| A / D | Strafe left or right relative to the mech |
| Q / E, or ← / → | Turn left or right |
| Shift | Boost in the current direction, or forward from rest |
| Space | Jump |
| F or Pulse | Attack the marked drone |
| C | Switch between orbit and chase cameras |
| Drag, scroll or pinch | Orbit or zoom |
| P or Esc | Pause or resume |
| R | Return to the starting position and clear the score |
| G | Switch between the range and the inspector |
| H | Hide or show the interface |
| ? | Open the controls guide |

Select **Demo** to run the scripted lap. Use a movement key to take over mid-lap. The outer boundary keeps the mech inside the test hall.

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
- [Standalone HTML](docs/index.html) includes Three.js and the compressed model. Download the raw file and open it in a WebGL 2 browser to run offline.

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
| `node tools/build.mjs --view` | Rebuild both HTML files using the existing static GLB |
| `npm run check:mesh` | Check topology, assembly contacts and overlapping faces before and after batching |
| `npm run motion` | Export the animated GLB and compare playback with the simulation |
| `npm run render -- main:final upper:final back:clay` | Save deterministic inspection views under `checks/` |
| `npm run film` | Render the demo to GIF and MP4 using FFmpeg on the system path |

### What the test measures

- **Form.** The geometry checks run before batching by assembly and material. The inspector exposes the same geometry under different shading modes.
- **Motion.** The simulation runs at 120 Hz. A two-link inverse kinematics solver keeps the planted foot in world space while the chassis moves. The gait tests measure ground clearance, foot drift and joint error.
- **Interaction.** Browser tests exercise keyboard controls, touch input, direct drone selection, repeated pulses, scoring, respawn, camera movement and layout at desktop and phone widths.

### Source map

| Path | Purpose |
| --- | --- |
| [src/forge.js](src/forge.js) and [src/model.js](src/model.js) | Geometry construction, materials and assembly batching |
| [src/drive.js](src/drive.js) | Foot placement, hip and knee motion, steering, jumps and boost |
| [src/pilot.js](src/pilot.js) and [src/range.js](src/range.js) | Input, chase camera, drones, pulse animation and hit feedback |
| [src/deck.js](src/deck.js) | Hangar, floor markings and thruster effects |
| [src/hud.css](src/hud.css) and [src/page.html](src/page.html) | English interface and responsive controls |
| [src/studio.js](src/studio.js) and [src/surface.js](src/surface.js) | Lighting, procedural paint, ambient occlusion and bloom |
| [geometry-quality-kit](geometry-quality-kit/) | Portable modeling and audit utilities from the Three.js procedural geometry skill, with an adjustable spatial query cell size |

GitHub Pages serves `/docs` on `main`. After editing the model or interface, rebuild the page and commit the updated output with the source changes.
