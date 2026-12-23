// The camera of the player: over the right shoulder, low and close enough to feel the size of the
// machine, with room beside it for the crosshair.
const {max}=Math

// Where the eye is for a mech, in metres, and the lens in degrees. `wide` is half its width.
// A tall screen has no room beside the mech, so the eye looks over it instead.
export function rig(mech,aspect=16/9,wide=mech.chassis.radius*1.5){
  const h=mech.height
  return aspect<1
    ?{reach:h*1.7+wide,aside:wide*.5,rise:h*1.02,over:h*.3,fov:58}
    :{reach:h*1.05+wide*.8,aside:wide+max(1.4,h*.11),rise:h*.63,over:h*.7,fov:52}
}
