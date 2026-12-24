# The arena

The arena shows a fight between any mechs in `src/mechs/`. A new mech needs no code here, as long as it carries guns, beams or missiles: the pilots use no other weapons. The pilots, the camera, the effects and the display all read its blueprint.

## One fight

`Match` in [match.js](match.js) runs a fight from the countdown to the result on top of a [Battle](../combat/README.md). It needs no browser. The same seed and the same player input always give the same fight.

```js
import {Match} from './match.js'

const match=new Match({seed:7,entries:[{mech:kestrel,pilot:{skill:.9}},{mech:other},{mech:third,pilot:'player'}]})
while(match.phase!=='over')match.step(playerInput)   // 120 times per second
match.standings                                       // fighter ids, winner first
```

Entries without a `team` fight everyone else. Two entries make a duel. `skill` runs from 0 to 1. The page uses .35 for a rookie, .65 for a veteran and .9 for an ace.

| Rule in `RULES` | Meaning |
| --- | --- |
| `toughness` | Multiplies the health of the core, by mode. **This sets how long fights last** |
| `parts` | The same for arms, legs, guns and support boxes. In a duel it is lower, so that parts break before the mech falls and the crews have something to repair |
| `rounds` | `{duel:[60,60,Infinity]}`: the length of each round of a duel in seconds. Teams and brawls fight one round |
| `limit` | Length of the one round of the other modes. Then the ring starts to close |
| `bell` | Seconds between the end of a round and the break. Triggers are dead, shots in the air still count |
| `patience`, `warning` | A round without a clock that lasts this long gets a clock of `warning` seconds, and then the ring |
| `closing`, `burn` | Seconds until the ring is shut, and the damage outside it |
| `count` | Seconds until a mech without a working weapon is out. The clock stands still while its crew is bringing its own gun and while it takes a gun |

## Three rounds

A duel has three rounds, and damage carries over. A knockout ends it at any time. `match.phase` goes `ready`, `fight`, `bell`, `break`, `fight`, `bell`, `break`, `fight`, then `overtime` if the last round drags on, and `over`. Each change is an event `{type:'phase',phase,round}`. Pass `rules:{rounds:{duel:null}}` for a duel of one round.

| Field of a match | Content |
| --- | --- |
| `round`, `rounds`, `lengths` | The number of this round, how many there are, and their lengths. In a break, `round` is the coming round |
| `clock` | Seconds left in this phase. `Infinity` in a round without a clock. After the end it counts up |
| `fought` | Seconds of fighting so far, without countdown, bells and breaks |
| `corners[id]` | `{at,yaw}` of the corner of each fighter |
| `crew` | The break, see below. `null` outside a break |
| `ledger.rounds` | Every hit and shot of each round, see [ledger.js](ledger.js) |
| `prize` | `{mech,weapon,name}`: the right-arm gun that the winner of a duel takes. `null` if it was destroyed |

In a break both mechs stand in their corners for 20 seconds, and each crew does one job. [crew.js](crew.js) has the rules. The healthier mech's crew starts first, so the one that is hurt more sees that job and answers it.

| Job | Effect |
| --- | --- |
| `{id:'patch:armR',kind:'patch',zone,cause}` | A part is as good as new, with its machinery and its armour. Offered for every part that is lost, has machinery that is failing, has a side without armour, or is below half of its health. Never for a gun from the crane. An empty right arm gets the mech's own gun back. On the core it changes the machinery and the armour, and the health of the frame stays as it is |
| `{id:'rearm',kind:'rearm',load}` | All gear is full again, with new bricks or plates for what armor has lost, and so is the gun from the crane that the mech holds. `load` is the id of that gun, or null |

