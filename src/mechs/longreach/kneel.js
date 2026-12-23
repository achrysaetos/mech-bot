// How Longreach kneels for its charged shot, as numbers from 0 to 1 that the joints follow. The whole
// movement hangs on one level, `kneel`: 0 stands, 1 has the right knee on the floor.
import {MathUtils} from 'three'

const {clamp,smoothstep}=MathUtils,PI=Math.PI
// Seconds to go down, to sit in the steam after the shot and to stand up again.
export const DOWN=.9,SIT=1.6,UP=1

// The part of the level between a and b, eased.
const span=(a,b)=>s=>smoothstep(s.kneel,a,b)
const arc=(a,b)=>s=>Math.sin(PI*clamp((s.kneel-a)/(b-a),0,1))
// How far the foot of the kneeling leg stands on its toes, in radians.
export const HEEL=.95
const heel=(drive,side)=>Math.max(0,drive.legs.find(l=>l.id===side).pitch)
export const kneeling=windup=>({
  kneel(s){
    const shot=(s['recoil.overcharge']||0)*(SIT+UP)
    // Nobody kneels on the run or in the air.
    const still=(1-s.move)*(1-s.fly)*(1-s.boost)
    return Math.max(s.brace||0,still*Math.max(Math.min(1,(s['raise.overcharge']||0)*windup/DOWN),Math.min(1,shot/UP)))
  },
  // Cloak and coils fill once the knee is down. The heat of the shot leaves while it sits and stands up.
  charge:s=>clamp(((s['raise.overcharge']||0)*windup-DOWN)/(windup-DOWN),0,1),
  hot:s=>s['recoil.overcharge']||0,
  // The rails warm with every shot. The charge heats them before the shot, and they are the last to cool.
  rails:s=>Math.max(.45*(s['recoil.rail']||0),.55*s.charge,s.hot),
  radiators:s=>Math.max(.2*(s['recoil.rail']||0),.35*s.charge,.85*s.hot,.6*(s.vent||0)),
  // The kick of the charged shot is over long before the heat is.
  jolt:s=>s.hot**9,
  // The cloak: a third open for a plain shot, half open once the knee is down, wide open to charge and to cool.
  cloak:s=>Math.max(.4*(s['raise.rail']||0),.5*smoothstep(s.kneel,.5,1),smoothstep(s.charge,0,.6),smoothstep(s.hot,0,.35),s.vent||0),
  // The left foot steps out, the body sinks, and the right foot slides back onto its toes.
  lead:span(0,.5),
  leadLift:arc(0,.5),
  rear:span(.3,.95),rearLift:arc(.3,.7),
  sink:span(.12,.96),
  // The rifle comes up to the shoulder on the way down, and the pocket closes behind it.
  rise:span(.1,.72),pocket:span(.7,.98),
  settle:arc(.86,1),
  // The shoe of the knee lock runs out to meet the floor.
  lock:span(.4,.8),
  // The toes bend back as much as the heel comes up, so they stay flat on the floor.
  toeL:(s,drive)=>heel(drive,'L'),
  toeR:(s,drive)=>heel(drive,'R')+HEEL*s.rear
})
