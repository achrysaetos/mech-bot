// The body behind its guns: how it squares up to a target, winds up, takes the kick, reloads, vents, changes
// guns and gets into and out of its stance. One layer of the animation. What each mech does is in
// src/mechs/<id>/handling.js. All times come from the rules: a pose shows a clock, it never runs one.
import {Vector3, Quaternion, MathUtils} from 'three'
import {Kickback} from './kickback.js'
import {TIMESTEP, turned, wrap} from './drive.js'
import {swaps} from './handover.js'
import {rowOf} from './carried.js'
import {Spring} from './spring.js'
import {clip} from './clip.js'
import {meet} from './reach.js'

const {clamp,damp,smoothstep}=MathUtils,{PI,atan2,hypot,sin,exp,abs,max}=Math
// The level at t on [t, level] keys.
export function curve(keys,t){
  if(t<=keys[0][0])return keys[0][1]
  for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){const [a,u]=keys[i-1],[b,v]=keys[i];return u+(v-u)*smoothstep(t,a,b)}
  return keys.at(-1)[1]
}
// What missiles and beams kick with, in kN·s. They push nobody, but a body that sends off a dozen of them shows it.
const nudge=spec=>spec.kind==='missile'?spec.damage*.09:spec.kind==='beam'?spec.damage*.12:0
const COUGH=1.5         // how much harder a rocket that stays in its tube pulls than one that leaves it kicks
const LIGHT=4           // tonnes of a gun that an arm carries without showing it
const FAR=1.3           // metres that the hips shift to bring the coupling to the rack
const spot=new Vector3(),dock=new Vector3()

// The stances of a mech are written for a left hand that is free. With a gun in it the left arm does what the right one does.
const flip=v=>Array.isArray(v)?[v[0],-v[1],-v[2]]:Object.fromEntries(Object.entries(v).map(([k,[x,y,z]])=>[k,k==='move'?[-x,y,z]:[x,-y,-z]]))
const even=c=>c&&clip({...c,keys:c.keys.map(key=>({...key,...Object.fromEntries(['shoulder','elbow'].filter(n=>key[n+'.R']||key[n+'.L']).map(n=>[n+'.L',flip(key[n+'.R']??[0,0,0])]))}))})

