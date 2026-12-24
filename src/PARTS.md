# Where the parts of the game plug in

A fight has three stages, and a new part belongs in one or two of them.

1. **Rules** decide what happens. They run without a browser, 120 times a second, in `src/combat/` and `src/arena/match.js`. The same seed and inputs always give the same fight, so use `battle.random()`, never `Math.random()`.
2. **Hands** decide what each mech tries to do: `src/arena/autopilot.js` for the computer and `src/arena/player.js` for a person. Both return the same plain input object.
3. **The picture and the sound** show it. They read the state and the events, and change nothing.

## Who owns what

| Part | Rules | Picture and sound |
| --- | --- | --- |
| Weight, movement, recoil, the brace | `src/mech/drive.js`, `legs.js`, `brace.js`, `src/combat/recoil.js` | signals for the joints |
| The animation system, and how each mech walks, turns, boosts, lands and stands | none: movement numbers stay with the part above | `src/mech/body.js`, the poses in `legs.js` |
| Hits, stumbles, falls, getting up, going down for good | `src/combat/balance.js` | `src/mech/reactions.js`, and `poise.js` for each mech's own way |
| Limping, swaying and slumping with worn machinery | `src/combat/wear.js` | `src/mech/limp.js`, the steps in `legs.js`, and `poise.js` for each mech's own way |
| Aiming, firing, reloads, gun changes, getting into and out of the brace | none: the timing comes from the rules | poses in `src/mech/` |
| Entrances, crew breaks, finishing blows, victory | none | a layer, and `eye.guest` for the camera |
| Heat and steady aim | `src/combat/heat.js`, `aim.js` | |
| Changing guns, crane drops | `src/combat/hands.js`, `racks.js`, `src/arsenal/numbers.js` | `src/arena/armoury.js` |
| What a mech can carry: guns, gear, armor, weight | `src/armory/`, `src/arsenal/carry.js` | the models in `src/armory/items/` and `src/arsenal/` |
| Gear and its buttons. Smoke, anti-missile gun | `src/combat/support.js` | a layer |
| Attack drones | `src/combat/drones.js` | `src/arena/fx/drones.js`, and `view.fly(parts)` for parts that leave their mech |
| Heavy armor and reactive bricks: where they lie and what they stop | `src/armory/plates/rules.js` | `src/armory/plates/`, bricks in `src/mech/support.js`, `src/arena/fx/armor.js` |
| Rounds, carried damage, crews | `src/arena/match.js` and new files | a layer |
| The place | `src/arena/grounds.js` | `scenery.js` |
| Cover that breaks | `cover.js`, a system. `battle.solids` is what stops shots and mechs | [cover/](arena/cover/README.md), a layer |
| Shots in flight and their trails | none: speed, drop and range are the gun's numbers | a layer, taken out of `effects.js` |
| Muzzle blasts, explosions, sparks, dust, camera | | `effects.js`, `particles.js`, `director.js` |
| Armour that dents and tears, limbs that come off, wrecks | none: `zones` decide what is lost | `src/damage/` for the armour, `wreck.js` for the body and the pieces on the floor |
| Light, materials, final picture | | `src/studio.js`, `src/render/` |
| Surface textures | | `src/render/scans/` |
| Controls and display in a fight | `src/arena/player.js` | `hud.js`, `cockpit.js` |
| Title, garage, choices, results | the setup that `arena.start({entries,seed})` takes | `src/garage/`, `src/ui/`, and `card.js` until they land |
| Computer pilots | `src/arena/autopilot.js`, `corners.js`, `feet.js`, `gunnery.js`, `paths.js`, `pilots/` | |
| Sound | | `src/sound/`, a layer |
| Mechs | `src/mechs/<id>/mech.js` | `src/mechs/<id>/` |
| Frame rate and loading | nothing may change a result | any file, by agreement with its owner |

Change another part's files only by agreement with its thread.

## Adding a rule

A rule system is a function in its own file that takes the battle and returns the hooks it needs. Register it in [combat/systems.js](combat/systems.js). `new Battle({systems:[]})` runs without any.

```js
export const vents=battle=>{
  for(const f of battle.fighters)f.venting=false
  return {
    input:(input,f)=>f.venting?{...input,boost:false}:input,
    after(dt){for(const f of battle.fighters)if(f.venting)f.heat=Math.max(0,f.heat-60*dt)}
  }
}
```