- `cause` of a patch is what is wrong with the part, the worst first: `{work:'knee.R'}`, `{side:'front'}`, or `{}` for one that is gone or badly shot up. `repair(mech,job)` in [names.js](names.js) turns it into words: "Rebuild the right knee". `workName(mech,'knee.R')` is the name of one piece.
- `match.crew.corners[id]` is `{who,turn,phase,jobs,chief,job,ready}`. `phase` is `waits`, `picks`, `works` or `done`, and `chief` is the job that its crew recommends.
- `match.choose(id,jobId)` picks a job. A pilot that says nothing gets the recommended one.
- `match.crew.hurry(id)` says that a pilot does not want to wait. Computer pilots never do. The clock jumps to the last three seconds when everyone is ready and the work is done.
- `match.crew.progress(corner)` and `match.crew.deadline(corner)` are for the display.
- `{type:'crew',who,stage,job,at,zone,drop,take,back}` is the event. `stage` is `start` or `done`, and `job` is the kind of job. `back` are all zones that a patch brought back: the part, the gun it carries and what hangs on it, such as a belt.

The advice of the chief weighs what each job gives back: the fire that a gun lost, the steps that a knee lost, the cooling that a radiator lost. The numbers are `NEED` in crew.js.

A computer pilot chooses with `job(jobs,seen)`. `seen` holds the `rival`, the damage of the round by weapon (`taken`) and by zone (`parts`), the recommended job (`chief`) and the other crew's job if that is known (`answer`).

[breakroom.js](breakroom.js) is the screen of the break. The player chooses with 1, 2, 3 or the arrow keys and orders the job with Enter. A second Enter says that the round may start. Tab calls `eye.follow` with the rival's id, and with `null` to look back. Those who only watch go from one corner to the other with it. The text stays at the left edge and in the lower right corner. While it is open, `body` has the class `crew-break`.

[chief.js](chief.js) finds the one sentence that the crew chief says. Each fact about the round has a weight, and the heaviest one wins. The chief does not repeat a fact in the second break, and says so when a bad habit is gone.

## Computer pilots

A pilot sends a mech the same inputs that a player would, and knows what a player in that seat would know. It fights with a plan. It says the plan on the radio, holds it for a few seconds, and can be beaten by whoever reads it.

1. **Mind.** It sees a target only with a clear line. Behind cover or in smoke it guesses on from where the target was last, and hears it again after four seconds. It does not know what the target does there, and when it comes back into view, it needs a moment before it shoots.
2. **Survey.** The fight in a few numbers: distance, heat, who has shots ready, who is open, what is left of its own legs and thrusters.
3. **Plan.** Each mech has a book of plans in [pilots/](pilots/index.js). It takes the one that suits the moment and keeps it for at least the time in `hold`. The event `plan` (`who, plan, say`) tells the page.
4. **Feet and hands.** [feet.js](feet.js) finds the way and dodges. After a dodge it needs a few seconds, and it mostly dodges to the same side. It holds a course, and a burst of the thrusters lasts, because short ones only rock the mech. [gunnery.js](gunnery.js) judges what a shot is worth.

`skill` makes the hand steadier, the reaction faster and the choice of plan sharper. It also decides how well a pilot chooses what to shoot at, and how well it looks after its own damage. It gives no extra health or damage.

### What they shoot at

[marks.js](marks.js) picks one piece of machinery of the rival, or its core. For each piece a pilot reckons what its function does for the rival just now, and divides that by the seconds that it needs to break it from here: the armour on the side that looks this way, the health of the machinery, and what its own guns land on something of that size at this distance. A side without armour counts 1.7 times. So a hole in the armour makes a part worth more, a leg is a target for guns that hit it, and at long range everybody shoots at the middle.

- It aims at the real place of the piece, and only where the line is free. What is held in front of it, such as a shield, has to go first, and what is behind a shield counts half, so it mostly picks something else.
- The radiator and the thrusters are out of reach from the front.
- A good pilot stays with a part that it has begun. It lets go when the part is dead, when another side turns this way, or when a shield comes in between. A beginner mostly shoots at the whole machine.
- Each book has favourites in `hunts`, and a plan can have some in `aim`.

| Pilot | Goes for |
| --- | --- |
| Kestrel | The arm and the gun that shoot at it. The back, once it is round you |
| Thunderhead | Your feet. A shell that bursts there takes the legs, and who cannot walk cannot come close |
| Longreach | One thing with each shot: the gun that could answer, or the reactor |
| Broadside | What carries you away from it: thrusters and knees |
| Stiletto | Your back: radiator and thrusters |

