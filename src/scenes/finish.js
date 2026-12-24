// The end of a duel. The loser is beaten already when this begins: it goes down on a knee, the winner
// takes its stance and fires its main gun, and the wreck falls. Then the winner behind the result.
import {acts, lastAct} from './acts/index.js'
import {INPUTS} from '../armory/slots.js'
import {cast} from '../combat/shapes.js'
import {Vector3} from 'three'

const PATIENCE=1.5     // seconds that a winner's pilot has for the trigger, before it goes by itself

// The whole floor, when there is no winner to look at.
const WIDE={of:()=>({at:new Vector3(),yaw:0,size:1}),from:[[0,22,-62],[24,20,-58]],look:[0,3,0],fov:44,time:60,ease:'line',hand:.1}
// A clear place for the winner: at its distance, near the way it stands now, with a free line of fire.
function post(s,me,foe,range){
  const {battle}=s,from=foe.bearing(me),limit=battle.arena.radius-me.mech.chassis.radius-2,muzzle=new Vector3(),to=foe.heart(),way=new Vector3()
  // On its knee it fires from low down.
  const clear=(x,z)=>[.2,.62].every(h=>{
    muzzle.set(x,me.mech.height*h,z);way.copy(to).sub(muzzle)
    return !battle.solids.some(w=>cast(muzzle,way,w,me.mech.chassis.radius*(h<.5?.6:1),1)<1)
  })
  for(const r of [1,.8,1.25,.65,1.5,.45])for(let i=0;i<24;i++){
    const yaw=from+(i%2?1:-1)*Math.ceil(i/2)*.26,d=range*r
    const x=foe.at.x+Math.sin(yaw)*d,z=foe.at.z+Math.cos(yaw)*d
    if(Math.hypot(x,z)<limit&&clear(x,z))return {at:[x,z],yaw:yaw+Math.PI}
  }
  return null
}

