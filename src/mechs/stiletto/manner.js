// A fencer and a cat: quick, narrow steps on its toes, side on to the enemy, never quite still.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.46,bounce:.45,over:.24,lean:.16,dash:.36,stomp:.22,spring:1.25,shudder:.5
}
export const gait={
  toe:-.08,narrow:.55,arch:.55,stamp:2,peel:1.3,stand:{L:{at:[-.05,.5],yaw:0},R:{at:[0,-.55],yaw:-.5}}
}
