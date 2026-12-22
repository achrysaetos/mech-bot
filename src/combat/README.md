# The combat interface

A `Battle` runs a fight at 120 steps a second. It needs no browser, no geometry and no scene. The page draws what it reports, and a test or a tournament can run it alone. The same seed and the same inputs always give the same fight.

```js
import {Battle} from './battle.js'

const battle=new Battle({
  seed:7,
  arena:{radius:79,solids:[{at:[12,0],size:[6,9,6],yaw:.3},{at:[-20,8],r:2,height:14}]},
  fighters:[{mech:kestrel,team:0,at:[0,-30],yaw:0},{mech:other,team:1,at:[0,30],yaw:Math.PI}]
})
const events=battle.step([inputForFighter0,inputForFighter1])   // call 120 times per second
```

## Inputs

One plain object per fighter and step. Leave out what is not pressed.

| Field | Meaning |
| --- | --- |
| `forward`, `side`, `steer` | -1 to 1. `side` and `steer` are positive to the mech's left |
| `boost`, `jump` | true while held |
| `aim` | World point `[x,y,z]` to point the weapons at, or null |
| `target` | Fighter id for guided missiles. Without it they pick the enemy nearest the line of fire |
| `primary`, `secondary`, `special` | true while the trigger is held |

These are the fields the pilot page already uses, with aiming and triggers added, so keyboard, touch and computer pilots look the same to a battle.

## Weapons

```js
mounts:{muzzle:{part:'rifle',at:[0,0,5.5],dir:[0,0,1]}},
weapons:{rifle:{name:'Long rifle',kind:'shell',slot:'primary',mount:'muzzle',damage:38,cooldown:.85,speed:150,range:130}}
```

`slot` is the trigger: `primary`, `secondary` or `special`. Several weapons can share one. `mount` can be a list, and shots take turns through it.

| Kind | Needs | What it does |
| --- | --- | --- |
| `shell` | `speed`, `range` | A travelling shot. `drop` in m/s² makes it arc, and the barrel is then raised to reach the aim point |
| `beam` | `range` | Hits at once |
| `missile` | `speed`, `range`, `homing` in rad/s | Turns towards its target |
| `melee` | `reach`, `windup`, `active` | Strikes along `reach` metres from the mount while active. Animate it with `strike.<id>`. Each enemy is hit once per swing |
| `mine` | `trigger` radius, `life` | Left on the floor under the mount. Live after `arm` seconds |
| `ram` | `min` closing speed | No trigger. `damage` is per m/s above `min`, when it runs into an enemy nose first |

All kinds need `damage` and `cooldown` in seconds. Optional for all: `heat`, `shove` in m/s (negative pulls), `splash` radius, `stun` in seconds, `slow:{factor,time}`, `leaves:{radius,time,dps,slow}` for a burning pool, `radius` of the shot, `kick`. Optional for guns: `burst` and `gap`, `spread` in radians, and `gimbal`, how far a shot may leave the barrel line to meet the aim point.

## Health and hit volumes

```js
zones:{
  core:{hp:420,vital:true,armor:{front:.8,rear:1.3},parts:['hull']},
  armR:{hp:190,sheds:true,weapons:['rifle'],parts:['upperarm.R','rifle']},
  legL:{hp:210,parts:['thigh.L','shin.L'],lost:{speed:.55,turn:.7,jump:false}}
},
hit:[
  {zone:'core',part:'hull',box:[[0,7,0],[3.4,2,3]]},             // centre and full size, optional turn
  {zone:'armR',part:'rifle',capsule:[[0,0,0],[0,0,5]],r:.3}      // two ends and a radius
]
```

A mech goes down when a `vital` zone reaches 0. When any other zone reaches 0, its `weapons` stop working and `lost` scales its speed and turning. A zone that `sheds` breaks off: its parts disappear and shots pass through. A lost zone that stays on passes half of later damage to the core. `armor` multiplies damage by the side it came from: `front`, `side`, `rear` or `top`.

Hit volumes move with the joint of their part. Use one volume per moving part, so that a gap in the body is a gap for shots too.

## Events

`step` returns what happened, in order. Every event has `type` and `time` in seconds. Positions are world coordinates in metres. `who` is the fighter it happened to or who did it, and `by` is the attacker.

| Type | Fields |
| --- | --- |
| `fire` | `who, weapon, mount, at, dir` |
| `beam` | `who, weapon, from, to` |
| `swing` | `who, weapon` |
| `impact` | `who, weapon, shot, at, splash`: a shot met the floor or scenery, or exploded |
| `fade` | `shot, at`: a shot ran out of range, or a field ran out |
| `field` | `field, kind, who, weapon, at, radius, life`: a mine or a pool appeared |
| `hit` | `who, by, weapon, shot, zone, side, damage, hp, at` |
| `hinder` | `who, by, stun, slow` |
| `zone` | `who, by, zone, sheds, at`: a zone was lost |
| `down` | `who, by, at` |
| `overheat`, `cooled` | `who` |
| `step`, `jump`, `land` | `who, at` |
| `end` | `team`: the winner, or null for a draw |

## State

- `battle.fighters[i]` has `alive`, `health` (1 to 0), `heat`, `overheated`, `stun`, `slow`, `zones`, `weapons`, `centre` (the point to aim at), `volumes` and `drive`. `drive` has `pos`, `yaw`, `altitude`, `vel` and the solved joints.
- `battle.shots` are the shots in flight, each with `id`, `at`, `vel`, `kind`, `weapon` and `who`. `battle.fields` are the mines and pools.
- `battle.snapshot()` is all of it as plain data, for a scoreboard, a log or a network message.

To draw a fighter, give its drive to a mech view: `view.apply(battle.fighters[i].drive)`.
