// Broadside is heard first. Its guns light it up from inside its own smoke, then it walks out.
import {clip} from '../clip.js'

const lean=clip({keys:[{t:0},
  {t:.4,ease:'soft',base:{move:[0,-.9,.5],turn:[.14,0,0]},chest:[.08,0,0],head:[-.1,0,0]},
  {t:8,ease:'hold',base:{move:[0,-.9,.5],turn:[.14,0,0]},chest:[.08,0,0],head:[-.1,0,0]},
  {t:8.8}
]})
const proud=clip({keys:[{t:0},
  {t:1.2,ease:'soft',base:{turn:[-.05,0,0]},chest:[-.08,0,0],head:[-.04,-.12,0],hand:{L:{at:[5.6,5.4,1]},R:{at:[-5.6,5.4,1]}}},
  {t:60,ease:'hold',base:{turn:[-.05,0,0]},chest:[-.08,0,0],head:[-.04,-.12,0],hand:{L:{at:[5.6,5.4,1]},R:{at:[-5.6,5.4,1]}}}
]})

export const broadside={
  *entrance(s,me,{short}){
    const {home}=me,back=short?5:9,corner=()=>({at:me.at.clone().set(home.at[0],0,home.at[1]),yaw:home.yaw,size:me.size})
    me.place({at:[home.at[0]-Math.sin(home.yaw)*back,home.at[1]-Math.cos(home.yaw)*back],yaw:home.yaw})
    // A wall of smoke between it and the camera.
    const smoke=(count,size)=>{
      for(let i=0;i<count;i++){
        const x=(Math.random()*2-1)*9,z=2+Math.random()*7,c=Math.cos(home.yaw),n=Math.sin(home.yaw)
        me.burst('smoke',{x:me.at.x+x*c+z*n,y:.6+Math.random()*7,z:me.at.z-x*n+z*c},{size:size*(.7+Math.random()*.7)})
      }
    }
    smoke(26,3.2);s.send('arrive')
    me.aim(()=>me.ahead(60,26))
    yield .3
    s.cut({of:corner,from:[[3,1.1,24],[2.2,1.2,22]],look:[[0,7.4,-4],[0,7,-2]],fov:[30,27],time:2.3,ease:'line',hand:.4,sees:[]})
    s.text.black(0)
    for(let i=0;i<(short?1:2);i++){
      me.pull('primary')
      yield ()=>me.heard('fire')
      yield .55
      smoke(5,2.4)
    }
    s.send('land')
    const there=me.walk(home.at,{near:1.4,boost:true})
    me.aim(()=>me.ahead(50,6))
    yield there
    me.stop();me.play(lean)
    s.cut({of:corner,from:[[-6.8,1.1,10.4],[-5.6,1.5,9.4]],look:[[0,6.4,0],[0,7.4,0]],fov:[42,37],time:1.6,ease:'out',hand:.2,sees:[me]},{of:corner,from:[6.8,1.1,10.4],look:[0,7,0],fov:42,time:1.6})
    s.name();s.send('ready')
    yield short?.9:1.4
  },
  range:19,
  // It walks in on the kneeling mech, firing everything it has.
  *aim(s,me,foe){
    me.play(lean);me.aim(foe)
    s.cut(
      {of:me.facing(foe),from:[[6.6,1.1,9.4],[5.6,1.4,8.4]],look:[[0,6.4,0],[0,7,0]],fov:[44,40],time:2,ease:'out',sees:[me]},
      {of:me.facing(foe),from:[[-6.6,1.1,9.4],[-5.6,1.4,8.4]],look:[0,6.8,0],fov:42,time:2,sees:[me]}
    )
    yield .6
  },
  *fire(s,me,foe,{watch}){
    me.input.forward=.7;me.input.primary=true
    yield ()=>me.heard('fire')
    yield .55
    s.cut({of:me.facing(foe),from:[[-9,3.4,-7],[-7,3.2,-3]],look:[[0,6,14],[0,5.4,16]],fov:[46,42],time:1.4,ease:'line',hand:.5})
    yield .5
    me.pull('secondary')
    yield ()=>me.heard('fire',e=>e.weapon==='rockets')
    yield .3
    watch()
    yield .25
    me.input={}
  },
  *victory(s,me){me.play(proud);yield 0}
}
