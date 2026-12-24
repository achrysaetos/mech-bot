# The combat interface

A `Battle` runs a fight at 120 steps a second. It needs no browser, no geometry and no scene. The page draws what it reports, and a test or a tournament can run it alone. The same seed and the same inputs always give the same fight.

```js
import {Battle} from './battle.js'

const battle=new Battle({
  seed:7,
  toughness:2,                                                  // multiplies all health. 1 by default
  parts:1.5,                                                    // the same for all but the core. As `toughness` by default
  arena:{radius:116,solids:[{at:[12,0],size:[6,9,6],yaw:.3},{at:[-20,8],r:2,height:14}]},
  fighters:[{mech:kestrel,team:0,at:[0,-30],yaw:0},{mech:other,team:1,at:[0,30],yaw:Math.PI}]
})
const events=battle.step([inputForFighter0,inputForFighter1])   // call 120 times per second
```

`at` is `[x,z]` in metres, and yaw 0 faces +Z. Give every fighter its own `at`. A mech cannot stand on scenery and slides off it. `battle.arena.radius` can change during a fight.

## Inputs

One plain object per fighter and step. Leave out what is not pressed.

| Field | Meaning |
| --- | --- |
| `forward`, `side`, `steer` | -1 to 1. `side` and `steer` are positive to the mech's left |
| `boost`, `jump` | true while held |
| `aim` | World point `[x,y,z]` to point every weapon at, or null |
| `target` | Fighter id for guided missiles. Without it they pick the enemy nearest the line of fire, up to 50 degrees off it, or fly straight |
| `primary`, `secondary`, `special` | true while the trigger is held |
| `brace` | true for as long as the pilot wants the mech's stance. Boosting or jumping lets go of it, but not while a shot that needs the stance winds up. A mech that was thrown out of it goes back in while this stays true |
| `vent` | true for as long as the pilot wants the heat vents open |
| `hip`, `back` | true while the button is held. What a mech wears there answers to each new press: a canister of smoke goes up, a charge flies or all of them go off, the anti-missile gun starts or stops |
| `swap` | true to change the right-arm gun at a rack. See below |

The pilot page already uses these fields without the aim and the triggers. Keyboard, touch and computer pilots look the same to a battle.

The battle does not lead a target. A pilot aims ahead for the weapon it is about to fire. Aim a few metres off now and then, because a pilot that always hits `centre` never takes off a limb.

## Weapons

```js
mounts:{muzzle:{part:'rifle',at:[0,0,5.5],dir:[0,0,1]}},
weapons:{rifle:{name:'Long rifle',kind:'shell',slot:'primary',mount:'muzzle',damage:38,cooldown:.85,speed:150,range:130}}
```

A mount called `case.<weapon>` is where a gun throws out its empty case. The case then leaves when the signal `open.<weapon>` says that the breech is open, not with the shot.

`slot` is the trigger: `primary`, `secondary`, `special`, `hip` or `back`. Several weapons can share one. `mount` can be a list. The mounts take turns, or with `pick:'aimed'` the one that points closest to the aim point fires. A melee weapon strikes with all its mounts at once.

| Kind | Needs | What it does |
| --- | --- | --- |
| `shell` | `speed`, `range` | A travelling shot. `range` is the length of its path. `drop` in m/s² makes it fall, and the barrel rises to reach the aim point. `lob:true` takes the higher of the two arcs, over cover. The barrel then needs about 80 degrees of elevation, and the range about twice the distance |
| `beam` | `range` | Hits at once |
| `missile` | `speed`, `range`, `homing` in rad/s | Turns towards its target |
| `melee` | `reach`, `windup`, `active` | Strikes along `reach` metres from the mount while active. Each enemy is hit once per swing |
| `slam` | `windup`, `leap` in m/s, `splash` | Leaps, and strikes everything within `splash` metres of where it lands. No mount. A mech that has lost its jump cannot do it |
| `mine` | `trigger` radius, `life` | Left on the floor under the mount. It strikes the nearest enemy in reach, and `splash` is `trigger` + 3 unless you set it |
| `ram` | `min` closing speed | No trigger and no mount. `damage` is per m/s above `min`, when it runs into an enemy nose first |
| `gear` | | It hangs on no trigger. The rules of the item fire its rounds, with `battle.stray(line,spread)` for their scatter |

All kinds need `damage`, and `cooldown` in seconds. The cooldown starts after the last shot of a burst, or after a swing has recovered. Optional fields:

