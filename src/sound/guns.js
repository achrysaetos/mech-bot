// What every gun sounds like: the shot, what the machine does between shots, and the charge before one.
//   shot    every round
//   after   once the last round of a pull has gone, and before the next pull
//   charge  from the trigger to the shot
// `db` is how loud next to a 38 point rifle at 0. Interface: README.md
import {works, cannon, rail, bolt, launch, tube, climb} from './parts.js'
import {kestrel} from './guns/kestrel.js'
import {thunderhead} from './guns/thunderhead.js'
import {longreach} from './guns/longreach.js'
import {broadside} from './guns/broadside.js'
import {stiletto} from './guns/stiletto.js'
import {machinegun} from './guns/machinegun.js'
import {autocannon} from './guns/autocannon.js'
import {energy} from './guns/energy.js'
import {missiles} from './guns/missiles.js'
import {shoulders} from './guns/shoulders.js'
import {fire} from './guns/fire.js'
import {harpoon} from './guns/harpoon.js'
import {heavies} from './guns/heavies.js'
import {gear} from './guns/gear.js'
import {bazooka} from './guns/siege.js'
import {launcher} from './guns/grenades.js'
import {drones} from './guns/drones.js'

const {min,max,sqrt}=Math
export const GUNS={...kestrel,...thunderhead,...longreach,...broadside,...stiletto,...machinegun,...autocannon,...energy,...missiles,...shoulders,...fire,...harpoon,...heavies,...gear,...bazooka,...launcher,...drones}

// ---- Guns nobody has written a recipe for ----
// The blueprint says enough: kind, damage, rate of fire and speed.
export function guess(spec){
  const heft=min(2.4,max(.32,sqrt(spec.damage/38))),db=min(9,-3+12*Math.log10(heft/.9+.12)),quick=spec.burst>1&&spec.gap<.1
  if(spec.kind==='beam')return {shot:{db:db-1,takes:4,make:rnd=>bolt(rnd,{pitch:1500/heft,weight:heft,seconds:.4+.3*heft})}}
  if(spec.kind==='missile')return {shot:{db:db-1,takes:5,make:rnd=>launch(rnd,{size:.3+1.5*heft*heft,seconds:.5+.4*heft,top:5000/sqrt(heft)})}}
  if(spec.kind==='shell'&&spec.lob)return {shot:{db,takes:4,make:rnd=>tube(rnd,{pitch:96/sqrt(heft)})}}
  if(spec.kind==='shell'&&spec.speed>=240)return {charge:spec.windup?{db:-9,takes:1,seconds:spec.windup,make:(rnd,_,s=spec.windup)=>climb(rnd,s,{from:200,to:2200,buzz:.3})}:null,shot:{db:db+2,takes:3,make:rnd=>rail(rnd,{size:3.4*heft,seconds:1+heft})}}
  return {
    charge:spec.windup?{db:-10,takes:1,seconds:spec.windup,make:(rnd,_,s=spec.windup)=>climb(rnd,s,{from:110,to:420,strain:.7})}:null,
    shot:{db,takes:quick?6:4,make:rnd=>cannon(rnd,{size:2.4*heft*heft+.15,metal:.35,low:320/heft,seconds:quick?.3:.4+.7*heft})},
    after:spec.cooldown>.7&&!quick?{db:-16,takes:2,make:rnd=>works(rnd,[[.18,1.4*heft,.8],[.32,1.7*heft,1,.12]],.8)}:null
  }
}
