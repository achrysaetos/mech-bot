// Kestrel falls out of the sky, catches itself on its thrusters and lands behind its shield.
import {clip} from '../../mech/clip.js'
import {drop} from './moves.js'

export const falling=clip({keys:[
  {t:0,base:{move:[0,.2,0],turn:[-.16,0,.03]},chest:[-.1,.12,0],head:[.42,0,0],foot:{L:{at:[2.1,1.5,1.1],turn:[.35,.1,0]},R:{at:[-1.9,1.1,-1.5],turn:[.7,-.15,0]}},hand:{L:{at:[4.6,8.2,2.6]},R:{at:[-6.2,8.4,-1.2]}}},
  {t:.7,base:{move:[0,.1,0],turn:[-.12,0,-.03]},chest:[-.06,.08,0],head:[.46,0,0],foot:{L:{at:[2.2,1.7,1.3],turn:[.3,.1,0]},R:{at:[-2,1.2,-1.3],turn:[.75,-.15,0]}},hand:{L:{at:[4.8,8.6,2.4]},R:{at:[-6.4,8.1,-1.1]}}},
  {t:1.4,base:{move:[0,.2,0],turn:[-.16,0,.03]},chest:[-.1,.12,0],head:[.42,0,0],foot:{L:{at:[2.1,1.5,1.1],turn:[.35,.1,0]},R:{at:[-1.9,1.1,-1.5],turn:[.7,-.15,0]}},hand:{L:{at:[4.6,8.2,2.6]},R:{at:[-6.2,8.4,-1.2]}}}
]})
// On one knee behind the shield, up slowly, and the shield swings aside.
export const landing=clip({keys:[
  {t:0,base:{turn:[-.1,0,0]},head:[.4,0,0],foot:{L:{at:[2.2,.8,1.7]},R:{at:[-2,1.75,-2.1],turn:[.7,-.1,0]}},hand:{L:{at:[4,7.6,3]},R:{at:[-6,8,-1.4]}}},
  {t:.1,ease:'hit',base:{move:[0,-2.95,.5],turn:[.3,.08,0]},chest:[.3,.2,0],head:[.1,-.2,0],foot:{L:{at:[2.2,.79,2.2]},R:{at:[-2,2.02,-2.7],turn:[1.1,-.1,0]}},hand:{L:{at:[2.5,3.7,4.6]},R:{at:[-6.4,4.6,-2.2]}}},
  {t:.62,ease:'out',base:{move:[0,-2.72,.45],turn:[.24,.06,0]},chest:[.24,.18,0],head:[-.12,-.2,0],foot:{L:{at:[2.2,.79,2.2]},R:{at:[-2,2.02,-2.7],turn:[1.1,-.1,0]}},hand:{L:{at:[2.5,3.8,4.6]},R:{at:[-6.2,4.7,-2.1]}}},
  {t:1.02,ease:'hold',base:{move:[0,-2.72,.45],turn:[.26,.06,0]},chest:[.26,.18,0],head:[-.2,-.2,0],foot:{L:{at:[2.2,.79,2.2]},R:{at:[-2,2.02,-2.7],turn:[1.1,-.1,0]}},hand:{L:{at:[2.5,3.8,4.6]},R:{at:[-6.2,4.7,-2.1]}}},
  {t:1.9,ease:'soft',base:{move:[0,-.3,.2],turn:[.05,0,0]},chest:[.05,.24,0],head:[-.05,-.24,0],foot:{L:{at:[2.2,.79,2]},R:{at:[-2.1,.79,-1.1],turn:[.1,-.2,0]}},hand:{L:{at:[2.2,6.6,4.2]},R:{at:[-5.2,5.4,.2]}}},
  {t:2.35,ease:'out',base:{move:[0,-.2,.1]},chest:[0,-.2,0],head:[0,.2,0],hand:{L:{at:[5.2,5.8,1.6]},R:{at:[-3.6,5.6,1.6]}}},
  {t:2.9}
],marks:[[.1,'knee'],[2.3,'guard']]})
// Behind the shield for the last shot, the pike over its rim.
export const brace=clip({keys:[{t:0},
  {t:.45,ease:'soft',base:{move:[0,-1.5,.2],turn:[.1,.35,0]},chest:[.06,.1,0],foot:{L:{at:[2.1,.79,2.6]},R:{at:[-2.4,.79,-2.2],turn:[0,-.4,0]}},hand:{L:{at:[2.6,5,4.4]}}},
  {t:6,ease:'hold',base:{move:[0,-1.55,.2],turn:[.1,.35,0]},chest:[.06,.1,0],foot:{L:{at:[2.1,.79,2.6]},R:{at:[-2.4,.79,-2.2],turn:[0,-.4,0]}},hand:{L:{at:[2.6,5,4.4]}}},
  {t:6.8}
]})
export const proud=clip({keys:[{t:0},
  {t:1.2,ease:'soft',base:{turn:[-.03,.12,0]},chest:[-.05,.1,0],head:[-.06,-.2,0],hand:{R:{at:[-4.4,7.4,2],elbow:[-1,-.2,-.6]},L:{at:[4.2,5.2,1.6]}}},
  {t:60,ease:'hold',base:{turn:[-.03,.12,0]},chest:[-.05,.1,0],head:[-.06,-.2,0],hand:{R:{at:[-4.4,7.4,2],elbow:[-1,-.2,-.6]},L:{at:[4.2,5.2,1.6]}}}
]})

