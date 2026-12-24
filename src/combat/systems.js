// The rules on top of the bare battle, in the order in which they act. The hooks they can use are
// in src/PARTS.md. Add yours as one import and one name. The rules of an item go in its own file, see src/armory/README.md.
import {cover} from './cover.js'
import {heat} from './heat.js'
import {recoil} from './recoil.js'
import {steadiness} from './aim.js'
import {support} from './support.js'
import {racks} from './racks.js'
import {hands} from './hands.js'
import {follow} from './follow.js'
import {balance} from './balance.js'
import {wear} from './wear.js'

// The rules that items bring along, each once, however many mechs wear it.
const worn=({items,hand})=>[...items.map(i=>i.item),...Object.values(hand?.guns??{})]
const items=battle=>[...new Set(battle.fighters.flatMap(f=>worn(f.mech).map(i=>i.rules)))].filter(Boolean).map(rules=>rules(battle))

export const systems=[
  cover,
  heat,
  recoil,
  steadiness,
  support,
  items,
  follow,
  racks,
  hands,
  balance,
  wear
]
