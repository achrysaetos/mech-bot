// A stalker: long, smooth strides with high knees, a level body, and a head that never stops looking.
// The fields are explained in src/mech/carriage.js, and those of `gait` in src/mech/ANIMATION.md.

// The seven vanes of the cloak, swung back and spread to the sides.
const cloak=(back,out)=>Object.fromEntries([-3,-2,-1,0,1,2,3].map(k=>['vane'+(k+3),[back,0,out*k/3]]))
// On the move the rifle lies level and straight ahead, the left arm is folded and the cloak trails.
const carry={
  chest:[.15,.18,0],neck:[-.08,-.18,0],...cloak(.45,.3),
  'shoulder.R':[0,0,-.14],'elbow.R':[.2,0,0],'wrist.R':[.18,.04,0],'pauldron.R':[.25,0,0],
  'shoulder.L':[.2,0,.05],'elbow.L':[-.85,0,0]
}
// Side on behind the rifle, which hangs low across the body, with the cloak folded. An aim ends it.
const ready={
  ...cloak(-.45,-.3),
  waist:[0,.25,0],chest:[-.14,.45,0],neck:[.06,-.4,0],
  'shoulder.R':[-.1,.35,0],'elbow.R':[.32,0,0],'wrist.R':[.15,.06,0],'pauldron.R':[-.25,0,0],
  'elbow.L':[.3,0,0]
}
export const manner={
  crouch:.32,bounce:.35,over:.3,lurch:.03,
  list:.04,tilt:0,twist:.075,counter:.006,swing:0,
  lean:.07,dash:.46,brace:.13,stomp:.5,
  spring:.8,damp:1.4,breathe:.5,shudder:.4,lead:1,scan:[.5,8],
  poses:{
    stand:carry,
    walk:carry,
    dash:{...carry,neck:[-.2,-.18,0],...cloak(.45,.7)},
    air:{...carry,...cloak(.5,1.1)}
  },
  habits:[
    // Slow looks from one side to the other, each with a dead stop.
    {shift:.5,look:[.75,.03],over:2,hold:4.4,turn:ready},
    {shift:.2,look:[-.65,.03],over:3.4,hold:6.2,turn:ready},
    {shift:.55,look:[0,.03],over:1.7,hold:5.1,turn:{...ready,neck:[.06,-.4,.32]}}
  ],
  // The spades and the shoe of the knee run in channels, so they don't swing.
  loose:{'shoulder.R':{share:.03},'elbow.R':{share:.03},neck:{share:.08},...Object.fromEntries(Object.keys(cloak(0,0)).map(n=>[n,{hz:1.3,damp:.5,share:.25,most:.3}])),'spade.L':{share:0},'spade.R':{share:0},lock:{share:0}}
}
export const gait={
  time:.95,rest:.08,start:.2,lead:.47,slack:.45,settle:.55,
  arch:1.55,stamp:1.4,toe:-.25,peel:.7,narrow:.72,bow:.35,
  stand:{L:{at:[.05,-1.15],yaw:.4},R:{at:[.15,1.15],yaw:0}}
}
