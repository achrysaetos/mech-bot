# The armory

Everything that a mech can carry. One file in `items/` for each thing, and a place on the mech for each kind of thing.

| File | What |
| --- | --- |
| `items/*.js` | The items. `index.js` lists them |
| `slots.js` | The six slots, their names and their buttons |
| `loadout.js` | What fits where, what a mech weighs, how that slows it down |
| `outfit.js` | Puts a loadout on the blueprint of a class |
| `plates/` | Heavy armor and reactive bricks: one file for each class says where they lie, `shop.js` draws them, `rules.js` says what they do |
| `draft.js` | Boxes and tubes that stand in for a model that nobody has built yet |
| `../arsenal/carry.js` | Hangs a gun on a hand, or an item on its seat |
| `../combat/support.js` | What is left in the gear, and its buttons |

## Loadouts

```js
kestrel.wear({left:'plasma',back:'drones',armor:null})   // the rest stays as the class has it
```

A loadout is `{right,left,shoulders,back,hip,armor}`, each the id of an item or `null`. The same loadout gives the same mech object, so compare mechs with `===` and keep caches by mech. `mech.id` stays the class.

| Slot | Button | Thunderhead |
| --- | --- | --- |
| right hand | left mouse button, `primary` | right mouse button |
| left hand | right mouse button, `secondary` | F |
| shoulders | F, `special` | left mouse button |
| hip | 1, `hip` | the same |
| back | 2, `back` | the same |
| armor | none | none |

Each class has one thing that no other class gets. It stays in its slot (`fixed`): Kestrel the shield, Broadside the rotary cannon, Thunderhead the howitzers, Longreach the railgun, Stiletto the submachine gun in the right hand. The right hand always holds a gun.

Guns from the crane go into the hand that has no fixed thing in it, so a class never loses its own gun to a swap. Where both hands are free, it is the right one (`trades` in [slots.js](slots.js)). An empty left hand can take one too.

Everything counts against one limit in tonnes, `armory.limit` in the `mech.js` of the class. More weight than the class has by itself makes it slower, less makes it quicker. A mech over its limit can't leave the garage.

## An item

```js
export default {
  id:'plasma',name:'Plasma cannon',slot:'hand',      // hand, shoulders, back, hip or armor. An id never ends in L or R
  mass:5.5,hp:150,                                   // tonnes, and what it takes to shoot it off
  text:'A slow glowing ball that splashes and softens armor for your other guns.',
  good:'armor, the shield',cost:'a sidestep',        // plain words, for the garage
  family:'explosive',kick:8,shots:null,              // 'big', 'explosive' or 'stream'. kN s a shot
  weapon:{kind:'shell',damage:40,...},               // src/combat/README.md, without slot, mount and name
  muzzle:[-.75,0,3.8],tip:'barrel',joints:{...},parts:{...},finishes:{...}   // the model
}
```

The model and its fields work as in [src/arsenal/README.md](../arsenal/README.md). Two things differ by slot:

- **A gun for a hand** is drawn in the frame of the coupling, for the right hand. The left hand gets its mirror image by itself. There the weapon, the zone, the mounts and the signals are called `plasmaL`. `fit.side` tells a drawing in which hand it is, so that letters stay readable.
- **Everything else** is drawn in the frame of its seat: the origin is the middle of its foot, +y up, +z forward, written for the left side of the body. `pair:true` puts one on each side. The parts are then called `rockets.L:pods` and `rockets.R:pods`.

More fields, all of them optional:

| Field | What |
| --- | --- |
| `gear:{full,runs,zones}` | It has a button but is no gun. `full` is how often it works, `null` for without end. `runs:true` for something that is switched on. The state is `f.system(id)`: `pressed`, `held`, `left`, `rounds`, `on`, `clock`, `lost`. `zones` are more zones that belong to it, such as `drone0`: the crew brings them back with the gear. If its rules set `cease()` and `home()` on the state, the bell calls the first and a scene the second |
| `loads:['bomb0','bomb1']` | Parts of the model that go one by one as the gear is used up: part i shows while more than i are left |
| `rules:battle=>hooks` | Its own rules, once for each battle, with the hooks of [src/PARTS.md](../PARTS.md). They read `f.system(id)` or `f.weapons[id]`, and count `rounds` down |
| `pilot:(pilot,system)=>true` | When a computer pilot presses the button of this gear |
| `answers:spec=>true` | Which shots it is an answer to. The crew and the pilots ask |
| `outfit:(spec,{seat,loadout})=>spec` | Changes the blueprint: plates, thrust, health of a zone |
| `handling` | How the body handles it: `cycle`, `jam`, `reload`, see `items/guns.js` and `items/rockets.js` |
| `seats:{stiletto:{at,turn,scale,fit}}` | Where it sits on a class, when the shared seat of that slot does not suit it. `fit` goes to the drawing as its second argument. Keep these here and not in the `mech.js`, so that builders do not meet there |
| `only:['kestrel']` | Classes that can carry it, when it is not for everybody |
| `built:true` | The class draws it itself. For what belongs to one class |
| `draft:true` | It wears a stand-in. Take this out with the stand-in |

Fields of `weapon` that came with the armory:

