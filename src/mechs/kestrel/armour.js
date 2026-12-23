import {chest} from './core.js'
import {head} from './head.js'
import {waist} from './waist.js'
import {back} from './dorsal.js'
import {upperarm, forearm, hand} from './arms.js'
import {pauldron} from './pauldron.js'
import {thigh, knee, shin, foot} from './legs.js'

// What Kestrel wears, by region. The upper arm and the hand are bare.
export const kestrel={head,chest,back,waist,pauldron,forearm,thigh,knee,shin,foot}
// The same drawings with the inner body that every biped shares.
export const body={...kestrel,upperarm,hand}
