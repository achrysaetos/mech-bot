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
| `vec4 scanGround(layer,uv)` | a wide floor or wall without a visible repeat. Three reads |
| `vec4 scanColor(layer,uv)` | the scan's own colour, linear, and its height in `a` (0 low, 1 high). Multiply it by `scan().r*2.` |
| `vec3 scanBump(s,U,V)` | the tilt for a slope, if you use `scan` or `scanGround`: `U` and `V` are the directions of u and v |
| `float scanChips(chips,amount)` | 1 where the paint has gone. `amount` is the share of the surface, and it really covers that share |

Good starting values for each layer, measured against photographs, are in [surfaces.js](../surfaces.js).

## Layers
Most layers hold brightness, roughness, slope in u, slope in v. `WEAR` holds four masks:

| Channel | `WEAR` |
| --- | --- |
| R | chips, for `scanChips`. High goes first. Real flakes of two chipped paints |
| G | scratches, 0 to 1, mostly 0 |
| B | grime in blotches, mean .5 |
| A | streaks that run down, mean .5. v is up |

## Change or add one
`python3 tools/scans/pack.py steel` packs a layer again. `node tools/scans/look.mjs STEEL` draws it on a ball, a box, a pipe and the floor into `checks/`. A new layer needs a recipe in `pack.py`, its name in `LAYERS` in `scans.js` and an import in `sheets.js`.
