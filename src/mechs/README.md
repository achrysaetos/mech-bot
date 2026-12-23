# Building a mech

Every mech is a biped on Kestrel's body. `biped()` gives a mech Kestrel's skeleton, walk, inner mechanics, health zones and hit volumes. The mech brings its proportions, armour, head, weapons, back unit and colours.

Each mech lives in its own folder, `src/mechs/<id>/`, and its `mech.js` default-exports one blueprint. The build, the page, the checks and the battle find mechs by listing that folder, so adding a mech touches no shared file. [kestrel/mech.js](kestrel/mech.js) is the reference example.

```js
import {biped, aim, punch} from '../../mech/biped.js'
import {fist} from '../../mech/fist.js'
import {kestrel} from '../kestrel/armour.js'
import {head, chest, forearm} from './armour.js'
import {cannon} from './cannon.js'

export default biped({
  id:'anvil',name:'Anvil 12',mark:'12',blurb:'Heavy brawler with a hammer fist and an arm cannon.',height:11.83,
  frame:{shoulder:[3.35,8.75,0],elbow:[3.95,6.9,-.1],wrist:[4.05,4.6,.6],neck:[0,8.7,.4]},
  girth:{forearm:1.6,hand:1.6,foot:1.25,head:.85},
  glow:0x2fd0ff,finishes:{armor:[0x2d4a66,.36,.45],light:[0x41607c,.3,.48],mid:[0x26313d,.46,.47]},
  armour:{...kestrel,head,chest,forearm:{L:forearm}},
  bones:{hand:fist},without:['hand.R','forearm.R'],
  parts:{cannon:{joint:'elbow.R',mirror:true,draw:cannon,hit:[{capsule:[[0,0,0],[0,-3,0]],r:.6}]}},
  mounts:{fist:{part:'hand.L',at:[0,-.7,0],dir:[0,-1,0]},muzzle:{part:'cannon',at:[0,-3.1,0],dir:[0,-1,0]}},
  arms:{L:punch('hammer'),R:aim('muzzle')},
  weapons:{
    hammer:{name:'Hammer fist',kind:'melee',slot:'primary',mount:'fist',damage:40,cooldown:.9,reach:3.2,windup:.25,active:.16},
    cannon:{name:'Arm cannon',kind:'shell',slot:'secondary',mount:'muzzle',damage:45,cooldown:1.6,speed:120,range:110,heat:14}
  }
})
```

## Units and axes

The unit is the metre. +Y is up, +Z is the nose and +X is the mech's own left. The mech stands on y = 0. The rest pose is the pose you write positions in. Angles are radians. Positive x rotation pitches the nose down, positive y rotation turns left, and positive z rotation rolls to the right.

Write everything for the left side. The right side is its mirror image. Where the sides differ, give `{L:...,R:...}` instead of one value. That works in `frame`, `stance`, `girth`, `armour`, `bones` and `hit`.

## What a mech can change

