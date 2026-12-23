// A stalker: long, smooth strides with high knees, a level body, and a head that never stops looking.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.42,bounce:0,over:.3,lurch:.03,
  list:.03,tilt:0,twist:.06,counter:.006,swing:0,
  lean:.14,dash:.42,brace:.12,stomp:.12,
  spring:.8,damp:1.4,breathe:.5,shudder:.4,lead:1,
  poses:{
    stand:{'elbow.R':[.3,0,0],'wrist.R':[.35,0,0]},
    walk:{'elbow.R':[.35,0,0],'wrist.R':[.4,.1,0]}
  },
  habits:[
    {shift:-.5,turn:{chest:[.1,.5,0],neck:[0,-.4,0]},hold:20}
  ],
  loose:{'shoulder.R':{share:.03},'elbow.R':{share:.03},neck:{share:.08}}
}
export const gait={
  time:.98,rest:.1,start:.3,
  arch:1.7,stamp:1.6,toe:-.25,peel:1.2,narrow:.72,bow:.35,
  stand:{L:{at:[.05,-.9],yaw:.6},R:{at:[.15,.9],yaw:0}}
}
