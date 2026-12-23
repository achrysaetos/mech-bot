// The rules on top of the bare battle, in the order in which they act. The hooks they can use are
// in src/PARTS.md. Add yours as one import and one name.
import {recoil} from './recoil.js'
import {hands} from './hands.js'
import {racks} from './racks.js'
import {support} from './support.js'
import {racks} from './racks.js'
import {hands} from './hands.js'

export const systems=[
  racks,
  hands,
  recoil,
  support,
  racks,
  hands
]