| Field | Meaning |
| --- | --- |
| `id`, `name`, `mark`, `blurb` | Folder name, display name, two- or three-character number for the hangar and the HUD, one sentence of description |
| `height` | Height in metres. Cameras scale with it. The check compares it with the geometry |
| `frame` | Joint positions: `hip`, `knee`, `ankle`, `waist`, `chest`, `neck`, `shoulder`, `elbow`, `wrist`. A joint that you leave out keeps its place next to the ones you moved |
| `girth` | Thickness by region, 1 by default: `{legs:1.2,foot:1.4,head:.85}`. `arms`, `legs` and `torso` cover their regions. For the chest and the back it is the depth, because their width follows the shoulders |
| `stance` | `toe` (how far the feet point outwards, .2), `hand` and `head` (turns `[x,y,z]`) |
| `armour` | What it wears, by region. See below |
| `bones` | Replaces the inner mechanics of a region, for example `{hand:fist}`. `null` leaves them out |
| `without` | Regions to leave off, such as `['hand.R']`. The joint stays, so a weapon can hang there |
| `parts` | Everything that is not a region: weapons, shields, packs, fins, launchers |
| `joints` | Extra joints for turrets and moving gear, and changes to the standard joints |
| `arms` | How each arm fights: `aim`, `punch`, `chop`, `sweep` |
| `mounts`, `weapons` | Where shots leave from and what they do. See [the combat interface](../combat/README.md) |
| `support` | Where the smoke canisters, the interceptor, the reactive bricks and the heat vents sit. See [below](#support-systems) |
| `chains` | Rows of links that hang between moving parts, such as an ammunition belt. See [below](#belts-and-chains) |
| `zones`, `hit` | Changes to health and to the volumes that shots strike |
| `glow` | One colour for eyes, lenses and lights |
| `weather` | How worn the paint is. Without it a mech gets the usual amount. `{chips:1,dust:1,soot:1,grime:1}` run from 0 to 3, `reach` is how high the dust climbs in metres, `primer`, `steel` and `earth` are colours, and `parts:{shield:{chips:2}}` multiplies chips, dust or soot for single parts. [worn.js](../mech/worn.js) finds the edges, muzzles and corners by itself |
| `finishes` | Paint. `{armor:[0x7f786f,.36,.487]}` is sRGB colour, metalness, roughness, and optionally emissive colour and strength. `light`, `armor` and `mid` are the three armour tones of [palette.js](../mech/palette.js), and `ivory` and `amber` are its markings. You can add your own names |
| `chassis` | Speed, weight, turning and jump |
| `jets` | Thruster flames that appear while boosting or climbing |
| `vents` | Where steam leaves the body, as a list of `{part,at,dir}`: when it overheats, when the pilot opens the vents, and for as long as a signal called `steam` is above 0 |
| `cooling` | Heat lost per second. 20 by default. A mech overheats at 100 |
| `pilot` | Advice for computer pilots: `{range:[near,far]}`, the distance in metres that the mech fights best at |
| `marks` | Painted marks, see [Marks](#marks). Every mech gets some without asking |
| `lamp`, `shots` | Inspector details: an eye light `{at,color,power}` and camera presets |

A blueprint that names a missing joint, region, part, mount or weapon is rejected, and the message says which one.

### Proportions

Kestrel's own joints, for comparison:

| Joint | Position | Joint | Position | Joint | Position |
| --- | --- | --- | --- | --- | --- |
| `hip` | 1.358, 5.498, -.178 | `waist` | 0, 5.5, -.178 | `shoulder` | 2.608, 8.261, -.143 |
| `knee` | 1.917, 3.392, .837 | `chest` | 0, 6.425, 0 | `elbow` | 3.235, 6.808, -.156 |
| `ankle` | 2.346, .788, -.15 | `neck` | 0, 8.592, .214 | `wrist` | 3.425, 5.312, .693 |

These have been tried, with every check passing: shoulders at 3.4 m, hips from 1.05 to 1.8 m, legs from 3.9 to 5.9 m long, a waist .6 m longer, girths from .8 to 1.6. Keep the distance from hip to ankle at or below .92 of the thigh plus the shin. Otherwise the leg locks straight in a turn and the knee snaps.

When a limb gets longer, its plates stretch and its round parts (discs, rams, hoses, hubs, bolts, lenses) stay round. A waist longer than Kestrel's gets bellows to fill the gap. Walking, crouching and collisions scale with the legs and the width.

## Armour

`armour` has one function per region: `(f,s)=>{...}`. `f` draws in the coordinates of the region, and `s` is 1 on the left and -1 on the right. Write a paired region once, for the left. The mirror image is made for you. Use `s` for a number or a stripe that only one side has.

The functions in [kestrel/armour.js](kestrel/armour.js) are Kestrel's own armour. Reuse the ones you want with `{...kestrel,head,chest}`. A region that you leave out shows its bare mechanics, which look right in places: Kestrel's upper arms and hands have no armour.

Always draw in the standard size below, whatever your `frame` says. The region is fitted to your proportions afterwards.

| Region | Origin and axes | Mechanics inside (x, y, z) | Kestrel's armour (x, y, z) |
| --- | --- | --- | --- |
| `head` | On the neck, +z forward | ±.59, -.24 to .19, ±.59 | ±.64, -.03 to 1.43, ±.97 |
| `chest` | Model coordinates | ±2.31, 6.61 to 8.94, -1.35 to 1.84 | ±1.64, 6.72 to 9.62, -1.21 to 2.85 |
| `back` | Model coordinates | ±1.54, 6.69 to 8.95, -2.63 to -.67 | ±2.9, 6.75 to 10.76, -2.96 to -.74 |
| `waist` | Model coordinates | ±1.28, 4.82 to 7.02, -1.02 to .83 | ±1.06, 4.78 to 6.74, -1.26 to 1.08 |
| `pauldron` | Above the shoulder joint, +x outwards | none | -.93 to .97, -1.06 to 1.33, -1.72 to 2.07 |
| `upperarm` | At the shoulder joint, elbow at .63, -1.45, -.01 | -.59 to 1.14, -1.79 to .67, ±.67 | none |
| `forearm` | At the elbow joint, wrist at 0, -1.8, 0 | ±.37, -1.87 to -.07, ±.38 | ±.51, -1.46 to 1.05, -.88 to .59 |
| `hand` | At the wrist joint, fingers down | -.51 to .34, -.91 to .18, ±.35 | none |
| `thigh` | At the knee joint, hip at about 0, 2.4, 0 | ±.52, .12 to 2.87, -.73 to .62 | -.69 to .77, .64 to 2.69, -.68 to .89 |
| `knee` | At the knee joint, +z forward | ±.69, -.83 to .51, -.72 to .62 | ±.86, -.76 to .72, -.77 to 1.47 |
| `shin` | At the ankle joint, knee at about 0, 2.28, 0 | ±.53, -.24 to 2.08, -.86 to .63 | ±.64, .28 to 1.99, -1.14 to .92 |
| `foot` | On the floor under the ankle, +z forward | ±.58, .28 to 1.48, -.84 to .49 | ±.7, 0 to 1.19, -1.18 to 2.17 |

Armour may be much bigger than Kestrel's. Pauldrons, forearms and shins are where mechs differ most.

A region is drawn at Kestrel's size and then stretched to your frame. That suits a build near Kestrel's. For one that is much bulkier or longer, draw in metres with `tailor` from [tailor.js](../mech/tailor.js), and nothing is stretched:

```js
const frame={hip:[1.32,6.2,-.18],knee:[1.68,3.92,.86], ...}        // every joint
biped({frame,armour:{...kestrel,...tailor(frame,{chest,back,forearm,shin})}, ...})
```

There, `chest`, `back`, `waist` and `upperarm` are drawn in model coordinates. The other regions keep the frames in the table, with each limb's y axis along its bone, and get the bone's length as a third argument: `shin=(f,s,length)=>...`. The feet are 1.06 times the size drawn unless you pass `{foot:1}`. `bone(frame.elbow,frame.wrist,{down:true})` gives gear the frame of a limb: `cannon:{joint:'elbow.L',...bone(...),draw}`.

The neck, waist and knees turn, the shoulders lift and the kneecap slides over the thigh. Leave the mechanics visible there, or the plates run into each other. A collar or a skirt plate belongs to `chest` or `waist`.

### Drawing

A [Forge](../mech/forge.js) draws closed solids. The first argument is a finish from [palette.js](../mech/palette.js) or your own `finishes`. `p` is a point and `axis` is `'x'`, `'y'` or `'z'`. Points in a `poly` are `[u,v]`: x and y for axis z, x and z for axis y, z and y for axis x.

| Method | Draws |
| --- | --- |
| `hull(finish,axis,[[at,u,v,width,height,chamfer],...],bevel)` | An armour shell, lofted through sections with cut corners. `chamfer` can be a polygon for another section |
| `plate(finish,axis,poly,from,to,bevel)` | A bevelled plate |
| `panel(finish,poly,from,to,seam,depth,bevel,axis)` | A plate set in a gasket, with a visible seam |
| `pad(finish,p,width,height,thickness,chamfer,bevel,axis)` | A plate with cut corners |
| `border(finish,poly,from,to,width,bevel,axis)` | A frame around a polygon |
| `disk(finish,p,axis,radius,length)`, `hoop(finish,p,axis,outer,inner,length)` | A cylinder, a ring |
| `turn(finish,p,axis,[[radius,at],...])` | A turned shape |
| `link(finish,p,q,radius)`, `hose(finish,[p,...],radius)` | A rod between two points, a curved line |
| `ram(p,q,radius)`, `barrel`, `rod` | A fixed hydraulic ram, and the two halves of one that extends |
| `hub(p,radius,finish,bolts)`, `bolt(x,y,z,radius)`, `lens(p,radius)`, `grille(p,width,height,rows)` | Joint cover, bolt, eye, louvred vent |
| `code(x,y,z,height,finish,'42')`, `slash`, `warning`, `ticks` | Painted number and service marks |
| `at(p,[x,y,z])`, `face(p,axis,sign)`, `flip(sign)` | A new frame: moved and turned, facing out along an axis, mirrored across x |
| `round(p)` | A new frame that keeps its shape when the region stretches, held at `p`. Use it for an assembly such as a thruster: `f.round(p).at(p)` |

[plating.js](../mech/plating.js) adds shapes for big slanted plates:

| Call | Draws |
| --- | --- |
| `new Shell('y',[[t,outline],...])` | A lofted shell that knows its own faces. `.piece(f,finish)` draws it whole, `.stack(f,finishes,[cuts])` as separate plates with open joints, `.band(f,finish,t0,t1)` as a belt around it |
| `shell.on(f,edge,t,u)` | A frame that lies on one face of the shell, for a panel, a vent or a mark. `shell.rivets(f,edge,t,[.2,.8])` puts bolts there. `edges(shell)` finds the faces by direction: `{up,down,out,in}` and the corners `upout`, `downout`, `upin`, `downin`. On a shell along y, `up` is the front and `down` the back. On one along x, `out` is the front and `in` the back |
| `slab(f,finish,outline,{t,c})` | A thick plate with a deep chamfer and a dark shadow line behind it, facing +z |
| `oct`, `mirrorX`, `fit` | Outlines: an octagon, a mirrored half, a scaled and shifted copy |

[fittings.js](../mech/fittings.js) has finished pieces to put on a mech: `barrel`, `brake` and `receiver` for guns, a `rotary` cannon, a rocket `pod`, a `tank`, a `nozzle` and a heavy fist, `gauntlet`. Restyle them, so that two mechs do not carry the same gun.

Hubs, bolts, lenses, vents and marks face +z of the frame they are drawn in. Use `face` to put them on a side: `f.face([.95,0,0],'x').bolt(0,0,0)`.

`f.joint('elbow.L')` is a joint's position in the current frame. `f.lite` is true when the fight version is being made. Forge already simplifies its own shapes then. Use `f.lite` to skip fittings that nobody can see from 25 m.

### Marks
Warnings, stencils, data plates, small numbers and the mech's emblem are pressed into flat, free plates by [marks.js](../mech/marks.js), about 50 on a mech, and the same ones whatever gun it holds. They are part of the paint: chips and dust lie over them, and they cost no draw call. You can steer them:

```js
marks:{amount:1,seed:3,emblem:'emblem-kestrel',
  place:[{mark:'no-step',part:'chest',at:[1.2,9.8,1.9],facing:[0,0,1],size:1.4,tint:'white',turn:0}]}
```

`at` is a point near the plate in metres, in the pose the mech is drawn in, and `facing` the direction it looks. `size` is the width in metres. `tint` is `white`, `black`, `yellow`, `red`, `orange` or `grey`. `amount:0` leaves only what `place` names, and `marks:false` leaves the armour plain. The names are in [marks-sheet.js](../render/marks-sheet.js), and `checks/scans/` shows them after `node tools/scans/marks.mjs`. Keep large numbers and stripes in the drawing, with `code`, `slash` and `warning`. Marks keep clear of them.

The emblem has a fixed spot on a shoulder of each mech, in `EMBLEM.on` in marks.js, so it is in the same place in the garage and in a fight. When you redraw that armour, the emblem may look for another plate. `node tools/scans/marks-test.mjs <id>` then says so, and you can give it a new spot there.

## Weapons and other gear

```js
parts:{
  blade:{joint:'wrist.R',off:[0,-.4,.2],turn:[.7,0,0],draw:blade,hit:[{box:[[0,0,2],[.3,.6,4]]}]},
  shield:{joint:'wrist.L',off:[.7,-.4,0],zone:'shield',draw:shield,hit:[...]}
},
zones:{shield:{hp:300,sheds:true}}
```

| Field | Meaning |
| --- | --- |
| `joint` | The joint it rides on: `chest`, `waist`, `neck`, one of `shoulder`, `pauldron`, `elbow`, `wrist`, `hip`, `kneecap`, `knee`, `ankle` with `.L` or `.R`, or your own |
| `off` | Where its origin is, from the joint. Model axes, so mirror it yourself on the right: x is negative outwards there. `at` gives a model position instead |
| `turn`, `scale`, `mirror` | Its frame. `mirror:true` flips the drawing across x, for a right-hand copy |
| `draw(f)` | Its geometry. Gear is not stretched by the frame or the girth |
| `hit` | Its hit volumes, in its own coordinates |
| `zone` | The zone it belongs to. Without one it is part of the limb it hangs from |

`mounts`, `hit` and `jets` use the coordinates of the part they name: a region such as `hand.L`, or gear. A melee mount sits on the end that strikes.

### Arms

`arms:{L:...,R:...}` takes one motion or a list:

- `aim('muzzle')` points that mount at the target. It also kicks the arm when the weapon fires. Limits go in a second argument: `{pitch:[-1.7,.5],yaw:[-.25,.4],rate:3.4,kick:.12}`.
- `punch('weapon')` throws a straight punch from the hip.
- `chop('weapon')` strikes from overhead.
- `sweep('weapon')` swings round from the outside.

The three strokes need a weapon with a wind-up: `melee`, `slam`, or a gun with `windup`. For another motion, write your own function: `s=>({shoulder:{turn:{x:{'strike.axe':-1}}}})`. It adds gain tables to `shoulder`, `elbow`, `wrist`, `pauldron` or `chest`.

The chest turns towards the target by itself. If a weapon is fixed to the chest and points somewhere else, aim the chest with it: `joints:{chest:{aim:{mount:'muzzle',yaw:[-.7,.7],rate:2.2}}}`.

### Support systems

```js
support:{
  carry:['smoke','interceptor'],                                   // the pair it wears unless the player picks another
  smoke:{joint:'waist',at:[1.75,5.3,-.75],turn:[0,Math.PI,0],mirror:true,side:true},
  interceptor:{joint:'waist',at:[-1.75,5.3,-.75],mirror:true,side:true},
  bricks:[{joint:'chest',at:[.98,7.78,1.62],turn:[.12,.72,0]}, ...],
  vents:[{joint:'chest',at:[0,8,-1.9],turn:[0,Math.PI,0]}]
}
```

You give the places, and `biped()` adds the parts, joints, zones, hit volumes and the turret's mount from [support.js](../mech/support.js). What they do is in [the combat interface](../combat/README.md#support-systems). Leave a system out when the mech has no room for it. It can then not be picked.

Every place takes `joint`, `at` in model coordinates, `turn` and `scale`. Only the interceptor stands level and has no `turn`. `smoke` and `interceptor` also take `mirror`, and `side:true`, which adds two arms on their -x side for a box that hangs beside a hip. A number in place of `true` turns the arms round the box by that angle: `side:Math.PI/2` reaches forward.

| Field | Size (x, y, z) | Origin and axes |
| --- | --- | --- |
| `smoke` | .76, .94, .84 | Middle of the underside. The canisters fly up and to +z |
| `interceptor` | .96, 1.1, .8 | Middle of the underside. The turret turns all the way round, so leave it room and a view |
| `bricks` | .72, .46, .26 each | On the armour, +z out. All on one joint, and usually four. Two short posts reach .3 m into the hull, so the armour under them may be curved |
| `vents` | .84, .96, .1 each | On the back, +z out. The flaps open with the signal `vent` |

To see a pair, or what is left of it, use `PARAM='{"support":["smoke","bricks"]}' npm run render -- --mech=<id>`.

### Belts and chains

```js
chains:{belt:{zone:'belt',pitch:.27,slack:.05,run:{'spun.gun':1.7},
  through:[{joint:'chest',at:[-1.6,9.4,-2.9],dir:[-1,0,0],up:[0,1,0]},{joint:'elbow.R',at:[-3.9,7.6,0],dir:[0,-1,0],up:[-1,0,0]}],
  draw:(f,i,count)=>{},hit:i=>i%3===1?[{capsule:[[0,0,-.3],[0,0,.3]],r:.32}]:[]}}
```

A row of links runs through two or more places, in model coordinates, that ride on joints. `dir` is the way it runs there and `up` its outer face. It keeps its length in every pose: it bends more when its ends come closer. `pitch` is the length of a link in metres and `slack` the share that it is longer than the shortest smooth way. `run` turns signals into metres that it feeds. Each link is a part and a joint, `belt.0` and so on, drawn with +z the way it runs, +y its outer face and x its width. The first and the last one belong inside something. A belt with a zone of its own that `sheds` falls off link by link.

### Joints and gain tables

```js
joints:{
  turret:{parent:'chest',off:[-1.6,3.5,-2.1],aim:{mount:'barrel',pitch:[-.2,1.1],rate:1.8}},
  drum:{parent:'elbow.L',off:[0,-1,.4],turn:{x:{'recoil.gun':-1}}},
  neck:{turn:{y:{steer:.1}}}                                   // adds to the standard joint
}
```

`off` is the position from the parent, and `at` is a model position. With `part:'cannon.L'`, `at` and the axis of `spin` are in the coordinates of that piece of gear instead, and the joint hangs from the same parent. A rotary gun is then:

```js
parts:{
  'cannon.L':{...grip,joint:'elbow.L',draw:f=>rotary(f,1,{turning:false})},
  'barrels.L':{...grip,joint:'spindle.L',draw:f=>barrels(f)}          // grip is the same {at,turn} for both
},
joints:{'spindle.L':{part:'cannon.L',spin:{axis:[0,1,0],by:{'spun.gun':30}}}}
```

`turn` and `move` are gain tables. Each axis lists signals and how many radians or metres one unit of that signal adds. `blend([table,k],...)` from [blueprint.js](../mech/blueprint.js) adds tables together.

- `aim:{mount,yaw:[min,max],pitch:[min,max],rate}` turns the joint until that mount points at the target. Leave out an axis to lock it. `yaw:[-Math.PI,Math.PI]` is a ring without stops.
- `follow:{joint,by}` takes an orientation part of the way between the parent and another joint. The kneecaps use it.
- `spin:{axis:[x,y,z],by:{...}}` turns the joint round any axis, by a gain table. Use it for barrels and drums.
- `look:'other'` keeps the joint pointing at another joint. For a ram that extends, put a joint at each end that looks at the other. Both halves take the two ends in the same order: `f.barrel([0,0,0],f.joint('b'),r)` on joint `a`, and `f.rod(f.joint('a'),[0,0,0],r)` on joint `b`.

| Signal | Value |
| --- | --- |
| `move`, `boost`, `fly`, `aiming` | 0 to 1: walking, boosting, airborne, has a target |
| `forward`, `strafe`, `surge`, `slew` | -1 to 1: speed ahead, speed to the left, acceleration ahead, acceleration to the left |
| `steer`, `bank` | Turn rate in rad/s, positive to the left, and the same multiplied by `forward` |
| `swing`, `sway`, `step` | The gait: cosine and sine of the stride phase, and the sine squared, all scaled by `move` |
| `pace`, `paceAbs` | `swing` multiplied by `forward`, and its size. Arms swing with `pace` |
| `stride`, `thrust` | `move` and `boost` multiplied by `forward` |
| `lift`, `air` | Height above the ground in metres, and an eased 0 to 1 once properly airborne |
| `load`, `land` | 0 to 1: crouch before a jump, and the give after landing |
| `tread` | Rises to 1 as a foot comes down, and fades |
| `kickZ`, `kickX` | The body rocking under its own guns: 1 is a shot at its limit. `kickZ` is negative when it is thrown backwards |
| `brace`, `bite` | 0 to 1: how far it is in its stance, and how deep its spades are in the floor |
| `carve`, `drift` | -1 to 1: how hard it steers, and its speed across the way it faces |
| `rise`, `apex` | `rise` is 1 on the way up in a jump and -1 on the way down, `apex` is 1 at the top |
| `veer`, `haul` | -1 to 1: thrusters to the side, positive to its left, and how hard they drag it on or slow it down |
| `slide` | 0 to 1: off the thrusters, still too fast to walk, with its feet dug in |
| `idle`, `time`, `jet` | A slow breathing sine from -1 to 1, seconds, and thruster level |
| `down` | 0 to 1 over about a second when the mech is beaten |
| `recoil.<weapon>` | 1 when it fires, falling to 0 over `kick` seconds |
| `vent`, `heat` | 0 to 1: how far the heat vents are open, and how hot the mech is |
| `guard.yaw`, `guard.pitch`, `guard.recoil` | The interceptor's turret, in radians, and 1 when it fires |
| `smoke.recoil` | The smoke launcher shaking after a shot, about -.2 to .2 |
| `spun.<weapon>` | Seconds that its barrels have turned: they speed up as it winds up and fires, and run down after |
| `strike.<weapon>` | Melee and slam: 0 to -1 during the wind-up, up to 1 during the strike, back to 0 |
| `raise.<weapon>` | The same attack without the change of sign: 0 to 1 during the wind-up, 1 through the strike, back to 0. A gun with a `windup` has it too |

`signals:{tail:(s,drive)=>Math.sin(s.time*3)*s.move}` adds your own.

A signal is worked out before the joints are placed, so the pose that it can read is the one before. What has to stop at the floor gives back a function instead: `floor:(s,{joints:{slab}})=>()=>…`. In a `turn` or a `move` table it is called when its joint is placed, and by then every joint above that one is where it belongs in this pose. Kestrel's shield does this.

`heats:{part:signal}` makes the metal of a part glow with heat: 0 is cold, .3 dull red, .7 orange, 1 nearly white. Every bare metal does it, the finish `ember` most of all. Use that one for coils, vents and barrels.

## Movement

`chassis` starts from Kestrel's numbers. Give only what differs.

| Field | Kestrel | Meaning |
| --- | --- | --- |
| `walk`, `boost` | 4.72, 17.6 | Top speeds in m/s |
| `strafe`, `boostStrafe` | .72, .97 | Sideways speed as a fraction |
| `mass`, `radius` | 1, 2.9 | Weight, where 1 is 40 tonnes, and footprint for collisions in metres. The radius grows with the width |
| `turn`, `grip` | 1.2, 5 | Turn rate in rad/s, and how fast turning responds |
| `accel`, `boostAccel` | 4.5, 4.2 | How eagerly it goes for the speed asked for |
| `thrust`, `boostThrust`, `brake` | 7.5, 26, 19 | The most its speed can change in m/s²: on foot, on thrusters, and as it comes off them |
| `heave`, `sway` | 7, 6 | How quickly the body settles after a landing or a step, and leans into a start or a stop |
| `jump`, `gravity` | `{speed:8.2,windup:.26}`, 11 | `jump:null` for a mech that stays down |
| `steady` | 0 | How much of the aim that boosting spoils the mech keeps, 0 to 1 |
| `hover` | .47 | Metres it rises on its thrusters while boosting. 0 for a mech that runs when it boosts, which looks right up to twice its walking speed |
| `gait` | scaled to the legs and the mass | Step timing and where the feet go. The fields are in [ANIMATION.md](../mech/ANIMATION.md) |
| `manner` | | Beside `chassis`, not in it. How the mech carries itself: its posture, sway and idle habits. See [ANIMATION.md](../mech/ANIMATION.md) |
| `trail` | | Extra foot motion by side: `{R:{y:{'raise.kick':1.5},z:{'strike.kick':2},tilt:{...}}}` makes a kick |

Mass sets the numbers from `turn` to `jump`, and the time a step takes, in `heft` of [brace.js](../mech/brace.js). A mech of twice the mass starts and stops half as fast. Give one of them yourself only when the mech should differ from its weight.

### The stance

Guns can be swapped between mechs. The way a body takes their kick cannot. `brace` declares it:

```js
brace:{
  name:'Dig in',kind:'dig',              // the word on the display, and dig | kneel | lean | slide | trade for sound and effects
  start:'hold',                          // hold: the pilot's button | fire: while it fires and walks forward | dash: on thrusters or in the air
  in:1,out:1.2,                          // seconds
  speed:0,turn:0,stop:1,                 // shares of walking speed, turning and grip that it keeps. Speed 0 locks the feet. With start:'dash' they are 1
  limit:2.2,                             // times the kick it takes standing
  feet:{L:{at:[3,0,.55],yaw:.35},R:{at:[-3,0,-.35],yaw:-.35}},   // where the feet step to. Without it they stay.
                                         // A foot can also have heel, radians it is raised, knee, radians the knee turns out, and first:true to go first
  bite:[.18,.5],                         // spades: seconds down and up, once the feet are there. Mounts `bite.L` and `bite.R` mark the tips
  gives:{cooldown:.55,spread:.6},        // factors on any gun it holds: cooldown, spread, windup, heat, swap
  carried:{spadeL:{limit:.5,off:.5}},    // what losing a zone does to in, out and limit. `off` adds up, and at 1 there is no stance
  move(drive,dt,{want,level}){}          // its own way of moving. It returns true when it has changed drive.vel
}
```

The pose is yours: give joints gains on `brace` and `bite`, such as `base:{move:{y:{brace:-.7}}}`.

## Health

| Zone | Health | Regions |
| --- | --- | --- |
| `core` | 420, vital | `chest`, `waist`, `back` |
| `head` | 110, breaks off | `head` |
| `armL`, `armR` | 190, breaks off | `pauldron`, `upperarm`, `forearm`, `hand`, and gear on that arm |
| `legL`, `legR` | 210 | `thigh`, `knee`, `shin`, `foot` |

`zones:{core:{hp:560}}` changes one, and a new name adds one. A lost zone silences the weapons that are mounted on its parts. An arm that carries gear with a zone of its own stays on when it is lost, because the gear would hang in the air.

Every zone with machinery in it gets armour plate and that machinery by itself, see [Armour and machinery](../combat/README.md#armour-and-machinery). Change either one like this:

```js
zones:{legL:{plate:{front:120,side:50,rear:30,top:40}}},            // null for no plate at all
works:{
  'knee.L':{load:1.2},                                              // changes a usual one
  gyro:null,                                                        // takes one away
  spare:{kind:'cooling',part:'packX',at:[0,0,.3],load:.3,name:'spare radiator'}  // adds one, in the coordinates of a part
}
```

A side of a `plate` is the damage that it takes before it is gone. `kind` is the sort of armour, one for all sides or a table by side, and `parts:{front:['kit.chest.0']}` names add-on plates that go with their side. `load` is the share of the job that a piece does. The usual pieces of a kind that work together add up to 1, so a spare radiator with `load:.3` cools a third better until something hits it. A `feed` without `mounts` loads every gun faster by its `load`. `node tools/wear-lab.mjs` plays duels and lists what breaks in them.

The standard hit volumes fit Kestrel's armour and grow with the girth. If you draw a much bigger pauldron, give your own: `hit:{pauldron:[{box:[[0,.2,0],[2.6,2.4,3.2]]}]}`. The volumes of `back` and `pauldron` reach above the shoulders. Gear with a zone of its own that stands up there can sit behind them, and then they take its hits. Make them smaller in that case, because the check does not see it.

## Design

The line-up is bipedal war machines in the spirit of Pacific Rim, not vehicles or animals. Study pictures of that kind of mech first, and do not copy one. What makes them work:

- **Human anatomy, exaggerated.** A broad chest on a narrow, high waist. Shoulders wider than the hips. Legs about half the height. Forearms and fists larger than life. A small head, low between the shoulders or behind a collar.
- **One idea per mech.** Someone should name it from its silhouette alone: a brawler with hammer fists, a swordsman, a siege gunner. Change the proportions first, then the outline of the shoulders, the head and the back, then the detail.
- **Big calm surfaces, then dense detail.** Large armour shells with few, long panel lines. Put vents, bolts, hoses and markings at their edges and in the gaps, not spread evenly.
- **Mechanics show at the joints.** Elbows, knees, hips, waist and the back of the legs stay dark and open. Armour overlaps like plates, and never looks like one solid block.
- **Weapons belong to the body.** A cannon replaces a forearm. A blade folds out of one. A launcher sits in the shoulder or the chest.
- **Two paint colours and one glow.** One main colour, one accent for stripes and edges, dark metal between them. A light in the chest or the eyes that you see first.

## Quality bar

Run `npm run check -- <id>` before you open a pull request. It must pass. It checks:

- closed, clean meshes, no coincident faces and no floating parts, the same audits Kestrel passes
- no part below the floor, planted feet that stay still, and joints that stay together, over walking, turning, boosting, jumping and the stance
- `height`, and hit volumes that cover at least 80% of the silhouette and are at most 30% empty
- mounts that sit on the geometry with a clear line of fire, and weapons that each hit a Kestrel that stands still
- the triangle budgets: 450,000 at full detail and 48,000 in the fight version, whose silhouette must match the full one

The checks cannot tell whether a mech looks good. Kestrel has 3,195 pieces and 382,000 triangles. Put renders of your mech beside Kestrel's and match that finish.

```sh
npm run page                                                    # builds index.html, which Git ignores
npm run render -- --mech=<id> main:final front:final back:final head:final legs:clay
PARAM='{"fight":true}' FILE=fight npm run render -- --mech=<id>  # the fight version
PARAM='{"pose":{"cues":{"raise.hammer":1,"strike.hammer":-1}}}' FILE=windup npm run render -- --mech=<id>
node tools/capture.mjs --mech=<id>                              # nine frames of the demo lap
```

The pictures go to `checks/`. `pose` also takes `input` and `seconds`, to drive the mech first. `strike` is -1 at the end of the wind-up and 1 at the end of the strike. Open `index.html?mech=<id>` to drive the mech yourself, and add `#gallery` for the inspector.

Do not commit `docs/index.html` from a mech branch. Every branch would change the same file. It is rebuilt once after merging.
