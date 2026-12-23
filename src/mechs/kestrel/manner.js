// A trained soldier: measured steps, gun ready, shield forward, a look before every move.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  sink:.12,crouch:.12,carry:.45,bounce:.75,over:.4,lurch:.13,
  list:.07,tilt:.05,twist:.042,counter:.036,swing:.012,
  lean:.1,dash:.31,brace:.21,stomp:.6,
  spring:1.2,damp:1.1,breathe:1.5,lead:1.2,
  // The hands stay where the eyes are, whatever the body does under them.
  // The plates of the shield slide in channels, so they don't swing against each other.
  loose:{
    neck:{share:.18},'shoulder.R':{share:.12},'elbow.R':{share:.12},'shoulder.L':{share:.2},'elbow.L':{share:.2},
    ...Object.fromEntries(['leaf.L','leaf.R','stage','skirt'].map(n=>[n,{share:0}]))
  },
  // The bearing on the left forearm turns the shield upright and to the front.
  poses:{
    stand:{
      waist:[0,-.1,0],chest:[.1,-.1,0],neck:[-.04,.12,0],
      'shoulder.R':[.1,.14,-.06],'elbow.R':[-.5,0,0],
      'shoulder.L':[-.4,-.3,.16],'elbow.L':[-.7,-.4,0],bearing:[.96,.44,.15]
    },
    walk:{
      chest:[0,-.05,0],neck:[0,.05,0],
      'shoulder.R':[.1,.12,-.06],'elbow.R':[-.45,0,0],
      'shoulder.L':[-.4,-.3,.16],'elbow.L':[-.7,-.4,0],bearing:[1.15,.51,.1]
    },
    dash:{
      chest:[0,-.1,0],neck:[-.18,.1,0],
      'shoulder.R':[.25,.12,-.1],'elbow.R':[-.6,0,0],
      'shoulder.L':[-.34,-.36,.1],'elbow.L':[-.6,-.4,0],bearing:[.96,.69,.29]
    },
    air:{
      chest:[.05,-.1,0],neck:[.1,.1,0],
      'shoulder.R':[.1,.12,-.1],'elbow.R':[-.4,0,0],
      'shoulder.L':[-.42,-.35,.1],'elbow.L':[-.75,-.4,0],bearing:[1.05,.55,.2]
    }
  },
  // At rest it stands side on, shield to the front. A target ends that, and the chest is free to aim.
  habits:[
    // Scans its sector from left to right, then the other side.
    {shift:.6,look:[.75,0],turn:{chest:[0,-.05,0]},hold:3},
    {shift:.75,look:[.3,.05],turn:{chest:[0,-.17,0]},hold:2.4},
    {shift:.3,look:[-.5,0],turn:{chest:[0,-.25,0]},hold:2.8},
    // The weight goes back, it looks down at the gun and takes it up afresh.
    {shift:-.7,look:[.1,-.05],turn:{chest:[-.05,-.17,0]},hold:2.6},
    {shift:-.75,look:[-.15,.25],turn:{chest:[0,-.12,0],'shoulder.R':[.12,0,-.1],'elbow.R':[-.4,0,0]},hold:1.6},
    {shift:.1,look:[.2,0],turn:{chest:[0,-.17,0],'shoulder.L':[-.14,0,.05]},hold:1.6}
  ]
}
export const gait={
  time:.68,rest:.2,settle:.46,slack:.35,narrow:.42,arch:.55,stamp:2.6,toe:.26,peel:1,
  stand:{L:{at:[-.05,.8],yaw:0},R:{at:[-.2,-.8],yaw:-.42}}
}
