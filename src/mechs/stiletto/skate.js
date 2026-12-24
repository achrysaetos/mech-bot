// How Stiletto's body slides: a speed skater going out, a hockey player coming to a stop. The rules move
// it (slide.js), this shows it. The hips stay low over one folded leg while the other reaches far out
// behind the way it goes. When the jets let go, it throws both blades across its path and leans back.
import {Vector3, Quaternion, MathUtils} from 'three'
import {Spring} from '../../mech/spring.js'
import {quat, turned, wrap} from '../../mech/drive.js'
import {bearing} from '../../mech/servo.js'
import {sole} from '../../mech/hull.js'

const {clamp,lerp:mix}=MathUtils,{PI,abs,sign,sin,cos,atan2,hypot,max}=Math
const LOW=-1.9,DEEP=-2      // metres that the hips go down in the slide and in the stop
const LEAN=.5,BACK=.5           // radians into the way it goes, and away from it while it stops
const CALM=.55                  // share of both that it takes back while its guns point at something, as in carriage.js
const REACH=3.7                 // metres that the trailing foot stays behind
const STROKE=1.15               // seconds on one leg when it goes straight on
const SKIM=.14                  // metres between the sole and the floor
const SETTLE=.16                // seconds in which the feet lie down flat after the stop
const ACROSS=1.15               // the furthest that the hips turn to put the blades across its path
const spot=new Vector3(),step=new Vector3(),tip=new Quaternion(),thrown=new Quaternion()

