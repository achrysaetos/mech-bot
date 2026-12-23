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
| `{id:'patch:armR',kind:'patch',zone}` | A part is as good as new. Offered for every part that is lost or below half of its armour, never for the core or a gun from the crane. An empty right arm gets the mech's own gun back |
| `{id:'rearm',kind:'rearm',load}` | Both support systems are full again, and so is the gun from the crane that the mech holds. `load` is the id of that gun, or null |
| `{id:'refit:smoke',kind:'refit',drop,take}` | The system that was left behind takes the place of one that is carried |

- `match.crew.corners[id]` is `{who,turn,phase,jobs,chief,job,ready}`. `phase` is `waits`, `picks`, `works` or `done`, and `chief` is the job that its crew recommends.
- `match.choose(id,jobId)` picks a job. A pilot that says nothing gets the recommended one.
- `match.crew.hurry(id)` says that a pilot does not want to wait. Computer pilots never do. The clock jumps to the last three seconds when everyone is ready and the work is done.
- `match.crew.progress(corner)` and `match.crew.deadline(corner)` are for the display.
- `{type:'crew',who,stage,job,at,zone,drop,take,gun}` is the event. `stage` is `start` or `done`, and `job` is the kind of job. `gun` is there when the mech's own gun came back with the part.

A computer pilot chooses with `job(jobs,seen)`. `seen` holds the `rival`, the damage of the round by weapon (`taken`) and by zone (`parts`), the recommended job (`chief`) and the other crew's job if that is known (`answer`).

[breakroom.js](breakroom.js) is the screen of the break. The player chooses with 1, 2, 3 or the arrow keys and orders the job with Enter. A second Enter says that the round may start. Tab calls `eye.follow` with the rival's id, and with `null` to look back. Those who only watch go from one corner to the other with it. The text stays at the left edge and in the lower right corner. While it is open, `body` has the class `crew-break`.

[chief.js](chief.js) finds the one sentence that the crew chief says. Each fact about the round has a weight, and the heaviest one wins. The chief does not repeat a fact in the second break, and says so when a bad habit is gone.

## Computer pilots

A pilot sends a mech the same inputs that a player would, and knows what a player in that seat would know. It fights with a plan. It says the plan on the radio, holds it for a few seconds, and can be beaten by whoever reads it.

1. **Mind.** It sees a target only with a clear line. Behind cover or in smoke it guesses on from where the target was last, and hears it again after four seconds. It does not know what the target does there, and when it comes back into view, it needs a moment before it shoots.
2. **Survey.** The fight in a few numbers: distance, heat, who has shots ready, who is open.
3. **Plan.** Each mech has a book of plans in [pilots/](pilots/index.js). It takes the one that suits the moment and keeps it for at least the time in `hold`. The event `plan` (`who, plan, say`) tells the page.
4. **Feet and hands.** [feet.js](feet.js) finds the way and dodges. After a dodge it needs a few seconds, and it mostly dodges to the same side. [gunnery.js](gunnery.js) judges what a shot is worth.

`skill` makes the hand steadier, the reaction faster and the choice of plan sharper. It gives no extra health or damage.

### What they do, and what beats it

| Mech | Plan | What you see | What beats it |
| --- | --- | --- | --- |
| Every mech | `cover` | Runs out of sight, still shooting at you | Go after it. It opens its vents where you cannot see it, and needs a moment to shut them |
| | `wall` | Stops and fires at the concrete you hide behind | Leave before it opens, or hide behind steel |
| | `fetch` | Walks straight to a rack | Shoot the arm while it stands there: it takes double damage |
| | `spend` | Holds a gun that is not its own | Stay past 50 m from a breach cannon. Keep moving across a cutting beam |
| All but Stiletto | `corner` | Steps out from behind something, shoots, steps back. Three times, always on the same side. Not if you never shoot | Aim at that side and be first, come round it, or break the concrete |
| Every mech | `veil` | Smoke, and it is gone | It comes out on the side it does not favour |
| Kestrel | `trade` | Walks, square to you, shield up while your guns are loaded | Run across. Walking is not enough, it turns with you |
| | `drive` | Stops dead, then the missile rack fires | Put steel between you and it, and dodge late |
| | `flank` | Runs wide round you, also when you use one corner twice | Turn with it and hit it on the way |
| | `hunt` | Has lost you, and runs wide round the corner | Wait for it there |
| | `punish` | Comes at you when your guns are empty or your vents are open | Do both out of its sight |
| Thunderhead | `move` | Walks to new ground | Attack now. It cannot use its howitzers well |
| | `dig` | Spades down, both howitzers in turn | Get round its side |
| | `shell` | Fires at the steel you went behind | Leave that cover at once |
| | `shove` | Backs away from you | Stay on it |
| Longreach | `stalk` | Runs across the open to its next firing spot | Close in |
| | `nest` | On one knee | Break the line, come from the side |
| | `long` | On one knee, a long charge | Get behind something solid |
| | `fend` | Runs from you | Run it down. It cannot kneel |
| Broadside | `advance` | Walks at you, cannons running, with rockets while you are far away | Stay past 46 m, where only the rockets reach |
| | `pin` | Rockets while it closes in | Run across, not back |
| | `ripple` | Plants its feet | Get behind something solid |
| | `hold` | Waits in the open | Take the long shots |
| Stiletto | `circle` | Runs round you, always the same way | Turn against it |
| | `bait` | Walks in the open. Only for machines slower than it | Keep your big gun loaded |
| | `dive` | Runs at your back when your big guns are empty | Move, and save one shot for it |
| | `away` | Leaves, always to the same side. Not from someone as quick | Aim there |
| Every mech | `last` | Nearly dead. Each one has its own way | Do not hurry |

