# The garage

Everything around a fight: the title, the hangar with the five mechs, the fitting, the way out, the result.

| File | What |
| --- | --- |
| `plan.js` | Where everything stands, as plain data. The camera, the walking and the place all read it |
| `garage.js` | The mode of the page: its phases, the camera, walking, the hand-over to the arena and back |
| `save.js`, `catalogue.js` | What is remembered in the browser, the choices, and what a fight starts with. No browser needed |
| `menu.js` | The screens, as text over the picture |
| `life.js` | How a mech behaves in its berth |
| `hangar.js` | The place: puts the pieces together, and owns the light, the door and the hoist |
| `hall.js`, `berth.js`, `wall.js`, `props.js` | The pieces |
| `kit.js`, `surfaces.js` | Tools for drawing pieces, and what they are made of |
| `lamps.js`, `air.js` | Light and haze until the new renderer draws them |

```sh
npm run page && node tools/garage-shots.mjs title walk near fit --mech=1    # pictures in checks/garage/
```
