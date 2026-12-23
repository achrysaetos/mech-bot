// Everything that a mech can carry. One file for each item in items/. Guide: README.md
import pike from './items/pike.js'
import autocannon from './items/autocannon.js'
import machinegun from './items/machinegun.js'
import breach from './items/breach.js'
import flamethrower from './items/flamethrower.js'
import grenades from './items/grenades.js'
import siege from './items/siege.js'
import cutter from './items/cutter.js'
import plasma from './items/plasma.js'
import harpoon from './items/harpoon.js'
import rail from './items/rail.js'
import rotary from './items/rotary.js'
import smg from './items/smg.js'
import shield from './items/shield.js'
import rockets from './items/rockets.js'
import rack from './items/rack.js'
import mortars from './items/mortars.js'
import flak from './items/flak.js'
import napalm from './items/napalm.js'
import guns from './items/guns.js'
import swarm from './items/swarm.js'
import howitzers from './items/howitzers.js'
import leapjets from './items/leapjets.js'
import sidejets from './items/sidejets.js'
import gunrack from './items/gunrack.js'
import overdrive from './items/overdrive.js'
import drones from './items/drones.js'
import smoke from './items/smoke.js'
import charges from './items/charges.js'
import repair from './items/repair.js'
import interceptor from './items/interceptor.js'
import heavy from './items/heavy.js'
import bricks from './items/bricks.js'

export const ITEMS=Object.fromEntries([
  pike,autocannon,machinegun,breach,flamethrower,grenades,siege,cutter,plasma,harpoon,rail,rotary,smg,shield,
  rockets,rack,mortars,flak,napalm,guns,swarm,howitzers,
  leapjets,sidejets,gunrack,overdrive,drones,
  smoke,charges,repair,interceptor,
  heavy,bricks
].map(item=>[item.id,item]))
