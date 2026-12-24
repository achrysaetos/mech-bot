// What the page shows and sounds on top of the mechs, the effects, the camera and the display, in
// the order in which they update. The interface is in src/PARTS.md. Add yours as one import and one name.
import {breakable} from './cover/index.js'
import {audience} from './scenery.js'
import {flight} from '../flight/flight.js'
import {laser} from './fx/laser.js'
import {plasma} from './fx/plasma.js'
import {support} from './support.js'
import {fire} from './fx/fire.js'
import {armor} from './fx/armor.js'
import {armoury} from './armoury.js'
import {shoulders} from './fx/shoulders.js'
import {harpoon} from './fx/harpoon.js'
import {jets} from './fx/jets.js'
import {charges} from './fx/charges.js'
import {drones} from './fx/drones.js'
import {sound} from '../sound/index.js'
import {breakroom} from './breakroom.js'
import {blasts} from './fx/blasts.js'
import {grenades} from './fx/grenades.js'

export const layers=[
  breakable,
  audience,
  flight,
  laser,
  plasma,
  support,
  fire,
  armor,
  charges,
  armoury,
  shoulders,
  harpoon,
  jets,
  drones,
  sound,
  breakroom,
  blasts,
  grenades
]
