// A fencer and a cat: quick, narrow steps on its toes, side on to the enemy, never quite still.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.62,bounce:.4,over:.3,lurch:.1,list:.07,tilt:.02,twist:.06,counter:.05,swing:.02,
  lean:.2,dash:1,brace:.34,stomp:.2,spring:1.5,damp:1.5,shudder:.4,lead:.9,
  poses:{
    stand:{
      base:[.14,-.35,0],chest:[.3,-.25,0],neck:[-.4,.56,0],
      'shoulder.L':[-.75,.45,0],'elbow.L':[.3,0,0],
      'shoulder.R':[.4,.2,0],'elbow.R':[-.75,0,0]
    },
    walk:{
      base:[.12,-.2,0],chest:[.22,-.25,0],neck:[-.32,.42,0],
      'shoulder.L':[-.65,.35,0],'elbow.L':[.35,0,0],
      'shoulder.R':[.4,.15,0],'elbow.R':[-.6,0,0]
    },
    dash:{
      chest:[.1,-.1,0],neck:[-.5,.1,0],
      'shoulder.L':[-.7,.1,0],'elbow.L':[.3,0,0],
      'shoulder.R':[1,.1,0],'elbow.R':[-.2,0,0]
    },
    air:{
      base:[.15,-.2,0],chest:[.1,-.2,0],neck:[-.25,.4,0],
      'shoulder.L':[-.5,.3,0],'shoulder.R':[.5,.1,0]
    }
  },
  habits:[
    {shift:.9,look:[.5,.02],hold:1.1},
    {shift:.9,look:[.75,-.04],hold:1.6},
    {shift:.6,look:[-.1,.04],hold:2.4,turn:{'shoulder.L':[-.22,0,0]}},
    {shift:-.8,look:[-.6,0],hold:.9},
    {shift:-.9,look:[-.25,.1],hold:2,turn:{'shoulder.R':[-.2,0,0]}},
    {shift:.4,look:[.1,0],hold:1.8}
  ]
}
export const gait={
  time:.43,rest:.15,lead:.4,
  toe:-.35,arch:.5,stamp:1.6,peel:1.6,narrow:.92,bow:.3,
  stand:{L:{at:[-.35,1.7],yaw:0},R:{at:[.25,-1.5],yaw:-.9}}
}
