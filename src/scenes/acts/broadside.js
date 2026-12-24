// Broadside is heard first. Its guns light it up from inside its own smoke, then it walks out.
import {clip} from '../../mech/clip.js'

export const lean=clip({keys:[{t:0},
  {t:.4,ease:'soft',base:{move:[0,-.9,.5],turn:[.14,0,0]},chest:[.08,0,0],neck:[-.1,0,0]},
  {t:8,ease:'hold',base:{move:[0,-.9,.5],turn:[.14,0,0]},chest:[.08,0,0],neck:[-.1,0,0]},
  {t:8.8}
]})
export const proud=clip({keys:[{t:0},
  {t:1.2,ease:'soft',base:{turn:[-.05,0,0]},chest:[-.08,0,0],neck:[-.04,-.12,0],hand:{L:{at:[5.6,5.4,1]},R:{at:[-5.6,5.4,1]}}},
  {t:60,ease:'hold',base:{turn:[-.05,0,0]},chest:[-.08,0,0],neck:[-.04,-.12,0],hand:{L:{at:[5.6,5.4,1]},R:{at:[-5.6,5.4,1]}}}
]})

const DEEP=13.6    // metres of shaft under its corner
export const broadside={
  // Out of the floor on the lift, both guns up, firing before there is anything to fire at.
  *entrance(s,me,{short}){
    const {home}=me,floor=()=>({at:me.at.clone().setY(0),yaw:home.yaw,size:me.size}),lift=depth=>{me.drive.deck=-depth;s.place.lift?.(me.corner(s.ground),depth)}
    // All round the shaft, or only behind the mech.
    const smoke=(count,size,behind=false)=>{
      for(let i=0;i<count;i++){
        const a=behind?home.yaw+Math.PI+(Math.random()-.5)*2.6:Math.random()*6.283,r=6.4+Math.random()*3
        me.burst('steam',{x:me.at.x+Math.sin(a)*r,y:Math.random()*3,z:me.at.z+Math.cos(a)*r},{size:size*(.7+Math.random()*.7)})
      }
    }
    me.place({...home,deck:-DEEP});lift(DEEP);s.send('arrive')
    me.aim(()=>me.ahead(26,70))
    smoke(short?4:6,1.5)
    yield .2
    const ride=(from,to,time)=>s.during(time,k=>lift(from+(to-from)*k*k*(3-2*k)))
    if(!short){
      // Down the shaft, at two muzzles that look back.
      s.cut({of:floor,from:[[2.6,13.5,3.4],[2.2,12.6,3]],look:[[0,-6,0],[0,-3,0]],fov:[46,44],time:1.3,ease:'line',roll:[-6,-3],hand:.4})
      s.text.black(0)
      me.pull('primary','secondary')
      yield* ride(DEEP,7.6,1.15)
    }
    s.cut({of:floor,from:[[5.6,1,19],[4.8,1.2,17.6]],look:[[0,6,0],[0,8.2,0]],fov:[39,37],time:2,ease:'soft',hand:.4,sees:[]})
    s.text.black(0)
    let fired=false
    yield* s.during(1.35,k=>{
      lift((short?DEEP:7.6)*(1-k)**1.6)
      if(k>.45&&!fired){fired=true;me.pull('primary','secondary');smoke(7,1.7,true)}
    })
    lift(0);me.thud();s.send('land')
    yield .28
    me.play(lean);me.aim(()=>me.ahead(50,6))
    s.cut({of:floor,named:true,from:[[7.4,1.1,13.4],[6.4,1.5,12.2]],look:[[1.9,6.4,0],[1.7,7.2,0]],fov:[43,40],time:1.6,ease:'out',hand:.2,sees:[me]})
    s.name();s.send('ready')
    yield short?.9:1.4
  },
  range:19,needs:['rotary','rockets'],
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
    Object.assign(me.input,{forward:.7,primary:true,secondary:true})
    yield ()=>me.heard('fire')
    yield .55
    s.cut({of:me.facing(foe),from:[[-9,3.4,-7],[-7,3.2,-3]],look:[[0,6,14],[0,5.4,16]],fov:[46,42],time:1.4,ease:'line',hand:.5})
    yield .5
    me.pull('special')
    yield ()=>me.heard('fire',e=>e.weapon==='rockets')
    yield .3
    watch()
    yield .25
    me.input={}
  },
  *victory(s,me){me.play(proud);yield 0}
}
