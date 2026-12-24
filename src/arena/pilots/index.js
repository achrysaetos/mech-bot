// The rival pilots: one book of plans for each mech, and one for any mech without its own.
// A plan is
//   hold    [least, most] seconds. It keeps a plan at least that long, unless it fails
//   say     what the pilot says on the radio when it starts, a line or a function
//   want    how much it wants this now. 0 is never, .5 is the everyday plan, 1 and more is urgent
//   begin   chooses a place or a side, once
//   done    true when the plan has served its purpose. It counts once the plan has lasted its least time
//   fail    true when the plan makes no sense any more. It counts at once
//   aim     the kinds of machinery that the plan is about, see mech/works.js. It shoots at those first
//   own     true when the plan is about the machine itself. It goes on when the pilot turns to another target
//   urgent  true when it does not wait for the end of another plan. It breaks in when it wants to by more than 1
//   fits    false for a mech that does not carry what the plan is about. That one leaves it out of its book
//   orders  what the feet and the hands do meanwhile:
//     at      go there and stay                pace    'still', 'walk' or 'run'
//     band    [near, far] metres to the target side    circle: + to its own left, - to its right
//     show    1 stays in view, -1 hides        care    how much it minds the target's guns, 0 to 1
//     fire    which guns it may use            heat    the heat it stops at
//     main    the guns this plan is about. The others leave room for their heat
//     firm    does not dodge                   brace   takes the stance of its machine
//     blind   shells a target it cannot see    face    'way' turns its back to run
//     step    ends its run just where it should stand    home    dodges back to there
//     through shoots at a wall that breaks, to get at the target behind it
//     smoke   lets one canister go             swap    takes the gun of a rack in reach
//     reckless  fires a main gun even if it throws the mech on its back
//     close   it means to be inside the reach of your close guns. Any other plan stays out of that
//     all     the moment for overdrive         leap    clears a wall on its way, with leap jets
//     prey    shoots at small things instead of the mech: 'drones', or the 'cable' that holds it
//     toss    throws a charge onto your way    own     lets the guns fire that wait for a plan of their own
//     call    its line on the radio announces a big attack: rockets go all at once and not row by row, and the guns
//             that the book lists as `called` may fire
// A book also has `side`, the side it mostly dodges to and goes round you (+1 is its own left), `likes`,
// how much it wants each kind of gun from the crane, `needs`, the parts its crew repairs first, `called`, the
// guns so big that no plan fires them without a call, and `hunts`, how much more than others it wants to break each
// kind of machinery (../marks.js). `near` is the distance that it keeps when it hides, and `rush` how it goes in with a
// gun for close quarters (gear.js). Every book has the plans of answers.js and gear.js too, unless it brings its own.
// Each function gets the survey `s` of the fight and the pilot `p` (survey() and seek() in autopilot.js).
import {answers} from './answers.js'
import {anyone} from './anyone.js'
import {broadside} from './broadside.js'
import {gear} from './gear.js'
import {kestrel} from './kestrel.js'
import {longreach} from './longreach.js'
import {stiletto} from './stiletto.js'
import {thunderhead} from './thunderhead.js'

const books={broadside,kestrel,longreach,stiletto,thunderhead}
export function playbook(mech){
  const book=books[mech.id]??anyone(mech),plans={...answers(book),...gear(book),...book.plans}
  return {...book,plans:Object.fromEntries(Object.entries(plans).filter(([,plan])=>plan.fits?.(mech)??true))}
}
