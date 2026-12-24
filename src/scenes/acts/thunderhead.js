// Thunderhead walks out of its gate. Nothing about it hurries.
import {Color, Vector3} from 'three'
import {clip} from '../../mech/clip.js'

const SILL=39,WARM=new Color(1,.72,.42),WHITE=new Color(1,.93,.84)       // metres from its corner to the doors

// The spades are down, the body drops into them and the howitzers come up like two heads.
export const settle=clip({keys:[{t:0},
  {t:.35,ease:'in',base:{move:[0,-.5,0],turn:[.05,0,0]},chest:[.06,0,0],neck:[-.05,0,0]},
  {t:.45,ease:'hit',base:{move:[0,-.95,.1],turn:[.08,0,0]},chest:[.1,0,0],neck:[.12,0,0]},
  {t:.9,ease:'out',base:{move:[0,-.7,.1],turn:[.05,0,0]},chest:[.05,0,0],neck:[-.1,0,0]},
  {t:3,ease:'hold',base:{move:[0,-.7,.1],turn:[.05,0,0]},chest:[.05,0,0],neck:[-.1,0,0]},
  {t:3.8}
],marks:[[.45,'settle']]})
export const proud=clip({keys:[{t:0},
  {t:1.4,ease:'soft',base:{turn:[-.04,.1,0]},chest:[-.05,-.22,0],neck:[-.05,.2,0],hand:{L:{at:[4.6,4.6,1.2]}}},
  {t:60,ease:'hold',base:{turn:[-.04,.1,0]},chest:[-.05,-.22,0],neck:[-.05,.2,0],hand:{L:{at:[4.6,4.6,1.2]}}}
]})

export const thunderhead={
  *entrance(s,me,{short}){
    const {home}=me,back=short?9:15.5,away=[home.at[0]-Math.sin(home.yaw)*back,home.at[1]-Math.cos(home.yaw)*back]
    const corner=()=>({at:me.at.clone().set(home.at[0],0,home.at[1]),yaw:home.yaw,size:me.size})
    const {gate}=s,behind=d=>[home.at[0]-Math.sin(home.yaw)*d,home.at[1]-Math.cos(home.yaw)*d]
    s.send('arrive')
    if(!short){
      // The gate opens, and it has been standing there in the light of the tunnel.
      const sill=new Vector3(...behind(SILL)).setZ(behind(SILL)[1]).setY(0),door={at:sill,yaw:home.yaw,size:me.size},[x,z]=behind(SILL+25)
      me.place({at:behind(SILL+11.5),yaw:home.yaw});gate(0)
      s.cut({of:()=>door,from:[[3.4,1.2,25],[2.4,1.3,21]],look:[[0,8,0],[0,7.2,0]],fov:[42,37],time:2.3,ease:'line',hand:.25,sees:[]})
      s.text.black(0);s.send('gate')
      for(const side of [-1,1])for(let i=0;i<3;i++)me.burst('dust',sill.clone().add(new Vector3(0,.3+i*.4,side*(1+i*2.4))),{size:1.6})
      for(let i=0;i<5;i++)me.burst('steam',{x:x+(sill.x-x)*.25,y:1+i*2.4,z:z+(i%2?4.5:-4.5)},{size:2})
      const foot=sill.clone().lerp(me.at,.35).setY(.8).add({x:0,y:0,z:4.5})
      // Lamps of the tunnel: one high up behind it, in the steam, and one at its feet.
      s.lamps({at:[x,11,z],color:WARM,power:700},{at:foot,color:WHITE,power:90})
      yield* s.during(2.2,(k,t)=>{
        const open=Math.min(1,t/1.5)
        gate(open*open*(3-2*open))
        if(t>.75&&!me.goal)me.walk(home.at,{pace:1})
      })
      me.stop();s.lamps()
    }
    me.place({at:away,yaw:home.yaw});gate(1)
    const there=me.walk(home.at,{near:1.2,pace:1})
    if(!short){
      // A foot.
      const ahead=()=>({at:me.at.clone().add({x:Math.sin(home.yaw)*2.4,y:0,z:Math.cos(home.yaw)*2.4}),yaw:home.yaw,size:me.size})
      s.cut({of:ahead,from:[[4.3,.55,9.2],[4.1,.7,9.4]],look:[[2.2,1.7,1],[2,2.6,3]],fov:[33,33],time:2.2,ease:'line',hand:.2,sees:[me]},{of:ahead,from:[-4.3,.55,9.2],look:[-2.2,1.7,1],fov:33,time:2.2})
      yield 1.5
    }
    // The long lens stacks it up against its own dust.
    s.cut({of:corner,from:[[3.4,1.3,20],[2.6,1.4,19]],look:[[0,7.4,-9],[0,6.8,-4]],fov:[26,28],time:2.2,ease:'line',hand:.5,sees:[me]})
    s.text.black(0)
    yield short?.9:1.35
    // Down on its heels, close to the ground.
    s.cut({of:corner,from:[[8.6,.8,7.6],[8.2,.9,7.9]],look:[[1.2,3.4,-1.2],[.8,4.2,-1]],fov:[42,40],time:1.2,ease:'out',hand:.25,sees:[me]},{of:corner,from:[-7.4,.8,4.6],look:[-1.4,2.6,-1.2],fov:38,time:1.2})
    yield there
    me.stop();me.input.brace=true;me.play(settle)
    yield .5
    s.send('land')
    yield .3
    s.cut({of:corner,named:true,from:[[7.2,1.2,15],[6.4,1.3,13.6]],look:[[2.1,7,0],[1.9,8,0]],fov:[42,39],time:1.7,ease:'soft',hand:.15,sees:[me]})
    s.name()
    me.aim(()=>me.ahead(150,16));s.send('ready')
    yield short?.7:1.25
    me.input.brace=false
  },
  range:36,needs:['howitzerL','howitzerR'],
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
    yield .7
    watch()
    yield .1
  },
  *victory(s,me){me.input.brace=false;me.play(proud);yield 0}
}
