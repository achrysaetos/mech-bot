// How a mech carries itself: walking, turning, on thrusters, in the air, landing and standing. The feet
// come first, in legs.js. This layer moves the body over them, from where the feet really are, so that
// the same few rules hold for a stride ahead, a side step, a turn on the spot and a stop.
import {Vector3, MathUtils} from 'three'
import {Spring} from './spring.js'
import {turned} from './drive.js'

const {clamp,damp,smoothstep}=MathUtils,{sqrt,abs,sin,PI}=Math
// The character of a mech. A blueprint gives its own in `manner`; anything left out is Kestrel's.
export const MANNER={
  sink:0,        // metres it stands lower than its rest pose
  crouch:.2,     // metres it walks lower than its rest pose
  dig:.25,       // metres the hips go down when it brakes
  bounce:.62,    // how much of the arc over the standing leg it keeps. 1 walks on stilts, 0 glides
  over:.34,      // how far the hips go over the standing foot, as a share of the way
  lurch:.13,     // how much the body waits behind the standing foot, then catches up
  list:.055,     // radians that the hip of the swinging leg drops
  tilt:.045,     // radians that the chest leans over the standing leg
  twist:.034,    // hips turned to the leading foot, radians for each metre
  counter:.036,  // chest turned the other way
  swing:.04,     // arms against the legs, radians for each metre
  lean:.07,      // chest forward in a walk
  dash:.27,      // whole body forward on thrusters
  push:.13,      // whole body forward when it sets off
  brace:.2,      // whole body back when it brakes
  stomp:.55,     // how hard a footfall goes through the body
  spring:1,      // stiffness of the body. Under 1 it sways longer
  damp:1,
  breathe:1,     // how much it moves while it stands
  shudder:1,     // how long the frame rings after a footfall
  lead:.5,       // how far the head and chest go ahead of the hips in a turn
  gaze:.6,       // how much of the sway of the chest the head takes back. 1 keeps the eyes level
  glance:.3,     // radians that the head turns to the side it steps to
  scan:[0,1],    // looking round in a walk: radians to each side, seconds there and back
  carry:.3,      // how far the arms come up when the hips go deep
  hang:.35,      // how much of the roll of the chest the arms leave to it. 1 hangs straight down
  // How it holds itself, on top of the rest pose, by what it is doing. For any joint [x,y,z] in radians, or
  // {turn:[x,y,z],move:[x,y,z]}.
  poses:{stand:{},walk:{},dash:{},air:{}},
  // What it does while it stands, one after the other. `shift` puts the weight on the left (1) or right (-1)
  // leg, `look` turns the head [yaw,pitch], at once or evenly in `over` seconds, `turn` is a pose as above,
  // `pace` is how fast it gets there, and `hold` is how long it all lasts in seconds.
  habits:[
    {shift:.8,look:[.5,.02],hold:3.6},
    {shift:.7,look:[-.12,.05],hold:2.6},
    {shift:-.8,look:[-.55,0],hold:4},
    {shift:-.5,look:[-.2,-.07],hold:2.2},
    {shift:-.05,look:[.1,.03],hold:2.8}
  ]
}
const STATES=Object.keys(MANNER.poses),TICS=.7
// While its guns point at something, so all through a fight, the body stays level over legs that do the work.
// The big rolling walk is for entrances and for a limp.
const CALM=.7,EASY=.4     // shares of the sway of its walk, and of the lean on its thrusters, that it takes back then
const LONG=[.25,1.5],SHORT=.25 // seconds on the thrusters between which it goes from this share of the lean to all of it
const spot=new Vector3(),sum=[0,0,0,0,0,0]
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
  const {mech,tempo,size}=drive,man={...MANNER,...mech.manner,poses:{...MANNER.poses,...mech.manner?.poses}},{walker}=drive
  const spring=(hz,damp)=>new Spring({hz:hz*man.spring/tempo,damp:Math.min(1,damp*man.damp)})
  const body={
    x:spring(1.5,.6),z:spring(1.3,.55),heave:spring(1.55,.36),
    list:spring(1.2,.5),yaw:spring(1.5,.7),
    pitch:spring(.85,.42),roll:spring(.8,.42),
    tilt:spring(.95,.4),nod:spring(1.05,.36),counter:spring(.95,.5),
    swing:spring(.85,.45),steer:spring(.9,.5),
    // The head turns at once and stops, and the chest comes after it.
    look:spring(1.5,.72),peer:spring(1.4,.7),follow:spring(.55,.6)
  }
  // Poses that fade in and out: one for each state, then one for each habit. `at` is how much of it there is.
  const states=STATES.map(()=>new Spring({hz:1.7/tempo,damp:1})),acts=man.habits.map(h=>spring(.6*(h.pace||1),.75)),fades=[...states,...acts]
  const held={},carried=n=>/^shoulder/.test(n)||!!mech.joints[n].parent&&carried(mech.joints[n].parent)
  for(const [i,table] of [...STATES.map(k=>man.poses[k]||{}),...man.habits.map(h=>h.turn||{})].entries())
    for(const [joint,row] of Object.entries(table)){
      const {turn=[0,0,0],move=[0,0,0]}=Array.isArray(row)?{turn:row}:row
      ;(held[joint]??={arm:carried(joint),rows:[]}).rows.push({fade:fades[i],row:[...turn,...move]})
    }
  // The steel itself rings after a blow, much faster than the body sways.
  const ring=[new Spring({hz:4.6/tempo,damp:.35/man.shudder}),new Spring({hz:5.7/tempo,damp:.35/man.shudder})]
  const all=Object.values(body)
  let burn=0,sway=1,falling=0,sunk=false,own=1,low=[0,0],was={boost:0,altitude:0,speed:0,prelaunch:0,slide:0},goals={},quiet=1,habit=-1,wait=TICS,seen=0,from=[0,0]
  const reach=walker?walker.legs.map(l=>({l,tall:l.h.y-l.a.y,out:l.a.clone().sub(l.h).setY(0),at:new Vector3()})):[]
  const level=(tall,d)=>sqrt(Math.max(.1,tall*tall-d*d))
  // Goes to the next habit when the time of this one is up. Any motion ends it.
  function idle(dt,input){
    const now=()=>man.habits[habit%man.habits.length]||{}
    if(quiet<.6){habit=-1;wait=TICS;from=[0,0]}
    else if((wait-=dt)<=0&&man.habits.length){from=habit<0?[0,0]:now().look||[0,0];habit++;seen=0;wait=now().hold*(1+.25*sin(habit*2.4))}
    seen+=dt
    const {shift=0,look=[0,0],over=0}=habit<0?{}:now(),free=1-drive.aiming,calm=quiet*free*(1-drive.stand.eased),part=over?Math.min(1,seen/over):1
    const [far,round]=man.scan,side=clamp(input.side||0,-1,1)
    // It never puts its weight on a bad leg to rest the good one.
    const {away}=drive.ails
    walker.shift=damp(walker.shift,(shift*(1-.5*drive.aiming)*(1-abs(away))+away)*quiet*(1-drive.stand.eased),3.2/tempo,dt)
    const [yaw,pitch]=look.map((n,i)=>(from[i]+(n-from[i])*part)*calm)
    Object.assign(goals,{follow:yaw,peer:pitch,look:yaw+free*(man.glance*side+drive.move*far*clamp(1.7*sin(2*PI*drive.time/round),-1,1))})
    acts.forEach((s,i)=>s.step(habit>=0&&i===habit%acts.length?calm:0,dt))
  }
  // How much of its lean a mech shows on the thrusters.
  const lean=()=>(1-EASY*drive.aiming)*(SHORT+(1-SHORT)*smoothstep(burn,...LONG))
  // Standing, walking, on thrusters or in the air, as shares.
  const doing=()=>{const {move,fly}=drive,down=1-fly,jet=drive.boost*lean();return [(1-move)*(1-jet)*down,move*(1-jet)*down,jet*down,fly]}
  function aim(input={}){
    const {fly,boost,move,forward,surge,slew,stand,angular,rise,ails}=drive
    // Rooted in a stance, or holding still for a new gun, the body stays over the middle.
    const rooted=Math.max(stand.spec?.speed===0?stand.eased:0,drive.cues.swap||0),ground=(1-fly)*(1-rooted)*(1-Math.min(1,boost*1.4)),jet=boost*lean()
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
    // On its good leg every mech lets the bad side hang, also one whose hips lean the other way.
    const list=man.list+(abs(man.list)-man.list)*abs(ails.away)*(1-move)
    Object.assign(goals,{
      // Less in a side step, or the leg behind couldn't reach the floor.
      x:sway*man.over*x*(1-.8*Math.min(1,4*move)*abs(drive.strafe))*ground,z:man.lurch*z*ground,heave:(man.bounce*h-size*(man.sink+(man.crouch-man.sink)*move))*ground-man.dig*size*clamp(-surge*Math.sign(forward),0,1)*(1-drive.slide)*(1-fly)*(1-stand.eased),
      list:sway*list*bear*ground,tilt:-sway*man.tilt*bear*ground,yaw:-sway*man.twist*lead*ground,counter:sway*man.counter*lead*ground,swing:man.swing*lead*ground,
      pitch:.35*man.lean*forward*move+man.dash*jet*clamp(forward,-.7,1)+(surge<0?man.brace*Math.min(1,drive.vel.length()/mech.chassis.walk):man.push*(1-fly))*surge*sway+fly*(.08-.17*rise),
      roll:-(.16*jet*drive.strafe+.05*slew+.055*angular*forward*(1+2*jet)),
      nod:man.lean*(forward*move)+.1*jet*forward+fly*(.05-.12*rise),steer:(angular+man.lead*((input.steer||0)*mech.chassis.turn-angular))*(1-rooted)
    })
  }
  return {
    reset(){for(const s of [...all,...ring,...fades])s.reset(0);states[0].reset(1);quiet=1;habit=-1;wait=TICS;falling=0;low=[0,0];sunk=false;own=1;was={boost:0,altitude:0,speed:0,prelaunch:0,slide:0};burn=0;sway=1;aim()},
    settle(){Object.assign(goals,{look:0,peer:0,follow:0});aim();for(const [k,s] of Object.entries(body))s.reset(goals[k]);for(const s of ring)s.reset(0);doing().forEach((w,i)=>states[i].reset(w));own=(1-drive.stand.eased)**2;low=low.map((n,i)=>drive.ails.low['LR'[i]]-goals.heave/size)},
    step(dt,input){
      const {tempo:slow}=drive,pace=drive.vel.length(),walk=mech.chassis.walk
      burn=input.boost?Math.min(LONG[1],burn+dt/slow):Math.max(0,burn-3*dt);sway=1-CALM*drive.aiming*(1-Math.max(abs(drive.ails.away),drive.ails.both))
      aim(input)
      if(walker)idle(dt,input)
      // A foot comes down. The body sinks onto it, the chest nods and the far side drops.
      if(drive.landed.length&&walker){
        const force=man.stomp*Math.min(1.5,.35+pace/walk)*(drive.move>.05?1:.4),l=walker.legs.find(l=>l.id===drive.landed[0].id)
        body.heave.kick(-1.5*size*force);body.nod.kick(sway*.34*force*Math.sign(drive.forward||1));body.tilt.kick(-sway*.2*force*l.s);body.pitch.kick(sway*.09*force)
        ring[0].kick(-.9*size*force);ring[1].kick(.3*force*l.s)
      }
      // From the thrusters: a dip before they catch, a shove when they do.
      if(input.boost&&was.boost===0){body.heave.kick(-2.2*size);body.nod.kick(.5*SHORT);body.pitch.kick(1.5*SHORT*man.dash/.27*clamp(input.forward??(input.side?0:1),-.7,1))}
      // Off the ground. What is left of the crouch comes up in the air.
      if(was.prelaunch>0&&!drive.prelaunch){const left=crouch({prelaunch:0,mech},.5*size);body.heave.at+=left;low=low.map(n=>n-left/size)}
      // Down from a jump: the legs take the whole speed of the fall.
      if(drive.altitude>0)falling=drive.vy
      else if(was.altitude>0){body.heave.kick(1.6*falling);sunk=true;body.nod.kick(-.17*falling);body.pitch.kick(-.05*falling);ring[0].kick(.22*falling)}
      if(drive.slide>.3&&was.slide<=.3)drive.mark('skid',{speed:pace})
      was={boost:input.boost?1:0,altitude:drive.altitude,speed:pace,prelaunch:drive.prelaunch,slide:drive.slide}
      // A landing goes deep into the knees, and it comes up slowly.
      if(sunk&&body.heave.at>goals.heave-.12*size&&body.heave.v>=0)sunk=false
      const up=sunk&&body.heave.v>=0
      body.heave.hz=(up?.5:sunk?1.25:1.55)*man.spring/slow;body.heave.damp=up?.8:Math.min(1,.36*man.damp)
      for(const [k,s] of Object.entries(body))s.step(goals[k],dt)
      for(const s of ring)s.step(0,dt)
      doing().forEach((w,i)=>states[i].step(w,dt))
      // handling.js holds the whole body in a stance. One that it moves in comes too fast for the guns to follow.
      own=damp(own,(1-drive.stand.eased)**2,drive.stand.spec?.speed?8:40,dt)
      // One arm answers later than the other.
      low=low.map((n,i)=>damp(n,drive.ails.low['LR'[i]]-(body.heave.at+(walker?.drop||0))/size,[16,9][i],dt))
      quiet=damp(quiet,drive.cues.swap||drive.move>.05||drive.boost>.05||drive.fly>.05||input.steer?0:1,1.4,dt)
    },
    pose(rig,s){
      const at=k=>body[k].at,calm=quiet*man.breathe,n=(k,hz)=>rig.noise(k,hz)
      const load=s.load,up=s.fly,squat=drive.prelaunch>0?crouch(drive,.5*size):0
      const breath=sin(drive.time*PI*2*.27/tempo),hum=calm*n(8,7.3)
      // On its thrusters it hangs from them: it rolls and heaves slowly, and they shake it.
      const jet=drive.boost*(1-s.fly),shake=jet*man.shudder*n(12,9)
      // handling.js holds the arms while it aims.
      for(const joint in held){
        const {arm,rows}=held[joint],free=arm?own*(1-drive.aiming):own
        sum.fill(0)
        for(const {fade,row} of rows)for(let i=0;i<6;i++)sum[i]+=free*fade.at*row[i]
        rig.turn(joint,sum[0],sum[1],sum[2]);rig.move(joint,sum[3],sum[4],sum[5])
      }
      rig.move('base',at('x'),at('heave')+ring[0].at+squat+size*(.03*calm*breath+.0025*hum+.07*jet*n(10,.9)+.008*shake-.3*s.slide-.2*up-.2*drive.boost),at('z')+.06*size*calm*n(2,.06))
      rig.turn('base',at('pitch')-.06*s.slide*s.forward+.004*shake,0,at('roll')+.045*jet*n(11,.7))
      rig.turn('waist',0,at('yaw')+.05*at('steer')+.08*at('follow'),at('list'))
      rig.turn('chest',at('nod')+.35*ring[0].at/size+.24*load+.02*calm*breath+.08*s.slide,at('counter')+.11*at('steer')+.2*at('follow'),at('tilt')+.5*ring[1].at+.0016*hum)
      rig.turn('neck',-.62*(at('nod')+.8*at('pitch'))-.1*load+at('peer')-.012*calm*breath,.24*at('steer')-man.gaze*at('counter')+at('look')-.28*at('follow'),-.83*man.gaze*at('tilt')-.4*at('roll'))
      // The lower the hips, the higher the arms, so that what they carry stays off the floor.
      const deep=low.map(n=>Math.max(0,n-squat/size-.35)),chest=at('tilt')+at('roll')
      drive.deep={L:deep[0],R:deep[1]}
      if(deep[0]||sunk||was.altitude>0)rig.floor()
      for(const [i,[side,k]] of [['L',1],['R',-1]].entries()){
        if(!rig.has('shoulder.'+side))continue
        const b=drive.boost,raise=.16*s.move+.25*up+.3*b+.3*load+1.1*man.carry*deep[i]
        rig.turn('shoulder.'+side,-.4*raise-.6*(at('pitch')+at('nod'))+k*at('swing')+.03*calm*n(6+k,.11),0,-man.hang*chest+k*(.03*s.move+.09*b+(.16*up-.2*s.rise)+.12*load+.018*calm*breath))
        rig.turn('elbow.'+side,-.5*raise-.3*abs(at('swing'))-.04*calm*breath)
        rig.turn('pauldron.'+side,.5*k*at('swing'),0,k*(.05*up+.03*b+.05*load+.02*calm*breath))
      }
    }
  }
}
