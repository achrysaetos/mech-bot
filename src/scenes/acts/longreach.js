// Longreach has been waiting for you all along: on one knee, under its cloak, in the steam.
import {clip} from '../../mech/clip.js'
import {TIMESTEP} from '../../mech/drive.js'

const KNEEL={base:{move:[0,-3.5,-.1],turn:[.2,.1,0]},foot:{L:{at:[1.7,.86,2.3]},R:{at:[-1.6,1.3,-2.6],turn:[1.05,-.1,0]}}}
const waiting={...KNEEL,chest:[.26,.1,0],neck:[.5,0,0],hand:{L:{at:[2.6,4.6,3.6]},R:{at:[-2.6,3.6,2.6]}}}
export const kneeling=clip({keys:[{t:0,...waiting},{t:1.5,...waiting,base:{move:[0,-3.56,-.1],turn:[.215,.1,0]}},{t:3,...waiting}]})
export const rising=clip({keys:[{t:0,...waiting},
  {t:.55,ease:'out',...KNEEL,chest:[.12,.06,0],neck:[-.15,0,0],hand:{L:{at:[2.6,4.6,3.6]},R:{at:[-2.6,3.6,2.6]}}},
  {t:.9,ease:'soft',...KNEEL,chest:[.12,.06,0],neck:[-.18,.05,0],hand:{L:{at:[2.6,4.6,3.6]},R:{at:[-2.6,3.6,2.6]}}},
  {t:2.2,ease:'soft',base:{move:[0,-.2,0]},chest:[-.04,-.1,0],neck:[-.06,.08,0],foot:{L:{at:[1.7,.86,1.4]},R:{at:[-1.7,.86,-1.2],turn:[0,-.3,0]}},hand:{L:{at:[2.9,6,2.4]},R:{at:[-3.4,5.4,1.6]}}},
  {t:3}
]})
// The stance of the last shot: down on the right knee, the left foot far ahead.
export const shoot=clip({keys:[{t:0},
  {t:.5,ease:'soft',...KNEEL,chest:[.04,0,0],neck:[.02,0,0]},
  {t:.56,ease:'hit',...KNEEL,base:{move:[0,-3.7,-.1],turn:[.16,.1,0]},chest:[.05,0,0],neck:[.04,0,0]},
  {t:8,ease:'hold',...KNEEL,base:{move:[0,-3.6,-.1],turn:[.14,.1,0]},chest:[.04,0,0],neck:[.02,0,0]},
  {t:9.2}
],marks:[[.56,'knee']]})
export const proud=clip({keys:[{t:0},
  {t:1.6,ease:'soft',base:{turn:[-.02,-.15,0]},chest:[-.05,-.12,0],neck:[.06,.3,0],hand:{R:{at:[-4.2,7.4,1.4]}}},
  {t:60,ease:'hold',base:{turn:[-.02,-.15,0]},chest:[-.05,-.12,0],neck:[.06,.3,0],hand:{R:{at:[-4.2,7.4,1.4]}}}
]})
const steam=(me,count,size)=>{
  for(let i=0;i<count;i++){
    const a=Math.random()*6.283,r=1.5+Math.random()*4
    me.burst('steam',{x:me.at.x+Math.sin(a)*r,y:.5+Math.random()*2.4,z:me.at.z+Math.cos(a)*r},{size:size*(.6+Math.random()*.8)})
  }
}

export const longreach={
  *entrance(s,me,{short}){
    const {home}=me,floor=me.ground(home.yaw)
    me.place(home);me.play(kneeling,{loop:true,fade:0})
    steam(me,9,1.2);s.send('arrive')
    if(!short){
      // The eye opens in the dark.
      yield .35
      const face=()=>me.joint('neck').add({x:0,y:.25*me.size,z:0})
      s.cut({of:floor,from:[[1.9,6.6,7.2],[1.6,6.5,6.4]],look:face,fov:[17,15],time:1.5,ease:'line',hand:.2})
      s.text.black(0)
      yield .8
      me.play(rising)
      yield .5
    }else me.play(rising)
    s.cut({of:floor,from:[[8.6,1,7.6],[7.4,5.4,8.6]],look:[[0,4.4,0],[0,8.6,0]],fov:[40,36],time:1.7,ease:'soft',hand:.18,sees:[me]},{of:floor,from:[[-8.6,1,7.6],[-7.4,5.4,8.6]],look:[[0,4.4,0],[0,8.6,0]],fov:[40,36],time:1.7})
    s.text.black(0);s.send('land')
    // The vanes open while it stands up, as if it breathed in.
    yield* s.during(short?.8:1.5,k=>{me.drive.cues['raise.overcharge']=Math.sin(Math.min(1,k*1.3)*Math.PI/2)*.9;if(Math.random()<5*TIMESTEP)steam(me,1,1)})
    s.name()
    // Down the length of the rifle.
    const muzzle=()=>me.drive.muzzle('rail').at
    s.cut({of:floor,named:true,from:[[1.4,7.2,24],[1.2,7.4,22.4]],look:[[2.6,7.8,0],[2.4,8,0]],fov:[27,24],time:1.4,ease:'out',hand:.15,sees:[]},{of:floor,from:[4,6,18],look:muzzle,fov:30,time:1.4})
    me.aim(()=>me.ahead(90,8));s.send('ready')
    yield short?.7:1.05
  },
  range:64,needs:['overcharge'],
  *aim(s,me,foe){
    me.input.brace=true;me.play(shoot);me.aim(foe)
    s.cut(
      {of:me.facing(foe),from:[[8.8,2,12.6],[7.6,2.6,11.4]],look:[[-.6,5.2,1],[-.8,5.6,1.4]],fov:[42,37],time:2,ease:'out',sees:[me]},
      {of:me.facing(foe),from:[[-10.4,2,12],[-9.4,2.6,11]],look:[-1,5.4,1],fov:41,time:2,sees:[me]}
    )
    yield .9
  },
  // One charged shot. Nothing, for a moment. Then it falls.
  *fire(s,me,foe,{watch}){
    me.pull('primary')
    yield .7
    s.cut({of:me.facing(foe),from:[[-6.6,8.8,-12],[-5.6,8.2,-10.4]],look:[()=>foe.heart(),()=>foe.heart()],fov:[26,17],time:.9,ease:'in',hand:.06})
    yield ()=>me.heard('fire')
    yield .1
    watch()
    yield .02
  },
  silence:.55,
  *victory(s,me){me.input.brace=false;me.play(proud);yield 0}
}
