// What the page shows and sounds on top of the mechs, the effects, the camera and the display, in
// the order in which they update. The interface is in src/PARTS.md. Add yours as one import and one name.
import {support} from './support.js'
import {armoury} from './armoury.js'
import {sound} from '../sound/index.js'
import {breakroom} from './breakroom.js'

export const layers=[
  support,
  armoury,
  sound,
  breakroom
]
