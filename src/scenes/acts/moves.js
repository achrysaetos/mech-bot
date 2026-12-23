// Moves that a mech can't make by itself in a fight.
import {TIMESTEP} from '../../mech/drive.js'

// Fall from where it is to a height, from one speed to another. `flare` burns the thrusters.
export function* drop(s,me,{to,speed:[a,b],flare=false}){
  const {drive}=me,from=drive.altitude,g=me.mech.chassis.gravity,time=(from-to)*2/(a+b)
  for(let t=TIMESTEP;;t+=TIMESTEP){
    const end=t>=time,k=Math.min(t,time),h=from-a*k-(b-a)*k*k/(2*time)
    // step() takes its own gravity off again.
    drive.vy=((end&&!to?-1:h)-drive.altitude)/TIMESTEP+g*.5*TIMESTEP
    drive.jet=flare?1:.35
    yield TIMESTEP
    if(end)return
  }
}
// Slide the way it faces without a step: `over` metres, from a speed to a standstill, or at that speed until `until()`.
export function* glide(s,me,{speed,over,until,each}){
  const {drive}=me,yaw=drive.yaw,time=over?1.5*over/speed:9
  for(let t=0;t<time&&!until?.();t+=TIMESTEP){
    const v=over?speed*(1-(t/time)**2):speed
    drive.vel.set(Math.sin(yaw)*v,0,Math.cos(yaw)*v)
    each?.(t/time)
    yield TIMESTEP
  }
  if(over)drive.vel.set(0,0,0)
}
