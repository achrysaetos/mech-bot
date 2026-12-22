# The mech format

Each mech lives in its own folder, `src/mechs/<id>/`. Its `mech.js` default-exports one blueprint from `defineMech`. The build, the page, the checks and the battle find mechs by listing that folder, so adding a mech touches no shared file.

[kestrel/mech.js](kestrel/mech.js) is the reference example. `tools/fixtures/` has small block mechs for the other kinds of body.

## Units and axes

The unit is the metre. +Y is up, +Z is the nose and +X is the mech's own left. The mech stands on y = 0. The rest pose is the pose the geometry is modelled in. Angles are radians. Positive x rotation pitches the nose down, positive y rotation turns left, and positive z rotation rolls to the right.

## Blueprint fields

| Field | Meaning |
| --- | --- |
| `id`, `name`, `mark`, `blurb` | Folder name, display name, two- or three-character number for the hangar and the HUD, one sentence of description |
| `height` | Height in metres. Cameras scale with it. The check compares it with the geometry |
| `finishes` | Colours. `{armor:[0x7f786f,.36,.487]}` is sRGB colour, metalness, roughness, and optionally emissive colour and strength. Overrides or adds to [palette.js](../mech/palette.js) |
| `joints` | The skeleton. The only place where joint positions are written |
| `parts` | The rigid pieces and which joint each one rides on |
| `build(f)` | Draws the geometry with a [Forge](../mech/forge.js) |
| `chassis` | How it moves |
| `mounts`, `weapons` | Where shots leave from and what they do |
| `zones`, `hit` | Health and the volumes that shots can strike |
| `jets` | Thruster flames that appear while boosting or climbing |
| `signals` | Extra motion inputs, for movement that the built-in signals do not cover |
| `cooling` | Heat lost per second. 20 by default. A mech overheats at 100 |
| `pilot` | Optional advice for computer pilots: `{range:[near,far]}`, the distance in metres that the mech fights best at |
| `lamp`, `shots` | Optional inspector details: an eye light `{at,color}` and camera presets |

`defineMech` rejects a blueprint that names a missing joint, part, mount, weapon or signal, and the message says which one.

### Joints

```js
joints:{
  base:{at:[0,0,0],move:{y:{lift:1,step:.12,load:-.3}}},          // exactly one joint has no parent
  chest:{at:[0,6.4,0],parent:'base',turn:{x:{stride:.075,boost:.2}}},
  ...both((side,s)=>({['shoulder.'+side]:{at:[s*2.6,8.2,-.1],parent:'chest',turn:{x:{pace:.2*s}}}}))
}
```

`at` is the rest position in model coordinates, not relative to the parent. `both` makes a right copy with `s` = -1 and a left copy with `s` = 1.

The root joint needs `move:{y:{lift:1}}` if the mech jumps, hovers or flies. Without it the feet leave the ground and the body stays down.

`turn` and `move` are gain tables. Each axis lists signals and how many radians or metres one unit of that signal adds. The result is relative to the parent joint. `blend([table,k],...)` adds tables together.

Other joint fields:

- `aim:{mount,yaw:[min,max],pitch:[min,max],rate}` turns the joint until that mount points at the target. Leave out an axis to lock it. A turret uses yaw on the ring and pitch on the trunnion. `yaw:[-Math.PI,Math.PI]` is a ring without stops. When two joints on one chain aim the same mount they share the turn, so let a body joint aim the weapon that has no yaw of its own.
- `follow:{joint,by}` takes an orientation part of the way between the parent and another joint. Kestrel's kneecaps use it.
- `look:'other'` keeps the joint pointing at another joint. For a ram that extends, put a joint at each end that looks at the other, `f.barrel` on one and `f.rod` on the other.

### Signals

