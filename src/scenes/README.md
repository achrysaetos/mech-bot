# The big moments
Entrances, crew breaks, finishing blows and victory. A scene is **the same fight with a script in place of the pilots**: the actors are real fighters that walk, brace, fire and recoil through the rules, so better guns, stances, falls and effects show up here by themselves. Key poses and the camera come on top.

## When a scene plays
`arena.start({entries,entrance:true})` in a duel. Without `entrance`, and in every other mode, there are no scenes at all.

| Scene | When | Skipping |
| --- | --- | --- |
| `entrance` | before the countdown, in a second match that is thrown away. The real match starts untouched | any key or tap, to the countdown |
| `finish` | after the last hit, in the real match, whose result stands already | any key or tap after .8 s, to the result |
| `victory` | behind the result, until the next fight | |

With reduced motion there is no entrance and no finish. The rules never see a scene: the same seed gives the same fight with it, without it, and skipped (`tools/scene-test.mjs`).

## Files
- `stage.js` plays a script, one tick at a time, in place of `match.step()`. `Actor` in `actor.js` is one mech in it.
- `entrance.js` and `finish.js` are the scripts. What each mech does in them is in `acts/<id>.js`, and `acts/moves.js` holds moves that a mech can't make by itself, such as a drop.
- `lens.js` is the camera: shots in the frame of an actor, in metres for a mech of Kestrel's size. Give more than one, and the first with a clear view is taken.
- `card.js` draws the bars, the names and the prompt. The layer for the poses is `src/mech/scene.js`.

## A script
```js
*entrance(s,me,{short}){
  me.place({...me.home,altitude:46})             // only at a cut
  me.play(falling,{loop:true,fade:0})            // a clip, see src/mech/ANIMATION.md
  s.cut({of:me,from:[[8,2,14],[7,2,13]],look:[0,8,0],fov:[40,36],time:2,sees:[me]})
  s.send('arrive')                               // the event {type:'scene',scene,stage,who,at}
  yield 1.2                                      // seconds of the fight
  me.pull('primary')
  yield ()=>me.heard('fire')                     // until it is true, 6 seconds at most
}
```
Stages of the events. `entrance`: dark, arrive, land, ready (these three for each mech), end. `finish`: fatal, kneel, aim, fire, blow, end. `victory`: start, always, also after a skip or a draw.

## To look at one
```sh
npm run page
node tools/scene.mjs entrance kestrel thunderhead          # a strip of frames, four a second
node tools/scene.mjs finish kestrel thunderhead --film     # a clip
node tools/scene.mjs finish kestrel thunderhead --at=3.2,5 --size=1920x1080
```