### What they carry

Each rival in [rivals.js](rivals.js) has a loadout that is one idea, with a hole in it.

| Rival | Carries | The idea | The hole |
| --- | --- | --- | --- |
| Ibarra, Kestrel | Heavy cannon, shield, guided missiles, smoke | Missiles make you move, and the cannon waits for the place where you end up. Smoke gets it back behind its own corner | Take the missiles on a wall, then come close |
| Brandt, Thunderhead | Howitzers, shotgun, harpoon, drones, anti-missile gun | Shells the wall that you hide behind. The harpoon brings you from the range of the howitzers into that of the shotgun | A wall cuts the cable. At 50 metres only the howitzers work, and they need the stance |
| Sable, Longreach | Railgun, machine gun, leap jets, remote charges | One shot from each window, one leap to the next, and a charge on the way that you follow | It must land. Shoot the red lamp before you follow |
| Kessel, Broadside | Rotary cannon, flamethrower, rockets, overdrive, heavy armor | Rockets hold you behind your wall while it walks. In front of the wall come fire and overdrive | Keep a gun loaded and keep moving. It is slow, and it cooks after the overdrive |
| Wren, Stiletto | Submachine gun, flamethrower, side thrusters, smoke | Circles close, jolts aside when you aim a big gun, and sets fire to your back. The fire is for thick plates, which stop its other guns | Hold the heavy cannon on it until it has jolted, then fire. A hot Wren does not jolt. Keep a wall at your back |

When a pilot uses its gear is one table, `PRESS` in [pilots/gear.js](pilots/gear.js). An item that is not in there can bring its own `pilot`. A plan that needs an item names it in `fits`, and only a mech that carries it has that plan in its book. The harpoon fires only in its own plan (`OWN`). Napalm and mortars fire in every plan, but only at someone who will still be there when they land: on one knee, venting, standing still, hidden, or on a straight way (`ripe`).

What else it knows about its own gear:

- **Laser.** It burns the part that lost its plate. While no big gun of its own is ready, it burns plate too.
- **Smoke.** For missiles that are locked on it, a laser on its hull, and a sniper on one knee. A mech that is hot, vents or has just fired glows through its own cloud, so it presses the button only while it is cool.
- **Overdrive.** It starts below 30 heat, against someone who cannot answer or to finish a fight. In the first three seconds its guns leave heat for it, and at 84 it opens the vents, because that costs less than an overheat.
- **Side thrusters.** Below 22 heat it jolts aside when a loaded heavy cannon or shotgun has pointed at it for about .7 s, from so close that it could not see the shell in time. From a gun that winds up it jolts just before the shot. After that it has no second jolt for about three seconds.
- **Leap jets.** Over a wall that stands on its way, out of sight when it is hurt, behind you (Stiletto), and in the plan `drop`. Below 45 heat only.

### What they do about yours

A pilot sees what you wear. In the first moments of a round it names one thing and says what it will do about that, and it keeps to it ([pilots/answers.js](pilots/answers.js)).

| You carry | What it does | So |
| --- | --- | --- |
| Laser | Turns a bare leg away from you. A bare arm or core it hides only while its guns load, because it would have to stop shooting | Strip an arm or the core, and burn while its guns are loaded |
| Flamethrower, shotgun | Ibarra and Sable stay out of a flamethrower's reach while it can burn, and Ibarra backs away when you come close. Of the shotgun only Sable always keeps clear. Brandt and Kessel carry a gun for close quarters themselves and come in when yours are empty. Wren has nothing else and comes in anyway | Go round a wall at Ibarra and Sable. Keep one barrel for Brandt and Kessel. Let Wren come |
| Guided missiles, swarm | Runs behind a wall that is close enough, or goes into smoke | Fire when it stands in the open, or when it is in the middle of a plan |
| Mortar, napalm, grenades | Leaves its corner after one turn. It walks off a spot that a mortar has called | Aim beside the corner, where it goes |
| Heavy armor | Kestrel runs round you, and Stiletto does that anyway. The others shoot at what no plate covers, if their guns are light | Turn with it, and keep a wall at your back |
| Harpoon | Plants its feet and shoots at the cable | Hook it when its guns are empty |
| Attack drones | Shoots them down, unless it is busy at a corner or on its way in | That is the moment to shoot at it |
| Overdrive | Hides until you have burned out, and comes back then. Brandt, Kessel and Wren come as soon as your guns are empty | Use it when there is no wall near it |
| Fire on you or on the floor | Runs, because fire goes out sooner in the wind. It stops shooting so as not to overheat | It is easy to foresee where it runs |

