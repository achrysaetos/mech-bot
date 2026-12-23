// A siege engine on legs: wide, flat, stamping steps, and one great block of a body that rolls over each of them.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.38,carry:.35,bounce:.3,over:.2,lurch:.08,
  // Below 0 the hips lean with the chest, as one block.
  list:-.03,tilt:.125,
  twist:.015,counter:.012,swing:.02,
  lean:.06,dash:.28,brace:.15,stomp:1.1,
  spring:.95,damp:.7,breathe:3,shudder:1.6,lead:.25,
  poses:{
    stand:{chest:[-.05,0,0],neck:[.05,0,0],'shoulder.L':[.04,0,.27],'shoulder.R':[.04,0,-.21]},
    walk:{chest:[.02,0,0],'shoulder.L':[0,0,.17],'shoulder.R':[0,0,-.15]},
    dash:{
      chest:[.06,0,0],neck:[-.2,0,0],
      'shoulder.L':[-.15,0,.16],'elbow.L':[-.35,0,0],'shoulder.R':[-.1,0,-.16],'elbow.R':[-.15,0,0]
    },
    air:{chest:[-.05,0,0],'shoulder.L':[0,0,.32],'shoulder.R':[0,0,-.28]}
  },
  // Beyond a shift of .33 a heel comes up. The head turns with `turn`, which is slower than `look`.
  habits:[
    {shift:.33,turn:{base:[0,0,-.035],chest:[.02,.1,-.05],neck:[.04,.75,.04]},hold:6.5},
    {shift:.2,turn:{chest:[.05,.02,-.02],neck:[.1,.1,0]},hold:4.5},
    {shift:-.33,turn:{base:[0,0,.035],chest:[.02,-.12,.05],neck:[0,-.8,-.04]},hold:7},
    {shift:-.1,turn:{chest:[-.05,0,0],neck:[-.14,-.1,0]},hold:5}
  ],
  loose:{shoulder:{share:.12,damp:.45},elbow:{share:.12,damp:.4},mortars:{share:.1}}
}
export const gait={
  // A longer start leaves the back leg too far behind in a side step.
  time:.76,rest:.35,start:.18,settle:.7,slack:.18,
  narrow:-.06,bow:.26,stamp:4,toe:.03,peel:.5,gather:8,
  stand:{L:{at:[.5,.12],yaw:.34},R:{at:[-.5,-.12],yaw:-.34}}
}
