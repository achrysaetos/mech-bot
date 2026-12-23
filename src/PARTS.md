# Where the parts of the game plug in

A fight has three stages, and a new part belongs in one or two of them.

1. **Rules** decide what happens. They run without a browser, 120 times a second, in `src/combat/` and `src/arena/match.js`. The same seed and inputs always give the same fight, so use `battle.random()`, never `Math.random()`.
2. **Hands** decide what each mech tries to do: `src/arena/autopilot.js` for the computer and `src/arena/player.js` for a person. Both return the same plain input object.
3. **The picture and the sound** show it. They read the state and the events, and change nothing.

## Who owns what

| Part | Rules | Picture and sound |
| --- | --- | --- |
| Weight, movement, recoil, the brace | `src/mech/drive.js`, `legs.js`, `brace.js`, `src/combat/recoil.js` | signals for the joints |
| Walks, hit reactions, falls | none: movement numbers stay with the part above | signals and poses in `src/mech/` |
| Heat and steady aim | `src/combat/heat.js`, `aim.js` | |
| Changing guns, crane drops | `src/combat/hands.js`, `racks.js`, `src/arsenal/numbers.js` | `src/arena/armoury.js` |
| The three crane guns | | `src/arsenal/breach.js`, `cutter.js`, `siege.js` |
| Smoke, bricks, interceptor | `src/combat/support.js` | a layer |
| Rounds, carried damage, crews | `src/arena/match.js` and new files | a layer |
| The place | `src/arena/grounds.js` | `scenery.js` |
| Cover that breaks | a system. `battle.solids` is what stops shots and mechs | `cover.js`, a layer |
| Shots in flight and their trails | none: speed, drop and range are the gun's numbers | a layer, taken out of `effects.js` |
| Muzzle blasts, explosions, sparks, dust, camera | | `effects.js`, `particles.js`, `director.js` |
| Armour that dents and tears, limbs that come off, wrecks | none: `zones` decide what is lost | `wreck.js` |
| Light, materials, final picture | | `src/studio.js`, `src/render/` |
| Surface textures | | `src/render/scans/` |
| Controls and display in a fight | `src/arena/player.js` | `hud.js`, `cockpit.js` |
| Title, garage, choices, results | the setup that `arena.start({entries,seed})` takes | `card.js` and new files |
| Computer pilots | `src/arena/autopilot.js` | |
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
| `before(dt)` | Everyone has moved and is posed. No weapon has fired yet |
| `ready(yes,f,w)` | A trigger is pulled and the weapon could fire. Return false to hold it back |
| `spread(radians,f,spec)` | Scatter of the shot that is leaving. Returns the radians to use |
| `fired(f,w,at,dir)` | A shot has just left the barrel |
| `sees(yes,from,e)` | Can `e` be made out from this point? Ask with `battle.sees(from,e)`. Missiles, computer pilots and the display do |
| `trace(hit,from,step,r,owner)` | What a moving ball meets first: `{t,who,zone}`, with `t` as a share of `step`. Return a nearer hit, or the same one |
| `landed(f,spec,hit,at,dir,source)` | A shot, a beam or a blow has met something. `hit.who` is null for scenery |
| `blow(amount,{by,who,zone,spec,weapon,side,at,dir,source})` | Damage after armour, before it lands. Return what is left, or 0 to stop it. `spec` is null for the ring and the count |
| `after(dt)` | Everything has landed. `battle.events` holds what happened in this tick |

- To stop a shot in flight, set `spent=true` on it in `before` and emit your event.
- Report what happens with `battle.emit(type,{who,...})`. The match, the page and the sound get it.
- Keep your state on the fighter under one name of your own, such as `f.support`. `f.open` belongs to the brace: `{why,left}` while a mech cannot act, or null. Open vents are `f.venting` or `f.overheated`.

## Adding something to see or hear

A layer is a function that takes the stage and returns the hooks it needs. Register it in [arena/layers.js](arena/layers.js). The page makes it once and resets it for each fight.

```js
export const smoke=({root,fx,place,eye,ground,software})=>({
  reset(match,cast){},          // a new fight. cast[i] is {fighter,view,wake,body}
  event(e,match){},             // every event, in order
  update(world,match,dt){},     // each picture. `world` seconds have passed in the fight, `dt` on the clock on the wall
  face(camera){},               // just before the picture is drawn
  enable(on){}                  // false while the fight is paused or the page shows something else
})
```

`root` is the scene group for everything in the arena.

## Before you open a pull request

Work on your own branch and open the pull request into `claude/project-thread-wm243a`. Open it early with the first part that works, and send more later. Small ones join within minutes, big ones collide.

Merge the shared branch into yours first. Then run:

```sh
npm run test:battle && npm run test:arena    # rules, pilots, and the real page
npm run check -- <id> --fast                 # for each mech you touched
```

Leave out `docs/index.html`. Say in the pull request which names and events are new.
