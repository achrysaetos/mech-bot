// What the page shows and sounds on top of the mechs, the effects, the camera and the display, in
// the order in which they update. The interface is in src/PARTS.md. Add yours as one import and one name.
import {breakable} from './cover/index.js'
import {audience} from './scenery.js'
import {support} from './support.js'
import {sound} from '../sound/index.js'

export const layers=[
  breakable,
  audience,
  support,
  sound
]