| Field | Default | Meaning |
| --- | --- | --- |
| `heat` | 0 | Heat per use. At 100 the mech overheats and cannot start an attack until it is down to 40 |
| `windup` | 0 | Seconds between the trigger and the shot of a gun, so that an enemy can see it coming. A stun cancels it |
| `burst`, `gap` | 1, .1 | Shots per pull of the trigger, and the seconds between them |
| `spread` | 0 | Radians of scatter |
| `fuse` | none | Metres. A flak shell bursts when it passes this close to a mech, a missile or a drone. The rule is in [flak/rules.js](../armory/items/flak/rules.js) |
| `pellets` | none | Balls in one shot of a shell, each with the full `damage` and its own scatter |
| `cut` | none | A beam burst that stays on one part hurts it up to this many times harder, once the plate on that side is gone. Not a vital part |
| `blast` | none | `{length,angle,damage}`: what comes out of the back of a tube |
| `back` | 2.4 and more | Metres from the mouth of a launcher to where its fire leaves behind it. With 0 a charge throws the missile out and its motor lights in the air |
| `gimbal` | .12 | Radians that a shot may leave the barrel line to meet the aim point |
| `radius` | .18 | Radius of the shot, or thickness of the blade |
| `splash` | 0 | Metres. Damage falls to nothing at this distance |
| `shove` | 0 | Metres that a hit slides a mech of mass 1. Negative pulls |
| `impulse` | shells .3 × `damage`, missiles .02 × | The kick on the mech that fires, in kN·s a shot. See [Recoil](#recoil) |
| `brace` | 0 | The trigger puts the mech into its stance first. Once it winds up, the mech is committed to the shot. It stays there this many seconds after it |
| `stun` | 0 | Seconds. A stunned mech cannot move, aim or fire. A burst or a swing in progress stops, and its cooldown starts |
| `slow` | none | `{factor,time}`. The strongest one counts |
| `leaves` | none | `{radius,time,dps,slow}` for a burning pool, or `{mine:true,trigger,life,damage}`. `chance` makes it happen only sometimes |
| `throws` | none | A zone that flies off as the shot and is gone until the shot is back. For a shield that is thrown. `returns:true` alone makes a shot come back. Both need a shell or a missile without a burst |
| `arm`, `recover`, `kick` | 1, .3, .3 | Seconds until a mine is live, for a mech to lower its arm after an attack, and for the `recoil` signal to fade |

Kestrel deals about 55 damage a second to another Kestrel at 40 m with every trigger held, heat included, and its core has 420 health. Stay near that ratio. `npm run check -- <id>` prints what each weapon does.

## Fire

`rules:fire` on an item, from [fire.js](fire.js), adds burning fuel to a battle. The stream itself does no damage. Whatever burns does.

- A gob that hits a mech leaves its `fuel`, in seconds, on that part. Up to 4 seconds fit on one part, so a sweep over several parts burns more than one spot. Each burning part takes `BURN` damage a second and heats the mech. Fire alone gets it to 80 of 100. Its own guns do the rest.
- The wind of a dash or a jump blows the fuel off up to four times as fast.
- A shield stops the gob, but part of the fuel splashes on to what is behind it.
- A gob that meets a wall at an angle runs along it, and once more along the next one. On the floor it feeds a patch, a field of the kind `fire`. A patch burns the legs of whoever walks through it, also of the mech that laid it. Smoke does not stop it and a mech in the air does not feel it.
- `fighter.fire` has the seconds of fuel on each burning zone, and `fighter.burning` is their sum.

| Weapon field | Meaning |
| --- | --- |
| `round:'fuel'`, `fuel` | A shot of this shell is a gob with so many seconds of fuel. Its `damage` is `BURN` times `fuel`, for whoever counts |
| `floor` | `[add,most]`: the seconds that a gob adds to the patch it lands on, and the most that a patch lasts |
| `tank` | `{lasts,fills,least}`: seconds of spray until the pressure is gone, seconds until it is back, and the speed of the stream without it, as a share |
| `spills` | `{count,speed,fuel,floor}`: a shell that bursts and throws so many gobs around |

Signals for the model of a gun with a `tank`: `open.<weapon>` is the valve, `tray.<weapon>` the pressure that is used up and `lift.<weapon>` the heat of the nozzle.

## Recoil

Every shot kicks the mech that fires it, by its `impulse`. Mass 1 is 40 tonnes, and a standing mech takes .9 kN·s a tonne: 36 for Kestrel, 54 for Thunderhead. The body rocks by the share of that limit. Above it, the mech is thrown back .8 m and 3.5 m for each limit more, stumbles for a moment and loses its stance. A shot above .4 of the limit leaves the body rocking for a few seconds, and the next shot of that size adds to it: Thunderhead can fire one howitzer standing, but both together only dug in. A stance raises the limit. A shot that needs the stance can share a mount with a plain one on another trigger. Then they are one barrel: it fires one of them at a time and reloads after every shot, so a rifle can't break the stance that its own charged shot waits for. The big shot takes its stance and winds up while the barrel reloads. In the air and on thrusters nothing holds a mech. A kick within the limit pushes it 2.2 times as far, one above the limit as far as on its feet, and it never stumbles.

A mech declares its stance in `brace`, see [Building a mech](../mechs/README.md#the-stance).

## Heat

Guns, thrusters and jumps draw on one budget of 100, so nobody can fire everything while boosting. The numbers are `HEAT` in [heat.js](heat.js).

- A shot costs its `heat`. Lighting the thrusters costs 7 and a jump 8.
- A mech loses `cooling` per second, and nothing at all while its thrusters burn.
- `vent` opens the hatches and dumps 55 a second. They open from 15 heat up and stay open for at least 0.6 seconds. A mech can walk with open hatches, but it can't shoot, boost or jump.
- At 100 it overheats: the same helplessness, at normal cooling, until it is down to 40.
- Open hatches and an overheated mech take half as much damage again from others.

## Aim

`f.spread` is the radius in radians of the circle that the next shot falls in, on top of the gun's own `spread`. It is small for a mech that stands or walks. Boosting, flying, the kick of its own guns and hits open it at once, and it closes over about a second. A stance can make it smaller. The numbers are `AIM` in [aim.js](aim.js). Missiles, mines and blades ignore it.

## Health and hit volumes

```js
zones:{
  core:{hp:420,vital:true,armor:{front:.8,rear:1.3},parts:['hull']},
  armR:{hp:190,sheds:true,weapons:['rifle'],parts:['upperarm.R','rifle']},
  legL:{hp:210,parts:['thigh.L','shin.L'],lost:{speed:.45,turn:.7,jump:false}}
},
hit:[
  {zone:'core',part:'hull',box:[[0,7,0],[3.4,2,3]]},             // centre and full size, optional turn
  {zone:'armR',part:'rifle',capsule:[[0,0,0],[0,0,5]],r:.3}      // two ends and a radius
]
```

A zone also has armour plate and machinery, which decide how well it works long before it is lost. See [Armour and machinery](#armour-and-machinery).

A mech goes down when a `vital` zone reaches 0. When any other zone reaches 0, its `weapons` stop working and `lost` scales its speed and turning. `lost:{feed:{gun:1.8}}` makes that gun wait 1.8 times as long between bursts, for a zone that feeds it. A zone that `sheds` breaks off: its parts disappear and shots pass through. A zone with `bolted:true`, such as Kestrel's shield, is a loose piece of armour. What is more than it has left goes on along the same line into whatever is behind it. A plate with `over:1.1` counts as struck even where the hit volume of the hull or a limb reaches up to 1.1 m out past it. A shield or a gun in front of it still takes the shot. `on` is then the zone of the body that it lies on, and it is lost with that when it breaks off. A lost zone that stays on passes half of later damage to the core. `armor` multiplies damage by the side it came from: `front`, `side`, `rear` or `top`.

Hit volumes move with the joint of their part. Use one volume per moving part, so that a gap in the body is a gap for shots too.

## Armour and machinery

The health of a zone is its structure. What the pilot notices is what sits inside it. Every zone with machinery has armour plate on each side, and the machinery sits at a real place behind it: the knee in the knee, the reactor in the chest, the loader at the back of the gun. [wear.js](wear.js) has the rules and all numbers, [mech/works.js](../mech/works.js) the usual set that a mech gets from its joints, jets and guns.

1. A hit meets the plate of the side it came from. The legs look where the hips look. The chest, the arms, the head and all that hangs on them look where the chest looks, so a pilot can turn a hole away and still aim. The plate wears by the damage of the shot. While it holds, it takes up to a seventh off the structure, and a quarter of the shot gets through to the machinery, three fifths when the plate is about to go.
2. When a plate has nothing left, a `breach` event names the side. From then on every shot at that side goes all the way in and hurts a sixth more.
3. What gets through wears the machinery close to the line of the shot, most of all the closest piece. A shot that passes none does next to nothing to it. A shot goes 2.2 m deep, so from the front it never gets to the radiator and the thrusters: those take somebody behind you. `wear` goes from 0 to 1. The first twentieth costs nothing. From there the function falls evenly until the piece is dead at .95. A `fail` event tells each time a piece becomes `worn` (.16), `failing` (.5) or `dead` (.95).
4. The machinery of a lost zone is dead. A lost leg is never better than one with three dead joints.

| Kind | What gets worse with its wear |
| --- | --- |
| `hip` | Walking speed, turning |
| `knee` | Walking speed, height of a jump, the kick that the mech can take. From two fifths on it gives way (`buckle`) when the mech lands: a stumble, and near its end one knee on the floor. It also gives way, never more than a stumble and at most once in 8 seconds, when the thrusters go out at speed and the legs have to stop the mech, and when a heavy shove catches it on its feet. The worse the knee, the less it takes |
| `ankle` | Grip: the mech starts late and slides on when it stops or turns. One dead ankle doubles the way that it needs to stop from full thrust. Height of a jump |
| `shoulder` | The arm turns slower, sticks and jerks. Its guns also lose their `gimbal`, the last degrees to the target, down to a sixth |
| `elbow` | The guns of that arm shake |
| `motor` | The same as a shoulder, for a gun on a mount of its own |
| `barrel` | It is bent, so shots go to one side: always the same one, up to 2.2 degrees, away from the shot that bent it. They also scatter. A beam loses up to two fifths of its damage |
| `feed` | Reloads take up to 1.8 times as long. A lost belt and the stance multiply with that. A gun with tubes on both sides of the body has two loaders and waits for both. The hit that takes a loader to failing, and the one that kills it, jam the gun there and then (`jam`), until its mech has worked it free (`cleared`). Weapons with one loader are one gun: all of them are stuck, and the events name the one that the loader is called after. A second hit makes a jam longer and does not start it again. A launcher leaves up to three of four rockets in their tubes (`misfire`) |
| `reactor` | Guns and thrusters make more heat, the chest turns slower. From half its wear a long burn of the thrusters cuts out for half a second (`stutter`). They light again without the heat for it |
| `cooling` | The mech cools slower, also with open vents |
| `thruster` | Speed on thrusters. With more thrust left on one side the mech turns and drifts to the other |
| `gyro` | The kick and the pushes that the mech can take, and the circle of its aim |
| `optics` | Missiles turn slower and lock on in a narrower cone, guns scatter, and the lead on a moving target takes up to three times as long to work out |

Legs and thrusters are apart on purpose. A mech with ruined knees still flies well, but every landing hurts. One without thrusters has to walk.

`f.works[id]` is one piece: `wear`, `stage` (0 to 3), `zone` and `spec`, its row in the blueprint. `f.zones[z].plate` has the health left on each side, or null for a zone without plate, and `f.zones[z].whole` what it had at first. `f.strain` has the finished factors, and `f.strain.k[id]` how much of each piece is gone, 0 to 1. `f.strain.bend[mount]` is how many radians the barrel on that mount points to the left and up of its line. `f.drive.strain` is the same object, for the animation. `flaw(f,spec,mount)` says what is wrong with a gun. Its `slow` is the whole factor on the reload, with the lost belt but without the stance: a gun that is `ready` needs `clock*slow` seconds. `f.facing(zone,dir)` is the side of a zone that a shot along `dir` meets, and `health(f,work)` the damage that kills a piece, both also for the pilots. `f.wound({'knee.L':.7})` wears machinery by hand, for a test or a film. `f.condition(zone)` and `f.restore(zone,state)` save plate and machinery and put them back, as a gun does that changes hands.

## Support systems

What a mech wears on its hip, its back and as armor has a state in `fighter.support`, one entry for each piece, and `fighter.system(id)` finds it. Smoke and the anti-missile gun have their rules in [support.js](support.js). The others bring their own, see [the armory guide](../armory/README.md). There are no cooldowns: what is used up is gone until the crew works on the mech between rounds.

| Id | Charges | What it does |
| --- | --- | --- |
| `smoke` | 3 canisters | A cloud with a radius of 14 m for 9 seconds, from the ground up. Behind 7 m of dense smoke a mech is hidden: `battle.sees(from,mech)` is false, no weapon locks on and missiles fly straight. A hot machine glows through. That is one with more than 55 heat, one that is overheated or venting, and one that fired in the last half second. An explosion in the cloud costs it a quarter of a second for each metre of its `splash` |
| `heavy` | 1 for each plate | Thick plates over the hull. A round of a `stream` does half its damage when it hits square on, and less the flatter it comes in, down to 15%. A `big` round goes in whole up to 65 degrees, and at worst half of it does. `explosive` ones do all they can. What a plate cannot stop goes on into the hull. A mech without its plates has the speed that they cost it |
| `bricks` | 1 for each brick | A brick eats one big shot and lets 15% of it through to the part of the body that it lies on: the core, an arm or a leg. It stops 200 damage at most, after the armour of that part. One round of a `big` gun or anything `explosive` sets it off, on the brick itself or on that part within 1.7 m of it. For a second, what is left of the 200 stops the rest of a volley there, or a second shot if that is enough for it. Light fire only takes its few health points |
| `interceptor` | 8 bursts | The anti-missile gun. It is off until its button is pressed. It follows explosive shells and missiles within 70 m and shoots them within 24 m, about eight a second. Whatever flies within 6 m of the one that it hits goes down with it. It goes for the shot that arrives first, passes over one that it cannot reach in time, and spends nothing on what a wall will stop. Bullets, beams and rail shots pass |
| `charges` | 3 charges | Each press throws one, in an arc of about 50 m. It bites into the floor, a wall or a mech, rides along on that mech, and can be set off .7 s later. The next press then sets off all of its own, the nearest first. Anybody but the mech that wears it can also shoot it, and a blast close by sets it off. It drops when the arm or the plate that it holds on to comes off, or its wall falls |

A weapon's `family` says what it counts as: `big`, `explosive` or `stream`. Without the field, missiles and shells with `splash` are explosive, 30 damage or more is big, and the rest is a stream.

`mech.wear({hip:'smoke',armor:'bricks'})` picks them. `mech.items` lists what a mech carries. To carry over what is left into another battle, pass `support:[{id,left,lost,on}]` or the old `fighter.support` with the fighter.

Between rounds, `fighter.rearm()` fills all charges and hangs new bricks and plates. It cannot fill a box that was shot off, or hang anything on an arm that is gone.

Each box is a zone with the name of its system, and each brick and each plate is one: `brick0` and up, `chestplate`, `thighplateL`. A mech has only the zones of what it carries. Where the boxes sit is in [the guide for mechs](../mechs/README.md#support-systems).

## Cables

`cable.js` ties two mechs together. An item gets one with `rules:cable('harpoon',{lead,seat})`: where the cable leaves the gun, and where the tip of the harpoon sits, both in the frame of the gun. Cables that are out stand in `battle.cables`.

- The trigger fires, and hauls for as long as it is held. There is one shot at a time.
- The harpoon also comes home when it missed, when the two hulls are about 3 m apart or the harpoon has reached the gun, and when the part it holds in comes off or is laid down. It lets go of a mech that falls flat or dies, and when the one who hauls falls, is stunned, overheats or opens the vents.
- A mech that was hauled 10 m or more stumbles when it arrives. One that already stood there does not.
- The pull is one force on both mechs. Whoever has more weight, better feet, thrusters or a stance stays where they are. A light mech pulls itself to a heavy one. One that staggers or kneels is dragged over the floor.
- A cable that goes taut while the two move apart takes that speed off both at once, and makes them stumble or fall. The first jerk of a hook is the worst. A hook in a leg is worse too, and a hook in an arm shakes its guns.
- Hauling makes heat: 30 a second against somebody who holds out, 22 while they come. Thrusters that pull cable out of the drum cost their owner 30 a second.
- Shots, beams and blasts cut a cable that holds somebody. One heavy shell that strikes it squarely is enough, and a graze only frays it. So does an edge of cover that it lies over, in about a second under load. Then the gun needs 6 seconds to bring up its second harpoon.
- A part that has a third of its health left or less, and can come off, comes off after half a second of pull.
- Reactive bricks throw the harpoon off.

| Field of a cable | What |
| --- | --- |
| `who`, `weapon`, `target` | Whose it is, and the fighter that it holds, or `null` |
| `phase` | `out`, `haul` or `home` |
| `from`, `at`, `way` | Both ends in the world, and the way from the gun to the harpoon |
| `zone`, `joint`, `leg` | Where the harpoon sits |
| `taut` | 0 slack, 1 all that the winch can pull, up to 1.5 on the brake |
| `length` | Metres |
| `hp`, `full`, `sawn`, `edge` | What is left of it, how far an edge is through, 0 to 1, and where that edge is |

The weapon has `line`, its own cable or `null`, and `rig`, the seconds until the second harpoon is seated.

## Events

`step` returns what happened, in order. Every event has `type` and `time` in seconds. Positions are world coordinates in metres. `who` is the fighter it happened to or who did it, and `by` is the attacker. An event that a shot caused also has `shot`, its id, and one that a mine or a pool caused has `field`.

| Type | Fields |
| --- | --- |
| `fire` | `who, weapon, mount, shot, at, dir`: `shot` is null for beams and mines. With `pellets`, `shots` has the id of each ball |
| `charge` | `who, weapon, windup`: a gun with a `windup` started to aim. Until the shot, its `phase` is `windup` and its `clock` counts down |
| `beam` | `who, weapon, from, to`, and `heat` for one with `cut`: 0 to 1, how deep it has got |
| `swap` | `who, weapon, stage, left, at, rack`: `drop`, `reach`, `lock`, `wake`, `ready`, or `cut` when it failed |
| `rack` | `rack, weapon, stage, left, at`: `siren`, `lower`, `down`, `loaded` (the old gun is in it), `broken`, `lift`, `gone` |
| `spent`, `discard` | `who, weapon, at`: the last shot has left. The gun is thrown away, at the place `at` |
| `backblast` | `who, weapon, at, dir, length` |
| `gear` | `who, weapon, what`, and `at` and `force` from 0 to 1 when it happens away from the gun: a part of a gun moved (`turn`, `ram`, `load`), its eye found or lost the target (`sees`, `blind`), or its grenade bounced (`bounce`, with the `shot`). `GUNS` in `src/sound/guns.js` has a voice for each `what` |
| `swing` | `who, weapon`: a melee attack or a slam started its wind-up |
| `impact` | `who, weapon, at, splash, struck, normal, piece, material`: a shot, a mine or a slam struck. `struck` is the fighter it met, or null for the floor and scenery. Then `normal` is the way out of the surface. `piece` is the id of the cover, `'wall'` for the outer wall, and missing on the floor. `material` is there when it met scenery that has one: `concrete`, `steel` or `glass` |
| `fade` | `at`: a shot ran out of range, or a mine or a pool ran out |
| `catch` | `who, weapon, at`: a thrown weapon is back |
| `field` | `field, kind, who, weapon, at, radius, life`: a mine, a pool or a patch of fire appeared |
| `hit` | `who, by, weapon, struck, zone, side, damage, hp, at, dir`: `struck` is the zone that was hit. `zone` is the one that lost health, which is the core when `struck` was already lost. `dir` is the way of the blow. `weapon` is not always a gun: `tower`, `slab` and `rack` fell on the mech, `ring` and `count` are rules of the match. The page adds `surface`, the real spot on the armour, see [damage](../damage/README.md) |
| `splash` | `who, weapon, shot, at, struck, zone, dir, normal`: a gob of burning fuel hit the fighter `struck`, or a wall or the floor with this `normal`. One gob can do that three times |
| `alight` | `who, by, weapon`: a mech that did not burn has caught fire |
| `hinder` | `who, by, stun, slow` |
| `zone` | `who, by, zone, sheds, at`: a zone was lost. With `along`, it went with that zone, and nobody shot it off. `vel` says how fast it flew, for one that was `aloft` |
| `glance` | `who, by, weapon, zone, share, power, at, dir, normal`: a round skipped off a plate of heavy armor. `share` of it bites, and `power` is what it would do to bare steel. A `hit` follows |
| `breach` | `who, by, zone, side, at, dir`: the plate on this side of the zone is gone |
| `soften` | `who, by, weapon, zone, side, share, seconds, at, dir`: plasma made this side of the zone soft. `share` is how much of it, from 0 to 1 |
| `fail` | `who, by, work, kind, zone, stage, at`: a piece of machinery got worse. `stage` is 1 worn, 2 failing, 3 dead |
| `jam`, `cleared` | `who, weapon, seconds`: a hit broke the loader and the gun is stuck for so long, or longer when it is hit again. It works again |
| `misfire` | `who, weapon, mount, at, dir`: a rocket did not leave its tube |
| `short` | `who, weapon`: the trigger was let go before the next row of a salvo, so the gun reloads now |
| `stutter` | `who, at`: a failing reactor cut the thrusters |
| `buckle` | `who, leg, cause, power, at`: a bad knee gave way. `cause` is `land`, `stop` or `shove`. A `stagger` or a `fall` follows |
| `down` | `who, by, at` |
| `hook` | `who, weapon, target, at, zone, dir`: a harpoon holds in a mech. All events of a cable have the first four |
| `taut` | `speed`: all slack is gone while the two move apart at `speed` m/s |
| `fray` | `left`, and `by` for a shot: something cuts into the cable |
| `snap` | `by, taut`: the cable is cut, at the place `at` |
| `rip` | `zone`: the harpoon tears this part off. A `zone` event with `torn` follows |
| `free` | `why`: the harpoon lets go. `missed`, `slipped`, `let go`, `close`, `dead` or `torn` |
| `home` | The harpoon is back in the gun |
| `overheat`, `cooled` | `who` |
| `vent` | `who, open`: the heat vents open or shut |
| `smoke` | `who, cloud, at, from, dir, radius, life, left`: a canister left its tube at `from` along `dir`, and its cloud starts at `at`. `cloud` is its id and `left` the canisters that remain |
| `brick` | `who, by, zone, at, left`: a brick went off and is gone. No `zone` event follows. A brick that light fire knocks off sends `zone` instead |
| `intercept` | `who, by, shot, also, gun, from, at, left`: the anti-missile gun of `who` hit a shot of `by`. `gun` is 1 or 2, the barrel that fired, and `from` its muzzle. `also` lists the others of the volley that went down with it, as `{shot,at}`. A `fade` follows for each |
| `mark` | `who, weapon, at, radius, shells, gap, left`: a mortar points at the spot `at` on the floor and calls it. The mark then lies in `battle.marks`. `left` is the seconds until the first of its `shells` lands there, and the others follow `gap` apart |
| `flak` | `who, weapon, at, dir, met, shots, hurt`: a flak shell burst. `met` says what set it off: `mech`, `shot` or `drone` when it passed close to one, `hull` for a direct hit, `cover` for scenery or the floor, or `end` of its range. `shots` lists what it took out of the air, as `{shot,who,at}`, and a `fade` follows for each. `hurt` has the ids of the mechs in its splinters |
| `swat` | `who, by, at`: a flak burst caught a mech in the air. Its thrusters are out for a moment and it drops |
| `empty` | `who, system`: the last charge is used |
| `guard` | `who, on`: the anti-missile gun was switched |
| `throw` | `who, weapon, shot, at, dir, left`: a charge left the wheel. It is in `battle.shots` until it bites |
| `stick` | `who, weapon, shot, field, at, dir, on, material`: it bit into something at `at`, where `dir` is the way out of the surface. `on` is `{who,zone}` on a mech and null elsewhere |
| `slip` | `who, weapon, field, shot, at`: it lost its hold and falls, as a shot again |
| `trigger` | `who, weapon, count`: its owner set off this many |
| `blast` | `who, by, weapon, field, at, dir, on`: one goes off, and an `impact` follows. `by` is who set it off |
| `drone` | `who, n, stage, at`: one attack drone, 0 or 1. `spin`, `throw`, `launch`, `aim` (it hangs still, the burst comes .4 s later), `home`, `catch`, `load`, `loaded`, or `down` when it was shot down in the air |
| `drones` | `who, on`: the pilot called them back, or sent them on again |
| `step` | `who, leg, at`: a foot came down |
| `jump`, `land` | `who, at` |
| `unfold`, `leap`, `cut`, `touchdown` | `who, at, dir, power`: a mech with leap jets crouches, lifts off, cuts its engines early or loses them, and lands. `power` is how hard, around 1. `land` comes with it |
| `kick` | `who, at, dir, way, brake`: the side thrusters fire. `way` is 1 for a kick to its left and -1 to its right. `brake` is true for the short burst that stops it again |
| `overdrive` | `who, on`: the rods go out of the core, or back in |
| `motion` | `who, mark, leg, speed, clip`: a moment of a movement, for sound, dust and the camera. `mark` names it, see [ANIMATION.md](../mech/ANIMATION.md). The rest only where it fits |
| `recoil` | `who, weapon, impulse, share, thrown, at`: a gun kicked its mech. `share` is the kick over what the mech can take right now, and `thrown` the metres it was thrown back, or 0 |
| `brace` | `who, kind, phase, broken, at`: `phase` is `in`, `set`, `out` or `up`. `broken` is true when a hit or a gun that is too big ended the stance |
| `bite` | `who, id, at`: a spade of leg `id` went into the floor |
| `stagger` | `who, dir, power`: a push was more than the mech could take, and it catches itself with quick steps. `power` is the push over what it can take |
| `fall` | `who, way, kind, final`: it goes down. `way` is `back`, `front`, `left` or `right`, `kind` is `knee` for one knee or `flat` for the whole body, and `final` is true when it will not get up |
| `thud` | `who, part, at, speed, load, normal`: a part of a falling mech struck the floor or a wall. `load` is how hard, from 0 to 1. A fall has several, also late ones after `down` |
| `scrape` | `who, leg, at, from`: the toes of a dead leg were pulled over the floor, half a metre at a time |
| `rise` | `who, seconds`: it starts to get up from the ground, and needs this long |
| `stood` | `who`: it is on its feet again |
| `settled` | `who`: the wreck lies still |
| `end` | `team`: the winner, or null for a draw |
| `crack`, `crumble`, `drop`, `topple`, `crash` | `piece, kind, material, by, at, count, size, blocks, dir, cause, left, from, to, height, tower`: cover breaks, see [breakable cover](../arena/cover/README.md) |
| `restage` | `solids`: the ids of the cover of the next round |

Every shot ends with one `impact` or `fade`, except a charge, which ends with a `stick`, and one that returns: it goes on after its `impact` until its `catch` or `fade`. Every mine and pool ends with one `impact` or `fade`.

## Guns that change hands

A mech with a `coupling` ([../arsenal](../arsenal/README.md)) can change the gun in one of its hands. The crane sets racks down in the arena, and a mech within 7 m of one takes its gun.

That hand is `mech.hand`. It is never the hand with the gun that makes the class: Longreach, Broadside and Stiletto take a gun with the left hand and keep their railgun, rotary cannon and submachine gun in the right one. Thunderhead takes it with the right hand, and so does Kestrel, whose left arm is a shield. `mech.other` is the hand that keeps its gun, or null. The gun fires with the button of the hand that it is in.

| Step | Seconds | What happens |
| --- | --- | --- |
| `drop` | .3 | The claws open and the old gun falls |
| `reach` | .7, longer when the body has to turn | Feet planted. The rack's loader brings the new gun to the arm |
| `lock` | .5 | Feet planted. The claws shut at the end of it |
| `wake` | 1 | The mech walks, the new gun cannot fire yet |

Boosters and jumps are off all through, the other weapons go on firing, and the arm takes double damage until the claws shut. The mech brakes first, and the old gun falls once it is slower than 2 m/s. A stun by somebody else, a shove away from the rack or a lost arm ends the swap, and after the fall the arm stays bare. The old gun goes into the rack after 3 s, for anyone. A gun keeps its shots and its damage. A crane gun is thrown away when it is empty, and never lies in a rack again. In a match the crew then sets the mech's own gun down beside it (`RETURN` in `src/arena/supply.js`), and hangs it back in an empty hand between rounds. A gun that was shot to pieces does not come back.

- `battle.offer(f)`: the rack that this mech could take a gun from now, or null. `input.swap` then starts it.
- `battle.racks`: `{id,at,yaw,phase,left,gun,spare,taker}`. `phase` is `called`, `falling`, `ready` or `leaving`. `battle.drop('craneBreach',{at,yaw})` calls one, and `battle.lift(rack)` sends it away.
- `fighter.hand`: `{home,gun,own}` of that hand, or null for a mech whose guns are fixed. A gun is `{id,name,shots,hp,max}`. `shots` is null when it never runs out. `gun` is null for an empty hand. `home` and `own` are null for a hand that was empty from the start.
- A gun has two names. In a rack it has its own, `craneBreach`. In a hand it has the name of its weapon and of its zone there, which is `craneBreachL` in a left hand. `mech.hand.takes` leads from the first to the second, and `mech.weapons.craneBreachL.item` back. `like` is its kind, `breach`, which it shares with the shotgun of the armory.
- `fighter.swap`: `{phase,left,time,pace,gun,rack,dock}`, or null.
- `fighter.weapons[id].held` is false for a gun that the mech could carry and does not. Such a weapon is also `disabled`, and its zone is in `fighter.stowed`.
- `f.hand.own` is the gun that belongs to this mech, wherever it is. Two mechs of one kind each have theirs. `broken` is true once it is in pieces.
- `battle.rearm(f)` gives a mech a new gun of its own, whole.
- `battle.reload(f)` fills the gun in its hand, if that one has counted shots.
- `battle.store`: the mechs' own guns that a crane has carried off with their racks. `battle.recall(f)` takes the one of a mech out, for `battle.drop(id,{at,own:gun})`. `battle.rehang(f)` puts it into an empty hand, as it was, and returns whether it did.

A mech can pick up only the guns that it was built to hold: `mech.refit([gun,...])`. A match does that for everyone in it. The gun of the other hand never changes hands: it goes with its arm. Its events have `along`, the arm that took it along.

## Footing

Every hit pushes: a share of its damage in kN·s, by the kind of shot, in [balance.js](balance.js). What a mech can take is `fighter.kick.now`, the same number that its own guns kick against. Pushes add up and fade within a second. They count for more against a mech that is boosting, in the air, open or nearly beaten.

| Push over what it can take | What happens |
| --- | --- |
| under 1 | The body rocks where it was hit |
| from 1 | One to three catch steps. It keeps firing, badly aimed, but cannot choose where it goes. Hit in the air, it stumbles when it lands |
| from 1.75, or a leg shot through | Down on one knee for about 2.5 seconds. It cannot fire |
| from 3.6, from 2.9 at speed, or from 2.2 in the air | Flat on the ground, then up again in the manner of the mech, 4 to 8 seconds in all |

A mech that was down stands firmer for a while: 11 seconds after a knee, 26 after lying on the ground. `drive.staggered` and `drive.fallen` hold the seconds left, and `fighter.open` reports both. How it looks is the `reactions` layer in [../mech/reactions.js](../mech/reactions.js), and what differs from mech to mech is in [../mech/poise.js](../mech/poise.js).

## State

Read anything below. Change nothing but `battle.arena.radius`, except with these calls between two rounds:

| Call | Effect |
| --- | --- |
| `fighter.mend(zone,share)` | Gives a zone back `share` of its health, its plate and its machinery. A zone that was lost works again, with its weapons |
| `fighter.station({at,yaw})` | Puts a mech somewhere else, at rest. Damage and heat stay |
| `fighter.cease()` | Stops every shot that is being wound up or fired |
| `battle.clear()` | Takes away every shot, mine and pool, with a `fade` for each |

| Where | What |
| --- | --- |
| `battle` | `time`, `tick`, `ended`, `arena`, `fighters`, `shots`, `fields`, `clouds`, `solids` (what stops shots and mechs now). `cover`, `falling`, `sinking` and `terrain` are in [breakable cover](../arena/cover/README.md) |
| `battle.fighters[i]` | `id`, `team`, `name`, `mech` (the blueprint), `drive`, `alive`, `health` (1 to 0), `heat`, `overheated`, `venting`, `ventLeft` (seconds until the vents have done their work), `spread` (radians), `stun`, `slow`, `away` (thrown zones), `middle` (its place in the air or on the ground), `centre` (the point to aim at), `volumes`, `kick` (`{standing,now}`, what it can take in kN·s), `braceState` (`{name,kind,phase,clock,level,bite}` or null), `open` (`{why,left}` while it cannot act or defend itself, or null), `given(name)` (what its stance does to `cooldown`, `spread`, `windup`, `heat` or `swap`), `askBrace(seconds)` |
| `.works[id]`, `.strain` | Its machinery and what the wear costs, see [Armour and machinery](#armour-and-machinery) |
| `.zones[name]` | `hp`, `max`, `vital`, `lost`, `plate`, `whole`. `fighter.mech.zones[name].parts` are the parts to hide or break off |
| `.weapons[id]` | `spec` (the blueprint entry with defaults), `phase`, `clock` (seconds to wait), `disabled`. The mortar also has `mark`, the spot where its bombs would land now, and `called` while they are on their way out |
| `.drive` | `pos`, `yaw`, `altitude`, `vel`, `status`, `joints`. `muzzle(mount)` gives `{at,dir}` in the world |
| `.support[i]` | `id`, `name`, `zone` (null for bricks and plates), `left`, `full`, `lost` (shot off), and `on` for the anti-missile gun, `armed` for the charges (how many the button sets off now). `fighter.system(id)` finds one |
| `battle.shots[i]` | `id`, `who`, `weapon`, `kind`, `spec`, `at`, `vel`, `back` |
| `battle.fields[i]` | `id`, `kind`, `who`, `weapon`, `spec`, `at`, `radius`, `left`, `arm` (seconds). A charge that has bitten has `kind:'charge'`, and `on:{who,zone}` when it sits on a mech |
| `battle.marks[i]` | `who`, `team`, `weapon`, `at`, `radius`, `since`, `lands`, `until` (seconds of the battle), `shells`, `gap`: the spots that a mortar has called and where bombs are still to land. Missing when nobody carries one |
| `battle.clouds[i]` | `id`, `who`, `at`, `radius`, `life`, `left` (seconds) |
| `battle.drones[i]` | The attack drones in the air: `who`, `team`, `n`, `zone`, `at`, `vel`, `r` (metres), `phase`. Empty or missing without any. `battle.damage` on that zone of `battle.fighters[who]` hurts one |
| `fighter.aloft` | Zones that fly on their own, by name: `{at,vel}`. What strikes one does not push, shake or slow the mech, and an explosion meets each on its own (`fighter.bodies`) |

`battle.glows(fighter)` says whether a machine is hot enough to show through smoke. `battle.veiled(from,fighter)` says whether smoke hides it, where `from` is a point or another fighter.

`battle.trace(from,step,radius,fighter)` finds the first enemy of that fighter, scenery or floor on a line: `{t,who,zone}`. `t` is a fraction of `step`, and more than 1 when nothing is in the way. `who` is null for scenery and the floor. Use it to see whether a target is behind cover.

`battle.snapshot()` is the state as plain data for a scoreboard or a log. It has no joints, so it cannot be drawn.

To draw a fighter, give its drive to a [mech view](../mech/view.js): `view.apply(battle.fighters[i].drive)`.

## Running a match

- Shots pass through allies and never hurt them. Allies cannot walk through each other.
- Shots and mechs pass through a mech that is down.
- `end` comes when one team or none is left. It never comes with a single team, and there is no time limit.
- To pause, stop calling `step`. To replay a fight, keep the seed, the setup and the inputs.

`npm run test:battle` checks these rules.
