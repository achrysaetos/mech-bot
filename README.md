<h1 align="center">Mech Bot</h1>

<p align="center">You steer one of five giant walking mechs and fight a rival that the computer steers.<br>The game is a single HTML file that runs in your browser.</p>

<p align="center"><img src="render/game/storm.webp" width="100%" alt="Stiletto 05 and Broadside 12 trade tracer fire and rockets in the rain of the second round"></p>

<p align="center"><b><a href="render/game/film.mp4?raw=true">Download the film with sound</a></b> (38 seconds, 8 MB)</p>

The mechs stand twelve to thirteen meters tall and weigh 28 to 60 tonnes. You fill their hands, shoulders, back and hip from [an armory of 26 items](#the-armory). In the fight you aim at the part of the rival that you want to cripple, and you keep your own machine cool enough to shoot.

Code in Three.js builds the mechs and the arena while the page loads, so the game has no model files. Most surfaces and part of the sound come from public domain [scans](src/render/scans/LICENSES.md) and [recordings](src/sound/clips/README.md).

**On this page:** [Play](#play) · [A duel from start to end](#a-duel-from-start-to-end) · [The armory](#the-armory) · [What decides a fight](#what-decides-a-fight) · [The five mechs](#the-five-mechs) · [Three rounds, three skies](#three-rounds-three-skies) · [Controls](#controls) · [Look closer](#look-closer) · [Work on it](#work-on-it)

## Play

The quickest way is to download one file. Open [docs/index.html](docs/index.html) on GitHub, press **Download raw file**, and open the file in a browser with WebGL 2. It works offline.

To build the page from the newest code, you need Git and Node.js 22 or newer.

```sh
git clone https://github.com/achrysaetos/mech-bot
cd mech-bot
npm ci
npm run page
```

This writes `index.html`. Open that file in your browser.

![The title screen: the letters THE CRUCIBLE over the dark hangar, with mechs on both sides](render/game/title.jpg)

The page opens on this title screen. The Crucible is the name of the arena.

## A duel from start to end

A duel has up to three rounds, with a break of twenty seconds after the first and the second. You win when you destroy the core in the rival's body, and that can happen in any round. There are no points.

### 1. Fit out your mech

<img src="render/game/garage.webp" width="100%" alt="A walk through the garage: Thunderhead 60 wakes in its berth, its clamps open and it walks out">

All five mechs stand in the hangar. Walk up to the one that you want and take it. It wakes, looks at you, and its clamps open. It has six slots: right hand, left hand, shoulders, back, hip and armor. One of them holds the thing that only this mech has, and you choose what goes into the other five. You also choose the gun that a crane brings you during the fight, and your rival.

Everything that a mech carries counts against one weight limit. A mech over its limit can't walk out, and every tonne below it still costs speed. Each item says what it is good against and what beats it. An amber triangle means that it is good against the rival you chose, and a red one means that this rival can beat it.

<img src="render/game/fitting.jpg" width="100%" alt="The fitting screen: Longreach 44 from behind with leap jets on its back, its six slots on the left, and four items for the back on the right">

Here Longreach 44 tries on leap jets. They weigh three tonnes and cost 5 km/h.

<img src="render/game/wall.jpg" width="100%" alt="The gun wall at the end of the hangar, with the three crane guns below and guns won from rivals above">

The guns that you win from rivals hang on this wall. Your other mechs can ask the crane for them.

### 2. Walk in

<img src="render/game/entrance.webp" width="100%" alt="Thunderhead 60 walks out of its gate, stops in front of the scoreboard and raises its autocannon">

Each mech has its own entrance, and its own way to finish a fight. Space or Enter skips both.

### 3. Fight

<img src="render/game/play.webp" width="100%" alt="The player's view from above: Kestrel 07 trades shots with Thunderhead 60 beside the reactor, and the drawing at the lower left shows its failing knees">

This is what you see. The crosshair rests on one part of the rival, and the display names that part. The arcs around the crosshair show your heat and how far your guns have reloaded. Each gun and each piece of gear has its own drawing at the lower right, next to the key that works it. The rival says its plan on the radio.

### 4. Break it part by part

No mech has a health bar. You see the damage on the machine itself. The rival limps, smokes and loses its arm, and your gunner calls out what just broke. Your own mech stands as a drawing at the lower left. Its plates crack and fall off, and signs show the machinery that fails behind them.

<img src="render/game/damage.jpg" width="100%" alt="The drawing of Broadside 12 in four states: whole, with cracked plates, with open plates and two amber signs, and with a ruined leg and broken machinery in red">

Each part has armor plates, and behind them sits the machinery that makes the part work. Break the plate on one side, and every shot at that side goes all the way in.

| Hit this | And the mech |
| --- | --- |
| Hip, knee, ankle | walks slower, slides when it stops, and drops to one knee when it lands on a ruined leg |
| Shoulder, elbow | aims slowly, in jerks, and its gun shakes |
| Barrel | shoots to one side, always the same one |
| Loader | reloads slower, and the gun jams when the loader fails |
| Reactor | makes more heat, and its thrusters cut out on a long burn |
| Radiator | cools slower. The front of the mech covers it |
| Thrusters | flies slower and pulls to one side. The front of the mech covers them, except the ones in Stiletto's legs |
| Sensors in the head | aims worse, and its missiles turn slower |

<table>
<tr>
<td width="50%"><img src="render/game/leg.webp" alt="Two shells ruin the left leg of Broadside 12, and it drags itself on"></td>
<td width="50%"><img src="render/game/cover.webp" alt="Thunderhead 60 runs through a concrete wall"></td>
</tr>
<tr>
<td>Arms, guns and gear come off one by one. A ruined leg stays on, and the mech drags it along.</td>
<td>Cover breaks too. A mech on its thrusters shoves its way through concrete in about two seconds. Steel holds.</td>
</tr>
</table>

### 5. Fetch a stronger gun

<img src="render/game/swap.webp" width="100%" alt="A crane sets down a rack, Kestrel 07 takes the bazooka into its right arm and fires it">

In each of the first two rounds, cranes set down two racks: one with the gun that you asked for, and one with the gun that your rival asked for. In the third round a single bazooka comes down. Any mech can take any of them, so you can take your rival's.

The gun goes into the hand that can change guns, so a mech never loses what only its class has. The swap takes two and a half seconds. For the first one and a half your feet stay planted, and the open arm takes double damage. Kestrel needs only half the time while its shield holds.

The crane guns are far stronger than the guns of the same name in the armory, but their shots are counted.

| Crane gun | Shots | Stronger than the one in the armory |
| --- | --- | --- |
| Shotgun | 6 | Reloads in less than half the time |
| Laser | 5 | Does about twice the damage in one burn |
| Bazooka | 1 | Does five times the damage and flattens cover, but fires 1.2 seconds after you pull the trigger |

### 6. Give your crew one job

<img src="render/game/crew.webp" width="100%" alt="The crew hangs a new arm, still in green primer, onto Kestrel 07, while the storm of the second round comes in">

Damage carries over from round to round. In a break your crew has time for one job. It can make one part as good as new, with its armor and its machinery. Or it can refill everything that you have used up, such as smoke, charges, bricks and the shots of a crane gun. Two things stay broken: the frame of the core, and gear that was shot off the back or the hip. The rival's crew does one job too, and you can see which.

![The screen of the break: Broadside 12 has lost its right arm, and the crew chief wants to patch it](render/game/choice.jpg)

### 7. Finish it, and take the gun

<img src="render/game/finish.webp" width="100%" alt="Thunderhead 60 goes down on one knee, and Kestrel 07 fires its heavy cannon through it">

A beaten rival goes down on one knee, and you pull the trigger for the last shot.

Win a duel, and you keep the gun that the rival's mech normally has in its right hand, unless you shot off that arm or its gun. From then on it hangs on your wall, and your browser remembers it.

<table>
<tr>
<td width="50%"><img src="render/game/trophy.webp" alt="Kestrel 07 takes the autocannon of Thunderhead 60 and raises it"></td>
<td width="50%"><img src="render/game/result.jpg" alt="The result screen: Brandt is down, with the share of hits and the damaged parts of both sides, and the autocannon that you keep"></td>
</tr>
<tr>
<td>The winner drops its own gun and takes the loser's.</td>
<td>The result shows how many of your shots hit, and what is broken on both mechs.</td>
</tr>
</table>

## The armory

Any mech can carry any of these 26 items, with one exception: Thunderhead can't change its shoulders, because its howitzers sit there. On top of that, each mech has one thing that no other mech can carry: [see the five mechs](#the-five-mechs). That one stays in its slot, and you choose the rest. A slot can also stay empty, which saves weight. Only the right hand always holds a gun.

Every item is good against something, and something beats it. So look at what your rival carries before you walk out.

### Hands

The left mouse button fires the right hand, and the right button fires the left hand. Thunderhead has [its own buttons](#controls).

<table>
<tr>
<td width="33%" valign="top"><img src="render/game/armory/heavy-cannon.jpg" width="100%" alt="Kestrel 07 fires the heavy cannon, and the empty case flies out"><br><b>Heavy cannon</b> · 5 t<br>One big shell at a time. Two strip the armor off a joint, and the next ones cripple it. A sidestep beats it, then a rush while it reloads.</td>
<td width="33%" valign="top"><img src="render/game/armory/autocannon.jpg" width="100%" alt="The autocannon of Thunderhead 60 fires"><br><b>Autocannon</b> · 5 t<br>Four heavy shells in a row, walked onto the target from across the arena. Weak against anybody who gets close.</td>
<td width="33%" valign="top"><img src="render/game/armory/machine-gun.jpg" width="100%" alt="Longreach 44 fires the heavy machine gun, and cases rain down"><br><b>Heavy machine gun</b> · 4 t<br>An endless belt for parts without armor, bricks and light walls. Fresh armor stops it.</td>
</tr>
<tr>
<td valign="top"><img src="render/game/armory/shotgun.jpg" width="100%" alt="Stiletto 05 fires the shotgun"><br><b>Shotgun</b> · 6 t<br>Two giant barrels. Tap for one, hold for both. At 15 meters a few double shots take an arm off. They also throw all but the heaviest mechs back.</td>
<td valign="top"><img src="render/game/armory/grenade-launcher.jpg" width="100%" alt="Thunderhead 60 fires the grenade launcher"><br><b>Grenade launcher</b> · 4 t<br>A shell that bounces before it bursts. Send it over the wall or round the corner.</td>
<td valign="top"><img src="render/game/armory/harpoon.jpg" width="100%" alt="Thunderhead 60 fires the harpoon on its cable"><br><b>Harpoon</b> · 4 t<br>Hold the trigger to haul a mech out of cover. It tears off what already hangs loose. A heavier mech hauls you instead.</td>
</tr>
<tr>
<td colspan="2" valign="top"><img src="render/game/armory/flamethrower.jpg" width="100%" alt="Kestrel 07 sweeps the arena with the flamethrower"><br><b>Flamethrower</b> · 4.5 t<br>Thirty meters of burning fuel. It sticks, overheats the guns of the rival and leaves the floor on fire. Good against corners and the shield, useless at a distance.</td>
<td valign="top"><img src="render/game/armory/laser.jpg" width="100%" alt="Kestrel 07 burns Thunderhead 60 with the laser"><br><b>Laser</b> · 4.5 t<br>Hits at once. Hold it on a part without a plate, and it cuts deeper until the part comes off. Smoke stops it.</td>
</tr>
<tr>
<td valign="top"><img src="render/game/armory/plasma-cannon.jpg" width="100%" alt="The plasma cannon of Kestrel 07 charges and glows white"><br><b>Plasma cannon</b> · 5.5 t<br>A slow ball of plasma. Where it bursts, armor stays soft for eight seconds, so hit it there with your other guns.</td>
<td colspan="2" valign="top"><img src="render/game/armory/bazooka.jpg" width="100%" alt="The rocket of the bazooka in flight"><br><b>Bazooka</b> · 6 t<br>One rocket that you can see coming. Hit the wall beside the rival, and the blast does the rest. It breaks walls too. Weak in the open, and flak shoots it down.</td>
</tr>
</table>

### Shoulders

**F** fires them.

<table>
<tr>
<td colspan="2" valign="top"><img src="render/game/armory/rockets.jpg" width="100%" alt="Broadside 12 fires its rocket pods"><br><b>Rocket pods</b> · 5 t<br>Eighteen rockets that fly straight. Tap for a row, hold for all of them. Good against big mechs and walls.</td>
<td valign="top"><img src="render/game/armory/guided-missiles.jpg" width="100%" alt="Kestrel 07 fires its guided missiles"><br><b>Guided missiles</b> · 4 t<br>The eye on the launcher guides six missiles. Lose sight of the rival, and they fly straight on.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="render/game/armory/mortar.jpg" width="100%" alt="Kestrel 07 fires the mortar straight up"><br><b>Mortar</b> · 4.5 t<br>Six shells over the wall, onto the spot that you mark. Walk on, and they miss.</td>
<td width="33%" valign="top"><img src="render/game/armory/flak-gun.jpg" width="100%" alt="Broadside 12 fires the flak gun"><br><b>Flak gun</b> · 4 t<br>Shells that burst beside the target. They clear missiles, drones and leaping mechs out of the air.</td>
<td width="33%" valign="top"><img src="render/game/armory/twin-guns.jpg" width="100%" alt="Stiletto 05 fires the twin guns"><br><b>Twin guns</b> · 3 t<br>Two quick shots the instant you press, for whoever peeks out of cover.</td>
</tr>
<tr>
<td valign="top"><img src="render/game/armory/napalm.jpg" width="100%" alt="A pool of napalm burns in front of Stiletto 05"><br><b>Napalm launcher</b> · 4 t<br>Lobs a drum of burning fuel. The pool closes a path for eight seconds.</td>
<td colspan="2" valign="top"><img src="render/game/armory/missile-swarm.jpg" width="100%" alt="Sixteen missiles fan out from the back of Stiletto 05"><br><b>Missile swarm</b> · 3.5 t<br>Sixteen small missiles in one breath. They look for parts that have lost their armor. A wall or flak stops them.</td>
</tr>
</table>

### Back

**2** sets it off.

<table>
<tr>
<td width="50%" valign="top"><img src="render/game/armory/leap-jets.jpg" width="100%" alt="Kestrel 07 takes off on its leap jets"><br><b>Leap jets</b> · 3 t<br>A normal jump is a hop. This one clears a wall, and the landing hurts whoever stands there.</td>
<td width="50%" valign="top"><img src="render/game/armory/side-thrusters.jpg" width="100%" alt="Stiletto 05 jolts to the side"><br><b>Side thrusters</b> · 2.5 t<br>One jolt sideways, far quicker than a boost, paid for in heat. It dodges the railgun and the heavy cannon.</td>
</tr>
<tr>
<td valign="top"><img src="render/game/armory/overdrive.jpg" width="100%" alt="The overdrive on the back of Kestrel 07 glows"><br><b>Overdrive</b> · 2.5 t<br>Your legs and guns run wild until you cook. It works once, until your crew refills it. For a rival that you can finish now.</td>
<td valign="top"><img src="render/game/armory/drones.jpg" width="100%" alt="An attack drone flies and fires in front of Broadside 12"><br><b>Attack drones</b> · 2.5 t<br>Two small flyers that shoot what you aim at. Flak and machine guns bring them down.</td>
</tr>
</table>

### Hip

**1** sets it off. What you use up is gone until your crew refills it in a break.

<table>
<tr>
<td width="33%" valign="top"><img src="render/game/armory/smoke.jpg" width="100%" alt="A mech stands in a cloud of smoke, and its heat shows through"><br><b>Smoke</b> · 1 t<br>Three clouds that hide you for nine seconds each. A hot mech glows through, and so does one that has just fired.</td>
<td width="33%" valign="top"><img src="render/game/armory/charges.jpg" width="100%" alt="Remote charges go off on Broadside 12"><br><b>Remote charges</b> · 1 t<br>Three sticky bombs. You throw them, and you press the button. The rival can shoot the red lamp first.</td>
<td width="33%" valign="top"><img src="render/game/armory/anti-missile-gun.jpg" width="100%" alt="The anti-missile gun of Broadside 12 fires"><br><b>Anti-missile gun</b> · 1.5 t<br>Shoots rockets, missiles and grenades out of the air until it is empty. Bullets and beams get through.</td>
</tr>
</table>

### Armor

It works by itself.

<table>
<tr>
<td width="50%" valign="top"><img src="render/game/armory/heavy-armor.jpg" width="100%" alt="Broadside 12 in heavy armor"><br><b>Heavy armor</b> · 8 t<br>Thick steel plates that slow you down. Bullets skip off them. A big shell has to hit them square.</td>
<td width="50%" valign="top"><img src="render/game/armory/reactive-armor.jpg" width="100%" alt="Broadside 12 with reactive bricks on its chest, arms and legs"><br><b>Reactive armor</b> · 3 t<br>Eight bricks. Each one blows outward and eats one big shell, or several rockets that hit the same spot together. A machine gun strips them.</td>
</tr>
</table>

You can look at any item on a mech without a fight. For example, `index.html?mech=stiletto&wear=left:plasma,back:drones#gallery` shows Stiletto 05 with the plasma cannon and drones. The names of the items are the file names in [src/armory/items](src/armory/items/).

## What decides a fight

- **Heat.** Guns, thrusters and jumps heat your mech on a scale from 0 to 100. At 100 it overheats and can't shoot, boost or jump until it is down to 40. You can open the vents to cool it fast, but it can't shoot while they are open. In both cases it takes one and a half times the damage.
- **Aim.** The circle around the crosshair is small while you walk or stand. It opens when you boost, jump, get hit or fire a gun that kicks. On Stiletto it stays small even in a boost. If you only shoot at the middle, you seldom take off an arm.
- **Weight.** Most guns kick the mech that fires them, and a heavy mech can take a harder kick than a light one. If the kick is too strong, the mech slides back and stumbles. A stance, such as kneeling or digging in, lets it take more. Hits push as well, and a hard one throws a mech off its feet.
- **Armor.** Turn a side that has lost its plate away from the rival, and go for the side that it turns away from you.
- **Guns.** A mech that has no working gun for ten seconds loses the fight.
- **The rival's plan.** Computer pilots fight with a plan, say it on the radio, and keep to it for a few seconds. They also see what you carry and answer it: they hide from missiles, cut the cable of a harpoon and shoot at drones. [The arena guide](src/arena/README.md#what-they-do-and-what-beats-it) lists every plan and what beats it.

## The five mechs

The weights and speeds are those of the loadout that each mech comes with. The speeds are top speeds on thrusters. On foot the mechs walk at 14 to 22 km/h. The rivals carry loadouts of their own, except Ibarra, who keeps the one that Kestrel comes with.

<table>
<tr>
<td width="50%"><img src="render/game/kestrel.webp" alt="Kestrel 07 walks through the rain, puts its shield up and fires"></td>
<td><b>Kestrel 07</b>, the all-rounder<br>40 t, limit 46 t · 63 km/h<br><br><b>Only Kestrel has the shield.</b> It stops shells and rockets until it breaks. The stance slides it across the body, so Kestrel can trade shots face to face. It comes with the heavy cannon, guided missiles and smoke.<br><br><i>Ibarra sends missiles to make you move, and waits with the heavy cannon where you end up.</i></td>
</tr>
<tr>
<td><img src="render/game/thunderhead.webp" alt="Thunderhead 60 digs in and fires both howitzers"></td>
<td><b>Thunderhead 60</b>, the artillery<br>60 t, limit 68 t · 45 km/h<br><br><b>Only Thunderhead has the howitzers.</b> Two hits tear a gap in a concrete wall. The stance drives spades into the floor. Without them, both howitzers together throw it back. It comes with an autocannon, a grenade launcher, the anti-missile gun and reactive armor.<br><br><i>Brandt shells whatever you hide behind, and hooks you with a harpoon in front of a shotgun when you come out.</i></td>
</tr>
<tr>
<td><img src="render/game/longreach.webp" alt="Longreach 44 walks, goes down on one knee and fires its railgun"></td>
<td><b>Longreach 44</b>, the sniper<br>34 t, limit 40 t · 76 km/h<br><br><b>Only Longreach has the railgun.</b> It is longer than the mech is tall, and one shot breaks the armor on almost any arm or leg. On one knee Longreach can overcharge it for more than twice the damage. It comes with a heavy machine gun and smoke.<br><br><i>Sable fires one shot, leaps to the next window, and leaves a charge where you will follow.</i></td>
</tr>
<tr>
<td><img src="render/game/broadside.webp" alt="Broadside 12 stops and fires both rotary cannons and its rockets"></td>
<td><b>Broadside 12</b>, the heavy gunner<br>54 t, limit 62 t · 50 km/h<br><br><b>Only Broadside has the rotary cannon</b>, and it can carry two. When it walks forward and fires, it leans into them and fires faster. They reach only 46 meters, so stay further away than that. It comes with rocket pods, the anti-missile gun and reactive armor.<br><br><i>Kessel pins you with rockets, walks in, and burns you when your guns are empty.</i></td>
</tr>
<tr>
<td><img src="render/game/stiletto.webp" alt="Stiletto 05 slides through a turn on its blades and fires"></td>
<td><b>Stiletto 05</b>, the skater<br>28 t, limit 32 t · 86 km/h<br><br><b>Only Stiletto has the submachine gun</b>, one in each hand if you like. It slides on its thrusters and steers with its blades. It comes with two submachine guns, the missile swarm and smoke.<br><br><i>Wren circles close, jolts aside when you aim a big gun, and sets fire to your back.</i></td>
</tr>
</table>

## Three rounds, three skies

The first two rounds of a duel last a minute each, unless a mech falls earlier. The third has no clock. If both mechs still stand after a minute and a half, a ring of fire starts to close in. Between the rounds some of the cover sinks into the floor, and other cover rises.

<table>
<tr>
<td width="33%"><img src="render/game/round1.jpg" alt="The arena in the first round, in low sunlight, with the harbor behind the wall"></td>
<td width="33%"><img src="render/game/round2.jpg" alt="Kestrel 07 fires its missiles in the rain of the second round"></td>
<td width="33%"><img src="render/game/round3.jpg" alt="The arena in the third round, at night, with the floor glowing where the reactor stood"></td>
</tr>
<tr>
<td><b>Round one.</b> Low sun over the harbor.</td>
<td><b>Round two.</b> A storm, and floodlights.</td>
<td><b>Round three.</b> Night. The reactor has sunk away, and the floor glows where it stood.</td>
</tr>
</table>

<img src="render/game/fire.webp" width="100%" alt="Longreach 44 and Stiletto 05 fight at night while the ring of fire closes in">

## Controls

| Key | Action |
| --- | --- |
| Mouse | Aim at the part that you want to break |
| Left button, right button | Fire the gun in the right hand, and the one in the left hand |
| F | Fire what is on the shoulders |
| 1, 2 | Set off the gear on the hip, and the gear on the back |
| W A S D | Move |
| Q E | Turn the view |
| V | Switch between the raised and the low camera |
| Shift | Boost |
| Space | Jump |
| C | Hold the stance of Kestrel, Thunderhead or Longreach. Broadside and Stiletto take theirs by themselves |
| R | Hold to open the vents and lose heat |
| G | Take a gun from a rack |
| Tab | Aim at the next enemy |
| Wheel | Move the raised camera closer or further away, or zoom in with the low one |
| N | Set up another fight: a duel, two teams or a brawl of everyone |
| M, H | Mute, hide the display |
| Esc or P | The menu, at any moment: go on, controls, a new fight, or back to the hangar |

Thunderhead fires its howitzers with the left button, its right hand with the right button and its left hand with F. Kestrel holds up its shield with the right button or with C.

On a touch screen you walk with a stick, drag the picture to turn the view, and tap the part that you want to hit. Buttons do the rest.

![The game on a phone, with a stick for walking on the left and round buttons on the right](render/game/phone.jpg)

## Look closer

![The upper body of Kestrel 07 three times: painted, in plain clay, and with its surface directions as colors](render/game/inspector.jpg)

The page opens in the garage. Three other addresses open something else:

| Address | What it opens |
| --- | --- |
| `index.html#arena` | A brawl of all five mechs with computer pilots, which you watch. Press N to set up a fight of your own |
| `index.html?mech=stiletto#gallery` | The inspector: one mech from every side, as paint, clay, wireframe, normals or ambient occlusion |
| `index.html#pilot` | The test hall, where you walk Kestrel around without an enemy |

The repository also holds two exported 3D models, which the game does not load. [Kestrel-07.glb](Kestrel-07.glb) is Kestrel at rest, with its materials and named assemblies. [Kestrel-07-Motion.glb](Kestrel-07-Motion.glb) is an earlier Kestrel that walks, boosts, turns and jumps for eight seconds.

## Work on it

Read [src/PARTS.md](src/PARTS.md) first. It explains how the parts fit together. The rules decide what happens in a fight. They run 120 times a second and need no browser. The code for the picture and the sound shows what the rules have decided and never changes it. The same seed and the same input always give the same fight.

| Path | Purpose |
| --- | --- |
| [src/combat](src/combat/) | The rules: weapons, armor and machinery, heat, collisions, gear, events |
| [src/arena](src/arena/) | Match rules, rival pilots, the place, effects, camera, controls and display |
| [src/mechs](src/mechs/) | One folder per mech, and how to build another. [kestrel](src/mechs/kestrel/) is the reference |
| [src/mech](src/mech/) | What all mechs share: the skeleton, walking, stances, falling, geometry and materials |
| [src/armory](src/armory/) | Everything that a mech can carry, one file for each item, and what it weighs |
| [src/arsenal](src/arsenal/) | How a gun hangs on a hand, the guns that the crane brings, and the rack |
| [src/flight](src/flight/) | How shells, rockets, missiles and beams look in the air |
| [src/damage](src/damage/) | Dents, holes, torn plates and lost arms |
| [src/scenes](src/scenes/) | Entrances, crew breaks, finishing blows and taking the gun |
| [src/garage](src/garage/) | Title, garage, fitting, result, and what the browser remembers |
| [src/ui](src/ui/) | The typeface and the colors of all text on the screen |
| [src/render](src/render/) | Lighting, shadows, haze, anti-aliasing and scanned surfaces |
| [src/sound](src/sound/) | Every sound, which code mixes from tones, noise and short recordings |
| [src/speed](src/speed/) | What a frame may cost, and how to measure it |
| [tools](tools/) | The build, the tests, and the tools that take pictures and films |
| [geometry-quality-kit](geometry-quality-kit/) | Functions that build meshes and check them for faults |

### Build and test

Build the page as described under [Play](#play). To see a change, run `npm run page` again and reload `index.html`. The tests also need a browser, and the sound test needs FFmpeg on the system path.

```sh
npx playwright install chromium
npm run test:battle
```

The whole `npm test` takes about three quarters of an hour, so start with the tests for the part that you changed.

| Command | What it does |
| --- | --- |
| `npm run page` | Build `index.html`, which Git ignores |
| `npm test` | Run every test, most of the time on whole fights |
| `npm run test:battle` | Check the combat rules and every item of the armory |
| `npm run test:arena` | Check the match rules, the computer pilots and the arena page |
| `npm run test:garage` | Check the garage: choices, saves, and the way to the arena and back |
| `npm run check -- <id>` | Run everything one mech must pass: meshes, movement, hit volumes, weapons and triangle budgets |
| `npm run check:mesh` | Check the topology, assembly contacts and overlapping faces of Kestrel. `npm run check` does the same for any mech |
| `npm run item -- plasma` | Put one item on every mech and in every slot that takes it, and check that it builds, fits, points and stays in its budget |
| `npm run arena -- duel 2` | Run every pairing twice without a browser, and print win rates, fight lengths and damage per weapon. `brawl 12` runs twelve fights of everyone |
| `npm run speed` | Play a duel and count triangles, draw calls and memory on the graphics card. It fails when a limit in [src/speed](src/speed/README.md) is passed |
| `npm run crowd -- 6` | Draw six mechs moving at once and time a frame |
| `npm run render -- main:final upper:final back:clay` | Save inspection views under `checks/`. Add `--mech=<id>` for another mech |
| `npm run motion` | Export the animated GLB and compare its playback with the simulation |
| `npm run film` | Film Kestrel's twelve-second lap of the test hall as GIF and MP4. It needs FFmpeg |
| `node tools/readme.mjs swap` | Film a clip for this page from the real game. `list` prints the ones that it can film. `node tools/readme/cut.mjs swap` then makes the file in [render/game](render/game/). Both need FFmpeg |

Use only `npm run page` in your branch. `node tools/build.mjs` also writes `docs/index.html` and `Kestrel-07.glb`. `docs/index.html` is ten megabytes, so it is built once per release, as the last commit before the merge into `main`.

## Where it comes from

This is a fork of [Riyoway/astra-6.3-threejs-modeling-test](https://github.com/Riyoway/astra-6.3-threejs-modeling-test), a modeling test that built Kestrel 07 and its hall. The body of Kestrel became the kit that all five mechs are built from.