export const kestrel={
  *entrance(s,me,{short}){
    const {home}=me,floor=()=>({at:me.at.clone().setY(0),yaw:home.yaw,size:me.size})
    const high=short?46:118,body=(up=0)=>()=>me.heart().setY(me.heart().y+up)
    me.place({...home,altitude:high})
    me.play(falling,{loop:true,fade:0})
    if(!short){
      // Beside it on the way down, with the whole arena below.
      s.cut({of:()=>({...floor(),at:me.at.clone().setY(me.drive.altitude)}),ride:true,from:[[8.6,19,-9.6],[6.4,16.4,-11]],look:[[-2,-6,7],[-1,-4,6]],fov:[62,56],time:1.6,ease:'line',lag:.02,hand:.6,sees:[]})
      s.text.black(0);s.send('arrive')
      yield* drop(s,me,{to:30,speed:[52,66]})
    }
    s.cut({of:floor,from:[[-9.4,.8,15.5],[-9,1,14.6]],look:short?body(-1):[[-.2,18,0],[.2,5.4,0]],fov:[40,38],time:.72,ease:'line',lag:.07,hand:.3})
    s.text.black(0)
    if(short)s.send('arrive')
    yield* drop(s,me,{to:0,speed:[66,15],flare:true})
    me.play(landing)
    s.send('land')
    s.pace(.32);yield .13;s.pace(1)
    yield .5
    // Close and low, over the rim of the shield, as it gets up.
    s.cut({of:floor,named:true,from:[[6.6,1.7,9.6],[5.6,2.6,9]],look:[[2.4,4.8,1],[1.9,8,.4]],fov:[38,34],time:1.9,ease:'soft'},{of:floor,from:[-6.6,1.7,9.6],look:[[0,4.8,1],[0,8.4,0]],fov:34,time:1.9})
    s.name()
    yield short?1.1:1.55
    me.aim(()=>me.ahead(60,7));s.send('ready')
    yield short?.35:.75
  },
  range:26,needs:['primary','special'],
  *aim(s,me,foe){
    me.play(brace)
    s.cut(
      {of:me.facing(foe),from:[[6.4,1.4,8.8],[5.6,1.9,8.1]],look:[[-.6,6.6,1],[-.9,6.9,1.4]],fov:[36,31],time:2,ease:'out',sees:[me]},
      {of:me.facing(foe),from:[[-7.4,1.4,8.8],[-6.6,1.9,8.1]],look:[-.6,6.6,1],fov:34,time:2,sees:[me]}
    )
    me.aim(foe)
    yield .7
  },
  // One round from behind the shield, then everything in the rack.
  *fire(s,me,foe,{watch}){
    me.pull('primary')
    yield ()=>me.heard('fire')
    yield .34
    me.pull('special')
    yield ()=>me.heard('fire',e=>e.weapon==='rack')
    yield .42
    watch()
    yield .3
  },
  *victory(s,me){me.play(proud);yield 0}
}