### What their own damage makes them do

| Damage | What you see |
| --- | --- |
| Armour open on one side | It turns that side away as far as its guns allow, and further while they load. Kestrel keeps its shield before the hole, wherever a plate hangs. All like corners more |
| Bad knees and hips | It does not jump, brakes earlier, and flies where it would have walked. Thunderhead digs in where it stands |
| Bad thrusters | It walks. Stiletto stops diving at your back |
| Sick reactor | It walks more, and burns in short hops with a pause after each. A good one lets go just before the thrusters cut out |
| Dead radiator | It fires less and opens the vents earlier |
| Bent barrel | It learns to aim beside you, never quite enough, and comes closer |
| Stuck or ruined gun | It fires another one, and any gun in a rack is worth the walk |

A beginner does all of this late or not at all.

### What they do, and what beats it

Each pilot has weak moments and strong ones. In a weak moment the player can deal more than it takes, so that is the time to press. In a strong one every answer costs something, and the best one only loses less. The answers come from 560 duels in which a good pilot tried seven of them at random against every plan. For the rare plans (`wall`, `veil`, `last`, `hold`, `shell`, `bait` and `away`) they are a guess. "Stand firm" means: stop, brace, and fire the big guns.

| Mech | Plan | What you see | Moment | What pays |
| --- | --- | --- | --- | --- |
| Every mech | `cover` | Runs out of sight, still shooting at you | Weak | Keep shooting. It is hot or hurt |
| | `wall` | Stops and fires at the concrete you hide behind | Strong | Leave before it opens, and go behind steel |
| | `fetch` | Walks straight to a rack. Stiletto only if one is close by | Weak | Stand firm and shoot the arm while it stands there: it takes double damage |
| | `spend` | Holds a gun that is not its own | Strong | Stand firm or keep your distance. Never run round it |
| | `veil` | Smoke, and it is gone | Even | It comes out on the side it does not favour |
| | `last` | Nearly dead. Each one has its own way | Even | Do not hurry |
| | `outlast` | Runs out of sight while your overdrive lasts | Weak | Run after it, if you are quicker |
| | `duck` | Missiles are coming, and there is a wall | Even | Keep the other guns on the side where it comes out |
| | `swat` | Shoots at your drones | Weak | Shoot. Its guns are busy |
| | `cut` | Hangs on your cable, plants its feet and shoots at the line | Weak | Shoot. It stands still |
| With a mortar, napalm or grenades | `flush` | Calls it, stops, and fires over your wall or into your smoke. Its other guns wait for you | Strong | Leave at once, on the side that it does not look at |
| With a harpoon | `hook` | Calls it, plants its feet, and hooks you from up to 48 m. It says why: you kneel, you run away, a part of you hangs loose, or you are no heavier than it is. With a gun for close quarters it pulls itself to someone heavier | Strong | Put something solid between you |
| With a shotgun or flamethrower | `rush` | Comes all the way in when your guns are empty. With a cold overdrive, when half of them are | Strong | Back away. Keep one gun loaded |
| With leap jets and a gun for close quarters | `drop` | Calls it and leaps at you when you kneel, vent, or use the same corner again | Even | Walk aside while it is in the air. It is hot when it lands |
| With charges | `trap` | Throws a charge at you from less than 34 m, or else on the way to you, and hides | Even | Do not follow. Shoot the lamp |
| Kestrel | `off` | Backs away from a flamethrower or a shotgun | Even | Do not run after it with an empty gun |
| Kestrel and Stiletto | `open` | Calls the part whose armour is gone, and runs round to that side | Even | Turn that side away, and stand firm |
| All but Stiletto | `corner` | Steps out from behind something, shoots, steps back. Three times, always on the same side. Not if you never shoot | Weak | Stand firm, aim at that side and be first. Go up close to Thunderhead. Do not back away |
| Kestrel | `trade` | Walks, square to you, shield up while your guns are loaded | Even | Trade shots. Running round it is a mistake, it turns with you |
| | `drive` | Calls it, stops dead, and the missile rack fires | Even | Shoot back, because it stands still. Running costs more than the missiles |
| | `flank` | Runs wide round you, also when you use one corner twice | Weak | Stand firm and hit it on the way |
| | `hunt` | Has lost you, and runs wide round the corner | Even | Wait for it there, braced |
| | `punish` | Comes at you when your guns are empty or your vents are open | Even | Stand firm. Do not hide or run round it |
| Thunderhead | `move` | Walks to new ground | Weak | Attack now. It cannot use its howitzers well |
| | `dig` | Spades down, both howitzers in turn | Strong | Trade shots and wait until it moves. Do not back away or run round it: the howitzers reach far to both sides |
| | `shell` | Fires at the steel you went behind | Strong | Leave that cover at once, to the side |
| | `shove` | Backs away from you | Weak | Stay on it, a little to the side |
| Longreach | `stalk` | Runs across the open to its next firing spot | Weak | Shoot. It only uses its light guns |
| | `nest` | On one knee | Strong | Get behind something solid. Standing still or stepping sideways is worst |
| | `long` | Calls it, goes on one knee, and charges for more than three seconds | Strong | Get behind something solid. There is time |
| | `fend` | Runs from you | Weak | Run it down. It cannot kneel |
| Broadside | `advance` | Walks at you, cannons running, with rockets while you are far away | Weak | Stand firm. Its cannons only reach 46 m |
| | `pin` | Rockets while it closes in | Weak | Back away and keep shooting |
| | `ripple` | Calls it, plants its feet, and fires all eighteen tubes | Strong | Keep shooting. Do not turn your back to run for cover |
| | `hold` | Waits in the open | Weak | Take the long shots |
| Stiletto | `circle` | Runs round you, always the same way | Strong | Stand firm and turn with it. Do not run |
| | `bait` | Walks in the open. Only for machines slower than it | Even | Do not waste your big gun on it |
| | `dive` | Runs at your back when your big guns are empty | Strong | Stand firm, and shoot when it is close |
| | `away` | Leaves, always to the same side. Not from someone as quick | Even | Aim there |

