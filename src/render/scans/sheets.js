// The pictures themselves. Only the page imports this file: esbuild turns each picture into bytes (see tools/build.mjs).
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

export const loaded=loadScans({
  wear:{map:wear},steel:{map:steel,tint:steelTint},rust:{map:rust,tint:rustTint},concrete:{map:concrete,tint:concreteTint},
  cracks:{map:cracks,tint:cracksTint},tread:{map:tread,tint:treadTint}
})