export function* finish(s){
  const {match,actors,text,battle}=s,won=battle.fighters.findIndex(f=>f.alive),me=actors[won],foe=actors[1-won]
  // Both at once: they fall together.
  if(!me){
    const [a,b]=actors
    s.send('fatal')
    s.cut({...WIDE,time:4})
    a.fall(b);b.fall(a)
    yield 2.5
    return
  }
  // A shot that comes late must not hit the winner either, and it does not burn down in its own scene.
  const act=lastAct(me),quiet=()=>{
    battle.shots=battle.shots.filter(shot=>shot.who===me.id);Object.assign(me.fighter,{fire:{},burning:0})
    for(const patch of battle.fields)if(patch.kind==='fire')patch.left=.01
  }
  foe.spare();me.ready();me.steady();quiet()
  try{
    for(const a of actors)a.stop()
    // The hit that beat it, slowly.
    s.send('fatal',foe)
    s.pace(.25)
    s.cut(
      {of:foe.facing(me),from:[[7.4,3.4,11],[6.4,3,10]],look:foe.heart.bind(foe,undefined),fov:[40,36],time:1,ease:'out',real:true,ride:true,hand:.5,sees:[foe]},
      {of:foe.facing(me),from:[[-6.4,3.4,8.6],[-5.2,3,7.6]],look:foe.heart.bind(foe,undefined),fov:[38,32],time:1,ease:'out',real:true,hand:.5}
    )
    me.aim(foe)
    const soon=foe.grounded
    if(soon)foe.kneel()
    yield .26
    s.pace(1)
    if(!soon){yield ()=>foe.grounded;foe.kneel()}
    s.send('kneel',foe)
    yield .75
    // From behind the loser, at the one who comes for it.
    const spot=post(s,me,foe,act.range)
    if(spot)me.place(spot)
    me.ready();me.steady();quiet()
    foe.fade()
    const far=Math.hypot(me.at.x-foe.at.x,me.at.z-foe.at.z),back=11+far*.2,fov=Math.min(38,Math.max(17,125*me.mech.height/(far+back)/me.size*Math.min(1.15,me.size))),mine=()=>me.heart()
    s.cut(...[-1,1].map(side=>({of:foe.facing(me),from:[[side*8.8,4.4,-back],[side*7.8,4.1,-back+1]],look:[mine,mine],fov:[fov,fov-3],time:1.5,ease:'line',hand:.2,sees:[me]})))
    yield .95
    s.send('aim',me)
    yield* act.aim(s,me,foe)
    if(won===match.player){
      text.ask('Finish it','Fire')
      let left=PATIENCE,ready=false
      // The trigger may still be held from the fight.
      yield ()=>{const down=INPUTS.some(i=>me.trigger?.[i.id]);if(!down)ready=true;return ready&&down||(left-=1/120)<=0}
      text.ask(null)
    }
    s.send('fire',me)
    foe.events.length=0
    yield* act.fire(s,me,foe,{watch(){
      // The loser with its back to the lens, and what comes for it.
      s.cut(
        {of:foe.facing(me),from:[[8.6,1.3,-7.4],[9.2,1.4,-8]],look:[[0,5,1],[0,5.4,0]],fov:[40,46],time:2.4,ease:'out',hand:.3,sees:[foe]},
        {of:foe.facing(me),from:[[-8.6,1.3,-7.4],[-9.2,1.4,-8]],look:[[0,5,1],[0,5.4,0]],fov:[40,46],time:2.4,hand:.3,sees:[foe]},
        {of:foe.facing(me),from:[[12,3,6],[13,3.2,6]],look:[0,5,0],fov:44,time:2.4,hand:.3}
      )
    }})
    let wait=act.cold?0:1.6
    yield ()=>foe.heard('hit')||(wait-=1/120)<=0
    if(act.silence){s.pace(.5);yield act.silence*.5;s.pace(1)}
  }finally{foe.fall(me)}
  s.send('blow',foe)
  // A blink of nothing, then the blast, slowly.
  s.pace(.3);yield .2;s.pace(.24);yield .24;s.pace(.55);yield .35;s.pace(1)
  me.stop();me.input={}
  yield 1.5
  s.send('end',me)
}

// The winner, slowly, for as long as the result stands. The left third stays free for it.
export function* victory(s){
  const {actors,battle}=s,won=battle.fighters.findIndex(f=>f.alive),me=actors[won]
  s.send('start',me)
  if(!me){
    s.cut(WIDE)
    for(;;)yield 60
  }
  me.stop();me.aim(null)
  // With the rival's gun in its hand, or in the floor by a dead arm, and the wreck behind it.
  if(s.spoils.of(me)){s.spoils.give(me);me.bare=!s.spoils.holder;me.place({yaw:me.bearing(actors[1-won])+Math.PI-.5})}
  yield* acts(me.mech.id).victory(s,me)
  for(;;){
    const front=me.ground()
    s.cut(
      {of:front,from:[[-5.6,1.5,15.5],[-3.2,2,14]],look:[[-4.8,7.2,0],[-4.2,7.6,0]],fov:[38,36],time:14,ease:'line',hand:.12,sees:[me]},
      {of:front,from:[[4.6,1.5,15.5],[6.2,2,14]],look:[[-4.8,7.2,0],[-4.2,7.6,0]],fov:[38,36],time:14,ease:'line',hand:.12}
    )
    yield 14
    s.cut(
      {of:front,from:[[9.5,5.6,9.4],[11.5,6.6,5.4]],look:[[-3,7.8,1.5],[-1.6,7.8,3.4]],fov:[33,33],time:14,ease:'line',hand:.12,sees:[me]},
      {of:front,from:[[-9.5,3.6,10],[-7.5,4,12]],look:[-3.6,7.4,-2],fov:34,time:14,ease:'line',hand:.12}
    )
    yield 14
  }
}
