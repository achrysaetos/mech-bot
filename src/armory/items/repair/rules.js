// The repair kit. Stand still for four seconds and the arm welds the worst part of the mech until it works again. One
// bottle is one repair. Moving, falling or being thrown about ends it, and the bottle is kept for the next try.
import {Vector3, MathUtils} from 'three'
import {cast, nearest} from '../../../combat/shapes.js'
import {seat, onJoint, spent} from '../../../combat/support.js'
import {ARM, TIP} from './model.js'

const ID='repair',{clamp}=MathUtils,{hypot,atan2,acos,max,min,abs}=Math,vector=(...v)=>new Vector3(...v)
export const TIME=4                       // seconds
export const REACH=.5,TOUCH=.95,LIFT=3.75 // when the arm swings out, when the torch lights, and when it goes out
const FAILING=2,STILL=1.6                 // the stage from which machinery counts as broken, and m/s that still count as standing
const NEAR=1.2,DETOUR=3                    // metres: no closer than this to its own foot, and what a way through armour counts extra
const LEG=.4,CORE=.3                      // health that a leg gets back, and any other part at least, as shares of a whole one
// How much a mech misses each piece of machinery once that is gone.
const MISSED={reactor:.6,thruster:.6,knee:.55,cooling:.5,barrel:.5,feed:.5,hip:.45,gyro:.35,shoulder:.35,motor:.35,elbow:.3,optics:.3,ankle:.25}
const SPRING=15,CALM=9                    // 1/s, while it works and while it folds away

const {upper:A,fore:B,hand:H,out:OUT,foot:[X,Y,Z],rest}=ARM
const AWAY=[.3,-1.75,0,0,0,0]             // the arm half up, clear of the hip, before it turns: raise, lift, ram, tray, open
const PARTS=['raise','lift','ram','tray','open','spun']

// The worst thing on a mech that one weld can put right: {zone,work,weapon}, or null.
export function mendable(f){
  let best=null,most=.12
  const offer=(value,row)=>{if(value>most){most=value;best=row}}
  for(const z of Object.values(f.zones))if(/^leg/.test(z.name)&&z.lost)offer(2,{zone:z.name,work:f.works['knee.'+z.name.slice(3)]?.id??null,weapon:null})
  for(const w of Object.values(f.works)){
    if(f.zones[w.zone].lost||f.stowed.has(w.zone)||w.zone===ID)continue
    const weapon=w.spec.weapons?.find(id=>f.weapons[id].jam)??null
    if(w.stage>=FAILING)offer(MISSED[w.spec.kind]*(w.spec.load??1)*(f.strain.k[w.id]??0)+(weapon?.3:0),{zone:w.zone,work:w.id,weapon})
    else if(weapon&&w.spec.kind==='feed')offer(.3,{zone:w.zone,work:w.id,weapon})
  }
  return best
}

