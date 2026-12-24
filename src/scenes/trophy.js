// The winner takes the rival's gun, when the blast has left it whole. It comes down muzzle first and
// stands in the floor before its wreck. The winner lets its own gun fall, closes its claws on the new
// one, tears it out and holds it up. The arm moves as in a change of guns in a fight. With that arm dead or gone it
// can only stand over the gun.
import {Group, Quaternion, Vector3} from 'three'
import {gunView} from '../arsenal/view.js'
import {inLeft} from '../arsenal/carry.js'
import {plateOf} from '../arena/armoury.js'
import {ownGun} from '../arena/prize.js'
import {clip} from '../mech/clip.js'
import {meet} from '../mech/reach.js'
import {cast} from '../combat/shapes.js'

const {sin,cos,abs,min,max,exp,sqrt,hypot}=Math
const UP=new Vector3(0,1,0),SIDE=new Vector3(1,0,0)
const SUNK=.55,FALL=.3,SPEED=52        // metres of muzzle in the floor, seconds of its fall, m/s

const able=({fighter:{zones,mech}})=>!zones[mech.hand.zone].lost
// The guns that can be taken, each as the hand needs it that would take it. Both are built behind the loading screen, whoever wins.
const wants=(winner,weapon)=>winner.mech.hand.side==='L'?inLeft(weapon):weapon
export function spoils({root,pipeline}){
  const group=new Group();group.name='spoils';root.add(group)
  const guns=new Map(),at=new Vector3(),turn=new Quaternion()
  const off=new Vector3(),lean=new Quaternion(),none=new Quaternion()
  let match=null,holder=null,gun=null,slack=0
  return {
    reset(next,crew){
      match=next;holder=gun=null
      const [a,b]=crew.map(c=>c.fighter),want=new Map(match.mode==='duel'?[[a,b],[b,a]].filter(([f,g])=>f.mech.hand&&g.mech.hands.R).map(([f,g])=>[wants(f,ownGun(g)),g.mech]):[])
      for(const [id,g] of guns)if(!want.has(id)){g.root.removeFromParent();g.dispose();guns.delete(id)}
      for(const [id,mech] of want){
        if(!guns.has(id)){const g=gunView(id,[mech]);pipeline.adopt(g.view);group.add(g.root);guns.set(id,g)}
        guns.get(id).root.visible=false
      }
    },
    // The gun that this winner can take, or null. Both arms need a coupling. The player keeps the gun that came with the
    // rival's mech, so no other one falls.
    of({fighter:f}){
      const {prize,player,battle}=match,loser=battle.fighters[1-f.id]
      if(!prize||!f.hand||f.id===player&&prize.weapon!==loser.mech.armory.stock.right)return null
      return guns.get(wants(f,prize.weapon))??null
    },
    // From now on it is in the hand of the winner, in place of its own. A dead arm takes nothing.
    give(winner){
      if(holder||!able(winner))return
      gun=this.of(winner);holder=winner.fighter
      winner.disarm();winner.bare=false
      // Where the claws closed a little beside the plate, the gun slips into them.
      const {root}=gun
      plateOf(holder,at,turn)
      off.copy(root.position).sub(at);lean.copy(root.quaternion).multiply(turn.invert())
      slack=root.visible&&off.length()<2?1:0
      if(!root.visible){root.visible=true;gun.view.cut()}
      this.update(0)
    },
    get holder(){return holder},
    // The gun on show, and how far the claws were from it when they closed.
    get shown(){return [...guns.values()].find(g=>g.root.visible)?.gun.id??null},get gap(){return off.length()},
    update(dt){
      if(!holder)return
      slack=max(0,slack-dt/.16);plateOf(holder,at,turn)
      gun.root.position.copy(at).addScaledVector(off,slack)
      gun.root.quaternion.copy(slack?none.identity().slerp(lean,slack).multiply(turn):turn)
    }
  }
}