In `drive`, `ripple`, `nest`, `long`, `hook` and `flush` the big gun waits for at least a second and a half after the call, so that there is time to answer (`warned` in [pilots/drills.js](pilots/drills.js)). Broadside's ripple and Longreach's overcharge never fire without that call (`called` in their books). Kestrel's missiles and Longreach's rifle can also go off in other plans.

### Can a person read them?

```sh
npm run rivals -- 6                            # every pairing, six times for each kind of player
npm run rivals -- 20 --mechs=kestrel,thunderhead --players=plain,reader
```

It measures how long plans last, how often a watcher names the plan from what can be seen, how often a player wins who answers it right, wrong or not at all, and how often holding every button or standing still wins. A player who answers right has to win more than the plain one, and one who answers wrong less. The table of each mech shows what a player gains a second in each plan.

## The player

[player.js](player.js) turns keys, mouse and touch into the input of one mech. [sight.js](sight.js) is what the player aims with. It holds the crosshair on an enemy while both of them move, and leaves it to the hand which part it rests on. It learns late of a change of course. [shoulder.js](shoulder.js) says where the eye is.

There are two views, and V switches between them. The game starts with the raised one, `high`. Its sight is [overview.js](overview.js): the mouse moves the crosshair over the picture, and only Q and E turn the view round the mech. Near an enemy the crosshair is carried along, so that a part can be picked while both mechs move. The gun shoots from its muzzle to what is under the crosshair, and "Blocked" means that something stands in between. The low view, `shoulder`, turns with the mouse. On a touch screen the raised view follows the enemy by itself.

