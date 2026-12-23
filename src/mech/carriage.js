// How a mech carries itself: walking, turning, on thrusters, in the air, landing and standing. The feet
// come first, in legs.js. This layer moves the body over them, from where the feet really are, so that
// the same few rules hold for a stride ahead, a side step, a turn on the spot and a stop.
import {Vector3, MathUtils} from 'three'
import {Spring} from './spring.js'
import {turned} from './drive.js'

const {clamp,damp}=MathUtils,{sqrt,abs,sin,PI}=Math
// The character of a mech. A blueprint gives its own in `manner`; anything left out is Kestrel's.
export const MANNER={
  crouch:.2,     // metres it walks lower than it stands
  bounce:.62,    // how much of the arc over the standing leg it keeps. 1 walks on stilts, 0 glides
  over:.34,      // how far the hips go over the standing foot, as a share of the way
  lurch:.13,     // how much the body waits behind the standing foot, then catches up
  list:.055,     // radians that the hip of the swinging leg drops
  tilt:.045,     // radians that the chest leans over the standing leg
  twist:.034,    // hips turned to the leading foot, radians for each metre
  counter:.036,   // chest turned the other way
  swing:.04,     // arms against the legs, radians for each metre
  lean:.07,      // chest forward in a walk
  dash:.27,      // whole body forward on thrusters
  brace:.2,      // whole body back when it brakes
  stomp:.55,     // how hard a footfall goes through the body
  spring:1,      // stiffness of the body. Under 1 it sways longer
  damp:1,
  breathe:1,     // how much it moves while it stands
  shudder:1,     // how long the frame rings after a footfall
  arms:{L:{},R:{}} // how it carries its arms: {shoulder:[x,y,z],elbow:[x,y,z]}, and the same while it runs in `dash`
}
const spot=new Vector3()
// Down and up again before a jump, in shares of the wind-up. The body leaves the crouch at the speed of the jump.
const PUSH=.62
function crouch({prelaunch,mech:{chassis:{jump}}},depth){
  const u=1-prelaunch/jump.windup,rise=(1-PUSH)*jump.windup
  if(u<PUSH){const v=u/PUSH;return -depth*v*v*(3-2*v)}
  const t=(u-PUSH)*jump.windup
  return -depth+.5*jump.speed*t*t/rise
}

