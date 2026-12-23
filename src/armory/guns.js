// The guns that a mech can wear on its right arm from the start: the one it was built with, those won from the
// others, and three that anybody can have. The guns of the crane are not here, because they run dry.
import pike from '../mechs/kestrel/pike.js'
import autocannon from '../mechs/thunderhead/autocannon.js'
import rail from '../mechs/longreach/rifle.js'
import rotary from '../mechs/broadside/rotary.js'
import {right as smg} from '../mechs/stiletto/smg.js'
import drum from '../arsenal/drum.js'
import spike from '../arsenal/spike.js'
import pulse from '../arsenal/pulse.js'

// In a hand of its own a gun is no longer the right one or the left one.
const single=g=>({...g,name:g.name.replace(/^right (.)/i,(_,c)=>c.toUpperCase())})
const HOME={kestrel:pike,thunderhead:autocannon,longreach:rail,broadside:rotary,stiletto:smg}
const WEIGHT={smgR:2.4,pike:4,rotaryR:4.5}
export const homeGun=mech=>HOME[mech.id]?.id??mech.hand?.home
// {id:{gun, home, tonnes}}. home is the mech that it was built for, or null.
export const ARMS=Object.fromEntries([...Object.entries(HOME),...[drum,spike,pulse].map(g=>[null,g])]
  .map(([home,g])=>[g.id,{gun:single(g),home:home==='null'?null:home,tonnes:WEIGHT[g.id]??g.mass??4}]))
