// A brawler: a hunch, rolling shoulders and heavy feet, always about to charge.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.24,bounce:1.15,over:.26,lurch:.22,list:.12,tilt:.14,twist:.07,counter:.09,swing:0,
  lean:.2,dash:.4,brace:-.35,stomp:1.1,spring:.95,damp:.9,breathe:1.5,shudder:1.3,lead:.8,
  loose:{shoulder:{share:.13,damp:.5},elbow:{share:.16}},
  poses:{
    stand:{base:[.05,0,0],chest:[.26,-.16,0],neck:[-.06,.12,0],
      'shoulder.L':[-.05,0,.14],'elbow.L':[-.6,0,0],'shoulder.R':[.12,0,-.14],'elbow.R':[-.6,0,0],
      'pauldron.L':[0,0,.12],'pauldron.R':[0,0,-.12]},
    walk:{chest:[.16,0,0],neck:[-.02,0,0],
      'shoulder.L':[.12,-.12,.1],'elbow.L':[-.25,0,0],'shoulder.R':[.12,.12,-.1],'elbow.R':[-.25,0,0]},
    dash:{chest:[.1,.5,0],'shoulder.L':[.5,0,.2],'shoulder.R':[-.3,0,-.1]},
    air:{chest:[.15,0,0]}
  }
}
export const gait={
  time:.6,rest:.28,settle:.3,narrow:.1,bow:.14,stamp:3.8,toe:.12,lift:.2,arch:.8,
  stand:{L:{at:[.45,1.15],yaw:.06},R:{at:[-.45,-1.15],yaw:-.4}}
}
