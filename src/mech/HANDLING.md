# How a mech uses its guns

## In one paragraph
`handling.js` is one layer of the animation ([ANIMATION.md](ANIMATION.md)). It moves the body behind the guns: squaring up, winding up, the kick, the reload, the swap at the rack, and the way into and out of the stance. The rules own every time and every number. The layer reads their clocks and shows them. What one mech does is a table in `src/mechs/<id>/handling.js`, and a mech without that table still gets the kick, the swap and the look.

## Who moves what
| Motion | File |
| --- | --- |
| The gun follows its target like a heavy thing on a motor | `servo.js` |
| The kick runs through gun, arm, chest and hips | `kickback.js` |
| Worn arms hang, are heaved up and shake. Bent barrels | `slack.js` |
| Poses of the four phases of a gun swap | `handover.js` |
| The arm takes hold of the gun in the rack | `reach.js`, `meet()` |
| Everything of one mech | `src/mechs/<id>/handling.js` |
| Moving parts of the gun itself: slides, barrels, shutters, spades | the mech's `mech.js`, on signals |

## The table of a mech
```js
export const handling={
  kick:{arm:[2.4,.5,.7,.1],chest:[1.6,.42,1.4],hips:[1.1,.42,2,.5],head:.6},
  ready:clip({keys:[{t:0},{t:1,...guard}]}),
  guns:{pike:{wind:clip(...),reload:clip(...)}},
  thump:.07,
  brace:{in:clip(...),out:clip(...)},
  vent:clip(...),
  swap:{wake:clip(...)}
}
```
| Field | Meaning |
| --- | --- |
| `kick.arm`, `kick.gear` | hertz, damping, metres that the gun runs back, radians that the muzzle climbs. `gear` is for guns on the back or the chest |
| `kick.chest` | hertz, damping, how much a shot above or beside the waist twists it |
| `kick.hips` | hertz, damping, how far they are shoved, how much of that goes down |
| `kick.head` | how much of the turn of the chest the head takes back |
| `kick.hold` | how much of it the arms take back, so that the gun keeps its line while the body gives. High for guns that never stop firing |
| `ready` | what the body adds while it has a target, at `t` 1 |
| `guns.<id>.wind` | clip over the windup, 0 to 1. After the shot its last pose fades out by itself, over what `salvo` and `reload` add |
| `guns.<id>.salvo` | clip over a burst, 0 at the first shot and 1 at the last. `reload` has to begin with the pose it ends in |
| `guns.<id>.reload` | clip over the wait for the next shot, 0 to 1. `dug` scales it in the stance |
| `guns.<id>.jam` | clip over the time that the gun is jammed, 0 to 1. The same drive that moves it in a fight does it: the breech is pounded on the hip, a slide is torn back |
| `guns.<id>.full` | `{jam:clip,reload:clip}`: what it does instead when the other hand holds a gun as well. Longreach tears back the slide of its rifle with a free left hand, and pounds the butt on its hip when there is a gun in it |
| `guns.<id>.cycle` | `{open:keys,recoil:keys}`: which moving parts of the gun work during the jam. The keys are like those of `open` |
| `guns.<id>.burn`, `shake` | the pose while a beam burns, at `t` 1, and how many radians the arm trembles |
| `guns.<id>.open`, `load` | `[t,level]` keys over the same wait. They drive the signals `open.<id>` and `load.<id>`. Every gun in the table also gets `reload.<id>`, which runs from 0 at the shot to 1 when the next one can go |
| `guns.<id>.ram` | `{at,kick,from,thump}`: a shell is rammed home at `at`, and the body feels it |
| `thump` | metres that the hips drop when the stance locks |
| `knee` | the part that a kneeling mech comes down on, or a list: the first one that is still on the mech. The floor stops it dead, the chest folds over the blow, and from then until it rises the hips ride over the planted knee, whatever the kick does to the rest. It reports `motion` with the mark `knee` and the `speed` it hit with |
| `brace.in`, `brace.out` | clips over the way down and the way up. `t` 1 is the finished stance. With `bite` in the rules, 1 to 2 is the bite |
| `body` | for a stance that clips can't show: `drive=>({reset,step(dt,input),pose(rig,signals),share})`. It poses the whole body itself, and `share`, 0 to 1, tells how much of the body is its own. Stiletto's slide is one (`src/mechs/stiletto/skate.js`) |
| `brace.firm` | joints that stop swinging in the stance, with all that hangs from them: a shield that stands on the floor |
| `brace.ready` | how much of `ready` stays in the stance, .35 if you leave it out. 0 when the stance puts an arm in an exact place |
| `limp` | `{L:{joint:[x,y,z]}}`: how an arm hangs when its shoulder is dead, in radians from the rest pose. For an arm that carries something long or wide. The rest hang straight down |
| `vent` | the pose while it vents heat, at `t` 1 |
| `swap` | own clips in place of the shared `drop`, `reach`, `lock` and `wake` |

