// A fencer and a cat: quick, narrow steps on its toes, side on to the enemy, never quite still.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  sink:.42,crouch:.48,dig:.15,carry:0,bounce:.3,over:.38,lurch:.14,
  list:.075,tilt:.02,twist:.06,counter:.022,swing:.015,gaze:1,
  lean:.05,dash:.66,brace:.26,stomp:.2,spring:1.35,damp:1.4,
  breathe:1.3,shudder:.4,lead:.9,
  poses:{
    stand:{
      base:[.22,-.35,0],chest:[.3,-.25,0],neck:[-.48,.56,-.2],
      'shoulder.L':[-.9,.42,0],'elbow.L':[.3,0,0],
      'shoulder.R':[.75,.4,0],'elbow.R':[-1.1,0,0]
    },
    walk:{
      base:[.24,-.2,0],chest:[.28,-.25,0],neck:[-.5,.48,-.2],
      'shoulder.L':[-.82,.42,0],'elbow.L':[.35,0,0],
      'shoulder.R':[.8,.45,0],'elbow.R':[-1.15,0,0]
    },
    dash:{
      base:[.42,-.2,0],chest:[-.24,-.2,0],neck:[-.5,.36,0],
      'shoulder.L':[-.75,.35,0],'elbow.L':[.25,0,0],
      'shoulder.R':[1.2,.3,0],'elbow.R':[-1.3,0,0]
    },
    air:{
      base:[.34,-.2,0],chest:[.26,-.2,0],neck:[-.5,.4,-.1],
      'shoulder.L':[-.75,.35,0],'elbow.L':[.3,0,0],
      'shoulder.R':[.9,.3,0],'elbow.R':[-1.1,0,0]
    }
  },
  habits:[
    // A look to the left, and once more, further.
    {shift:.9,look:[.42,.03],hold:1.1,turn:{chest:[0,.06,0]}},
    {shift:1,look:[.72,-.05],hold:.8,turn:{chest:[0,.16,0]}},
    // Back to the front, and the front gun drifts up.
    {shift:1,look:[-.08,.05],hold:2.2,turn:{'shoulder.L':[-.42,0,0],'elbow.L':[-.12,0,0]}},
    // The weight goes back, and the front foot stands on its toes.
    {shift:-.9,look:[-.55,0],hold:1,turn:{chest:[-.08,-.08,0]}},
    {shift:-1,look:[-.3,.12],hold:.7,turn:{chest:[-.08,-.08,0]}},
    {shift:-1,look:[.05,0],hold:2,turn:{chest:[-.1,.14,0],'shoulder.R':[-.42,0,0]}},
    // It cocks its head.
    {shift:.9,look:[.16,-.06],hold:1.4,turn:{neck:[0,0,.24]}},
    // Low, like before a jump.
    {shift:.5,look:[-.05,.04],hold:1.8,turn:{base:[.08,0,0],chest:[.14,-.06,0],neck:[-.16,0,0],'shoulder.L':[-.22,0,0],'shoulder.R':[-.2,0,0]}}
  ],
  loose:{shoulder:{share:.14},elbow:{share:.14},neck:{share:.08},pauldron:{share:.06},gear:{hz:3,share:.08,most:.17}}
}
export const gait={
  time:.53,rest:.05,start:.02,lead:.42,settle:.22,slack:.5,
  toe:-.28,arch:.45,stamp:1.6,peel:1.15,narrow:.92,bow:.3,
  stand:{L:{at:[-.4,2.1],yaw:0},R:{at:[.3,-1.9],yaw:-.6}}
}