Nothing is drawn on the enemy to show which part is aimed at. The part is named beside the crosshair, with its guns and with what shows of its damage from there: in amber where a shot gets in, and nothing for a part that is whole. The point in the middle of the crosshair turns red.

None of these files needs a browser, so `hands-sim.mjs` can play with the same sight:

```sh
node tools/hands-sim.mjs 32    # someone who holds every button, and someone careful, against the pilots and each other
node tools/hands-sim.mjs 32 --view=shoulder    # the same from the low view
```

Holding every button must lose to a veteran pilot, and careful play must beat both.

Scenery that comes between the eye and the player's mech dissolves, and in the raised view everything in front of the mech above 5.5 m. A material that draws scenery takes part with `peep` and `peepGLSL` from [render/peep.js](../render/peep.js).

## How guns and gear are shown

What a mech carries is chosen in the garage, so nothing here is written for one gun. A new item gets its place on the display by itself.

- **The five buttons.** `controls(f,battle)` in [readout.js](readout.js) gives one row for each button in use: a gun from `triggers(f)`, or gear from `gear(s)` in [gauges.js](gauges.js). A row says whether the thing is `ready`, loads (`load`), fires (`wind`), runs (`on`), or is `hot`, jammed (`jam`), `empty` or `lost`, how far along it is, and what is left. An item that wants to say more gets a line in `OWN` in gauges.js.
- **What a gun tells.** Its rules can set these on the weapon, and none of them has to: `warm`, 0 to 1, lets its barrel glow. `pressure`, 0 to 1, empties its drawing like a tank. `mark`, `[x,0,z]`, is the spot on the floor that it will hit, and with `called` the ring is gone, because the shot is on its way. `blind` is a launcher that does not see its target, so there is no lock. `line` is a cable that is out: the row says what it does, and the drawing how much of it is left. `rig` is the seconds until the next one is ready. A gun whose shot bounces or turns brings `foresee(battle,f,spec,at,dir)` with its item, and the ring lies where that ends, see [bounce.js](../armory/items/grenades/bounce.js).
- **The drawings.** [portrait.js](portrait.js) draws every gun and every piece of gear from its real model, in the same hand as the figure of the mech ([engrave.js](engrave.js)). [arms.js](arms.js) is the list of them in the corner. A drawing fills from the breech to the muzzle while the gun loads, kicks with each shot, glows while it fires, and hangs in two pieces once it is shot off. The buttons on a touch screen show the same drawings.
- **The crosshair.** `kind(spec)` in [reticle.js](reticle.js) picks it from how the shot flies: a circle for bullets, two brackets for pellets, a diamond for missiles that steer, a square with a pip for each row of rockets, and a ring that closes for a beam that cuts deeper. A shell that falls has a ring on the floor where it will land, as wide as its blast, with the seconds that it needs. `path()` follows that shell through the arena as the battle would, so a mortar is only blocked by what really stops it. A shell that flies flat but bursts shows the ring when it would strike the floor or a wall. Out of range, the crosshair tells the metres that are missing, and an arc on the floor shows how far the gun carries.
- **Names.** [names.js](names.js) gives every part and every piece of machinery a name in words, and a side only where two are alike.

```sh
node tools/display-test.mjs                                        # crosshairs, landing places, rows and names of every item
node tools/glass-look.mjs kestrel right:grenades,back:drones       # pictures from a real fight, also --phone, --view and --hold
```

## How damage is shown

No screen has a bar or a number for the health of a mech. It is read off the machine, as on the arena floor.

