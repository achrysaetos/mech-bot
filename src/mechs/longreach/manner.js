// A stalker: long, smooth strides with high knees, a level body, and a head that never stops looking.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.4,bounce:.3,over:.3,list:.035,tilt:.02,stomp:.25,shudder:.6,lean:.11,
  // The spades run in a channel along the calf, so they don't swing.
  loose:{'spade.L':{share:0},'spade.R':{share:0}}
}
export const gait={
  arch:.8,stamp:2.1,toe:.12,narrow:.45,stand:{L:{at:[.02,.4],yaw:0},R:{at:[-.1,-.45],yaw:-.3}}
}
