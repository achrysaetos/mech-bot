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
// Slide along the way it faces from one speed to another, without a step.
export function* glide(s,me,{speed:[a,b],time,yaw=me.drive.yaw,turn=0,until}){
  const {drive}=me
  for(let t=0;t<time;t+=TIMESTEP){
    const k=t/time,v=a+(b-a)*k*k
    drive.vel.set(Math.sin(yaw)*v,0,Math.cos(yaw)*v)
    drive.angular=turn*(1-k)
    if(until?.())return
    yield TIMESTEP
  }
  drive.vel.set(0,0,0)
}