export const rules=battle=>{
  battle.mendable=mendable
  const steady=f=>{const i=f.input,{drive}=f;return f.alive&&!f.stun&&!drive.fallen&&!drive.staggered&&!f.recoil?.left&&drive.altitude<=0&&!i.jump&&!i.boost&&hypot(i.forward,i.side)<.15&&hypot(drive.vel.x,drive.vel.z)<STILL}
  const tell=(f,s,stage)=>battle.emit(ID,{who:f.id,stage,zone:s.job.zone,work:s.job.work,seconds:Math.round(s.time*100)/100})
  function end(f,s,stage){
    tell(f,s,stage);s.on=false;s.job=null;s.fold=.35
  }
  function weld(f,s){
    const {zone,work,weapon}=s.job,z=f.zones[zone]
    if(z.lost)f.mend(zone,LEG)
    else if(!z.vital)z.hp=max(z.hp,z.max*CORE)
    f.restore(zone,{plate:z.plate&&{...z.plate},works:{}})
    for(const w of f.inside(zone))for(const id of w.spec.weapons??[]){const {jam}=f.weapons[id];if(jam)jam.left=min(jam.left,1/120)}
    if(weapon&&f.weapons[weapon].jam)f.weapons[weapon].jam.left=1/120
    f.touch();s.rounds--
    end(f,s,'done');spent(battle,f,s)
  }
  // Where the torch is set down: the place on its own armour, within reach, that is closest to the broken part. A way there
  // that leads through another part counts as a detour. It is kept on its joint, because the mech breathes and turns.
  function spot(f,{zone,work}){
    const own=seat(f,ID),w=f.works[work],root=own.at([X,Y+.4,Z]),far=root.distanceTo(own.at([X,Y+.4+(A+B+H+OUT)*.96,Z]))
    const middle=v=>v.shape==='box'?v.at:v.a.clone().lerp(v.b,.5),goal=w?f.drive.locate(w.spec.joint,w.spec.at):middle(f.volumes.find(v=>v.zone===zone))
    const shell=f.volumes.filter(v=>v.zone!==ID&&nearest(root,[v]).near>.05),best={cost:Infinity}
    for(const v of shell)for(const to of [goal,middle(v),goal.clone().lerp(middle(v),.5)]){
      const step=to.clone().sub(root).setLength(far),t=cast(root,step,v,.06,1)
      if(t>=1||t*far<NEAR)continue
      const at=root.clone().addScaledVector(step,t),through=shell.some(o=>o!==v&&cast(root,step,o,0,t)<t-.03)
      const cost=at.distanceTo(goal)+(through?DETOUR:0)+(v.zone===zone?0:.4)
      if(cost<best.cost)Object.assign(best,{cost,joint:v.joint,at})
    }
    return best.at?{joint:best.joint,at:onJoint(f,best.joint,best.at).toArray()}:{joint:f.mech.parts[ID].joint,at:onJoint(f,f.mech.parts[ID].joint,own.at([X,Y+2.4,Z+1.2])).toArray()}
  }
  // The angles that bring the tip to a point: turn the table there, then two booms in a plane, elbow up.
  function reach([x,y,z],grip){
    const r=hypot(x-X,z-Z),h=y-Y,far=max(.6,hypot(r,h)),out=clamp(far*1.08-A-B-H,0,OUT),b=B+H+out,d=clamp(far,abs(A-b)+.02,A+b-.02)
    const up=atan2(r,h),one=up-acos(clamp((A*A+d*d-b*b)/(2*A*d),-1,1)),two=up+acos(clamp((b*b+d*d-A*A)/(2*b*d),-1,1))
    return [one-rest.upper,two-one-(rest.fore-rest.upper),out,rest.fore-rest.hand,grip,atan2(x-X,z-Z)]
  }
  function move(f,s,dt){
    const {cues}=f.drive,arm=s.arm??=PARTS.map(()=>({x:0,v:0}))
    s.fold=max(0,(s.fold??0)-dt)
    let goal=null
    if(s.on){
      const to=reach(seat(f,ID).from(f.drive.locate(s.job.spot.joint,s.job.spot.at)).toArray(),s.time<TOUCH-.12?.5:.12)
      // Up and clear of the hip first, then round, then down on the spot.
      goal=s.time<REACH?[...AWAY.slice(0,4),.5,to[5]]:to
    }else if(s.fold)goal=[...AWAY.slice(0,4),0,0]
    const w=s.on?SPRING:CALM
    if(!goal&&arm.every(a=>!a.x&&!a.v))return
    arm.forEach((a,i)=>{
      const to=goal?.[i]??0
      a.v+=((to-a.x)*w*w-a.v*2*w)*dt;a.x+=a.v*dt
      if(!goal&&abs(a.x)<1e-3&&abs(a.v)<1e-2)a.x=a.v=0
      cues[PARTS[i]+'.'+ID]=a.x
    })
  }
  return {
    before(dt){
      for(const f of battle.fighters){
        const s=f.system(ID)
        if(!s)continue
        const {cues}=f.drive
        cues['burn.'+ID]=0
        if(s.on&&(!steady(f)||s.lost||f.zones[s.job.zone].lost&&f.mech.zones[s.job.zone].sheds))end(f,s,'cut')
        else if(s.on&&s.pressed)end(f,s,'cut')
        else if(s.on){
          if((s.time+=dt)>=TIME-1e-6)weld(f,s)
          // The arc breaks off for a moment now and then, as the torch is set down again.
          else if(s.time>TOUCH&&s.time<LIFT)cues['burn.'+ID]=(s.time*1.35)%1<.86?1:0
        }else if(s.pressed&&s.left&&!s.lost){
          const job=steady(f)&&mendable(f)
          if(job){s.job={...job,spot:spot(f,job)};s.on=true;s.time=0;tell(f,s,'start')}
          else battle.emit('refuse',{who:f.id,system:ID,why:steady(f)?'whole':'moving'})
        }
        if(f.alive&&!s.lost)move(f,s,dt)
      }
    }
  }
}
// Where the tip of the torch is, in the world.
export const tip=f=>seat(f,ID+':hand').at(TIP)