| Field | What |
| --- | --- |
| `row:6` | A tap fires this many of the burst. Hold the button for all of them |
| `stance:true` | Only in the stance of the mech, and there before the plain gun on the same button |
| `leaves:{radius,time,dps}` | Fire on the floor where the shell lands |
| `drop`, `lob:true` | A shell that falls, and one that takes the high arc. Give its joint `aim:{lobs:true,pitch:[-2.3,.5]}`, so that it can tip up from a chest that leans forward |

A stance can keep a hand busy: `brace.rests:'left'`. Longreach steadies its rifle with that hand, so the gun in it waits.

## A place on a mech

```js
armory:{
  limit:46,stock:{right:'pike',left:'shield',shoulders:'rack',back:null,hip:'smoke',armor:null},
  triggers:{shoulders:'primary'},                                     // only where a button differs
  slots:{
    right:{},left:{fixed:true},
    shoulders:{joint:'chest',at:[1.9,9.6,-1.95],turn:[0,0,0],scale:1, // a model position
      fits:{rack:{at:[2,10.5,-2.3]}},without:['mortars']},            // another seat for one item, and what has no place
    armor:{}                                                          // where plates and bricks lie is in plates/<mech>.js
  }
}
```

`scale` makes an item smaller on a light mech. Its muzzle and its hit volumes shrink along.

## How it has to look

Cal asked for models that are "designed intentionally but also look cool/epic". Both halves count. A tidy model that nobody wants to carry fails, and so does an exciting one whose parts mean nothing.

**It has a purpose that you can see.**

1. The outline says what it does before any text does. Find the one shape that only this item has, and make it the biggest: the drum of a flamethrower, the coil behind a harpoon, the six throats of a mortar.
2. Each part has a job that you can name: it feeds, cools, holds, aims, takes the kick, or protects. Follow the round, the fuel or the current from where it is stored to where it leaves. Leave out what has no job.
3. It is held like something heavy. Loads run through brackets, pins and trunnions into the coupling or the seat. Nothing floats and nothing is only stuck on.
4. Leave calm surfaces. One big plain shape with a few well made details beats an even layer of small ones.

**You want to carry it.**

5. It looks dangerous from the front. Walls are thick, bores are deep and open, and you can look into them.
6. It moves like a machine when it works. The shot has a wind-up, a hit and a way back: a barrel that slides, a breech that opens, a case that falls, a vent that glows and cools down. Give each item one movement that you wait for.
7. It shows its size. The mechs are 9 to 14 m tall, so a rung, a handle, a warning plate or a lifting eye for a person says more than another greeble.
8. It belongs to this world: painted steel with worn edges, bare metal where parts slide, soot where fire comes out. One colour of its own, used once or twice. Light only where something is hot or charged. No red outlines, no neon.
9. It makes the mech look better. Look at the whole mech, on the lightest and the heaviest class that can carry it. It keeps clear of the head, the hips and the other hand.

Armor is the exception to "epic". Cal, after the first pictures of heavy armor: "armor plates should be more understated". Plates follow the body of the mech, and the guns stay what you look at first.

**Prove it with pictures.** Look at each of these yourself, and send Cal the first three:

- the item alone, at three quarters, filling the picture
- the whole mech with it, on the class where it is hardest to fit
- the moment it fires, and the moment after
- the fight version from 60 m, where the outline has to do the work alone
- beside the heavy cannon and Broadside's rotary cannon. Those two are the bar

`/mnt/project-files/armory/new-guns/` has models that were drawn for the catalog, with pictures. They are a start, not the bar.

## Building one

1. Take the file of your item in `items/`. If it starts from `gun()` or `box()` of `draft.js`, replace that with a model of its own. A big model goes in a file beside it, such as `items/plasma/model.js`.
2. Rules go in the same file under `rules`. What several items share gets a file in `src/combat/`.
3. What you see and hear of it: a layer in `src/arena/` ([src/PARTS.md](../PARTS.md)) and a voice in `src/sound/guns.js`, under the id of the item. Without one it borrows a voice that fits its family.
4. Run the checks below, look at the pictures, and play a fight with it.

Change only the files of your own item. When you need something in a shared file (`carry.js`, `outfit.js`, `support.js`, `blueprint.js`, `fighter.js`, `battle.js`), keep it small, general, and in a commit of its own.

```sh
npm run item -- plasma                                # on every mech and in every slot that takes it: does it build, fit, point and stay in its budget
node tools/loadout-test.mjs "works on" plasma         # does it fire, hit and hear its button
npm run test:battle                                   # the rules of the fight
npm run page && npm run render -- --mech=stiletto --wear=left:plasma,back:drones main:final upper:final
npm run check -- stiletto --wear=left:plasma          # one mech, with the mesh audits
node tools/plates-test.mjs heavy                      # armor: does it cut into anything while the mech moves
node tools/armor-sim.mjs 3 --armor=none,heavy         # what armor is worth: damage to the core in the first minute of a duel
```

A gun takes up to 80,000 triangles in full, 20,000 in a fight (`f.lite`) and about 6,000 far away (`f.kit.lite==='crowd'`). Gear takes half of that. A whole mech has at most 256 moving parts.
