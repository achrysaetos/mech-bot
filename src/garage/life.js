// How a mech behaves in its berth: powered down, waking up, standing by, and walking out.
import {Drive, TIMESTEP} from '../mech/drive.js'

export function life(view,berth){
  const drive=new Drive(view.mech)
  let spare=0,out=false
  drive.reset({at:berth.at,yaw:berth.yaw});drive.limit=1e9
  return {drive,
    wake(){},                        // power up, or back down with false
    watch(){},                       // a point in the world that it looks at, or null
    launch(){out=true},              // clamps off, and out of the berth with real steps
    home(){out=false;drive.reset({at:berth.at,yaw:berth.yaw})},
    // Returns what happened, for sound and dust: {type:'step',at,mass} and so on.
    update(dt){
      const events=[]
      for(spare=Math.min(.1,spare+dt);spare>=TIMESTEP;spare-=TIMESTEP){
        drive.step(out?{forward:1}:{})
        for(const s of drive.landed)events.push({type:'step',at:s.at,mass:view.mech.chassis.mass??1})
      }
      drive.pose();view.apply(drive)
      return events
    }}
}