export const handling=drive=>{
  const {mech,stand}=drive
  // The rules are tested on plain blocks.
  if(!mech.joints.chest||!mech.joints.neck||!mech.joints['shoulder.R'])return {}
  const plan=mech.handling||{},twin=mech.hands.L&&{ready:even(plan.ready),vent:even(plan.vent),in:even(plan.brace?.in),out:even(plan.brace?.out)},tempo=drive.tempo||1,size=drive.size||1,change=swaps(plan.swap),own=plan.body?.(drive)
  const kick=drive.kickback=new Kickback(drive),guns=Object.values(mech.weapons).map(w=>[w.id,rowOf(mech,w.id),w.hand||'R']).filter(([,row])=>row)
  const spring=(hz,damp)=>new Spring({hz:hz/tempo,damp})
  const look={yaw:spring(2.6,.7),pitch:spring(2.6,.7)},coil=spring(1.4,.8)
  const thump=spring(2.1,.38),weight=spring(1.5,.42),all=[look.yaw,look.pitch,coil,thump,weight]
  const drop=far=>thump.kick(far*2*PI*thump.hz*1.7)     // the hips go down by `far` metres and swing back
  const now={goal:{at:new Vector3(),elbow:new Vector3(),fore:new Quaternion(),shift:new Vector3()}}
  // The gun in a hand, or null for an empty one. The rules say so in a fight.
  const inHand=side=>{
    const hand=mech.hands[side]
    if(!hand||!drive.arms)return hand?.home??null
    return Object.keys(hand.guns).find(id=>{const w=drive.arms[id];return w?.held??!w?.disabled})??null
  }
  const reset=()=>{
    kick.reset();own?.reset();for(const s of all)s.reset()
    Object.assign(now,{out:0,vent:0,grip:0,knee:0,rest:0,down:false,hit:false,fall:0,high:Infinity,square:1,takes:0,lean:[0,0,0],armed:inHand('L')?1:0,rammed:{},set:{},wound:{},wait:{},salvo:{},full:{},stuck:{},clip:null,part:0,shown:0})
  }
  reset()
  // How far the wait for the next shot is, 0 to 1, or null when there is none.
  // A wind-up that was broken off leaves its clock behind, but there is nothing to reload.
  // A salvo that was cut short waits for less, and its reload begins at the beginning all the same.
  const waited=id=>{
    const w=drive.arms?.[id]
    if(!w||w.disabled||w.phase!=='ready'||!(w.clock>0)||now.wound[id]){now.full[id]=0;return null}
    now.full[id]=max(now.full[id]||0,w.clock)
    return 1-w.clock/(w.spec.row?now.full[id]:w.spec.cooldown)
  }
  // The hand that changes guns.
  const {side='R'}=mech.hand??{}
  // Tonnes in a hand. An arm that is made for something else, such as a shield, needs no counterweight.
  const load=hand=>{const id=inHand(hand);return !mech.hands[hand]||!drive.arms?LIGHT:id&&!(drive.swap?.phase==='drop'&&hand===side)?mech.weapons[id].mass??LIGHT:0}
  // What a row says about a move. `full` is for a mech that has a gun in its other hand as well.
  const pick=(row,hand,name)=>inHand(hand==='R'?'L':'R')&&row.full?.[name]||row[name]
  // What it kneels on: the first of these parts that is still there.
  const knees=[plan.knee||[]].flat().map(part=>({part,zone:Object.values(mech.zones).find(z=>z.sheds&&z.parts.includes(part))?.name}))
  const knee=()=>(knees.find(k=>!stand.gone.has(k.zone))||knees.at(-1))?.part
  const play=(clip,rig,t,w=1,how)=>{if(clip&&w>.002)clip.pose(rig,t,{w,size,add:true,...how})}
  // A clip of the mech's own table, for a left hand that is free or not.
  const stance=(name,rig,t,w)=>{const k=twin?now.armed:0;play(plan[name]??plan.brace?.[name],rig,t,w*(1-k));if(k)play(twin[name],rig,t,w*k)}

  return {
    reset,
    // What the body does for itself, like the slide, has the feet where the mech stood.
    settle(){own?.reset()},
    // The knee meets the floor.
    solved(){
      if(!knees.length||now.hit||stand.phase==='up'||stand.phase==='out')return
      const high=drive.rig.above(knee()),fall=(now.high-high)/TIMESTEP
      if(high<.01){
        // The floor has cut the last tick short, so the ones before it tell how hard it was.
        const speed=max(now.fall,fall<100?fall:0)
        now.hit=true;thump.kick((plan.thump??.16)*clamp(speed/8,0,1.4)*2*PI*thump.hz*1.7);drive.mark('knee',{speed})
      }
      now.fall=max(now.fall*.92,fall<100?fall:0);now.high=high
    },
    hear(e){
      if(e.type==='fire'){
        now.wound[e.weapon]=false
        const spec=mech.weapons[e.weapon],impulse=max(spec.impulse||0,nudge(spec))
        const at=turned(spot.fromArray(e.at).sub(drive.pos),-drive.yaw).toArray(),dir=turned(spot.fromArray(e.dir),-drive.yaw).toArray()
        // A beam that burns on would leave its own barrel at an angle if the pushes added up.
        kick.shot(e.weapon,impulse/stand.standing,at,dir,{mount:e.mount,climb:spec.kind==='beam'&&spec.burst>4?.12:1})
      }
      // A rocket that lights up and stays in its tube pulls the launcher forward.
      if(e.type==='misfire')kick.shot(e.weapon,COUGH*nudge(mech.weapons[e.weapon])/stand.standing,turned(spot.fromArray(e.at).sub(drive.pos),-drive.yaw).toArray(),turned(spot.fromArray(e.dir).negate(),-drive.yaw).toArray(),{mount:e.mount})
      // Spades that hit rock.
      if(e.type==='brace'&&e.phase==='set'&&stand.spec.speed===0&&!plan.knee)drop(plan.thump??.16)
      // The arm is suddenly light, and heavy again when the claws let the rack go.
      if(e.type==='swap'&&e.stage==='reach')drop(-.12)
      if(e.type==='swap'&&e.stage==='wake')drop(.05+.02*load(side))
    },
    step(dt,input){
      own?.step(dt,input)
      // Bad knees and a bad gyro make it stumble sooner. How far its springs swing out is up to the stance alone.
      kick.step(dt,stand.limit/(stand.standing*stand.sound))
      const {swap}=drive,fighting=drive.arms
      // Where it looks: the gun it reaches for, else the target. The head gets there first, the chest comes
      // after it, and the hips give what the chest needs.
      const goal=swap&&swap.phase!=='wake'&&swap.dock?dock.fromArray(swap.dock.at):drive.sight
      let yaw=0,pitch=0
      if(goal){
        turned(spot.copy(goal).sub(drive.pos),-drive.yaw).sub(drive.joints.neck.p)
        yaw=clamp(wrap(atan2(spot.x,spot.z)),-1.5,1.5);pitch=clamp(atan2(-spot.y,hypot(spot.x,spot.z)),-.5,.4)
      }
      look.yaw.step(yaw,dt);look.pitch.step(pitch,dt);coil.step(drive.offsets.chest?.yaw||0,dt)
      thump.step(0,dt);weight.step((load('R')-load('L'))/5,dt)
      // The knee takes the weight when it hits the floor, and gives it up as the body starts to rise.
      // One that has not found the floor by the end, because the body is turned far to the side, drops there.
      now.down=stand.phase==='set'||stand.phase==='in'&&now.hit
      if(stand.phase==='up'||stand.phase==='out')Object.assign(now,{hit:false,fall:0,high:Infinity})
      now.rest=clamp(now.rest+dt/(now.down?.12:-.2),0,1);now.knee=smoothstep(now.rest,0,1)
      now.out=damp(now.out,stand.phase==='out'?1:0,14,dt)
      now.vent=damp(now.vent,drive.vent??0,5,dt)
      now.armed=damp(now.armed,inHand('L')?1:0,5,dt)
      now.square=clamp(now.square+dt/(swap&&swap.phase!=='wake'?-.22:swap?.8:.3),0,1)
      now.takes=damp(now.takes,swap?1:0,swap?12:4,dt)
      // The coupling has to meet the gun: the arm takes hold of the dock, and the whole body leans the last
      // metre towards it.
      const stage=swap?.dock&&mech.hand?swap.phase:null,part=swap?.time?1-swap.left/swap.time:1
      // What is cut off half way through fades out from where it was.
      now.grip=stage==='reach'?smoothstep(part,.05,.8):stage==='lock'?1:stage==='wake'?1-smoothstep(part,0,.3):damp(now.grip,0,9,dt)
      if(swap)Object.assign(now,{clip:change[swap.phase],part,shown:1})
      else now.shown=damp(now.shown,0,12,dt)
      const taking=stage==='reach'||stage==='lock'
      if(taking)meet(drive,swap.dock,now.goal)
      ;['x','y','z'].forEach((k,i)=>{now.lean[i]=taking?clamp(now.lean[i]+now.goal.shift[k]*(1-exp(-30*now.grip*dt)),-FAR,k==='y'?.3:FAR):damp(now.lean[i],0,6,dt)})
      if(!fighting)return
      for(const [id,row,hand] of guns){
        if(drive.arms[id]?.phase==='windup')now.wound[id]=true
        const t=waited(id),{cues}=drive,wait=now.wait[id]??={t:1,share:0}
        if(t!==null)Object.assign(wait,{t,share:1})
        else wait.share=damp(wait.share,0,12,dt)
        // 0 when the shot has left, 1 when the next one can go.
        cues['reload.'+id]=t??1
        // It goes into the firing pose by the clock of the windup. Out of it the pose only fades: played backwards
        // the clip would go through every move that led up to the shot. A beam is held until it ends.
        if(row.wind){
          const {phase}=drive.arms[id]||{},set=now.set[id]??={at:0,share:0}
          if(phase==='windup')Object.assign(set,{at:cues['raise.'+id],share:1})
          else if(phase!=='firing'||!row.burn)set.share=max(0,set.share-dt/(row.burn?.7:.45))
        }
        if(row.open)cues['open.'+id]=t===null?0:curve(row.open,t)
        if(row.load)cues['load.'+id]=t===null?0:curve(row.load,t)
        if(row.salvo){
          const w=drive.arms[id],run=now.salvo[id]??={t:1,share:0}
          // The reload goes on from its last pose. Only a jam breaks it off.
          if(w?.phase==='firing')Object.assign(run,{t:burst(w),share:1});else run.share=w?.jam?damp(run.share,0,12,dt):0
        }
        // While it works a jammed gun free, whatever else it does with it waits. A swap cuts it off half way.
        // The clip starts at the pose of the aim, so what the arms were in the middle of goes over into it.
        const {jam}=drive.arms[id]??{},stuck=now.stuck[id]??={t:1,share:0,over:0,clip:null}
        stuck.over=damp(stuck.over,jam?1:0,12,dt)
        if(jam)Object.assign(stuck,{clip:stuck.on?stuck.clip:pick(row,hand,'jam'),t:cues['jam.'+id],share:1})
        else stuck.share=damp(stuck.share,0,12,dt)
        stuck.on=!!jam
        if(jam)for(const [level,keys] of Object.entries(row.cycle??{}))cues[level+'.'+id]=max(cues[level+'.'+id]??0,curve(keys,stuck.t))
        // The rammer drives a shell home: the body feels it like a small shot the other way.
        if(row.ram){
          const struck=t!==null&&t>=row.ram.at
          if(struck&&!now.rammed[id]){kick.shot(id,row.ram.kick,row.ram.from,[0,0,-1]);drop(row.ram.thump||0)}
          now.rammed[id]=struck
        }
      }
    },
    pose(rig,s){
      const {swap}=drive,free=1-now.vent,chest=drive.offsets.chest?.yaw||0
      const ground=(1-.6*s.boost)*(1-.7*s.fly),aim=s.aiming*ground*smoothstep(now.square,0,1)*(1-(1-(plan.brace?.ready??.35))*(own?own.share:stand.eased))
      own?.pose(rig,s)
      for(const n of plan.brace?.firm||[])rig.take(n,stand.eased)
      stance('ready',rig,1,aim*free)
      rig.turn('base',0,coil.at*.2,0)
      rig.turn('neck',look.pitch.at*.8,clamp(look.yaw.at-chest-coil.at*.2,-1,1)*.85,0)
      const full={L:inHand('L'),R:inHand('R')}
      for(const [id,row,side] of guns){
        const burn=s['burn.'+id]||0,wait=now.wait[id]
        if(row.wind&&now.set[id])play(row.wind,rig,now.set[id].at,smoothstep(now.set[id].share,0,1))
        if(burn>.002){
          play(row.burn,rig,1,burn)
          // Too quick for the eye to follow, and never the same twice.
          const b=burn*(row.shake||0),at=drive.time
          rig.kick('elbow.'+side,b*sin(at*83),b*.8*sin(at*71+1),0);rig.kick('chest',b*.5*sin(at*47),0,b*.6*sin(at*59+2));rig.move('base',b*1.6*sin(at*53),b*sin(at*67),0)
        }
        if(row.salvo&&now.salvo[id])play(row.salvo,rig,now.salvo[id].t,now.salvo[id].share)
        const {share:stuck=0,over=0}=now.stuck[id]??{},firm=k=>1+(k-1)*stand.eased
        if(wait?.share>.002)play(row.reload,rig,wait.t,wait.share*(1-over)*firm(row.dug??1),{full})
        play(now.stuck[id]?.clip,rig,now.stuck[id]?.t,stuck*firm(.5),{full})
      }
      const {brace}=plan
      if(brace&&stand.phase!=='up')rig.blend(()=>{
        stance('in',rig,stand.level+stand.bite,1-now.out)
        stance(brace.out?'out':'in',rig,brace.out?1-stand.level+(stand.spec.bite?1-stand.bite:0):stand.level+stand.bite,now.out)
      })
      // A hand that changes guns has no time to lean on a knee.
      if(now.takes>.002)rig.drop(side,now.takes)
      // Dug in, or on its way out of the floor, the body has less left to give.
      play(now.clip,rig,now.part,now.shown*(1-.6*stand.eased),{mirror:side==='L'})
      rig.move('base',...now.lean)
      if(now.grip>0)rig.hand(side,now.goal,now.grip)
      // A heavy gun drags its shoulder down, and the body leans against it.
      const heavy=weight.at*(1-stand.eased*.5)
      rig.turn('chest',0,0,heavy*.05);rig.move('base',heavy*.09,-abs(heavy)*.05,0)
      if(now.vent>.002){const heave=sin(drive.time*PI*1.15/tempo);stance('vent',rig,1,now.vent);rig.turn('chest',-.03*heave*now.vent,0,0);rig.move('base',0,-.05*heave*now.vent,0)}
      // A body on its knee cannot sink any further: the blow folds the chest over instead.
      rig.move('base',0,-thump.at*size*(1-now.knee),0)
      if(knees.length&&stand.phase!=='up'){
        rig.kneel(knee(),now.knee)
        rig.turn('chest',thump.at*.55*now.knee,0,0);rig.turn('waist',thump.at*.3*now.knee,0,0);rig.turn('neck',-thump.at*.35*now.knee,0,0)
        // The gun stays where it points, or a long barrel would dive into the floor.
        rig.turn('shoulder.R',-thump.at*.85*now.knee)
      }
      kick.pose(rig)
    }
  }
}
// How far a burst is: 0 at the first shot, 1 at the last.
const burst=({left,clock,spec})=>clamp(1-(left-1+clock/spec.gap)/(spec.burst-1),0,1)