- **Own mech.** The figure in the corner is a cutaway of this very mech. `keep()` in [cutaway.js](cutaway.js) gets its triangles while it is built, and the drawing has its real plates and its real frame. The light skin is the armour. Front plates crack and get darker, side and top plates get thinner, and a plate that breaks falls off and leaves the frame open. The signs are the machinery, where it sits in the mech: a bearing for a joint, a muzzle for a barrel, rounds for a loader, a ring for the reactor, fins for the radiator, a nozzle, a wheel for the balance and a lens. A sign appears when its piece is worn, and it breaks as the piece does, so that it can be read without its colour. The figure holds still whatever the mech does, so only damage changes it.
- **Words.** At most three lines name what is wrong, each with a line to its part. A new one comes first for five seconds, then the worst. What is only worn is told for these five seconds, if there is room, and then only its sign stays.
- **Core.** It holds, is cracked, breached or going. From cracked on, the word stands beside the name of each mech, and nothing takes its place. From breached on, a lamp lights the lower edge of the picture. The list of guns swings with a hit, and worn sensors send noise from the sides. When the reactor cuts out the instruments go dark, at most every ten seconds, and only dim in between.
- **Advice.** The first time in a match that machinery of a kind fails, the line in the middle says what to do about it, once nothing else has to be said. The words are those of the crew chief, `advice` in [chief.js](chief.js). A part that is lost is always told, at once.
- **Rival.** Two lines stand under its name. The first says what leaves it open or what stance it is in. The second is what your gunner calls out: what just broke, or else the worst that can be seen from outside. What is only worn does not show from outside, so it is not told.
- **Guns.** The circle of the gun stands where the next shot goes, with the bend of a barrel and all scatter in it, see `impact` in [readout.js](readout.js). A gun that is stuck is red in the list, at the crosshair and on the button for a finger.

Every word comes from the tables in [condition.js](condition.js). `condition(f,zone)` gives a short text for one part, or "" while it is whole, and `outlook(f,zone,side)` what of it shows from one side. `faults(f)` gives all that is wrong, the worst first, `broken(f)` a list for a result, and `news(e,f)` the line for an event. A new kind of machinery in [mech/works.js](../mech/works.js) needs a row in `WORKS` there and a sign in `SIGNS`.

A limb is drawn again only when a step of its damage can be seen, and the figure only then and while a plate falls, at most 24 times a second.

```sh
node tools/condition-test.mjs          # the words
node tools/display-lab.mjs script.mjs  # the display without the arena, for pictures of any damage, see the file
```

## Balancing

```sh
npm run arena -- duel 2                       # every pairing, twice
npm run arena -- brawl 12                     # everyone at once, twelve times
npm run arena -- duel 4 --mechs=kestrel,other # only these
npm run arena -- duel 4 --toughness=3         # with other health
node tools/crew-lab.mjs patch,rearm 3         # what a job of the crew is worth in the round after it
```

The table shows for each mech the win rate, the mean distance to its enemy, and the damage and shots per weapon. Aim for even duels that mostly reach the second or the third round, a brawl of everyone in 2 to 3 minutes, and win rates between 35% and 65%. Change the numbers of the mech that stands out, not the pilots.

A job of the crew should win at least 10 more fights in 100 than no job, or the break is only a wait. The best job must change with the damage.

## The place

`scenery(ground)` in [scenery.js](scenery.js) puts the arena together and moves it. Units are metres, +Z is north, and bearings go from +Z towards +X. The south end is open to the harbour.

| File in [place/](place/) | Draws |
| --- | --- |
| `kit.js` | Nothing itself. The drawing board that the others use: boxes, beams, tubes, girders, railings |
| `stadium.js`, `gates.js`, `floor.js` | Wall, stands and roof, the three gates with their doors and tunnels, the floor with its paint, pits and lifts |
| `crowd.js`, `people.js` | Who sits in which seat, what they wear and do, and the bodies that they are drawn from |
| `flags.js`, `signs.js` | What they wave, and the big screens |
| `cranes.js`, `moving.js` | The floodlight masts and both cranes, and how the cranes swing |
| `harbour.js`, `gulls.js`, `heli.js` | The quay with the works where the crane guns are made, the ships and the hills, the birds, and the helicopter with the searchlight |
| `weather.js` | Sun, storm and night (`MOODS`), and the change from one to the next. Rain and lightning |
| `heart.js`, `fire.js`, `vents.js` | What is left of the reactor in the last round, the ring of fire, and steam |