// How the gun has to stand so that this winner can take it. In the frame of the winner, which looks along
// the gun: `at` is the place of the plate, `pitch` how far the muzzle points down, `crouch` how deep it bends.
function measure(me,gun){
  const {drive,mech:{hand}}=me,{size}=drive,{s,e}=drive.limbs['elbow.'+hand.side],arm=s.distanceTo(e),shoulder=drive.joints['shoulder.'+hand.side].p,p=gun.view.model.geometry.attributes.position
  const points=[]
  for(let i=0;i<p.count;i+=7)points.push([p.getY(i),p.getZ(i)])
  let best=null
  for(let pitch=.55;pitch<1.3;pitch+=.05){
    const c=cos(pitch),n=sin(pitch),height=-min(...points.map(([y,z])=>y*c-z*n))-SUNK
    const dir=new Vector3(0,-n,c).applyAxisAngle(UP,drive.yaw).toArray(),up=new Vector3(0,c,n).applyAxisAngle(UP,drive.yaw).toArray()
    // Where the elbow is when the claws are on the plate, seen from the point below the plate.
    const {elbow}=meet(drive,{at:[drive.pos.x,drive.pos.y+height,drive.pos.z],dir,up})
    elbow.add(shoulder)
    const high=s.y-.15*size,crouch=max(0,high-elbow.y-arm*.93),cost=crouch+max(0,elbow.y-high)*2+abs(pitch-1)*.6
    if(best&&best.cost<=cost)continue
    const rise=high-crouch-elbow.y,far=sqrt(max(.04,(arm*.95)**2-rise*rise))
    best={cost,pitch,crouch:min(crouch,2.3*size),at:new Vector3(s.x+(hand.mirror?.1:-.1)-elbow.x,height,s.z+.6*size+far-elbow.z)}
  }
  return best
}
// A clear place for both of them before the wreck, on the side from which the winner comes.
function site(s,me,foe,{at},way){
  const {battle}=s,from=foe.bearing(me),wide=me.mech.chassis.radius,limit=battle.arena.radius-wide-1,step=new Vector3()
  // All the way that it walks, up to the gun.
  const free=(a,b)=>[a,b].every(p=>hypot(p.x,p.z)<limit)&&!battle.solids.some(w=>cast(new Vector3(a.x,2.5,a.z),step.copy(b).sub(a),w,wide,1)<1)
  // Pieces of the wreck lie further out on some sides than on others.
  const wreck=foe.debris(),near=p=>wreck.filter(({box,into})=>box.distanceToPoint(step.copy(p).setY(1.5).applyMatrix4(into))<4).length
  let best=null
  for(const more of [0,3,6])for(let i=0;i<24;i++){
    const side=from+(i%2?1:-1)*Math.ceil(i/2)*.26,yaw=side+Math.PI,far=foe.mech.height*.5+way.reach+more
    const plate=new Vector3(foe.at.x+sin(side)*far,0,foe.at.z+cos(side)*far),back=(x,z,p)=>p.clone().sub(new Vector3(x,0,z).applyAxisAngle(UP,yaw))
    const stand=back(at.x,at.z,plate),start=back(0,way.run,stand),cost=(free(start,plate)?0:20)+near(plate)*3+near(stand)+i*.1+more*.3
    if(!best||cost<best.cost)best={cost,yaw,plate,stand,start}
  }
  return best
}
// It looks down at what it can't take, and up again.
const behold=clip({mode:'add',keys:[{t:0},
  {t:.6,ease:'soft',chest:[.13,0,0],neck:[.3,0,0]},{t:1.15,chest:[.13,0,0],neck:[.32,0,0]},
  {t:1.8,ease:'soft',chest:[-.07,0,0],neck:[-.16,0,0]},{t:9,ease:'hold',chest:[-.07,0,0],neck:[-.16,0,0]}
]})
// Down to the gun with the whole weight, and up with it. They lie on top of the poses of the arm, whose
// hips find the last bit of the way to the gun by themselves.
const stoop=deep=>clip({mode:'add',keys:[{t:0},
  {t:.5,ease:'soft',base:{move:[0,-deep,.15],turn:[.08,-.06,0]},chest:[.16,-.1,0],neck:[.16,0,0]},
  {t:9,ease:'hold',base:{move:[0,-deep,.15],turn:[.08,-.06,0]},chest:[.16,-.1,0],neck:[.16,0,0]}
]})
const heave=deep=>clip({mode:'add',keys:[
  {t:0,base:{move:[0,-deep,.15],turn:[.08,-.06,0]},chest:[.16,-.1,0],neck:[.16,0,0]},
  {t:.16,ease:'in',base:{move:[0,-deep-.3,.05],turn:[.13,-.08,0]},chest:[.24,-.14,0],neck:[.1,0,0]},
  {t:.62,ease:'out',base:{move:[0,.05,-.35],turn:[-.09,.12,0]},chest:[-.15,.16,0],neck:[-.12,-.1,0]},
  {t:1.05,ease:'soft',base:{move:[0,-.15,-.1],turn:[-.03,.08,0]},chest:[-.07,.12,0],neck:[-.14,-.1,0]},
  {t:9,ease:'hold',base:{move:[0,-.12,-.1],turn:[-.03,.08,0]},chest:[-.07,.12,0],neck:[-.14,-.1,0]}
]})

