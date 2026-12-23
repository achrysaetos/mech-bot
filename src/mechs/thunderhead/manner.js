// A siege engine on legs: short, slow, wide steps that shake the ground, and a great side roll.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.34,bounce:.5,over:.42,lurch:.2,list:.07,tilt:.085,twist:.045,stomp:.95,spring:.82,shudder:1.5,lean:.05
}
export const gait={
  time:.86,rest:.3,narrow:.05,bow:.22,stamp:3.4,toe:.1,stand:{L:{at:[.22,.12],yaw:.16},R:{at:[-.22,-.12],yaw:-.16}}
}
