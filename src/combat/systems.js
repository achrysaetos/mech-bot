// The rules on top of the bare battle, in the order in which they act. The hooks they can use are
// in src/PARTS.md. Add yours as one import and one name.
import {cover} from './cover.js'
import {heat} from './heat.js'
import {recoil} from './recoil.js'
import {feed} from './feed.js'
import {steadiness} from './aim.js'
import {support} from './support.js'
import {racks} from './racks.js'
import {hands} from './hands.js'
import {balance} from './balance.js'
import {wear} from './wear.js'

export const systems=[
  cover,
  heat,
  recoil,
  feed,
  steadiness,
  support,
  racks,
  hands,
  balance,
  wear
]