export function* trophy(s){
  const {actors,battle,spoils,match}=s,won=battle.fighters.findIndex(f=>f.alive),me=actors[won],foe=actors[1-won],gun=me&&spoils.of(me)
  if(!gun)return
  const {root,view}=gun,plan=measure(me,gun),{pitch}=plan,deep=max(0,plan.crouch-.7),walk=me.mech.chassis.walk
  // It is written for the right hand.
  const mirror=!!me.mech.hand.mirror,m=mirror?-1:1,seen=([x,...yz])=>[m*x,...yz]
  const place=site(s,me,foe,plan,{reach:plan.at.y/Math.tan(pitch),run:walk*1.15}),{yaw}=place
  const at=place.plate.setY(plan.at.y),turn=new Quaternion().setFromAxisAngle(UP,yaw).multiply(new Quaternion().setFromAxisAngle(SIDE,pitch))
  const dir=new Vector3(0,0,1).applyQuaternion(turn),up=UP.clone().applyQuaternion(turn),dock={at:at.toArray(),dir:dir.toArray(),up:up.toArray()}
  const hole=at.clone().addScaledVector(dir,at.y/sin(pitch)).setY(.1),more=new Quaternion()
  // The frame of the gun: +z is where the winner looks.
  const there={of:()=>({at:at.clone().setY(0),yaw,size:me.size})},high=at.y/me.size,takes=able(me)
  // Without the arm it stops a few steps earlier, or it would stand in the gun once it turns round.
  if(!takes)place.stand.lerp(place.start,min(1,2.6*me.size/(walk*1.15)))
  const named=()=>s.text.name({title:match.prize.name,line:won===match.player?'You take the rival\'s gun':me.fighter.name+' takes the gun',side:match.player<0?'':won===match.player?'you':'foe'})
  try{
    foe.strip()
    me.stop();me.aim(null)
    me.place({at:[place.start.x,place.start.z],yaw});me.drive.vel.set(sin(yaw)*walk,0,cos(yaw)*walk)
    me.walk([place.stand.x,place.stand.z],{near:.5})
    root.visible=true;view.cut()
    // From the side of the gun, so that the winner never steps between it and the lens.
    const gunside=(shots,rest)=>shots.map(([p,q,a,b])=>({...there,from:[p,q].map(seen),look:[a,b].map(seen),round:false,...rest}))
    s.cut(...gunside([
      [[-7.4,1.1,6.4],[-7,1.2,6],[.4,4.2,-3],[.5,5,-4]],
      [[-9.4,1.1,2.4],[-9,1.2,2.2],[1,4.2,-1.6],[1.2,5,-2]],
      [[-3.4,1,9.4],[-3.2,1.1,9],[1,4.4,-3],[1.2,5.2,-4]],
      [[7.4,1.1,6.4],[7,1.2,6],[-.4,4.2,-3],[-.5,5,-4]]
    ],{fov:[46,43],time:1.6,ease:'out',hand:.35,sees:[me]}))
    yield* s.during(FALL,k=>{
      root.position.copy(at).addScaledVector(dir,-SPEED*FALL*(1-k))
      root.quaternion.copy(turn).multiply(more.setFromAxisAngle(SIDE,-.5*(1-k))).multiply(more.setFromAxisAngle(new Vector3(0,0,1),1.4*(1-k)))
    })
    s.send('drop',foe);me.emit('land',{who:foe.id,at:[hole.x,0,hole.z]})
    me.burst('sparks',hole,{size:3.4,v:new Vector3(0,.8,0)});me.burst('dust',hole,{size:6})
    // It shivers in the rock while the winner comes and drops its own gun.
    let dropped=false
    yield* s.during(1.15,(k,t)=>{
      root.quaternion.copy(turn).multiply(more.setFromAxisAngle(SIDE,.05*exp(-6*t)*sin(42*t)))
      if(t>.08&&!dropped){dropped=true;me.disarm(seen([-2.2,1.6,-6]))}   // behind it, away from the lens
    })
    root.position.copy(at);root.quaternion.copy(turn)
    if(!takes){
      me.stop();me.play(behold,{fade:.15});s.send('stand',me)
      s.cut(...gunside([[-7.6,8.6],[-10.4,4.4],[-3.6,11],[7.6,8.6]].map(([x,z])=>[[x,.9,z],[x*.93,1.1,z*.95],[0,4.6,-2.4],[0,5.8,-3.2]]),{fov:[46,43],time:2.2,ease:'soft',hand:.35,sees:[me]}))
      yield .5;named();yield 1.9
      s.send('end',me)
      return
    }
    // The claws.
    me.stop();me.place({at:[place.stand.x,place.stand.z],yaw});me.play(stoop(deep),{fade:.12,mirror})
    s.send('grip',me)
    s.cut(...gunside([[-5.4,4.2],[-6.6,1.2],[-3,6.4],[-5.8,-2.2]].map(([x,z])=>[[x,high*.55,z],[x*.86,high*.7,z*.86],[.2,high*.95,-.6],[.1,high,-.4]]),{on:me,fov:[44,38],time:1,ease:'out',hand:.3}))
    yield me.grasp('reach',.58,dock)
    yield me.grasp('lock',.3,dock)
    spoils.give(me)
    s.send('lock',me)
    const free=me.grasp('wake',.95,dock)
    s.pace(.3);yield .09;s.pace(1)
    // Out of the floor and up, from below.
    s.send('raise',me);me.play(heave(deep),{fade:.05,mirror})
    me.aim(()=>me.ahead(60,64))
    me.burst('dust',hole,{size:7});me.burst('sparks',hole,{size:2.4,v:new Vector3(0,1,0)})
    s.cut(...gunside([[-7.6,8.6],[-10.4,4.4],[-3.6,11],[7.6,8.6]].map(([x,z])=>[[x,.9,z],[x*.93,1,z*.95],[0,5,0],[.2,9,0]]),{on:me,fov:[46,44],time:1.1,ease:'soft',hand:.4}))
    named()
    yield free
    yield .75
  }finally{
    if(takes)spoils.give(me)
    else{root.position.copy(at);root.quaternion.copy(turn);root.visible=true}
  }
  s.send('end',me)
}
