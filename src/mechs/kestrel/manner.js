// A trained soldier: measured steps, gun ready, shield forward, a look before every move.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.12,bounce:.75,over:.42,lurch:.13,
  list:.07,tilt:.05,twist:.042,counter:.036,swing:.012,
  lean:.1,dash:.36,brace:.3,stomp:.6,
  spring:1.2,damp:1.1,lead:1.2,
  // The hands stay where the eyes are, whatever the body does under them.
  loose:{neck:{share:.18},'shoulder.R':{share:.1},'elbow.R':{share:.1},'shoulder.L':{share:.14},'elbow.L':{share:.14}},
  poses:{
    stand:{
      waist:[0,-.16,0],chest:[.1,-.26,0],neck:[-.04,.4,0],
      'shoulder.R':[.1,.25,-.06],'elbow.R':[-.5,0,0],
      'shoulder.L':[-.42,-.4,.02],'elbow.L':[-.75,0,0],'wrist.L':[.85,-.55,-.5]
    },
    walk:{
      chest:[0,-.12,0],neck:[0,.12,0],
      'shoulder.R':[.1,.2,-.06],'elbow.R':[-.45,0,0],
      'shoulder.L':[-.42,-.4,.02],'elbow.L':[-.75,0,0],'wrist.L':[.85,-.55,-.5]
    },
    dash:{
      chest:[0,-.25,0],neck:[-.1,.25,0],
      'shoulder.R':[.35,.2,-.1],'elbow.R':[-.6,0,0],
      'shoulder.L':[-.9,-.25,.05],'elbow.L':[-.7,0,0],'wrist.L':[.9,-1,0]
    },
    air:{
      chest:[.05,-.15,0],neck:[.1,.15,0],
      'shoulder.R':[.1,.15,-.1],'elbow.R':[-.4,0,0],
      'shoulder.L':[-.6,-.2,.1],'elbow.L':[-.7,0,0],'wrist.L':[.8,-.8,0]
    }
  }
}
export const gait={
  time:.68,rest:.2,narrow:.42,arch:.55,stamp:2.6,toe:.26,peel:1.1,
  stand:{L:{at:[-.05,.8],yaw:0},R:{at:[-.2,-.8],yaw:-.42}}
}
