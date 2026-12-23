// How Stiletto moves on its thrusters. Nothing holds it to the floor: every shot pushes it, and it keeps
// going the way it was going, whatever way it faces. The blades bend that path, but only so fast. So a
// rival who reads the curve knows where the slide has to end.
import {MathUtils} from 'three'

const {clamp}=MathUtils,{atan2,sin,cos,abs,max,min}=Math
export const HOLD=18    // m/s at which a skid to a stop looks its hardest
const CARVE=1.35        // rad/s that both sets of blades can bend its path
const SETTLE=5          // how eagerly it ends a curve, per second
const LOOSE=6           // m/s under which the jets alone push it any way it likes
const REVERSE=2.2       // radians. To go back the way it came it has to stop first
const FADE=1.5          // how fast a shove dies on the thrusters, per second. On its feet it is 9
const PLANT=34          // m/s² while it skids to a stop on both feet
const FALL=5            // m/s² that it can still do in the air with the jets off

// brace.move of the blueprint. want is the speed asked for, level how far it is in the slide.
export function slide(drive,dt,{want,level}){
  const {vel,stand,mech:{chassis}}=drive,speed=vel.length(),asked=want.length()
  const shed=a=>vel.multiplyScalar(max(0,1-a*dt/max(speed,.01)))
  drive.steering=0
  if(stand.phase==='out'){shed(PLANT);return true}
  drive.skid=FADE
  const jets=drive.boost>.3,push=jets?chassis.boostThrust:FALL
  if(!jets||speed<LOOSE||asked<.1){
    vel.add(want.sub(vel).clampLength(0,push*dt))
    return true
  }
  const way=atan2(vel.x,vel.z),goal=atan2(want.x,want.z),off=atan2(sin(goal-way),cos(goal-way))
  if(abs(off)>REVERSE){shed(push);return true}
  // Half the blades gone is half the level, and half of what they do.
  const rate=clamp(off*SETTLE,-CARVE,CARVE)*(.3+.7*level),to=way+rate*dt
  drive.steering=clamp(rate/CARVE,-1,1)
  // A hard curve costs speed.
  const pace=speed+clamp(asked*max(.75,cos(off))-speed,-push*.5*dt,push*dt)
  vel.set(sin(to)*pace,0,cos(to)*pace)
  return true
}