| Signal | Value |
| --- | --- |
| `move`, `boost`, `fly`, `aiming` | 0 to 1: walking, boosting, airborne, has a target |
| `forward`, `strafe`, `surge`, `slew` | -1 to 1: speed ahead, speed to the left, acceleration ahead, acceleration to the left |
| `steer`, `bank` | Turn rate in rad/s, positive to the left, and the same multiplied by `forward` |
| `swing`, `sway`, `step` | The gait: cosine and sine of the stride phase, and the sine squared, all scaled by `move`. 0 without legs |
| `pace`, `paceAbs` | `swing` multiplied by `forward`, and its size. Arms swing with `pace` |
| `stride`, `thrust` | `move` and `boost` multiplied by `forward` |
| `lift`, `air` | Height above the ground in metres, and an eased 0 to 1 once properly airborne |
| `load`, `land` | 0 to 1: crouch before a jump, and the give after landing |
| `idle`, `time`, `jet` | A slow breathing sine from -1 to 1, seconds, and thruster level |
| `rollL`, `rollR` | Metres rolled by the left and right wheels. A wheel turns by `{x:{rollL:1/radius}}` |
| `down` | 0 to 1 over about a second when the mech is beaten. Use it to let the body sink and slump |
| `recoil.<weapon>` | 1 when it fires, falling to 0 over `kick` seconds |
| `strike.<weapon>` | Melee and slam: 0 to -1 during the wind-up, up to 1 during the strike, back to 0 |
| `raise.<weapon>` | The same attack without the change of sign: 0 to 1 during the wind-up, 1 through the strike, back to 0. A gun with a `windup` has it too |

`signals:{tail:(s,drive)=>Math.sin(s.time*3)*s.move}` adds your own.

### Parts and geometry

```js
parts:{
  hull:{joint:'chest',at:[0,.58,0]},
  ...both((side,s)=>({['shin.'+side]:{joint:'knee.'+side,turn:[.36,0,.16],mirror:s<0}}))
},
build(f){
  const hull=f.part('hull')
  hull.pad('armor',[0,7,1],1.2,.8,.2)
}
```

A part's frame is `at`, `turn` and `scale`. `at` defaults to the joint. Write the geometry of a pair once, for the left side, and set `mirror` on the right one: it flips the frame across local x. `at` is always the real position, so mirror it yourself with `s`. Use `f.joint('elbow.L')` to get a joint's position in the current frame instead of typing it again.

`mounts`, `hit` and `jets` give coordinates in the frame of the part they name.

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

Hubs, bolts, lenses, vents and marks face +z of the frame they are drawn in. Use `face` to put them on a side: `f.face([.95,0,0],'x').bolt(0,0,0)`.

Inside `build`, `f.lite` is true when the fight version is being made. Forge already simplifies its own shapes then. Use `f.lite` to skip fittings that nobody can see from 25 m.

### Chassis

| Field | Meaning |
| --- | --- |
| `kind` | `legs`, `rolling`, `hover` or `custom` |
| `radius`, `mass` | Footprint for collisions in metres, and weight relative to Kestrel (1) |
| `walk`, `boost` | Top speeds in m/s. `boost` is `walk` if you leave it out |
| `strafe`, `boostStrafe` | Sideways speed as a fraction, .7 by default. 0 stops it strafing, which is the default for `rolling` |
| `turn`, `grip`, `accel`, `boostAccel` | Turn rate in rad/s (1.4), how fast turning responds (11), how fast speed responds (9 and 8.4) |
| `jump:{speed,windup}`, `gravity` | 10.5 m/s, .155 s and 18 m/s². Leave `jump` out for a mech that stays down |
| `hover` | Metres it rises on its thrusters while boosting. Leave it out for a mech that runs when it boosts |
| `cruise`, `climb` | For fliers: how high y = 0 of the model flies above the floor, and extra height while jump is held |
| `flight:{time,rest}` | A flier that tires: it lands after `time` seconds, and rests for `rest` seconds with its weapons silent |

**legs.** Any number of legs, each `{id,joints:[hip,knee,ankle]}` or `[hip,knee,hock,ankle]`. Each joint must be the child of the one before. The rest pose sets which way the knee bends. A leg that is straight at rest needs `bend`, the direction its knee points. Keep the distance from hip to ankle (or hock) at or below .92 of the thigh plus the shin, or the leg locks straight in a turn and the knee snaps. `sole` is the contact point relative to the ankle. `trail:{x,y,z,tilt}` moves the foot by gain tables. It takes every signal, so it tucks the legs in a jump, and `raise.<weapon>` with `strike.<weapon>` makes a leg punch or kick and then walk on. The leg's own joints cannot have `turn` or `aim`. `gait.groups` lists which legs step together, in order: `[['FL','BR'],['FR','BL']]` is a trot. The other gait numbers scale with the shortest leg and are listed in [blueprint.js](../mech/blueprint.js). If the body sinks at speed, the feet are falling behind: shorten `gait.time`. A mech with `hover` glides on its thrusters above `gait.glide` times its walking speed. One without it takes quicker steps, which looks right up to twice its walking speed.

**rolling.** `track` is the distance between the left and right wheels. `belt()` in [belt.js](../mech/belt.js) makes the joints and parts of a crawler track:

