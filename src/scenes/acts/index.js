import {kestrel} from './kestrel.js'
import {thunderhead} from './thunderhead.js'
import {longreach} from './longreach.js'
import {broadside} from './broadside.js'
import {stiletto} from './stiletto.js'

const known={kestrel,thunderhead,longreach,broadside,stiletto}
// What each mech does in the big moments. A mech without an act of its own borrows Kestrel's.
//   *entrance(s,me,{short})   from out of sight to its corner, guns up
//   finish                    {range, *aim(s,me,foe), *fire(s,me,foe)}, see finish.js
//   *victory(s,me)            the pose behind the result
export const acts=id=>known[id]??kestrel