### Can a person read them?

```sh
npm run rivals -- 6                            # every pairing, six times for each kind of player
npm run rivals -- 20 --mechs=kestrel,thunderhead --players=plain,reader
```

It measures how long plans last, how often a watcher names the plan from what can be seen, how much more a player wins who answers the plan, and how often holding every button wins.

## The player

[player.js](player.js) turns keys, mouse and touch into the input of one mech. [sight.js](sight.js) is what the player aims with. It holds the crosshair on an enemy while both of them move, and leaves it to the hand which part it rests on. It learns late of a change of course. [shoulder.js](shoulder.js) says where the eye is.

There are two views, and V switches between them. The game starts with the raised one, `high`. Its sight is [overview.js](overview.js): the mouse moves the crosshair over the picture, and only Q and E turn the view round the mech. Near an enemy the crosshair is carried along, so that a part can be picked while both mechs move. The gun shoots from its muzzle to what is under the crosshair, and "Blocked" means that something stands in between. The low view, `shoulder`, turns with the mouse. On a touch screen the raised view follows the enemy by itself.

None of these files needs a browser, so `hands-sim.mjs` can play with the same sight:

```sh
node tools/hands-sim.mjs 32    # someone who holds every button, and someone careful, against the pilots and each other
node tools/hands-sim.mjs 32 --view=shoulder    # the same from the low view
```

Holding every button must lose to a veteran pilot, and careful play must beat both.

Scenery that comes between the eye and the player's mech dissolves, and in the raised view everything in front of the mech above 5.5 m. A material that draws scenery takes part with `peep` and `peepGLSL` from [render/peep.js](../render/peep.js).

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
| [autopilot.js](autopilot.js), [pilots/](pilots/index.js), [feet.js](feet.js), [gunnery.js](gunnery.js), [paths.js](paths.js) | Computer pilots: what they know, their plans, their feet, their guns, and ways round the scenery |
| [crew.js](crew.js), [ledger.js](ledger.js), [prize.js](prize.js) | The breaks between the rounds, what happened in each round, and the gun that the winner takes |
| [breakroom.js](breakroom.js), [chief.js](chief.js), [names.js](names.js) | The screen of the break, what the crew chief says, and parts and guns in words |
| [grounds.js](grounds.js) | The size of the arena, its cover and the starting places |
| [scenery.js](scenery.js), [place/](place/) | The arena itself. See below |
| [materials.js](materials.js) | The steel, the concrete and the floor that the place is made of |
| [cover.js](cover.js) | The dome of the reactor. All other cover is in [cover/](cover/README.md) |
| [effects.js](effects.js), [particles.js](particles.js) | Shots, explosions and smoke |
| [wreck.js](wreck.js) | The body of a mech in a fight: what breaks off it, and the wreck that stays. The armour itself is in [damage](../damage/README.md) |
| [director.js](director.js) | The camera |
| [player.js](player.js), [pad.js](pad.js) | Keyboard, mouse and touch, and the buttons on a touch screen |
| [sight.js](sight.js), [overview.js](overview.js), [shoulder.js](shoulder.js) | What the player looks and aims at, from the shoulder and from above, and where the eye is |
| [glass.js](glass.js), [readout.js](readout.js) | The crosshair with everything round it, and the numbers that it shows |
| [cockpit.js](cockpit.js) | The instruments at the edges: clock, cores, both mechs as figures, guns, support, stance, swaps, and what the rival says |
| [hud.js](hud.js), [card.js](card.js), [style.js](style.js) | Standings and tags for those who watch, big calls, menu buttons, dialogs and their style |
