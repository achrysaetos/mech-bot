// Written by tools/scans/pack.py. The pictures themselves: only the page imports this file, and esbuild turns each
// picture into bytes (see tools/build.mjs).
import {loadScans} from '../scans.js'
import wear from './wear.avif'
import steel from './steel.avif'
import steelTint from './steel.tint.avif'
import rust from './rust.avif'
import rustTint from './rust.tint.avif'
import concrete from './concrete.avif'
import concreteTint from './concrete.tint.avif'
import cracks from './cracks.avif'
import cracksTint from './cracks.tint.avif'
import tread from './tread.avif'
import treadTint from './tread.tint.avif'
import rubble from './rubble.avif'
import rubbleTint from './rubble.tint.avif'
import cast from './cast.avif'
import castTint from './cast.tint.avif'
import rubber from './rubber.avif'
import rubberTint from './rubber.tint.avif'
import paint from './paint.avif'
import glass from './glass.avif'
import wall from './wall.avif'
import wallTint from './wall.tint.avif'
import asphalt from './asphalt.avif'
import asphaltTint from './asphalt.tint.avif'
import grate from './grate.avif'
import grateTint from './grate.tint.avif'
import clad from './clad.avif'
import cladTint from './clad.tint.avif'
import hose from './hose.avif'
import hoseTint from './hose.tint.avif'
import marks from './marks.avif'

export const loaded=loadScans({
  wear:{map:wear},
  steel:{map:steel,tint:steelTint},
  rust:{map:rust,tint:rustTint},
  concrete:{map:concrete,tint:concreteTint},
  cracks:{map:cracks,tint:cracksTint},
  tread:{map:tread,tint:treadTint},
  rubble:{map:rubble,tint:rubbleTint},
  cast:{map:cast,tint:castTint},
  rubber:{map:rubber,tint:rubberTint},
  paint:{map:paint},
  glass:{map:glass},
  wall:{map:wall,tint:wallTint},
  asphalt:{map:asphalt,tint:asphaltTint},
  grate:{map:grate,tint:grateTint},
  clad:{map:clad,tint:cladTint},
  hose:{map:hose,tint:hoseTint},
  marks:{map:marks}
})
// Tools that take pictures wait for this.
loaded.then(()=>document.body.dataset.scans='ready')