```js
const L=belt({side:'L',parent:'base',x:2.2,links:44,wheels:[[.9,-3,.9],[1.6,2.8,.8],[.6,3,.6],[.6,-1,.6]]})
// joints:{...L.joints}, parts:{...L.parts}, and in build(): for(const name of L.names)link(f.part(name),L.pitch)
```

A wheel is `[y,z,radius]`, and its radius runs through the middle of the links. The road wheel inside turns by `{x:{rollL:1/radius}}` with that same radius. Every wheel must touch the outside of the loop. Hang the belt on a joint that does not lean, or its links dip into the floor. Put the hit volume of a track on a fixed part, because one on a wheel or a link turns with it. [tools/fixtures/crawler](../../tools/fixtures/crawler/mech.js) is a complete example.

**hover.** Nothing touches the ground. Model it at its resting height.

**custom.** `mover` is a class in your own folder, for gaits such as hopping or tumbling. `signals` lists the names it adds. [tools/fixtures/hopper](../../tools/fixtures/hopper/mech.js) is a complete example.

```js
class Mover{
  constructor(drive){this.drive=drive;this.driven=['ball']}  // joints that pose() places itself
  reset(){}
  step(dt,free,input){}      // after drive.pos, yaw and altitude have moved
  pose(s){}                  // write drive.joints[name].p and .q for each joint in this.driven
  signals(s){s.hop=...}      // optional: add to the signals before anything is solved
  before(s){}                // optional: place the joints in this.lead, which table joints hang from
}
```

- `free` is true while the feet should be off the ground: in the air, on thrusters or when shoved.
- Collisions move `drive.pos` between `step` and `pose`. Work out where a planted foot is in `pose`, from its world position and `drive.pos`.
- `drive.solve(name,s)` places a joint by its own `turn` and `move` tables. A joint in `lead` must be the root or hang from another joint in `lead`.
- On each footfall do `drive.steps++` and set `drive.landed=[{id,at}]`, which the battle reports.
- Advance `drive.phase` by 2π per stride. It drives `swing`, `sway`, `step` and `pace`.
- A mover that leaves the ground itself leaves `jump` out of the chassis, reads `input.jump` and sets `drive.vy`. Ask `drive.limp.jump` and `drive.limp.fallen` first.
- While `drive.holds` is true the weapons are silent.

To reuse the knee solver, list the legs in `chassis.legs` as for `legs`. Call `limb(drive.mech,drive.mech.chassis.legs[0])` from [legs.js](../mech/legs.js) for each one, keep them in `this.legs`, and add their joints to `driven`. In `pose`, set `hip`, `goal`, `ankle`, `footQ` and `turn` of a leg, with `s.lift` added to the ankle height, then call `bendLimb(drive,leg)`.

### Weapons, zones and hit volumes

[The combat interface](../combat/README.md) describes these fields.

## Quality bar

Run `npm run check -- <id>` before you open a pull request. It must pass. It checks:

- closed, clean meshes, no coincident faces and no floating parts, the same audits Kestrel passes
- no part below the floor, planted feet that stay still, and joints that stay together, over walking, turning, boosting and jumping
- `height`, and hit volumes that cover at least 80% of the silhouette and are at most 30% empty
- mounts that sit on the geometry with a clear line of fire, and weapons that each hit a Kestrel that stands still
- the triangle budgets: 450,000 at full detail and 48,000 in the fight version, whose silhouette must match the full one

The checks cannot tell whether a mech looks good. Kestrel has 3,195 pieces and 382,000 triangles: layered armour over a dark frame, seams and bolts along the panels, rams and hoses at the joints, and a few bright accents. Put renders of your mech beside Kestrel's and match that finish.

```sh
npm run page                                                    # builds index.html, which Git ignores
npm run render -- --mech=<id> main:final front:final back:final head:final legs:clay
PARAM='{"fight":true}' FILE=fight npm run render -- --mech=<id>  # the fight version
PARAM='{"pose":{"cues":{"strike.blade":-1}}}' FILE=windup npm run render -- --mech=<id>
node tools/capture.mjs --mech=<id>                              # nine frames of the demo lap
```

The pictures go to `checks/`. `pose` also takes `input` and `seconds`, to drive the mech first. Open `index.html?mech=<id>` to drive the mech yourself, and add `#gallery` for the inspector.

Do not commit `docs/index.html` from a mech branch. Every branch would change the same file. It is rebuilt once after merging.
