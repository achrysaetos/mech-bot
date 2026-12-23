// The two cameras of the player. `shoulder` is over the right shoulder, low and close enough to feel the
// size of the machine, with room beside it for the crosshair. `high` is a crane shot from behind and above
// that shows the ground around the mech, and that the player turns round it.
const {max}=Math
export const VIEWS=['high','shoulder']

// Where the eye is for a mech, in metres, and the lens in degrees. `wide` is half its width, `tilt` where the
// view rests in radians, and `wall` how far over the wall of the arena the eye may go.
// A tall screen has no room beside the mech, so the eye looks over it instead.
export function rig(mech,aspect=16/9,wide=mech.chassis.radius*1.5,view='shoulder'){
  const h=mech.height,tall=aspect<1
  if(view==='high')return {view,reach:h*(tall?3.3:2.5)+wide*2,aside:0,rise:h*.86,over:h*.9,fov:tall?50:42,tilt:-.52,wall:28}
  return tall
    ?{view,reach:h*1.7+wide,aside:wide*.5,rise:h*1.02,over:h*.3,fov:58,tilt:0,wall:3}
    :{view,reach:h*1.05+wide*.8,aside:wide+max(1.4,h*.11),rise:h*.63,over:h*.7,fov:52,tilt:0,wall:3}
}
