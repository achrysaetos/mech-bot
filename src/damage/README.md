# Battle damage

Every hit leaves something behind, and it stays for the whole match. The rules know nothing about it: they count health per zone, and this folder shows where that health went.

| File | What |
| --- | --- |
| `survey.js` | Which pieces of a mech are armour plates, what is bolted to each plate, and which plates lie on others |
| `shell.js` | A copy of the fight model whose triangles can be dented, holed, cut and hung on other bones. Every change can be undone for each piece |
| `scars.js` | Bullet holes, gouges, burns, bare steel, primer and soot, drawn by the material on top of the worn paint |
| `kit.js` | Torn cables and bent struts |
| `hull.js` | `Hull` listens to the hits and decides what they do to the plates |

`src/arena/wreck.js` owns the `Hull` of a mech, moves what comes off, and lets it smoke and burn.

## What a hit does

1. `hull.hit(e,spec,full)` follows the line of the shot from `e.at` along `e.dir` to the real armour, so a mark never floats and never misses. The body puts the spot on the event as `e.surface = {at,normal,part,bare}`. `bare` is true where the machinery is open. Effects, sound and camera get the event after that.
2. The mark follows the weapon: small holes for bullets, craters for shells and rockets with soot around them, slag for beams, long scratches for shots that graze.
3. Each plate has a load. A shot of 30 or more bends it, the next one goes through. A thin plate that has had enough hangs by its last bolts and then falls off, or flies off at once. A thick hull takes dents and pits and stays on.
4. A lost arm tears through above the elbow and leaves a stump with cables. A lost leg stays on, without most of its armour. Guns, racks and heads tear out of their mounts.
5. When the core goes, it bursts from the chest. The body stays one machine and is posed by `drive` as before.

Cutting metal takes a few milliseconds, so big changes wait in `hull.tasks` and are spread over the next pictures.

## Body

| Call | What |
| --- | --- |
| `body.mend(zone)` | The crew has repaired a zone: its parts are back, whole, in bare green primer. Also takes the lost pieces off the floor |
| `body.save()`, `body.load(data)` | All damage as plain data, about 100 KiB after a long fight. Load it on a new body |
| `body.sweep(at,radius)` | Clear the floor |
| `body.hold()`, `body.fall({at,dir,power,by})` | Stop the death that has just begun, and let it happen later |
| `body.dim(level)` | Lights, from 1 to 0 |
| `body.gun()` | The gun in the right hand: `{id,at,turn,hide()}`, or null |
| `body.hull.leaks` | Places that smoke, spark or burn: `{part,at,normal,kind,level,left}` |

## The `wear` texture

One texture per mech, `WIDE` x `ROWS`, 32-bit floats.

| Row | Texels | Channels |
| --- | --- | --- |
| 0 | One per bone | char, flash, hot, the part that the bone belongs to |
| 1 | One per part | primer, lights out |
| 2 to 5 | Four per wound, 255 wounds | place and radius, normal and kind, direction and stretch, part, seed, time and heat |

The last 64 bones belong to no part. Loose plates, stumps and cables hang on them.

```sh
npm run test:damage                                  # whole fights, repairs and saved damage, no browser
node tools/damage.mjs script.mjs                     # hurt a mech in the arena and take pictures of it
```