export function carriage(drive){
  // Only for the skeleton that biped() makes.
  if(!['base','waist','chest','neck'].every(n=>drive.rig.has(n)))return {}
  const {mech,tempo,size}=drive,man={...MANNER,...mech.manner,arms:{...MANNER.arms,...mech.manner?.arms}},{walker}=drive
  const spring=(hz,damp)=>new Spring({hz:hz*man.spring/tempo,damp:Math.min(1,damp*man.damp)})
  const body={
    x:spring(.95,.5),z:spring(1.3,.55),heave:spring(1.55,.36),
    list:spring(1.2,.5),yaw:spring(1.5,.7),
    pitch:spring(.85,.42),roll:spring(.8,.42),
    tilt:spring(.95,.4),nod:spring(1.05,.36),counter:spring(.95,.5),
    swing:spring(.85,.45),steer:spring(.9,.5)
  }
  // The steel itself rings after a blow, much faster than the body sways.
  const ring=[new Spring({hz:4.6/tempo,damp:.13/man.shudder}),new Spring({hz:5.7/tempo,damp:.12/man.shudder})]
  const all=Object.values(body)
  let falling=0,sunk=false,low=0,was={boost:0,altitude:0,speed:0,prelaunch:0,slide:0},goals={},quiet=1
  const reach=walker?walker.legs.map(l=>({l,tall:l.h.y-l.a.y,out:l.a.clone().sub(l.h).setY(0),at:new Vector3()})):[]
  const level=(tall,d)=>sqrt(Math.max(.1,tall*tall-d*d))
  function aim(){
    const {fly,boost,move,forward,surge,slew,stand,angular,rise}=drive
    // Rooted in a stance, or holding still for a new gun, the body stays over the middle.
    const rooted=Math.max(stand.spec?.speed===0?stand.eased:0,drive.cues.swap||0),ground=(1-fly)*(1-rooted)*(1-Math.min(1,boost*1.4))
    let x=0,z=0,h=0,lead=0,bear=0
    for(const f of reach){
      const {l}=f
      turned(f.at.copy(l.sole).sub(spot.set(drive.pos.x,0,drive.pos.z)),-drive.yaw)
      x+=l.load*f.at.x;z+=l.load*f.at.z
      const d=Math.hypot(f.at.x-l.h.x,f.at.z-l.h.z)
      h+=l.load*(level(f.tall,Math.min(d,.75*f.tall))-level(f.tall,f.out.length()))
      lead+=l.s*f.at.z;bear+=l.s*l.load
    }
    lead/=size
    Object.assign(goals,{
      x:man.over*x*ground,z:man.lurch*z*ground,heave:(-man.crouch*size*move+man.bounce*h)*ground,
      list:man.list*bear*ground,tilt:-man.tilt*bear*ground,yaw:-man.twist*lead*ground,counter:man.counter*lead*ground,swing:man.swing*lead*ground,
      pitch:.35*man.lean*forward*move+man.dash*boost*clamp(forward,-.7,1)+(surge<0?man.brace:.13)*surge*(1-fly)+fly*(.08-.17*rise),
      roll:-(.16*boost*drive.strafe+.05*slew+.055*angular*forward*(1+2*boost)),
      nod:man.lean*(forward*move)+.1*boost*forward+fly*(.05-.12*rise),steer:angular*(1-rooted)
    })
  }
  return {
    reset(){for(const s of [...all,...ring])s.reset(0);falling=low=0;sunk=false;was={boost:0,altitude:0,speed:0,prelaunch:0,slide:0};aim()},
    settle(){aim();for(const [k,s] of Object.entries(body))s.reset(goals[k]);for(const s of ring)s.reset(0)},
    step(dt,input){
      const {tempo:slow}=drive,pace=drive.vel.length(),walk=mech.chassis.walk
      aim()
      // A foot comes down. The body sinks onto it, the chest nods and the far side drops.
      if(drive.landed.length&&walker){
        const force=man.stomp*Math.min(1.5,.35+pace/walk)*(drive.move>.05?1:.4),l=walker.legs.find(l=>l.id===drive.landed[0].id)
        body.heave.kick(-1.5*size*force);body.nod.kick(.34*force*Math.sign(drive.forward||1));body.tilt.kick(-.2*force*l.s);body.pitch.kick(.09*force)
        ring[0].kick(-.9*size*force);ring[1].kick(.3*force*l.s)
      }
      // From the thrusters: a dip before they catch, a shove when they do.
      if(input.boost&&was.boost===0){body.heave.kick(-2.2*size);body.nod.kick(.5)}
      // Off the ground. What is left of the crouch comes up in the air.
      if(was.prelaunch>0&&!drive.prelaunch){const left=crouch({prelaunch:0,mech},.5*size);body.heave.at+=left;low-=left/size}
      // Down from a jump: the legs take the whole speed of the fall.
      if(drive.altitude>0)falling=drive.vy
      else if(was.altitude>0){body.heave.kick(1.6*falling);sunk=true;body.nod.kick(-.17*falling);body.pitch.kick(-.05*falling);ring[0].kick(.22*falling)}
      if(drive.slide>.3&&was.slide<=.3)drive.mark('skid',{speed:pace})
      was={boost:input.boost?1:0,altitude:drive.altitude,speed:pace,prelaunch:drive.prelaunch,slide:drive.slide}
      // A landing goes deep into the knees, and it comes up slowly.
      if(sunk&&body.heave.at>-.12*size&&body.heave.v>=0)sunk=false
      const up=sunk&&body.heave.v>=0
      body.heave.hz=(up?.5:sunk?1.25:1.55)*man.spring/slow;body.heave.damp=up?.8:Math.min(1,.36*man.damp)
      for(const [k,s] of Object.entries(body))s.step(goals[k],dt)
      for(const s of ring)s.step(0,dt)
      low=damp(low,-(body.heave.at+(walker?.drop||0))/size,16,dt)
      quiet=damp(quiet,drive.cues.swap||drive.move>.05||drive.boost>.05||drive.fly>.05||input.steer?0:1,1.4,dt)
    },
    pose(rig,s){
      const at=k=>body[k].at,calm=quiet*man.breathe,look=calm*(1-drive.aiming),n=(k,hz)=>rig.noise(k,hz)
      const load=s.load,up=s.fly,squat=drive.prelaunch>0?crouch(drive,.5*size):0
      // Breathing, and the slow change of weight from one leg to the other.
      const breath=sin(drive.time*PI*2*.23/tempo),rest=calm*n(1,.045)
      rig.move('base',at('x')+.2*size*rest,at('heave')+ring[0].at+squat+size*(.018*calm*breath-.3*s.slide-.2*up-.2*drive.boost),at('z')+.06*size*calm*n(2,.06))
      rig.turn('base',at('pitch')-.06*s.slide*s.forward,0,at('roll'))
      rig.turn('waist',0,at('yaw')+.02*rest,at('list')+.03*rest)
      rig.turn('chest',at('nod')+.35*ring[0].at/size+.24*load+.014*calm*breath+.08*s.slide,at('counter')+.1*at('steer')+.05*look*n(3,.05),at('tilt')+.5*ring[1].at-.03*rest)
      rig.turn('neck',-.62*(at('nod')+.8*at('pitch'))-.1*load+.05*look*n(4,.08),.2*at('steer')-.6*at('counter')+.3*look*n(5,.055),-.5*at('tilt')-.4*at('roll'))
      // The lower the hips, the higher the arms, so that what they carry stays off the floor.
      const deep=Math.max(0,low-squat/size-.35),raise=.16*s.move+.25*up+.3*drive.boost+.3*load+1.1*deep
      if(deep)rig.floor()
      for(const [side,k] of [['L',1],['R',-1]]){
        if(!rig.has('shoulder.'+side))continue
        const {shoulder=[0,0,0],elbow=[0,0,0],dash}=man.arms[side]||{},b=drive.boost,mix=(a,i)=>a[i]+((dash?.[i]??a[i])-a[i])*b
        rig.turn('shoulder.'+side,mix(shoulder,0)-.4*raise-.6*Math.max(0,at('pitch')+at('nod'))+k*at('swing')+.02*calm*n(6+k,.09),mix(shoulder,1),mix(shoulder,2)+k*(.03*s.move+.09*b+(.16*up-.2*s.rise)+.12*load)+.01*calm*breath*k)
        rig.turn('elbow.'+side,elbow[0]-.5*raise-.3*abs(at('swing'))-.03*calm*breath,elbow[1],elbow[2])
        rig.turn('pauldron.'+side,.5*k*at('swing'),0,k*(.05*up+.03*b+.05*load))
      }
    }
  }
}
