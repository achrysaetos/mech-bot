# Scanned surfaces

Real metal, rubber, glass, concrete and ground, packed so small that they travel inside the page. All of it is CC0: see [LICENSES.md](LICENSES.md).

```js
import {scans,scansGLSL} from '../render/scans.js'
Object.assign(shader.uniforms,scans)                       // two texture slots for all layers
shader.fragmentShader=scansGLSL+shader.fragmentShader      // may be included twice
```
```glsl
vec3 bump;vec4 s=scanBox(STEEL,p/1.6,n,bump);              // p in metres, n the normal, both in the frame of the part
albedo*=s.r*2.;                                            // brightness, .5 is the mean
rough+=(s.g-.5)*.3;                                        // roughness, .5 is the mean
n=normalize(n+bump*.35);                                   // relief
```

| Function | Use |
| --- | --- |
| `vec4 scan(layer,uv)` | one read of a flat surface that has its own `uv` |
| `vec4 scanBox(layer,p,n,out bump)` | any shape, from three sides. One read on faces along an axis |
| `vec4 scanGround(layer,uv)` | a wide floor or wall without a visible repeat. Two reads. Not for patterns: `TREAD`, `GRATE`, `CLAD`, `HOSE` |
| `vec4 scanColor(layer,uv)` | the scan's own colour, linear, and its height in `a` (0 low, 1 high). Multiply it by `scan().r*2.` |
| `vec3 scanBump(s,U,V)` | the tilt for a slope, if you use `scan` or `scanGround`: `U` and `V` are the directions of u and v |
| `float scanChips(chips,amount)` | 1 where the paint has gone. `amount` is the share of the surface, and it really covers that share |

Good starting values for each layer, measured against photographs, are in [surfaces.js](../surfaces.js).

## Layers
Most layers hold brightness, roughness, slope in u, slope in v.

| Layer | What |
| --- | --- |
| `STEEL` | rolled plate, handled and dragged: smooth, stained, scratched |
| `CAST` | pitted cast steel, for joints, frames and gun bodies |
| `RUST` | rust that eats through old steel |
| `TREAD`, `GRATE`, `CLAD` | checker plate, bar grating (height 0 in the holes), ribbed steel sheet with the ribs along v |
| `PAINT` | a sprayed finish to put on your own colour: orange peel, dull handling marks, hairlines. It has no colour |
| `RUBBER`, `HOSE` | moulded rubber with a pale bloom, rubber hose with the print of cloth |
| `CONCRETE`, `CRACKS`, `ASPHALT` | floors |
| `WALL` | concrete cast against lying boards, with pour lines. v is up |
| `RUBBLE` | freshly broken concrete with stones in it |

Two layers hold four masks instead:

| Channel | `WEAR`, for paint | `GLASS`, for armoured glass |
| --- | --- | --- |
| R | chips, for `scanChips`. High goes first. Real flakes of two chipped paints | film of dust and wiped smears, mean .5 |
| G | scratches, 0 to 1, mostly 0 | hairline scratches, mostly 0 |
| B | grime in blotches, mean .5 | dried drops and specks, mostly 0 |
| A | streaks that run down, mean .5. v is up | streaks that run down, mean .5 |

## Marks
`MARKS` holds the 123 marks that are painted on the mechs: warnings, stencils, data plates, numbers, emblems and what crews write. Every channel is a sheet of its own. A value is the distance to the edge of the paint, .5 on the edge and more inside, over 11 pixels, so letters stay sharp up close. [marks-sheet.js](../marks-sheet.js) says where each mark is: channel, then x, y, width and height in pixels from the top left of 1024.

- **On a mech:** [mech/marks.js](../../mech/marks.js) presses them into the armour by itself and writes the vertex attribute `mark`. The worn paint in [mech/worn.js](../../mech/worn.js) draws them, under its chips and dust.
- **On anything else:** read `scan(MARKS,uv)`, take the channel and draw paint where it is over .5.

## Change or add one
`python3 tools/scans/pack.py steel` packs a layer again. `node tools/scans/look.mjs STEEL` draws it on a ball, a box, a pipe and the floor into `checks/`. A new layer needs a recipe in `pack.py` and its name in `LAYERS` in `scans.js`. `pack.py` writes `sheets.js`.

Marks are drawn by `tools/scans/marks.js`. `node tools/scans/marks.mjs <folder with the fonts>` draws the sheet and writes `marks-sheet.js`, then `python3 tools/scans/pack.py marks` packs it.
