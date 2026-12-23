import {fade, high, stack, shape, between, scatter, clip, level, tape} from '../dsp.js'
import {ram, cannon, launch} from '../parts.js'

const {min}=Math
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.95,1.05),from,to}))
// The motor of the barrels. Its run down, played backwards, is how it gets going.
const barrels=(seconds,speed,back)=>{const x=clip('motor-spindown');return level(tape(back?x.reverse():x.slice(17640),speed,seconds))}
// Cases of 30 mm that hop over concrete. `from` picks the first bounce in the recording.
const brass=rnd=>high(cut(rnd,'gun-shells',between(rnd,.5,.68),[0,.22,.395,.9][rnd()*4|0],1.12),300)
// A rocket leaves its tube: a pop, the motor lights and tears away. The real launch brings the air it moves.
const rocket=(rnd,{size,top,rate})=>stack([[level(launch(rnd,{size,top})),0,.75],[fade(cut(rnd,'blast-field',rate,.022,1.2),.3),0,.8],[fade(cut(rnd,'rocket-woosh',rate*.85,.25),.3,.03),.03,.4]],1)
// A row of hatches goes up at once.
const hatches=(rnd,at,rate)=>[[cut(rnd,'metal-drop',rate),at,1],[high(cut(rnd,'metal-shed',rate,0,.6),110),at+.01,.5],[cut(rnd,'metal-drop',rate*1.25),at+.05,.6]]

export const broadside={
  // Broadside 12. Ten rounds that run into one long tear, over a motor that has to spin up first.
  rotary:{
    charge:{db:-12,takes:1,seconds:.3,make:(rnd,_,seconds=.3)=>stack([[shape(barrels(seconds,t=>.6+1.5*min(1,t/seconds),true),t=>.2+.8*min(1,t/seconds)),0,.8],[cut(rnd,'metal-drop',.8),0,.6]],seconds)},
    shot:{db:-6,takes:6,make:(rnd,k=0)=>stack([[level(cannon(rnd,{size:.95,crack:.9,punch:1.25,boom:.45,metal:.3,low:420,seconds:.34,push:3})),0,.8],[cut(rnd,'gun-chain',.9,k%4*.1,k%4*.1+.1),0,.7]],.36)},
    after:{db:-15,takes:2,make:rnd=>stack([[shape(barrels(1.35,t=>1-.35*t),t=>min(1,t/.02)*min(1,(1.35-t)/.7)),0,.8],[scatter(rnd,.8,10,{make:()=>brass(rnd),when:i=>.04+i*.075,level:()=>between(rnd,.25,.7)}),0,.8],[cut(rnd,'metal-drop',.9),1.2,.4]],1.6)}
  },
  rockets:{shot:{db:-4,takes:5,make:rnd=>rocket(rnd,{size:1.3,top:3000,rate:1.05})},after:{db:-20,takes:1,make:rnd=>stack([[ram(rnd,.6,{pitch:110}),.5,.2],[fade(cut(rnd,'steam-burst',.8),.3),.45,.5],...hatches(rnd,1.2,.6)])}},
  ripple:{charge:{db:-11,takes:1,seconds:.5,make:(rnd,_,seconds=.5)=>stack([[ram(rnd,seconds,{pitch:100}),0,.25],[shape(barrels(seconds,()=>.6),t=>min(1,t/.05)),0,.35],...hatches(rnd,seconds-.18,.55)],seconds)},shot:{db:-3,takes:5,make:rnd=>rocket(rnd,{size:1.5,top:2800,rate:.92})}}
}
