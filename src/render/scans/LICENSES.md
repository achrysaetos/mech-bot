# Where the surfaces come from

Every picture here is made from material that its author has released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): free to use, change and publish, without a condition. Naming the source is a courtesy.

- **ambientCG**, by Lennart Demes: [ambientcg.com](https://ambientcg.com), licence at [docs.ambientcg.com/license](https://docs.ambientcg.com/license/). The names look like `Metal025`.
- **Poly Haven**: [polyhaven.com/textures](https://polyhaven.com/textures), licence at [polyhaven.com/license](https://polyhaven.com/license). The names look like `concrete_floor_worn_001`.

`tools/scans/pack.py` holds the recipe of each layer. It names every source, downloads it and packs it again.

| Layer | Made from |
| --- | --- |
| `wear` | PaintedMetal004, PaintedMetal002, Scratches003, Scratches005, SurfaceImperfections014, SurfaceImperfections003 (ambientCG) |
| `steel` | Metal024, Metal061B, Metal038, Scratches003, Scratches005 (ambientCG) |
| `rust` | Metal025 (ambientCG) |
| `concrete` | concrete_floor_worn_001, concrete_floor_damaged_01 (Poly Haven) |
| `cracks` | cracked_concrete (Poly Haven) |
| `tread` | DiamondPlate008C (ambientCG) |
| `rubble` | concrete_debris, gravel_embedded_concrete (Poly Haven) |
| `cast` | Metal046B (ambientCG) |
| `rubber` | Rubber004, SurfaceImperfections013, SurfaceImperfections015 (ambientCG) |
| `paint` | Scratches003, SurfaceImperfections014, SurfaceImperfections015 (ambientCG), orange peel drawn here |
| `glass` | Smear002, Fingerprints009, Leaking003, Scratches003, Scratches005, SurfaceImperfections003, 013 and 015 (ambientCG) |
| `wall` | concrete_layers, concrete_wall_006 (Poly Haven) |
| `asphalt` | asphalt_02, worn_asphalt (Poly Haven) |
| `grate` | drawn here, with the steel of `steel` |
| `clad` | box_profile_metal_sheet (Poly Haven), CorrugatedSteel005 (ambientCG) |
| `hose` | drawn here, with the rubber of `rubber` |

## Marks
`marks` is drawn by `tools/scans/marks.js`. It holds pictures of letters and no font. The letters come from fonts that may be used for this without a condition:

- [Big Shoulders Stencil](https://fonts.google.com/specimen/Big+Shoulders+Stencil), [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed), [Saira Stencil One](https://fonts.google.com/specimen/Saira+Stencil+One), [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono): SIL Open Font License 1.1
- [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker): Apache License 2.0
