// A brawler: a hunch, rolling shoulders and heavy feet, always about to charge.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.36,lean:.16,twist:.06,counter:.07,tilt:.06,stomp:.85,swing:.06,
  poses:{stand:{chest:[.1,0,0],neck:[-.08,0,0]},walk:{chest:[.06,0,0]}}
}
export const gait={
  narrow:.12,stamp:3.2,stand:{L:{at:[.14,.22],yaw:.1},R:{at:[-.14,-.22],yaw:-.2}}
}
