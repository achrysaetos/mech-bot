// What moves a mech on top of its gain tables, from the bottom of the stack to the top. A layer higher
// up wins. The interface is in ANIMATION.md. Add yours as one import and one name, in its place.
// `extra` are the layers of one drive alone, such as a mech in the garage:
//   carriage    walking, turning, boosting, landing, standing
//   handling    aiming, firing, reloads, gun changes, stances
//   slack       worn arms, turrets and barrels
//   limp        what worn machinery does to the way it walks and stands
//   jets        leaps, sideways kicks and overdrive from the back
//   reactions   hits, stumbles, falls, getting up
//   clear       guns and shields stay off the floor, also in a stumble
//   scene       entrances, crew breaks, finishing blows, victory
//   follow      loose parts swing after the body
import {carriage} from './carriage.js'
import {handling} from './handling.js'
import {slack} from './slack.js'
import {limp} from './limp.js'
import {clear} from './clear.js'
import {jets} from './jets.js'
import {reactions} from './reactions.js'
import {scene} from './scene.js'
import {follow} from './follow.js'

export const stack=(extra=[])=>[carriage,handling,slack,limp,jets,reactions,clear,scene,...extra,follow]
