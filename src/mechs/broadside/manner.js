// A brawler: a hunch, rolling shoulders and heavy feet, always about to charge.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  sink:.3,crouch:.36,dig:.4,carry:.35,bounce:.75,over:.26,lurch:.22,
  // Hips and shoulders go against each other. The fists ride on the shoulders and don't swing by themselves.
  list:.12,tilt:.14,twist:.07,counter:.09,swing:0,
  lean:.2,push:.24,dash:.4,brace:.12,
  stomp:1.1,spring:.95,damp:.9,breathe:1.5,shudder:1.3,lead:.8,
  loose:{neck:{share:.15},shoulder:{share:.13,damp:.5},elbow:{share:.12,damp:.45}},
  poses:{
    stand:{
      base:[.05,0,0],chest:[.26,-.16,0],neck:[-.06,.12,0],
      'shoulder.L':[-.05,0,.14],'elbow.L':[-.6,0,0],'pauldron.L':[0,0,.12],
      'shoulder.R':[.12,0,-.14],'elbow.R':[-.6,0,0],'pauldron.R':[0,0,-.12]
    },
    walk:{
      chest:[.16,0,0],neck:[-.02,0,0],
      'shoulder.L':[.12,-.12,.1],'elbow.L':[-.42,0,0],
      'shoulder.R':[.12,.12,-.1],'elbow.R':[-.42,0,0]
    },
    // The left shoulder goes first, over the left leg. The right gun is drawn back.
    dash:{
      base:{move:[0,-.7,.15]},waist:[0,-.12,0],chest:[.14,-.42,-.12],neck:[-.25,.2,.22],
      'shoulder.L':[-.1,0,.1],'elbow.L':[-.4,0,0],
      'shoulder.R':[.28,0,-.16],'elbow.R':[-.5,0,0]
    },
    air:{
      chest:[.28,0,0],
      'shoulder.L':[.1,0,.2],'elbow.L':[-.5,0,0],
      'shoulder.R':[.1,0,-.2],'elbow.R':[-.5,0,0]
    }
  },
  habits:[
    {shift:.9,look:[.35,.02],hold:1.6},
    {shift:-.9,look:[-.3,.02],hold:1.4},
    // One gun up, and a look at it.
    {shift:-.8,look:[.35,.08],hold:1.9,
      turn:{chest:[-.04,.16,0],'shoulder.L':[-.5,0,.06],'elbow.L':[-.3,0,0]}},
    // The shoulders roll.
    {shift:.3,look:[0,.05],hold:1,
      turn:{chest:[-.16,.32,.18],'pauldron.R':[0,0,-.24],'shoulder.R':[.15,0,-.2]}},
    {shift:.7,look:[0,.05],hold:1.1,
      turn:{chest:[.08,-.32,-.18],'pauldron.L':[0,0,.24],'shoulder.L':[.15,0,.2]}},
    // The other gun.
    {shift:.9,look:[-.35,.08],hold:1.9,
      turn:{chest:[-.04,-.16,0],'shoulder.R':[-.65,0,-.06],'elbow.R':[-.3,0,0]}},
    // The neck, right and left.
    {shift:-.7,look:[-.1,0],hold:.8,turn:{neck:[0,0,.3]}},
    {shift:-.9,look:[.1,0],hold:.9,turn:{neck:[0,0,-.3]}},
    // Head down and guns back, ready to charge.
    {shift:.1,look:[0,-.08],hold:2.4,
      turn:{base:[.07,0,0],chest:[.14,0,0],'shoulder.L':[.2,0,.08],'shoulder.R':[.2,0,-.08]}}
  ]
}
export const gait={
  time:.66,rest:.24,settle:.3,slack:.55,
  // In a skid the front foot goes far ahead, and soon.
  brake:2.2,gather:16,
  // With this `reach` a short step stays low, and only a full stride lifts the foot high.
  lift:.16,arch:.7,reach:.45,stamp:3,toe:.12,
  narrow:.1,bow:.14,
  stand:{L:{at:[.45,1.15],yaw:.06},R:{at:[-.45,-1.15],yaw:-.4}}
}
