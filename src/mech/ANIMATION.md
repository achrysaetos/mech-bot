# How the animation is layered

## In one paragraph
Every mech has one `Drive`. 120 times a second `drive.step()` moves it and `drive.pose()` solves its joints. Between the two, a stack of **layers** writes to one **rig**. The gain tables of the blueprint (aiming, recoil, bobbing) are the bottom of the stack. Each layer above may **add** to what is below it, or **take** a part of the body over, by any share from 0 to 1. At the end the feet and hands are solved to their goals, loose parts swing after the body by themselves, and nothing sinks into the floor. The rules, the hit volumes and the picture all read that same pose.

## The stack, bottom to top
| Layer | File |
| --- | --- |
| gain tables, aim | blueprints, `drive.js` |
| `carriage`: walk, turn, boost, land, stand | `carriage.js`, `legs.js` |
| `handling`: aim, fire, reload, gun swap, stances | `handling.js`, see [HANDLING.md](HANDLING.md) |
| `slack`: arms, turrets and barrels hang, shake and bend with their wear | `slack.js`, see [HANDLING.md](HANDLING.md#worn-arms-and-guns) |
| `limp`: how it moves with worn legs, gyro, reactor, thrusters and head | `limp.js`, with a share in `legs.js` |
| `jets`: leaps, sideways kicks and overdrive, for a mech that wears one of them on its back | `jets.js` |
| `reactions`: hits, stumbles, falls, getting up, collapse | `reactions.js` |
| `clear`: guns and shields stay off the floor | `clear.js` |
| `scene`: entrances, crew breaks, finishing blows, victory | `scene.js` |
| `follow`: arms and head swing after the body, plates and gear give a little at a jolt | `follow.js` |

A layer higher up wins, and no layer has to know what the others do. Add yours to `layers.js` as one import and one name. `new Drive(mech,{layers:[mine]})` gives one drive a layer of its own, between `scene` and `follow`. A layer that is not needed is fine to leave out: the walk works alone.

## Writing a layer
```js
// src/mech/handling.js, listed in src/mech/layers.js
export const handling=drive=>({
  share:1,                      // optional. Scales everything it writes, so that a layer can fade itself in and out
  reset(){},                    // a new fight
  settle(){},                   // a cut in the picture: drive.place() has moved the mech. Forget speeds and swings
  hear(e){},                    // a battle event whose `who` is this mech, in the moment it happens: hit, fire, recoil, brace, zone, down...
  step(dt,input){},             // 120 times a second, after the mech has moved. Keep your clocks and springs here
  pose(rig,s){},                // write to the rig. `s` holds all signals (move, fly, brace, recoil.x ...)
  solved(){}                    // all joints are in place: read `drive.joints`, change nothing
})
```
Every call is optional.
No `Math.random()` and no clock but `dt`: the same seed must give the same fight. `rig.noise(k)` is a smooth value from -1 to 1 for channel k.

## What `pose` can write
Angles in radians, order Y X Z as in the blueprints, lengths in metres. +x is the mech's left, +y up, +z ahead.

| Call | Meaning |
| --- | --- |
| `rig.turn(joint,x,y,z)` | add a rotation to a joint. `'base'` turns the whole body above the feet, about the middle of the hips |
| `rig.move(joint,x,y,z)` | add a shift. `rig.move('base',0,-1,0)` crouches: the feet stay down and the knees bend |
| `rig.hold(joint,quaternion,w)` | replace the joint's own turn, and what is below in the stack, by this one |
| `rig.kick(joint,x,y,z)` | like `turn`, but the aim does not see it and does not correct it. For recoil |
| `rig.take(what,w)` | fade out everything below in the stack by the share w, before you add your own. `what` is a region, a joint, or a list. Aiming stays |
| `rig.blend(()=>{...})` | the turns written inside are added up as angles and make one turn. Use it to fade from one clip into another: half of a big turn after half of the same turn is not that turn |
| `rig.unaim(what,w)` | fade out the aiming of these joints as well |
| `rig.free(w)` | hands let go of what they hold, a knee of the floor. `take` does not do that |
| `rig.foot(side,{at,turn,space,knee},w)` | the goal of an ankle, with its full rotation, and the direction the knee points: `space:'world'`, or `'body'` (model coordinates, from the middle between the feet). Without it the walk decides |
| `rig.hang(side,w)` | the leg stops standing on its foot and hangs from the hip. Bend it with `rig.turn('hip.L',...)`, `'knee.L'`, `'ankle.L'` |
| `rig.hand(side,{at,turn,space,elbow},w)` | the goal of a wrist: on the floor, on a gun, on a knee. `space` also takes a joint name, for a point that rides on it. `fore`, a Quaternion, sets the full turn of the forearm, for an arm that locks onto something |
| `rig.root({at,turn},w)` | the middle of the hips in the world, with its full rotation (a Quaternion or three angles). For falls and for being thrown. The arms, chest and head keep hanging from it |
| `rig.has(joint)` | whether this mech has the joint. A wrong name in any other call is an error |
| `rig.noise(k,hz)` | a smooth value from -1 to 1 for channel k |
| `rig.floor(soft)` | lift the body so that no part of the real model goes below the floor. Use it whenever something besides the feet comes near the ground. With `soft` metres it slows down before it touches |
| `rig.kneel(part,w)` | rest the body on one part, such as the shoe of a knee: it never sinks in, and with a full share it never lifts off either |
| `rig.bare(w)` | the arms and the head already move by their own weight, as in a fall: `follow` does not swing them as well |

Regions: `hips`, `torso`, `head`, `armL`, `armR`, `legL`, `legR`, `gear` (all joints a mech added itself), `all`.

`space` for feet and hands: `'world'`; `'body'`, model coordinates that rise with a jump; a joint name, for a point of the rest pose that rides on that joint; or `{part:'rifle'}`, for a point in the coordinates of a piece of gear. The size of the mech scales only the first two. The right arm is solved before the left, so the left hand can work on a gun in the right one.

Height from jumping always stays. To leave a foot where your motion put it, call `drive.walker.plant(side,{at,yaw})` and the walk goes on from there. `drive.walker.ask(side,{at,yaw,time,lift})` asks for one step to a place in the world, for a stumble or a stance; it goes before the walk's own steps.

## Key poses
```js
import {clip} from './clip.js'
const kneel=clip({
  keys:[                                              // seconds. The first and the last key are the pose below when they are empty
    {t:0},
    {t:.45,ease:'in',base:{move:[0,-1.6,.3],turn:[.25,0,0]},chest:[.2,0,0],foot:{R:{at:[-2.2,.9,-2.6],turn:[1.1,0,0]}}},
    {t:.6,ease:'hit',base:{move:[0,-2.1,.3],turn:[.3,0,0]},hand:{L:{at:[2,.4,3]}}},
    {t:1.8}
  ],
  marks:[[.6,'knee']]                                 // reported by `drive.mark(name)` as the event `motion {who,mark}` for sound, dust and camera
})
kneel.pose(rig,t,{w:1,mirror:false,size:1})           // mirror swaps left and right, size scales the metres
kneel.pose(rig,t,{add:true})                          // only adds, takes nothing over
const run=kneel.start({tempo:drive.tempo,size:drive.size})
for(const m of run.step(dt))drive.mark(m)             // in step(). run.pose(rig,w) in pose(), run.done at the end
```
`ease` is how the key is reached: `flow` (default, passes through without stopping), `soft`, `in`, `out`, `hit` (arrives at full speed and stops dead), `line`, `hold`. A joint takes three angles, or `{turn,move,kick}` with any of the three; a `kick` is not seen by the aim, so a gun can tip for a reload and is on target again when it comes back. A clip takes over exactly the joints that it names. Lengths are for a mech of Kestrel's size; `drive.size` is this mech's.

## What the drive offers
| Name | Meaning |
| --- | --- |
| `drive.joints[name]` | `{p,q}` in the model frame, from the last pose |
| `drive.jointVelocity(name)` | how fast a joint moves through the world, m/s |
| `drive.mark(name,{...})` | report a moment as the event `motion {who,mark}` |
| `drive.deck` | height of the floor under this mech, 0 unless it stands on a lift |
| `drive.place({at,yaw,altitude,vy,deck})` | move it at a cut. Its clocks run on, and nothing swings or steps because of it |
| `drive.staggered`, `drive.fallen` | set by the `reactions` layer: the seconds left |
| `drive.strain`, `drive.worn` | set by the rules: how far each piece of machinery is gone (`strain.k`, from 0 to 1), and the whole mech |
| `drive.ails` | set by the `limp` layer for the walk: what each leg can no longer do, eased, see `limp.js` |
| `drive.walker.plant`, `.ask`, `.leg(side)` | see above. A leg has `sole` (world), `roll`, `load` (its share of the weight) |

Marks so far: `slap` (the toes come down after the heel, with `leg`), `skid` (feet on the floor while it still slides, with `speed`).

## How a mech carries itself
`carriage.js` moves the body over the real footprints, with the same few rules for a stride, a side step, a turn and a stop. What differs from mech to mech is a table of numbers in its own `manner.js`, explained line by line at the top of `carriage.js`:

- `poses` holds small turns of any joint for `stand`, `walk`, `dash` and `air`, for a hunch, a raised gun or an arm that trails. A row is `[x,y,z]`, or `{turn,move}`. They fade into each other by themselves. While the mech aims, `handling.js` has the arms, and in a stance it has the whole body.
- While its guns point at something, so all through a fight, the body stays level and the legs do the work: it keeps 30% of the sway of its walk and 60% of the lean on its thrusters. With the guns up or down, a burst starts with a quarter of `dash`, the lean and the pose alike, and has all of it after a second and a half. The shove when it sets off, `push`, comes on top. The full roll is for entrances and for a limp. The four numbers are `CALM`, `EASY`, `LONG` and `SHORT` in `carriage.js`, the same for every mech. Stiletto's slide in `skate.js` leans under half as far then, by its own `CALM`.
- `habits` is what it does while it stands: where the weight goes, where it looks, and a small pose. One follows the other, and any motion ends them. A look is quick, or even over `over` seconds. `pace` is how fast the pose comes.
- `sink`, `crouch` and `dig` are how low the hips are at rest, in a walk and when it brakes. `gaze`, `glance` and `scan` are where the head looks on the way. `carry` is how far the arms come up in a deep crouch, and `hang` how much of the roll of the chest they leave to it.
- `loose` changes how parts swing, by the kinds in `follow.js` or by the name of a joint. Plates, pods and barrels are bolted on: a hard jolt moves them once, and they rest. With a `damp` below .5 they would jiggle after every step. What sits on a loose part goes with it. Only a part on a worn mount swings to and fro, so that shows the damage.

Step timing and the path of the foot are in `chassis.gait`:

| Field | What it does |
| --- | --- |
| `time`, `rest`, `start` | seconds for a swing, for the beat with both feet down, and before the first step |
| `lift`, `arch` | clearance of a small step, and what a full stride adds, metres |
| `toe` | how much it lands on the heel, radians. Negative lands on the toes |
| `stamp` | how late and hard the foot falls. 2.4 is Kestrel, 4 stamps, 2 sets it down softly |
| `peel` | how far the back heel comes up before the foot leaves |
| `narrow` | how much closer to the middle line the feet land in a walk, as a share |
| `bow` | how far the swinging foot goes out round the other leg |
| `stand` | where the feet stand at rest: `{L:{at:[x,z],yaw},R:{...}}`, metres at Kestrel's size from the rest pose |
| `gather` | how fast the legs come to their place in the air and on thrusters |
| `brake` | how far ahead the front foot goes in a skid, metres |
| `slack` | how far a foot may stand from its place before the mech takes another step, metres |

## Worn machinery
`limp.js` reads `drive.strain` and nothing else from the rules. Every motion grows with the wear from the first bit on, and goes when the crew has mended the piece. It has no stages. The hit volumes follow the same pose, and the aim corrects all of it.

| Worn piece | What it does to the body |
| --- | --- |
| knee | The hips sink onto that side in every step, no faster than their weight pulls, and are heaved up over the good leg. The knee folds late, caves in and trembles. The good leg hurries past, so the mech stands on the bad one only briefly. At rest the weight is on the good leg, and the bad knee gives way slowly until the mech pushes itself up again. A landing, a hard stop and the kick of its own guns drive it in |
| hip | The hips turn to throw the leg, which goes round in a bow and lands short. The chest leans over the bad side |
| ankle | Nothing holds the foot. In the air its toes hang down and scrape, they land first, and the heel slaps down after them. It stands turned out, and slides on when the mech brakes. The hips stay level, unlike on a bad knee |
| both legs | Feet wide apart, hips low, chest forward, short steps with a pause after each |
| gyro | The body leans, falls a little further, notices late and catches itself too hard. The feet go out after it. It turns on when the feet have stopped |
| thruster | It hangs down on the dead side, yaws and corrects, and that leg trails |
| reactor | The chest folds and the arms hang. A `stutter` event takes the power away for a moment |
| optics | The head sinks, jerks up and looks to the wrong side |

How far each mech goes with it is the row `limp` in `poise.js`: Thunderhead grinds on, Stiletto hops, Longreach vaults over the bad leg, Broadside throws its trunk and arms over, Kestrel hides behind the shield. A new mech needs no row.

The step itself is in `legs.js`: a bad leg swings slowly and is stood on briefly. `walker.taut` is how close a leg is to its full length. The steps get quicker then, so that slow legs never pull the hips down.

A stumble and a fall to one knee ask `weak(drive)` which knee folds.

To see it without a battle: `wound(drive,{'knee.L':.7})` from `tools/motion/wound.mjs`, in the `start` of a play.

## Weight
`drive.tempo` is 1 for Kestrel's 40 t, about 1.2 for Thunderhead and .85 for Stiletto: multiply your seconds by it. `import {Spring} from './spring.js'`: `spring.step(goal,dt)`, `spring.kick(v)`, made with `new Spring({hz,damp})`. Don't animate loose parts, plates or the lag of arms and head behind the body: `follow` does it for whatever you do, from the real motion.

## Looking at it
```sh
node tools/motion.mjs --mech=kestrel --play=walk            # a strip of frames and an mp4 in checks/
node tools/motion.mjs --mech=kestrel --script=mine.mjs      # your own input and events
```
`--play` takes the names in `tools/motion/plays.mjs`: idle, walk, start, stop, back, strafe, turn, curve, boost, dodge, jump, leap, tour. A script exports a play as its default: `{seconds, input(t,drive), start?(drive), step?(t,drive), options?, view?}`; use `start` and `step` to send events with `drive.hear({...})` or to push the mech. `--view=side,front,quarter,back,high`, `--zoom=1.5`, `--frames=12`, `--size=640x640`, `--strip` for the strip alone, `--measure` for the numbers alone, `--mech=all`.

It also prints what the eye misses: feet that slide, joints that jump, parts that go through the floor. A push above 30 m/s or a turn above 2000 rad/s² is a jerk that everyone sees.

`node tools/feet-test.mjs` runs all mechs through changes of mind, hits, stances and side steps, and fails when a foot jumps, stands in the other one, or pulls the hips down. It does the same with worn machinery, and checks that a bad knee dips in every step, deeper the more it is worn, and leaves no trace when it is mended. Words after the name run only the tests with these words. Run it after any change to feet or stances.

The signals `boost`, `thrust`, `veer` and `haul` ease in and out, so a table that hangs on them never jerks. `drive.boost` is the real push of the thrusters.
