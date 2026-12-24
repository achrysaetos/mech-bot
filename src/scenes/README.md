# The big moments
Entrances, crew breaks, finishing blows and victory. A scene is **the same fight with a script in place of the pilots**: the actors are real fighters that walk, brace, fire and recoil through the rules, so better guns, stances, falls and effects show up here by themselves. Key poses and the camera come on top.

## When a scene plays
`arena.start({entries,entrance:true})` in a duel. Without `entrance`, and in every other mode, there are no scenes at all, but the crews still come in the breaks.

| Scene | When | Skipping |
| --- | --- | --- |
| `entrance` | before the countdown, in a second match that is thrown away. The real match starts untouched | Space, Enter or a tap, to the countdown |
| `finish` | after the last hit, in the real match, whose result stands already | the same after .8 s, to the result |
| `trophy` | after the finish, when `match.prize` names a gun and both mechs have a coupling: the winner takes the gun of the rival's right arm, with the hand that it changes guns with, and keeps it for the victory | the same, to the result with the gun in the hand |
| `victory` | behind the result, until the next fight | |

Escape opens the menu here as everywhere. Skipping the finish skips the gun too. With reduced motion there is no entrance, no finish and no taking of the gun, the winner just has it. The rules never see a scene: the same seed gives the same fight with it, without it, and skipped (`tools/scene-test.mjs`).

## Files
- `stage.js` plays a script, one tick at a time, in place of `match.step()`. `Actor` in `actor.js` is one mech in it.
- `entrance.js` and `finish.js` are the scripts. What each mech does in them is in `acts/<id>.js`, and `acts/moves.js` holds moves that a mech can't make by itself, such as a drop.
- `trophy.js` is the taking of the gun. `spoils` holds a view of each mech's own gun, built behind the loading screen, and keeps one in the hand of the winner. The arm goes through the phases of a change of guns (`fighter.staged`, read by `src/mech/handling.js`), but on the clock of the scene.
- `service.js` is the crew break, with the people, the drawings and the machines in `crew/`. It is not a script: the match stands still in the phase `break`, the mechs keep their place in the rules, and what you see is a stand-in pose. It follows `match.crew.corners`.
- `lens.js` is the camera: shots in the frame of an actor, in metres for a mech of Kestrel's size. Give more than one, and the first with a clear view is taken. Cover and the parts of a wreck count. On an upright screen the sides are cut off and the camera turns to the first of `sees`, or to `on`.
- `card.js` draws the bars, the names and the prompt. The layer for the poses is `src/mech/scene.js`.

## The crew break
The rules know a corner as `{who,phase,job,ready}` with `phase` waits, picks, works or done. The pictures follow it: the mech lets steam off and lowers its arms (`down`), the trucks come (`in`), and the job is done on the very part: a lost arm hangs from the crane until it meets its socket (`dock`), a loader fills the empty rack, or a new system is bolted on. The gates behind both corners stand open meanwhile. Then the trucks leave (`clear`) and the mech wakes (`up`). `mount()` picks the place of the lift: the biggest part that is not at the feet, from the side on which its boom does not cut through the mech.

## A script
```js
*entrance(s,me,{short}){
  me.place({...me.home,altitude:46})             // only at a cut
  me.play(falling,{loop:true,fade:0})            // a clip, see src/mech/ANIMATION.md
  s.cut({of:me,from:[[8,2,14],[7,2,13]],look:[0,8,0],fov:[40,36],time:2,sees:[me]})
  s.send('arrive')                               // the event {type:'scene',scene,stage,who,at}
  yield 1.2                                      // seconds of the fight
  s.lamps({at:[88,9,0],color,power:300})         // lamps of the scene, until the next call: a sun is 3.4, power falls with the distance squared
  s.gate(.5)                                     // the gate behind its corner, half open
  me.pull('primary')
  yield ()=>me.heard('fire')                     // until it is true, 6 seconds at most
}
```
Stages of the events. `entrance`: dark, then for each mech arrive, gate (its doors begin to open, only Thunderhead and Stiletto the first time), land, ready, and then end. `finish`: fatal, kneel, aim, fire, blow, end. `trophy`: drop (the gun lands in the floor), grip, lock (the claws shut), raise, end. A winner whose arm is dead goes from drop to stand, and leaves the gun in the floor. `break`: down, in, dock, clear, up. `victory`: start, always, also after a skip or a draw.

## To look at one
```sh
npm run page
node tools/scene.mjs entrance kestrel thunderhead          # a strip of frames, four a second
node tools/scene.mjs finish kestrel thunderhead --film     # a clip
node tools/scene.mjs finish kestrel thunderhead --at=3.2,5 --size=1920x1080
node tools/scene.mjs trophy longreach kestrel               # without the finish before it
node tools/scene.mjs break kestrel thunderhead --lose=armL --job=patch --pick=3.2 --ready    # what the crew does
node tools/scene-test.mjs "takes the gun"                   # only the tests with these words in the name
```
