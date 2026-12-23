# Baked fire, smoke and dust

The clouds in the arena are real gas, simulated once and stored as pictures that the game can light. `src/arena/gas.js` draws them.

- `fluid.py` is the solver: moving air with swirls, burning fuel, heat, soot and buoyancy, in an open box or on a floor.
- `looks.py` sets up the five looks: `blast`, `jet`, `puff`, `flame` and `plume`.
- `look.py` turns the gas into pictures. Each pixel keeps how much light it sends to the eye when lit from the right, left, top, bottom, front and back, how much it covers, how hot it is, and which way it moves.
- `sheet.py` draws a contact sheet, to judge a simulation before you pack it.
- `pack.py` cuts out every frame, squeezes the six lights into four numbers and writes `src/arena/gas/`.

To change a look:

```sh
pip install numpy scipy numba pillow
mkdir out
python looks.py blast 96 out/                        # a quick try, under a minute
python sheet.py out/blast.npy blast.png .07,.065,.06 9
python looks.py blast 192 out/                       # the real one. A finer grid also changes how far the gas spreads
python pack.py out/ ../../src/arena/gas              # needs all five looks in out/
```

`node tools/effects-lab.mjs blast,muzzle,hit` shows each effect in the arena as a strip of moments.
