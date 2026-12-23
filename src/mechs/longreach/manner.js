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
// A slow look from one side to the other in many small steps, then a dead stop.
const scan=(from,to,stop,{shift,tilt=0,steps=12})=>Array.from({length:steps},(_,i)=>({
  shift,look:[from+(to-from)*(i+1)/steps,.03],hold:i<steps-1?.28:stop,
  turn:i<steps-1?ready:{...ready,neck:[.06,-.4,tilt]}
}))
export const manner={
  crouch:.32,bounce:.1,over:.3,lurch:.03,
  list:.04,tilt:0,twist:.075,counter:.006,swing:0,
  lean:.07,dash:.46,brace:.13,stomp:.12,
  spring:.8,damp:1.4,breathe:.5,shudder:.4,lead:1,
  poses:{
    stand:carry,
    walk:carry,
    dash:{...carry,neck:[-.2,-.18,0],...cloak(.45,.7)},
    air:{...carry,...cloak(.5,1.1)}
  },
  habits:[
    ...scan(0,.75,2.4,{shift:.5,steps:7}),
    ...scan(.75,-.65,2.8,{shift:.2}),
    ...scan(-.65,0,3.4,{shift:.55,tilt:.32,steps:6})
  ],
  loose:{'shoulder.R':{share:.03},'elbow.R':{share:.03},neck:{share:.08},gear:{hz:1.3,damp:.25,share:.45,most:.3}}
}
export const gait={
  time:.95,rest:.08,start:.2,lead:.47,slack:.45,settle:.55,
  arch:1.55,stamp:1.4,toe:-.25,peel:.7,narrow:.72,bow:.35,
  stand:{L:{at:[.05,-1.15],yaw:.4},R:{at:[.15,1.15],yaw:0}}
}