- Each round has its own weather and cover. `place.show(n)` shows those of round `n` at once.
- `place.light` and `place.weather` are plain numbers for the renderer, new in every picture.
- `place.develop(renderer)` lets the card draw the crowd and the marks of the floor. Call it once, and again when the card has lost its memory. `place.face(camera)` goes before each picture and picks the plain version of what is far away. The `audience` layer calls both.
- A shader that moves its corners by itself, like that of the flags, needs `decal(mesh)`. Otherwise the depth picture shows it where it does not stand.
- Whatever appears later in a fight hangs under `place.root` from the start, hidden. [speed/warm.js](../speed/warm.js) then makes it ready behind the loading screen.
- A floodlight costs time on every surface. Do not add one without taking one away.

## Files

| File | Purpose |
| --- | --- |
| [arena.js](arena.js) | The page mode: loading, the loop, switching it on and off. [../speed/](../speed/README.md) picks the quality and the picture size |
| [match.js](match.js) | The rules of a match |
| [autopilot.js](autopilot.js), [pilots/](pilots/index.js), [feet.js](feet.js), [gunnery.js](gunnery.js), [marks.js](marks.js), [paths.js](paths.js) | Computer pilots: what they know, their plans, their feet, their guns, what they shoot at, and ways round the scenery |
| [crew.js](crew.js), [ledger.js](ledger.js), [prize.js](prize.js) | The breaks between the rounds, what happened in each round, and the gun that the winner takes |
| [breakroom.js](breakroom.js), [chief.js](chief.js), [names.js](names.js) | The screen of the break, what the crew chief says, and parts and guns in words |
| [grounds.js](grounds.js) | The size of the arena, its cover and the starting places |
| [scenery.js](scenery.js), [place/](place/) | The arena itself. See below |
| [materials.js](materials.js) | The steel, the concrete and the floor that the place is made of |
| [cover.js](cover.js) | The dome of the reactor. All other cover is in [cover/](cover/README.md) |
| [effects.js](effects.js), [particles.js](particles.js) | Shots, explosions, smoke, oil and puddles |
| [ailing.js](ailing.js) | What broken machinery shows: oil, sparks, heat, and light that fails |
| [wreck.js](wreck.js) | The body of a mech in a fight: what breaks off it, and the wreck that stays. The armour itself is in [damage](../damage/README.md) |
| [director.js](director.js) | The camera |
| [player.js](player.js), [pad.js](pad.js) | Keyboard, mouse and touch, and the buttons on a touch screen |
| [sight.js](sight.js), [overview.js](overview.js), [shoulder.js](shoulder.js) | What the player looks and aims at, from the shoulder and from above, and where the eye is |
| [glass.js](glass.js), [reticle.js](reticle.js), [readout.js](readout.js) | What is round the crosshair, the crosshair for each kind of gun, and the numbers that they show |
| [arms.js](arms.js), [gauges.js](gauges.js), [portrait.js](portrait.js), [engrave.js](engrave.js) | Guns and gear with their buttons, what gear says about itself, and how both are drawn |
| [cockpit.js](cockpit.js) | The instruments at the edges: clock, the own mech with what is wrong with it, the rival as its gunner sees it, guns, support, stance, swaps, and what the rival says |
| [cutaway.js](cutaway.js) | The drawing of the own mech: its armour, its frame and its machinery |
| [condition.js](condition.js) | Damage in words, for every screen |
| [hud.js](hud.js), [card.js](card.js), [style.js](style.js) | Standings and tags for those who watch, big calls, dialogs and their style, and the menu. Escape or its button opens the menu at every moment, in a scene and over the result too, and it always leads back to the hangar. It is a dialog that is not modal: layers that hear keys must look for `dialog[open]` |
