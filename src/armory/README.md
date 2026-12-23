# The armory

Everything a player chooses for one mech is a **fit**: plain data that can be stored, compared and handed to a match.

```js
{gun:'pike',barrel:'brake',rounds:'piercing',frame:'gyro',
 plates:{chest:'steel',back:'skin',armR:'none',armL:'none',legs:'cage'},
 support:['flush','mines'],spare:'smoke',     // the spare waits with the crew, for a break
 class:'breaker',call:'breach'}               // the pilot's trade, and the gun that the crane brings
```

| File | What |
| --- | --- |
| `stock.js` | Every choice as data: what it weighs, what it changes, and two sentences for the player |
| `guns.js` | The guns that a right arm can wear from the start |
| `fit.js` | `tidy(mech,raw)`, `fitted(mech,fit)`, `load(mech,fit)`, `sheet(mech,fit)`, `brings(mech)` |
| `plating.js` | The plates, drawn per mech and area |
| `boxes.js`, `seats.js` | The boxes of the new support systems and machines, and where each mech carries them |
| `../combat/rounds.js` | What each kind of round does to each kind of plate |
| `../combat/classes.js` | The five trades |
| `../combat/gadgets.js` | Coolant flush, mine rack, sounder |

## The rules behind the choices

- **Weight is one budget.** Every piece has tonnes. The frame of a mech carries an eighth more than it was built with, and whatever it weighs changes how fast it runs, turns and stops, and how much kick it stands. `load()` says when a fit is too heavy, and such a mech may not walk out.
- **Heat is the other one.** More fire, more heat. Cooling skins and the radiator give some of it back, until they are shot open.
- **Every piece can be lost.** Plates tear off side by side, and machines, support boxes and guns are zones that fall off. What they gave is gone with them.
- **Nothing is best.** Steel stops light guns, a cage stops rockets and shells, piercing rounds ignore a plate, crushing rounds take it away.

## Adding a choice

Add a row to a table in `stock.js`. The screens list whatever is there, `sheet()` measures it, and `fitted()` applies the fields that it knows. A new field needs a rule in `fit.js` (numbers of the mech) or a hook in `src/combat/` (things that happen in a fight). `good` and `cost` are what the player reads: one short true sentence each.

`fitted(mech,fit)` returns a normal blueprint, built from a changed copy of the mech's own, so a battle, a view and the garage take it like any other. `mech.fit` holds the fit that it wears. It is kept, so the same fit is built once.