`kick` is measured at a third of what the body can take standing. Bigger and smaller shots scale from there by the `impulse` of the weapon, and the limit of the stance makes the body stiffer.

## Any gun, either hand
Everything is written once, for the right hand. For a gun in the left hand the clips are played in a mirror.

- `rowOf(mech,id)` in `carried.js` puts the row of a weapon together, field by field. What the mech says in its own `guns` goes before what the item brings along as `handling`, and that before what everybody does. A gun that says nothing about jams is thrown against the end of the arm's reach, which works for any of them.
- A mech names a gun by its item (`breach`) to say it for both hands. The id of the weapon (`breachL`) is for one hand alone, and is not mirrored.
- `ready`, `vent` and the clips of `brace` are written for a left hand that is free. As soon as it holds a gun, the left arm does what the right one does.
- A hand that holds something never takes hold of anything else: `hand` goals of a `jam` or a `reload` are left out for it. Write a `full` clip where the move needs that hand.
- The hand that takes guns from a rack is `mech.hand`, and `mech.other` keeps what the class was built with. The clips of the swap follow that side, and a hand that lay on a knee lets go of it first.
- The body leans against the difference between what its two hands carry.

## Worn arms and guns
The rules wear out the machinery ([Armour and machinery](../combat/README.md#armour-and-machinery)). `drive.strain.k[id]` says how much of a piece is gone, from 0 to 1, and everything below grows with it. Nothing starts at a stage.

| Hurt | What you see | File |
| --- | --- | --- |
| `shoulder` | At rest the arm hangs. To aim, the chest leans back and heaves it up, late. The gun is carried low and close to the body. It sinks between shots, sticks, and breaks loose with a jolt. A shot throws it further and it comes back slower. The plate over the shoulder sinks with it. A shield goes down beside the leg, and shots pass where it was | `slack.js`, `servo.js`, `kickback.js`, `follow.js` |
| `elbow` | The forearm shakes, most of all while it holds the gun up and right after a shot | `slack.js` |
| `motor` | A turret turns in fits, leans over to its side and nods under its line. A dead one hangs | `servo.js`, `slack.js` |
| `barrel` | It is bent, seven times as far as its shots go astray, and to the same side. The aim does not know | `slack.js` |
| `feed` | The clip of the reload runs as slowly as the reload. In a jam the mech works the gun free with `jam` and is back on its target when the rules say `cleared`. A swap, a stun or the loss of the gun ends it half way | `handling.js`, the table of the mech |
| `feed` of a launcher | A rocket that does not leave coughs in its tube and jerks the launcher forward. The salvo has holes | `handling.js` |

- The aim sees the hang, the heave and the sag, and points the gun in spite of them. The rest is a `kick`: the aim does not take it back, and shots do not go wrong because of it. What a worn part does to the shots is in the rules.
- A gun needs a joint for its barrel, and the muzzle has to sit on it. Else the whole gun bends at the wrist. Give it a name with a colon, like `tube.L:front`: `follow` leaves those alone.
- Look at one with `f.wound({'shoulder.R':1})`.

## Rules of thumb
- A clip adds to what is below it, so an empty key means no change. Leave the legs to the walk: shift `base` and the knees follow.
- Look for the biggest turn of a joint in one tick. A shot may do 10 degrees, a body that moves itself 5. More is a key that is too close to the next one, or a clip that begins in a pose instead of from nothing.
- A trunk of 50 tonnes that turns faster than 100 degrees a second looks like a toy, unless something hit it. `ease:'out'` starts at full speed: keep it for blows.
- Use `kick:[x,y,z]` in a clip for a swing that must take the gun off its target. `turn` on an arm that aims is taken back by the aim.
- The motors of an arm turn at 2 to 4 radians a second. A body that whips round faster drags the gun off its target, so the pose has to turn the shoulders the other way by as much. `skate.js` does it with `bearing()`: the line to the target before and after the turn of the body.
- Heavy mechs get lower hertz and more reach. Never raise the damping above .6: the swing back is what sells the weight.
- The gun in the hand never goes through the floor. The forearm lifts it `CLEAR` metres above it, whatever a clip or a kick asks for.
- `swap.dock` moves with the mech. `meet()` solves the forearm onto it on every tick and leans the hips when the arm is too short.

## Aim and hits
`drive.servo()` points the guns, and it measures the pose without the kick. A shot leaves from where the muzzle is seen, along `drive.bore(mount)`, the line without the kick. So a body that is rocked by its own cannon looks the part and still hits what it aimed at.

## Checks
`node tools/handling-test.mjs` checks the kick, the reloads, the worn arms and the jams. `node tools/swap-test.mjs` checks that the arm meets the gun. `npm run check -- <id> --fast` checks that every gun still hits from every range. `node tools/motion.mjs` films a motion.
