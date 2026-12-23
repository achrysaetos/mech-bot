// A trained soldier: measured steps, gun ready, shield forward, a look before every move.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.
export const manner={
  crouch:.24,lean:.08,
  // The plates of the shield slide in channels, so they don't swing against each other.
  loose:Object.fromEntries(['leaf.L','leaf.R','stage','skirt'].map(n=>[n,{share:0}])),
  poses:{
    stand:{chest:[.03,-.1,0],'shoulder.R':[-.12,0,-.04],'elbow.R':[-.3,0,0],'shoulder.L':[-.1,0,.04],'elbow.L':[-.2,0,0]},
    walk:{'elbow.R':[-.3,0,0],'elbow.L':[-.2,0,0]}
  }
}
export const gait={
  stand:{L:{at:[.02,.3],yaw:-.04},R:{at:[-.12,-.32],yaw:-.22}}
}
