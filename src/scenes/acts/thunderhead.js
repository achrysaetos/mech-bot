// Thunderhead walks out of its gate. Nothing about it hurries.
import {clip} from '../clip.js'

// The spades are down, the body drops into them and the howitzers come up like two heads.
const settle=clip({keys:[{t:0},
  {t:.35,ease:'in',base:{move:[0,-.5,0],turn:[.05,0,0]},chest:[.06,0,0],head:[-.05,0,0]},
  {t:.45,ease:'hit',base:{move:[0,-.95,.1],turn:[.08,0,0]},chest:[.1,0,0],head:[.12,0,0]},
  {t:.9,ease:'out',base:{move:[0,-.7,.1],turn:[.05,0,0]},chest:[.05,0,0],head:[-.1,0,0]},
  {t:3,ease:'hold',base:{move:[0,-.7,.1],turn:[.05,0,0]},chest:[.05,0,0],head:[-.1,0,0]},
  {t:3.8}
],marks:[[.45,'settle']]})
const proud=clip({keys:[{t:0},
  {t:1.4,ease:'soft',base:{turn:[-.04,.1,0]},chest:[-.05,-.22,0],head:[-.05,.2,0],hand:{L:{at:[4.6,4.6,1.2]}}},
  {t:60,ease:'hold',base:{turn:[-.04,.1,0]},chest:[-.05,-.22,0],head:[-.05,.2,0],hand:{L:{at:[4.6,4.6,1.2]}}}
]})

export const thunderhead={
  *entrance(s,me,{short}){
    const {home}=me,back=short?9:19,away=[home.at[0]-Math.sin(home.yaw)*back,home.at[1]-Math.cos(home.yaw)*back]
    const corner=()=>({at:me.at.clone().set(home.at[0],0,home.at[1]),yaw:home.yaw,size:me.size})
    me.place({at:away,yaw:home.yaw})
    const there=me.walk(home.at,{near:1.2,pace:1})
    s.send('arrive')
    if(!short){
      // It is under way already when we see it: wait in the dark until a foot is about to come down.
      yield .5
      yield ()=>me.heard('step')
      s.cut({of:me.ground(home.yaw),from:[[4.3,.55,9.2],[4.1,.7,9.4]],look:[[2.2,1.7,1],[2,2.6,3]],fov:[33,33],time:1.6,ease:'line',hand:.2,sees:[me]},{of:me.ground(home.yaw),from:[-4.3,.55,9.2],look:[-2.2,1.7,1],fov:33,time:1.6})
      yield .12
      s.text.black(0)
      yield 1.15
    }
    // The long lens stacks it up against its own dust.
    s.cut({of:corner,from:[[2.6,1.5,46],[1.6,1.6,44]],look:[[0,7.2,-9],[0,6.6,-3]],fov:[17.5,16],time:2.2,ease:'line',hand:.55,sees:[me]},{of:corner,from:[7,2,30],look:[0,6.8,-6],fov:25,time:2.2})
    s.text.black(0)
    yield short?.9:1.9
    s.name()
    // Down on its heels, close to the ground.
    s.cut({of:corner,from:[[7.4,.8,4.6],[7,.9,4.9]],look:[[1.4,2.6,-1.2],[1,3.2,-1]],fov:[38,36],time:1.2,ease:'out',hand:.25,sees:[me]},{of:corner,from:[-7.4,.8,4.6],look:[-1.4,2.6,-1.2],fov:38,time:1.2})
    yield there
    me.stop();me.input.brace=true;me.play(settle)
    yield .5
    s.send('land')
    yield .3
    s.cut({of:corner,from:[[-6.2,1.2,13],[-5.4,1.3,11.6]],look:[[0,7.6,0],[0,8.6,0]],fov:[42,38],time:1.7,ease:'soft',hand:.15,sees:[me]},{of:corner,from:[6.2,1.2,13],look:[0,8,0],fov:42,time:1.7})
    me.aim(()=>me.ahead(150,16));s.send('ready')
    yield short?.7:1.25
    me.input.brace=false
  },
  range:36,
  *aim(s,me,foe){
    me.input.brace=true;me.play(settle);me.aim(foe)
    s.cut(
      {of:me.facing(foe),from:[[-6.4,1,9.6],[-5.6,1.2,8.4]],look:[[0,6.8,0],[0,7.6,.4]],fov:[44,38],time:2,ease:'out',sees:[me]},
      {of:me.facing(foe),from:[[6.4,1,9.6],[5.6,1.2,8.4]],look:[0,7.2,0],fov:42,time:2,sees:[me]}
    )
    yield .95
  },
  // Both howitzers, one after the other, and a look along the barrels at the second.
  *fire(s,me,foe,{watch}){
    me.pull('primary')
    yield ()=>me.heard('fire',e=>e.weapon==='howitzerL')
    yield .16
    s.cut({of:me.facing(foe),from:[[4.6,12.4,-9.4],[4.3,12.2,-8.8]],look:[0,7.4,30],fov:[34,32],time:1,ease:'out',hand:.3})
    yield ()=>me.heard('fire',e=>e.weapon==='howitzerR')
    yield .1
    watch()
    yield .1
  },
  *victory(s,me){me.input.brace=false;me.play(proud);yield 0}
}
