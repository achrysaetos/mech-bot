// A siege engine on legs: short, slow, wide steps that shake the ground, and a great side roll.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.22,bounce:.42,over:.28,lurch:.16,
  list:-.03,tilt:.1,
  twist:.015,counter:.012,swing:.02,
  lean:.06,dash:.32,brace:.3,stomp:1,
  spring:.85,damp:.7,breathe:2.4,shudder:2,lead:.25,
  poses:{
    stand:{chest:[-.05,0,0],neck:[.05,0,0],'shoulder.L':[.04,0,.16],'shoulder.R':[.04,0,-.12]},
    walk:{chest:[.03,0,0],'shoulder.L':[0,0,.1],'shoulder.R':[0,0,-.08]},
    dash:{chest:[.08,0,0],neck:[-.2,0,0],'shoulder.L':[-.2,0,.12],'elbow.L':[-.5,0,0],'shoulder.R':[-.1,0,-.12],'elbow.R':[-.2,0,0]},
    air:{'shoulder.L':[0,0,.3],'shoulder.R':[0,0,-.25]}
  },
  habits:[
    {shift:.5,turn:{neck:[.03,.55,0]},hold:6},
    {shift:.35,hold:4},
    {shift:-.5,turn:{neck:[0,-.6,0]},hold:6.5},
    {shift:-.1,hold:5}
  ],
  loose:{shoulder:{share:.12,damp:.45},elbow:{share:.12,damp:.4},gear:{share:.3}}
}
export const gait={
  time:.68,rest:.4,start:.5,narrow:-.04,bow:.24,stamp:4,toe:.03,peel:.55,
  stand:{L:{at:[.5,.12],yaw:.3},R:{at:[-.5,-.12],yaw:-.3}}
}