export const skate=drive=>{
  const spring=(hz,damp)=>new Spring({hz,damp})
  // The shoulders go first, then the hips, then the legs.
  const head=spring(3.3,.58),body=spring(2.2,.5),legs=spring(1.8,.7),stop=spring(1.5,.6),trail=spring(1.6,.72),grip=spring(2.6,.95),x=spring(2.1,.75),z=spring(2.1,.75),across=spring(3,.8),tilt=spring(2.4,.7),lead=spring(3,.8)
  const all=[head,body,legs,stop,trail,grip,x,z,across,tilt,lead]
  let going,braking,side,first,stroke,turn,hold
  const feet={L:{at:[0,0,0],turn:[0,0,0]},R:{at:[0,0,0],turn:[0,0,0]}},rest={L:new Vector3(),R:new Vector3()}
  const reset=()=>{for(const s of all)s.reset();going=braking=false;side=first=1;stroke=turn=hold=0}
  reset()

  // How high an ankle has to be for its foot, turned like this, to touch the floor.
  const soles={L:sole(drive.mech,'foot.L'),R:sole(drive.mech,'foot.R')}
  const high=(side,turn)=>{
    const {points}=soles[side]
    quat(...turn,tip)
    let low=Infinity
    for(let i=0;i<points.length;i+=3)low=Math.min(low,spot.fromArray(points,i).applyQuaternion(tip).y)
    return -low
  }
  // The way it goes. When it turns back, this passes through nothing instead of flipping over.
  const way=()=>{const long=max(1,hypot(x.at,z.at));return [x.at/long,z.at/long]}
  // Where each foot belongs, in the frame of the mech: the ankle, its height over the floor, and its turn.
  function place(st){
    const [dx,dz]=way(),q=trail.at,out=legs.at
    // While it stops: along the blades, and the leg that goes first.
    const turn=across.at,fx=sin(turn),fz=cos(turn)
    for(const [k,s] of [['L',1],['R',-1]]){
      const u=clamp((1-s*q)/2,0,1),far=u*u*(3-2*u),pitch=.62*dz*far,tilt=-dx*.42*far
      const {at,turn:t}=feet[k],ahead=1.05+1.4*s*lead.at
      const slide=[mix(s*.5+dx*1.05,s*.85-dx*REACH,far),0,mix(-.15+dz*1.15,-.3-dz*REACH,far)]
      const brake=[dx*ahead+fx*lead.at*s*.45,0,dz*ahead+fz*lead.at*s*.45]
      for(let i=0;i<3;i++)at[i]=mix(slide[i]*out,brake[i],st)
      t[0]=pitch*(1-st);t[1]=mix(-s*.3*far*abs(dz),turn,st);t[2]=mix(tilt,-.2*(.7*lead.at+.3*s),st)
      at[1]=high(k,t)+mix(SKIM+1.4*far*(1-far),.02,st)
    }
  }
  return {
    reset,
    // How much of the pose of the whole body is the slide's.
    get share(){return clamp(max(legs.at,stop.at),0,1)},
    step(dt,input){
      const {vel,stand,boost,altitude,limp,walker}=drive,pace=vel.length(),on=stand.level>0&&stand.phase!=='out'&&!limp.fallen&&(!!input.boost||altitude>0)
      // The way it goes, in its own frame. Before it moves, the way it is asked to go.
      if(pace>4)turned(spot.copy(vel),-drive.yaw);else spot.set(input.side||0,0,input.forward||0)
      if(on||pace>4){const long=spot.length();if(long>.1){x.step(spot.x/long,dt);z.step(spot.z/long,dt)}}
      if(on&&!going){
        const long=spot.length()||1
        // Not while it still leans back from the last stop: the lean would flip over with the way.
        if(legs.at<.1&&stop.at<.1&&abs(body.at)<.1){x.reset(spot.x/long);z.reset(spot.z/long)}
        side=abs(x.at)>.35?sign(x.at):-side;stroke=0
        // It ducks before the jets catch.
        body.kick(6);head.kick(6)
      }
      if(on){
        // The way the pilot asks for comes before the way it still goes.
        if(input.side||abs(x.at)>.5)side=sign(input.side||x.at)
        else if((stroke+=dt)>STROKE){side=-side;stroke=0}
      }
      if(going&&!on&&pace>5&&altitude<=0&&!limp.fallen){
        braking=true
        const path=atan2(x.at,z.at),near=abs(path)<.25||abs(path)>PI-.25
        turn=clamp(near?-side*PI/2:wrap(path-sign(path)*PI/2),-ACROSS,ACROSS)
      }
      // Asked to go on that way, it walks as soon as the jets are out and it is down to a walk.
      const calm=drive.boost<.1&&drive.want.dot(vel)>0?1.2*drive.mech.chassis.walk:2.2
      // It keeps to the stop until the jets have caught, or the feet would settle and be torn off again.
      if(on||pace<calm&&!input.boost||altitude>0||limp.fallen)braking=false
      going=on
      head.step(+on,dt);body.step(+on,dt);legs.step(+on,dt);trail.step(side,dt);tilt.step(drive.steering,dt)
      // It rises out of the stop more slowly than it falls into it.
      stop.hz=braking?1.5:.8
      stop.step(braking?Math.min(1,.45+pace/16):0,dt)
      // The leg that goes first in the stop. The feet pass each other when it changes, they do not swap places.
      if(braking){const [dx,dz]=way();first=sign(dx*cos(turn)-dz*sin(turn))||1}
      if(abs(stop.at)<.02){across.reset(turn);lead.reset(first)}else{across.step(turn,dt);lead.step(first,dt)}
      // The feet stay where they came to rest. Once they lie flat there, or leave sooner, the walk goes on from that spot.
      // A new burst does not wait that long for them.
      const held=hold
      hold=braking?1:on||altitude>0||pace>max(3,calm)?0:max(0,hold-dt/SETTLE*(input.boost?4:1))
      if(braking||!hold&&grip.at>.002)place(clamp(stop.at,0,1))
      if(held&&!hold&&(held<1||!on&&altitude<=0))grip.reset();else grip.step(+(on||hold>0),dt)
      const glided=walker.gliding
      if(hold)for(const k of ['L','R']){
        const spot=rest[k]
        if(braking){turned(spot.fromArray(feet[k].at).setY(0),drive.yaw).add(drive.pos).setY(0);spot.yaw=drive.yaw+feet[k].turn[1]}
        // Until the slide has hold of the feet, they come over from where the walk has them.
        const leg=walker.leg(k),{sole,footYaw,roll}=leg,u=1-Math.exp(-dt*60*(grip.at*(1-drive.fly))**3)
        step.copy(sole);if(glided)step.add(turned(walker.reach(leg),drive.yaw));step.lerp(spot,u);walker.plant(k,{at:step.toArray(),yaw:footYaw+wrap(spot.yaw-footYaw)*u})
        // One that was in the air comes down on the way there.
        if(glided){leg.sole.y=leg.was.y=step.y;leg.roll=roll*(1-u)}
      }
      // The knees follow the feet.
      else if(walker.gliding)for(const k of ['L','R']){const leg=walker.leg(k);leg.footYaw+=wrap(drive.yaw+feet[k].turn[1]-leg.footYaw)*clamp(grip.at,0,1)}
    },
    pose(rig,s){
      const ground=1-s.fly,st=stop.at*ground,b=body.at*ground,h=head.at*ground,sway=1-CALM*drive.aiming,w=clamp(max(legs.at,stop.at),0,1)*ground
      if(w<.002&&!hold&&grip.at<.002&&abs(b)+abs(h)+abs(stop.at)<.002)return
      const [dx,dz]=way(),q=trail.at,straight=abs(dz),turn=across.at
      rig.take('base',w)
      // Down over the folded leg, ahead of it at the start and behind its blades in the stop.
      rig.move('base',sway*dx*(.5*b-.75*st)+.3*q*straight*b,LOW*b*(1-clamp(st,0,1))+DEEP*st,sway*dz*(.5*b-.75*st))
      const lean=sway*(LEAN*b*(1-clamp(st,0,1))-BACK*st),steer=.2*tilt.at*b
      thrown.identity()
      // It sinks into every stroke, and the jets shake it.
      const stride=-.25*straight*sin(PI*clamp(stroke/STROKE,0,1)),jet=b*(1-clamp(st,0,1))
      rig.move('base',.12*jet*rig.noise(20,.8),jet*(stride+.1*rig.noise(21,.9)+.012*rig.noise(22,9)),0)
      const bend=(joint,...by)=>{rig.turn(joint,...by);joint==='base'?thrown.premultiply(quat(...by,tip)):thrown.multiply(quat(...by,tip))}
      bend('base',0,turn*st,0);bend('base',dz*lean+.004*jet*rig.noise(22,9),0,-dx*lean-steer-.1*q*straight*b+.04*jet*rig.noise(23,.7))
      // The shoulders throw themselves that way before the hips do.
      const throwing=sway*(h-b)*.7
      bend('waist',sway*.3*st*dz,-.5*turn*st,.06*q*straight*b)
      bend('chest',.2*straight*h+throwing*dz+sway*.22*st*dz,-.4*turn*st,dx*(.14*h-throwing)-sway*dx*.2*st+.06*steer)
      rig.turn('neck',-.8*(dz*lean+.2*straight*h+throwing*dz),0,.75*(dx*lean-.14*dx*h+steer))
      // The guns stay on the target while the body whips round under them, faster than their motors run.
      if(drive.sight){
        const to=turned(spot.copy(drive.sight).sub(drive.pos).setY(drive.sight.y-drive.pos.y-drive.joints.chest.p.y),-drive.yaw).normalize(),[y,p]=bearing(to),[ny,np]=bearing(to.applyQuaternion(thrown.invert()))
        // The arms make up for the lean of the walk by themselves. That lean has gone, or they would point at the sky.
        for(const k of ['L','R']){rig.take('shoulder.'+k,w*drive.aiming);rig.turn('shoulder.'+k,(np-p)*drive.aiming,wrap(ny-y)*drive.aiming,0)}
      }
      const fade=clamp(grip.at,0,1)*ground
      if(fade>.002)for(const k of ['L','R']){
        const {at,turn:t}=feet[k],spot=rest[k]
        if(braking||!hold){rig.foot(k,{at,turn:t},fade);continue}
        const flat=[t[0]*hold,0,t[2]*hold]
        rig.foot(k,{at:[spot.x,high(k,flat)+.02*hold,spot.z],turn:[flat[0],spot.yaw,flat[2]],space:'world'},fade)
      }
      rig.floor()
    }
  }
}
