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

`turn` and `move` are gain tables. Each axis lists signals and how many radians or metres one unit of that signal adds. The result is relative to the parent joint. `blend([table,k],...)` adds tables together.

Other joint fields:

- `aim:{mount,yaw:[min,max],pitch:[min,max],rate}` turns the joint until that mount points at the target. Leave out an axis to lock it. A turret uses yaw on the ring and pitch on the trunnion. Several joints can aim the same mount.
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
| `recoil.<weapon>` | 1 when it fires, falling to 0 over `kick` seconds |
| `strike.<weapon>` | Melee swing: 0 to -1 during the wind-up, up to 1 during the strike, back to 0 |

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

Inside `build`, `f.lite` is true when the fight version is being made. Forge already simplifies its own shapes then. Use `f.lite` to skip fittings that nobody can see from 40 m.

`f.code(x,y,z,h,finish,'42')` paints a number.

### Chassis

| Field | Meaning |
| --- | --- |
| `kind` | `legs`, `rolling`, `hover` or `custom` |
| `radius`, `mass` | Footprint for collisions in metres, and weight relative to Kestrel |
| `walk`, `boost` | Top speeds in m/s |
| `strafe`, `boostStrafe` | Sideways speed as a fraction. 0 stops it strafing |
| `turn`, `grip`, `accel`, `boostAccel` | Turn rate in rad/s, how fast turning responds, how fast speed responds |
| `jump:{speed,windup}`, `gravity` | Leave `jump` out for a mech that stays down |
| `hover` | Metres it rises while boosting |
| `cruise`, `climb` | For fliers: normal height, and extra height while jump is held |

**legs.** Any number of legs, each `{id,joints:[hip,knee,ankle]}` or `[hip,knee,hock,ankle]`. Each joint must be the child of the one before. The rest pose sets which way the knee bends. A leg that is straight at rest needs `bend`, the direction its knee points. `sole` is the contact point relative to the ankle. `trail:{x,y,z,tilt}` moves the foot by gain tables, mostly for boosting and jumping. `gait.groups` lists which legs step together, in order: `[['FL','BR'],['FR','BL']]` is a trot. The other gait numbers scale with leg length and are listed in [blueprint.js](../mech/blueprint.js).

**rolling.** `track` is the distance between the left and right wheels. `belt()` in [belt.js](../mech/belt.js) makes the joints and parts of a crawler track.

**hover.** Nothing touches the ground. Model it at its resting height.

**custom.** `mover` is a class in your own folder, for gaits such as hopping or tumbling. `signals` lists the names it adds.

```js
class Mover{
  constructor(drive){this.driven=['ball']}  // joints that pose() places itself
  reset(){}
  step(dt,free,input){}      // after drive.pos, yaw and altitude have moved. May set drive.vel or drive.vy
  signals(s){s.hop=...}      // add to the signals before anything is solved
  before(s){}                // place joints listed in this.lead, which other joints hang from
  pose(s){}                  // place joints listed in this.driven, in this.drive.joints[name].p and .q
}
```

Set `this.legs` to an array made with `limb()` from [legs.js](../mech/legs.js) to get foot shadows, and call `bendLimb()` to reuse the knee solver.

### Weapons, zones and hit volumes

[The combat interface](../combat/README.md) describes these fields.

## Quality bar

Run `npm run check -- <id>` before you open a pull request. It must pass. It checks:

- closed, clean meshes, no coincident faces and no floating parts, the same audits Kestrel passes
- no foot below the floor, planted feet that stay still, and joints that stay together, over walking, turning, boosting and jumping
- `height`, mounts that sit on the geometry, and hit volumes that cover the body without large empty areas
- the triangle budgets: 450,000 at full detail and 48,000 in the fight version

Then look at it. `npm run render -- --mech=<id> main:final front:final back:final` saves pictures under `checks/`, and `index.html?mech=<id>` opens it in the inspector and the drive hall.

Do not commit `docs/index.html` or `index.html` from a mech branch. Every branch would change the same 1 MB file. It is rebuilt once after merging.