| Hook | When, and what it returns |
| --- | --- |
| `input(input,f)` | Before a mech obeys its pilot. Returns the input to use |
| `pace(factor,f)` | How fast its legs carry and turn it. 1 is as fast as it can with what it has left. From about 1.6 its feet no longer follow |
| `before(dt)` | Everyone has moved and is posed. No weapon has fired yet |
| `ready(yes,f,w)` | A trigger is pulled and the weapon could fire. Return false to hold it back |
| `warmth(amount,f)` | Heat that something makes. Return the heat to add |
| `fires(yes,f,w,mount)` | Whether this shot of a burst leaves the gun. Return false for a dud |
| `line(dir,f,spec,mount)` | The line of a shot, before its scatter. Return the way it leaves |
| `cooling(rate,f)` | Heat that the mech loses per second. Return the rate to use, or 0 |
| `spread(radians,f,spec)` | Scatter of the shot that is leaving. Returns the radians to use |
| `fired(f,w,at,dir)` | A shot has just left the barrel |
| `sees(yes,from,e)` | Can `e` be made out from this point? Ask with `battle.sees(from,e)`. Missiles, computer pilots and the display do |
| `seek(goal,s)` | Where the missile `s` steers to, the middle of its target. Return another point, or null and it flies straight on |
| `trace(hit,from,step,r,owner)` | What a moving ball meets first: `{t,who,zone}`, with `t` as a share of `step`. Return a nearer hit, or the same one |
| `landed(f,spec,hit,at,dir,source)` | A shot, a beam or a blow has met something. `hit.who` is null for scenery |
| `zone(name,{who,spec,amount})` | Which zone a hit counts for, before armour. Return another name to pass the hit on, as a brick does to the hull behind it |
| `blow(amount,{by,who,zone,struck,spec,weapon,side,at,dir,source})` | Damage after armour, before it lands. Return what is left, or 0 to stop it. `struck` is the name of the zone that was hit first. `spec` is null for the ring and the count |
| `hard(share,e,zone,side)` | How hard the plate on one side of a zone is, 1 for cold steel. Hot plate of .5 stops as much as cold plate that is worn to half, and is used up twice as fast |
| `restage(solids)` | The cover has changed for the next round. `battle.solids` already holds the new pieces |
| `flight(hit,s,step,dt)` | A shot is about to move by `step`. `hit` is what it meets on the way. Return it, or null when you have moved the shot `s` yourself |
| `clear()` | Every shot and field was taken away, between two rounds |
| `after(dt)` | Everything has landed. `battle.events` holds what happened in this tick |

- To stop a shot in flight, set `spent=true` on it in `before` and emit your event.
- Report what happens with `battle.emit(type,{who,...})`. The match, the page and the sound get it.
- Warm a mech with `battle.warm(f,amount)`. It trips the overheat at 100 like a shot does.
- Keep your state on the fighter under one name of your own, such as `f.support`. `f.open` belongs to the brace: `{why,left}` while a mech cannot act, or null. Open vents are `f.venting` or `f.overheated`.

## Adding something to see or hear

A layer is a function that takes the stage and returns the hooks it needs. Register it in [arena/layers.js](arena/layers.js). The page makes it once and resets it for each fight.

```js
export const smoke=({root,fx,place,eye,ground,software,pipeline,r})=>({
  reset(match,cast){},          // a new fight. cast[i] is {fighter,view,wake,body}
  event(e,match){},             // every event, in order
  update(world,match,dt){},     // each picture. `world` seconds have passed in the fight, `dt` on the clock on the wall
  face(camera){},               // just before the picture is drawn
  enable(on){}                  // false while the fight is paused or the page shows something else
})
```

`root` is the scene group for everything in the arena, and `r` the WebGL renderer. A `MechView` that you add goes through `pipeline.adopt(view)` first. `pipeline.flash()` and `pipeline.glow()` light the solids and the air.

## Moving a mech

A pose moves the hit volumes, so poses belong to the rules: they run in the same 120 ticks without a browser, and the same seed must give the same fight. Work in layers, each with its own weight, on top of the shared walk. Let only one layer own the whole body at a time, and let the feet that stand on the ground stay where they are. Movement that is only for the eye, such as a shaking antenna, goes in a layer of the page.

## Before you open a pull request

Work on your own branch and open the pull request into `claude/project-thread-wm243a`. Open it early with the first part that works, and send more later. Small ones join within minutes, big ones collide.

Merge the shared branch into yours first. Then run:

```sh
npm run test:battle && npm run test:arena    # rules, pilots, and the real page
npm run check -- <id> --fast                 # for each mech you touched
```

Leave out `docs/index.html`. Say in the pull request which names and events are new. Send a message to the thread "Build mech arena fights" when it is ready to join.
