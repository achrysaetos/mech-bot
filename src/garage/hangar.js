// The hangar as a place: puts the pieces together, and owns the light and the door.
import * as T from 'three'
import {BERTHS, WALL} from './plan.js'
import {berths} from './berth.js'
import {gunWall} from './wall.js'
import {props} from './props.js'
import {hall} from './hall.js'
import {haze} from './air.js'
import {air as shine, edges} from './surfaces.js'

const tone=n=>new T.Color(n),smooth=t=>t*t*(3-2*t),clamp=t=>Math.min(1,Math.max(0,t))
const WARM=0xffd9ae,COLD=0xc6dbff
// What the lamps of a berth do in each mood: [colour, power of the lamp in front, colour behind, power behind].
const MOODS={off:[WARM,0,COLD,0],idle:[WARM,480,COLD,640],you:[0xfff1df,680,0xd0e2ff,940],foe:[0xffcfa6,340,0xff6238,130]}
// A discharge lamp: one flash, dark, then it takes a second to come up.
const strike=t=>t<.07?1.25:t<.36?.015:smooth(clamp((t-.36)/1.15))*.94+.06*clamp((t-1.2)/2)

// `known` holds the mechs and guns. `adopt` gives the look of a gun to the renderer.
export function hangar({software=false,known,adopt}){
  const root=new T.Group(),air=new T.Group();root.name='hangar'
  // In front of a mech and to the side of the entrance hangs its lamp. High behind it, towards the launch door, hangs a cold one.
  const front=BERTHS.map(b=>({at:[Math.sign(b.at[0])*2.6,19.7,b.at[1]+6.4],to:[b.at[0]*.97,6.1,b.at[1]],color:tone(WARM),power:0,angle:.5,soft:.75,shaft:false,haze:.00001,shadow:b.n<6,near:4,far:48}))
  const back=BERTHS.map(b=>({at:[Math.sign(b.at[0])*22.6,18.1,b.at[1]-9.2],to:[b.at[0]*.93,7.6,b.at[1]],color:tone(COLD),power:0,angle:.37,soft:.85,shaft:true,haze:.0000085,shadow:b.n<6,near:3,far:48}))
  const light={
    key:{at:[0,11,-88],to:[0,5.5,0],color:tone(0xd6e6ff),power:2.6,angle:.56},
    sky:{zenith:[.012,.015,.02],horizon:[.02,.024,.03],ground:[.012,.011,.01],power:1,clouds:0},
    haze:{color:[.008,.011,.015],density:.0085,floor:18,high:.0035,sun:.1},
    floods:[...front,...back],exposure:1,room:25
  }
  const place=hall(root,light.floods);root.traverse(o=>{o.userData.door=o.castShadow})
  const docks=berths(root),guns=gunWall(root,known,adopt),loose=props(root,{software})
  root.traverse(o=>{if(o.isInstancedMesh&&o.geometry.attributes.finish)edges(o.geometry)})
  const mist=haze(air,light,{software});mist.collect(root)
  const now=BERTHS.map(()=>({mood:'off',age:9,level:0,warm:tone(WARM),cold:tone(COLD),powers:[0,0]})),tint=tone(0)
  // Nobody stands in the last berth. Its two lamps light the guns whenever you look that way.
  const spare=[front.at(-1),back.at(-1)],usual=spare.map(({at,to,angle})=>({at,to,angle})),racks=[-1,1].map(s=>({at:[s*15,16.5,10],to:[-s*4,6.2,WALL.z]}))
  let turned=false,glare=0
  const lamp=(i,n,dt)=>{
    const [c0,p0,c1,p1]=MOODS[n.mood],k=Math.min(1,dt*4.5),lit=n.mood==='off'?0:strike(n.age)
    n.age+=dt;n.level=n.mood==='off'?n.level*(1-Math.min(1,dt*9)):lit
    n.warm.lerp(tint.set(c0),k);n.cold.lerp(tint.set(c1),k);n.powers[0]+=(p0-n.powers[0])*k;n.powers[1]+=(p1-n.powers[1])*k
    // The lamp of your mech opens wider, so that it reaches the gun that hangs beside it.
    front[i].angle+=((n.mood==='you'?.62:.5)-front[i].angle)*k
    front[i].shaft=n.mood==='you'
    ;[[front[i],n.warm,n.powers[0],i],[back[i],n.cold,n.powers[1],i+6]].forEach(([l,colour,power,head])=>{
      // It starts out greenish white and turns warm as it gets hot.
      l.power=power*n.level;l.live=n.mood==='you';l.color.copy(colour).lerp(tint.set(0xdfffe9),(1-clamp(n.level))*.7)
      place.heads.lit(head,Math.round(Math.min(1.6,n.level*(.45+power/600))*50)/50)
    })
  }
  return {root,air,light,guns,blocks:[...docks.blocks,...guns.blocks,...loose.blocks],
    // mood: 'off', 'idle', 'you' or 'foe'
    berth(i,mood){
      const n=now[i];if(n.mood===mood)return
      if(n.mood==='off'){n.age=0;n.powers=[MOODS[mood][1],MOODS[mood][3]]}
      n.mood=mood;docks.set(i,mood)
    },
    door(to){place.door(to)},get gap(){return place.gap},
    // `look` is the camera, `prize` the place of a gun that you just won. Returns what can be heard.
    update(dt,look,prize){
      const heard=[...docks.update(dt),...guns.update(dt)]
      loose.update(dt);place.update(dt)
      const open=clamp((place.gap-.4)/20);shine.gap.value=place.gap;light.key.live=place.ringing>.01
      shine.dawn.value.copy(light.key.color).multiplyScalar(1-open*.35)
      now.forEach((n,i)=>lamp(i,n,dt))
      const e=look?.matrixWorld.elements,away=!!e&&-e[10]>.3
      if(away!==turned){turned=away;glare=0;if(!turned)spare.forEach((l,i)=>Object.assign(l,usual[i]))}
      if(turned){
        glare=Math.min(1,glare+dt*3)
        spare.forEach((l,i)=>{
          const [x,y,z]=prize??[0,0,0]
          Object.assign(l,prize?i?{at:[x-9,y+2.5,z-3.5],to:prize,angle:.42,power:190}:{at:[x+4.5,y+7,z-6],to:prize,angle:.4,power:330}:{...racks[i],angle:.66,power:430})
          l.power*=glare;l.color.set(prize&&i?COLD:0xfff1df)
        })
      }
      mist.update(dt)
      return heard
    }}
}
