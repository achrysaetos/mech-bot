// Stiletto is a light at the far end of the floor, and then it is here.
import {clip} from '../clip.js'
import {glide} from './moves.js'

// Flat out sideways, one hand on the floor.
const slide=clip({keys:[
  {t:0,base:{move:[0,-1.5,0],turn:[.2,-.5,.12]},chest:[.2,-.5,0],head:[0,.7,0],foot:{L:{at:[3.2,1.1,2]},R:{at:[-2.6,1.2,-2.4],turn:[.5,-.3,0]}},hand:{L:{at:[4.8,6,2.6]},R:{at:[-5,7,-2]}}},
  {t:.5,ease:'flow',base:{move:[0,-2.9,.2],turn:[.34,-.62,.16]},chest:[.2,-.4,0],head:[-.2,.9,0],foot:{L:{at:[4,1.1,2.6]},R:{at:[-2.6,1.4,-2.8],turn:[.8,-.3,0]}},hand:{L:{at:[4.2,1.9,3.2]},R:{at:[-5.4,7.6,-2.2]}}},
  {t:.86,ease:'hit',base:{move:[0,-3.1,.3],turn:[.3,-.5,.06]},chest:[.1,-.3,0],head:[-.2,.7,0],foot:{L:{at:[4,1.1,2.6]},R:{at:[-2.6,1.4,-2.8],turn:[.8,-.3,0]}},hand:{L:{at:[4,1.9,3.2]},R:{at:[-5,7,-1.8]}}},
  {t:1.12,ease:'hold',base:{move:[0,-3,.3],turn:[.28,-.5,.05]},chest:[.1,-.3,0],head:[-.2,.7,0],foot:{L:{at:[4,1.1,2.6]},R:{at:[-2.6,1.4,-2.8],turn:[.8,-.3,0]}},hand:{L:{at:[4,1.9,3.2]},R:{at:[-5,7,-1.8]}}},
  {t:1.42,ease:'out',base:{move:[0,-.9,.1],turn:[.08,-.2,0]},chest:[0,.1,0],head:[0,.1,0],foot:{L:{at:[2.4,1.1,1.6]},R:{at:[-2.2,1.1,-1.4],turn:[0,-.4,0]}}},
  {t:2.2}
],marks:[[.86,'stop'],[1.4,'up']]})
const cool=clip({keys:[{t:0},
  {t:1,ease:'soft',base:{move:[-.25,-.25,0],turn:[0,.22,.04]},chest:[-.06,-.2,-.05],head:[.06,.4,0],hand:{R:{at:[-3.4,9.8,1.4]},L:{at:[3.4,4.4,.4]}}},
  {t:60,ease:'hold',base:{move:[-.25,-.25,0],turn:[0,.22,.04]},chest:[-.06,-.2,-.05],head:[.06,.4,0],hand:{R:{at:[-3.4,9.8,1.4]},L:{at:[3.4,4.4,.4]}}}
]})

export const stiletto={
  *entrance(s,me,{short}){
    const {home}=me,far=short?26:44,corner=()=>({at:me.at.clone().set(home.at[0],0,home.at[1]),yaw:home.yaw,size:me.size})
    me.place({at:[home.at[0]-Math.sin(home.yaw)*far,home.at[1]-Math.cos(home.yaw)*far],yaw:home.yaw})
    me.input.boost=true;s.send('arrive')
    // The camera lies on the floor where it will stop.
    s.cut({of:corner,from:[[2.6,.6,15],[2.4,.7,14.4]],look:[[0,5,-30],[0,4.4,-4]],fov:[24,34],time:1.5,ease:'in',hand:.3,sees:[]})
    s.text.black(0)
    yield ()=>gone(me,home)<(short?17:21)
    me.input={};me.play(slide)
    const sparks=()=>{
      const foot=me.drive.locate('ankle.L',me.mech.joints['ankle.L'].at);foot.y=.2
      me.burst('sparks',foot,{size:1.6,v:me.drive.vel.clone().multiplyScalar(.05).setY(.5)})
      if(Math.random()<.4)me.burst('dust',foot,{size:1.1})
    }
    let tick=0
    yield* glide(s,me,{speed:[me.drive.vel.length(),0],time:short?1:1.25,until(){if(++tick%3===0)sparks();return gone(me,home)<.6}})
    s.send('land')
    yield .16
    s.cut({of:corner,from:[[-6,1.4,8.2],[-5,3.6,7.8]],look:[[0,4.2,0],[0,8,0]],fov:[40,34],time:1.2,ease:'soft',hand:.2,sees:[me]},{of:corner,from:[6,1.4,8.2],look:[0,7,0],fov:38,time:1.2})
    s.name()
    yield .3
    me.aim(()=>me.ahead(40,8));s.send('ready')
    yield short?.7:1.05
  },
  range:10,
  // Round behind it, both guns running, and a stop with its back to the blast.
  *aim(s,me,foe){
    me.aim(foe)
    s.cut(
      {of:me.facing(foe),from:[[4.8,1.3,7.6],[4.2,1.8,7]],look:[[0,6.6,0],[0,7.4,0]],fov:[42,38],time:1.6,ease:'out',sees:[me]},
      {of:me.facing(foe),from:[[-4.8,1.3,7.6],[-4.2,1.8,7]],look:[0,7,0],fov:40,time:1.6,sees:[me]}
    )
    yield .4
  },
  *fire(s,me,foe,{watch}){
    me.input={side:1,boost:true,primary:true}
    s.cut({of:foe.facing(me),from:[[-13,1.4,-10],[-12,1.5,-9]],look:()=>me.heart().lerp(foe.heart(),.55),fov:[44,40],time:1.6,ease:'line',hand:.35,sees:[foe]})
    yield* s.during(1.25,()=>{const turn=me.bearing(foe)-me.drive.yaw;me.input.steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(turn),Math.cos(turn))*4))})
    me.input={};me.pull('special')
    yield ()=>me.heard('fire',e=>e.weapon==='swarm')
    yield .35
    watch()
    yield .2
  },
  *victory(s,me){me.play(cool);yield 0}
}
const gone=(me,home)=>Math.hypot(home.at[0]-me.at.x,home.at[1]-me.at.z)
