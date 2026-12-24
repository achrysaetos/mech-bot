// How a mech moves with machinery that is worn: it limps, sways, slumps and hangs its head. One layer of
// the shared animation, under the falls of reactions.js. What the wear costs in the rules is in
// combat/wear.js. Here every motion grows with how far a piece is gone, from 0 to 1, and has no steps:
// a stage of the rules is not a pose.
import {MathUtils} from 'three'
import {Spring} from './spring.js'
import {poiseOf} from './poise.js'

const {damp,clamp,smoothstep}=MathUtils,{min,max,abs,sin,exp,hypot,PI,sign}=Math,SIDES=['L','R'],SIDE={L:1,R:-1}
// What a dead piece does to the body of a mech of Kestrel's size, in metres and radians. The sag, the heave and
// the timing of a leg also have a share for each mech, see `limp` in poise.js.
const SAG=.75          // hips down onto a knee that carries the weight
const REST=.45         // share of that while it only stands beside the good leg
const DROP=10,CATCH=20,LIFT=11 // metres a second squared: it falls no faster than its own weight pulls, a leg stops it, and lifts it again
const TILT=[.23,.1]    // radians that the hips roll for each metre one side sags more than the other, and the chest a moment later
const HEAVE=[.24,.11]  // hips up over the good leg while the bad one swings, and how far the body leans over it
const CREEP=[7,.4]     // seconds of standing in which a dead knee gives way further, and metres. Then it is pushed up again
const CAVE=.42         // radians that a knee turns inwards under its load
const SHAKE=[6.3,.016] // how fast a dead knee trembles, in Hz, and how far the hips go with it
const FLING=.3         // hips turned to throw a leg forward that its own drive no longer lifts
const WADDLE=.2        // chest over a hip that carries the weight
const WADE=.55         // hips down when both legs are bad
const GUARD=.4         // metres that an arm in its `guard` has already come up
const LIST=.08,FALL=.125 // a body without a gyro always leans a little, and falls this much further before it notices
const STEP=.5          // metres that its feet come out to catch it
const SLUMP=[.17,.5]   // chest down for good with a dead reactor, and while its power is gone
const DROOP=[.5,.6]    // how far a dead head hangs, and how far to the wrong side it looks when it comes up
const HANG=.2          // roll towards a dead thruster

// The first wear already shows, and the last of it adds less.
const felt=k=>k*(1.5-.5*k)
const chance=n=>{const v=sin(n*12.9898+4.137)*43758.5453;return v-Math.floor(v)}
const leg=()=>({knee:0,hip:0,ankle:0,bad:0,drag:0,cave:0,trail:0})
// What the walk in legs.js has to know. For each leg: how far each joint is gone, how much the mech spares the
// leg altogether, how much of a step its foot no longer leaves the floor, radians that its knee turns in, and
// metres that it hangs behind on the thrusters.
//   both   how bad the better leg is
//   away   where the weight goes: 1 all on the left leg, -1 all on the right
//   wide   metres that each foot stands further out
//   catch  metres to the left that the feet go to be under a body that falls
//   low    metres that each shoulder comes down, at Kestrel's size, for the arms that have to stay off the floor
export const hale=()=>({leg:{L:leg(),R:leg()},both:0,away:0,wide:0,catch:0,low:{L:0,R:0}})
// The leg that gives way first, once its knee is far enough gone.
export function weak({strain:{k}}){
  const [l,r]=SIDES.map(s=>k['knee.'+s]??0)
  return max(l,r)>.4?l>=r?'L':'R':null
}

export function limp(drive){
  // Only for the skeleton that biped() makes.
  if(!drive.walker||!['base','waist','chest','neck','shoulder.L','elbow.L','shoulder.R','elbow.R'].every(n=>drive.rig.has(n)))return {}
  const {tempo,size,walker,mech}=drive,way=poiseOf(mech).limp,guard=Object.entries(way.guard),firm=mech.handling?.brace?.firm??[],braced=Object.fromEntries(SIDES.map(s=>[s,way.guard['shoulder.'+s]?GUARD:0]))
  const spring=(hz,damp)=>new Spring({hz:hz/tempo,damp})
  const sag={L:new Spring(),R:new Spring()},stiff=2*PI*2.1/tempo
  // heave   up over the good leg, to the left and to the right     tip     the chest comes after the hips
  // rush    ahead on the bad leg, back on the good one             fling   the hips throw a leg
  // over    the chest over a bad hip                                swirl   the body turns on when the feet have stopped
  // power   what a worn reactor has left for the body               neck    the head jerks up, turn: and looks aside
  const heave=spring(3,1),tip=spring(.8,.34),rush=spring(.95,.6),fling=spring(1.05,.55),over=spring(.95,.5),swirl=spring(.5,.3)
  const power=spring(1.25,.42),nod=spring(1.7,.42),glance=spring(1.8,.6),side=spring(1.8,.6),wade=spring(.8,.8),all=[...Object.values(sag),heave,tip,rush,fling,over,swirl,power,nod,glance,side,wade]
  const now={}
  const hold={share:1}
  function begin(){
    Object.assign(now,{gyro:0,reactor:0,optics:0,veer:0,worn:0,sore:{L:0,R:0},creep:{L:0,R:0},x:0,z:0,vx:0,vz:0,caught:0,out:0,breath:0,up:0,next:1,tries:0,angular:0,air:0,seen:null})
    for(const s of all)s.reset()
  }
  // Ease towards what the rules say. Machinery fails faster than a crew mends it.
  const ease=(at,to,dt)=>dt===null?to:damp(at,to,to>at?5:1.4,dt)
  function feel(dt){
    const {ails,strain:{k,lame,veer}}=drive,{leg}=ails
    for(const s of SIDES){
      const l=leg[s]
      // The hit that ruins a knee is one that it gives way under.
      const more=(k['knee.'+s]??0)-(now.seen?.[s]??Infinity)
      if(more>0)sag[s].kick(5*min(.35,more)*size)
      for(const n of ['knee','hip','ankle'])l[n]=ease(l[n],k[n+'.'+s]??0,dt)
      now.sore[s]=ease(now.sore[s],lame[s],dt);l.bad=min(1,now.sore[s]*way.spare);l.drag=min(1,way.drag*max(.75*l.knee,l.ankle,.35*l.hip)+.25*l.knee*l.ankle)
    }
    now.seen={L:k['knee.L']??0,R:k['knee.R']??0}
    for(const n of ['gyro','reactor','optics'])now[n]=ease(now[n],k[n]??0,dt)
    now.veer=ease(now.veer,veer,dt);now.worn=ease(now.worn,drive.worn,dt)
    ails.both=min(now.sore.L,now.sore.R);ails.away=clamp(1.7*(now.sore.R-now.sore.L),-1,1)
    ails.wide=size*(.38*ails.both+.2*now.gyro)*(1-abs(drive.strafe))
  }
  // How a body falls that has lost its sense of balance: slowly at first, then faster, until it notices. Then it
  // catches itself too hard and comes out on the other side. 1 is where it notices.
  function sway(dt){
    const w=1.35/tempo,{surge,slew,forward}=drive,ax=now.x,far=hypot(now.x,now.z)
    if(!now.caught&&far>1)now.caught=sign(ax)||1
    if(now.caught&&now.x*now.caught<-.12)now.caught=0
    const c=now.caught?2*PI*.42/tempo:0,push=now.jet
    for(const [at,v,from] of [['x','vx',-1.6*slew+push+.3*drive.rig.noise(31,.21)],['z','vz',-1.9*surge*(abs(forward)>.02?1:0)+.2*drive.rig.noise(32,.17)]]){
      now[v]+=(now.caught?-c*c*(now[at]+(at==='x'?.5*now.caught:0))-1.1*c*now[v]:w*w*(now[at]+from)-.5*w*now[v])*dt
      now[at]=clamp(now[at]+now[v]*dt,-1.7,1.7)
    }
    now.vx=clamp(now.vx,-4,4);now.vz=clamp(now.vz,-4,4)
  }
  // A head whose drives fail sinks, jerks up again, and looks where nothing is.
  function hang(dt){
    now.next-=dt/tempo
    if(now.next<0){now.tries++;now.up=1;now.next=1.7+2.4*chance(now.tries)}
    now.up=max(0,now.up-dt/(1.1*tempo))
    const o=felt(now.optics),up=smoothstep(now.up,0,.55)
    side.step(.3*sin(now.tries*2.4),dt);nod.step(o*(1-up),dt);glance.step(o*up*(chance(now.tries+.5)<.5?-1:1),dt)
  }
  // Without a `dt` everything goes at once to where a mech ends up that has stood like this for a while.
  const step=dt=>{
    const cut=dt===null,go=(s,goal)=>cut?s.reset(goal):s.step(goal,dt)
    feel(dt)
    const {ails,stand,altitude,boost,fly,surge,forward,move}=drive,{leg,both}=ails
    // A new gun is taken from a rack that stands as high as for a sound mech, so it straightens up for that.
    hold.share=1-max(stand.spec?.speed===0?stand.eased:0,drive.cues.swap||0)
    const ground=(1-fly)*(1-min(1,1.4*boost)),still=(1-min(1,4*move))*ground*(altitude>0?0:1),on=walker.active?.id
    const brake=clamp(-1.3*surge*sign(forward),0,1)
    let up=0,ahead=0,throws=0,lean=0
    for(const s of SIDES){
      const l=leg[s],good=leg[s==='L'?'R':'L'],k=felt(l.knee),swing=on!==undefined&&walker.legs[on].id===s,t=swing?walker.active.elapsed/walker.active.duration:0
      // Before the bad foot is down, the body already falls onto it.
      const load=max(walker.leg(s).load,smoothstep(t,.68,1))
      // It gives way further the longer it stands, until the mech heaves itself up again.
      const dead=smoothstep(l.knee,.5,1)
      now.creep[s]=cut?0:still>.5?now.creep[s]+dead*dt/(CREEP[0]*tempo):damp(now.creep[s],0,3,dt)
      if(now.creep[s]>1){now.creep[s]=0;sag[s].kick(-.9*size)}
      const at=sag[s],goal=ground*size*(way.sag*SAG*k*(max(REST*(1-move),load)+.45*brake)+CREEP[1]*dead*now.creep[s]**1.6)
      if(cut)at.reset(goal)
      else{at.v+=clamp(stiff*stiff*(goal-at.at)-(at.v>0?1.2:2.4)*stiff*at.v,-(at.v>0?CATCH:LIFT/tempo**2),DROP)*dt;at.at+=at.v*dt}
      // The knee caves in under what it carries, and trembles.
      const strain=min(1,max(0,sag[s].at)/(.6*size))
      l.cave=CAVE*strain+.09*dead*strain*drive.rig.noise(SIDE[s]+22,SHAKE[0])
      l.trail=size*boost*(1.3*max(0,now.veer*SIDE[s])-.4*max(0,-now.veer*SIDE[s]))
      const spare=max(0,l.bad-good.bad)*ground*move,h=felt(l.hip)
      ahead+=spare*(swing?-.7:1.6*load)*clamp(forward,-1,1)
      if(swing){up-=SIDE[s]*spare*sin(PI*min(1,t))**2;throws+=SIDE[s]*h*(t<.14?.35:-1)*ground}
      lean+=SIDE[s]*h*load*ground*(.35+.65*move)*(1-.6*abs(drive.strafe))
    }
    go(heave,up);go(tip,sag.L.at-sag.R.at);go(rush,.16*size*ahead);go(fling,throws);go(over,lean)
    go(wade,WADE*way.sag*felt(both)*ground)
    for(const s of SIDES)ails.low[s]=wade.at+(.72*(sag.L.at+sag.R.at)+2.6*TILT[0]*SIDE[s]*(sag.L.at-sag.R.at))/size-braced[s]*max(now.sore.L,now.sore.R)
    // A landing drives a bad knee in, the harder the fall.
    if(altitude>0)now.air=drive.vy
    else if(now.air<0){for(const s of SIDES)sag[s].kick(-.42*now.air*felt(leg[s].knee));now.air=0}
    now.jet=boost*now.veer;if(!cut)sway(dt)
    swirl.kick(-(drive.angular-now.angular));now.angular=drive.angular;go(swirl,0)
    const g=max(felt(now.gyro),.9*abs(now.jet)),out=size*STEP*g*now.x
    ails.catch=cut?0:damp(ails.catch,out*ground*(1-.5*abs(drive.strafe)),8,dt)
    if(cut)for(const [s,goal] of [[nod,felt(now.optics)],[glance,0],[side,.3*sin(now.tries*2.4)]])s.reset(goal)
    else hang(dt)
    // The power comes and goes in no rhythm, and the body breathes with it.
    const r=felt(now.reactor),short=max(0,.35+drive.rig.noise(51,.17)+.4*drive.rig.noise(52,.43))
    now.out=max(0,now.out-dt);now.breath+=dt*2*PI*(.3+.2*drive.rig.noise(53,.13))/tempo
    go(power,now.out?1:.55*r*short)
  }
  return Object.assign(hold,{
    reset(){begin();step(null);if(drive.ails.leg.L.bad||drive.ails.leg.R.bad)walker.reset()},
    settle(){Object.assign(now,{x:0,z:0,vx:0,vz:0,caught:0,out:0,air:0});step(null)},
    hear(e){
      if(e.type==='stutter')now.out=.42*tempo
      // Its own gun throws it onto its knees.
      if(e.type==='recoil')for(const s of SIDES)sag[s].kick(2.4*size*min(1.2,e.share)*felt(drive.ails.leg[s].knee)*(.3+walker.leg(s).load))
    },
    step,
    pose(rig){
      const {ails,aiming,boost,fly}=drive,{leg}=ails,n=(k,hz)=>rig.noise(k,hz)
      const l=sag.L.at,r=sag.R.at,sum=(l+r)/size,diff=(l-r)/size,late=tip.at/size
      const free=1-.75*aiming,shiver=[l,r].reduce((a,v,i)=>a+smoothstep(leg[SIDES[i]].knee,.55,1)*min(1,max(0,v)/(.35*size)),0)
      if(sum||heave.at){
        const shake=shiver*n(21,SHAKE[0])
        rig.move('base',0,-.72*size*sum+size*HEAVE[0]*way.heave*abs(heave.at)-size*SHAKE[1]*shake,rush.at)
        rig.turn('base',.05*sum,0,-TILT[0]*diff+HEAVE[1]*way.swing*heave.at)
        rig.turn('chest',.13*sum+.1*max(0,-rush.at/size),0,-TILT[1]*late+.8*HEAVE[1]*way.swing*heave.at+.006*shake);rig.turn('neck',-.1*sum,0,.12*late-HEAVE[1]*way.swing*heave.at)
        // The arm on the light side goes out as a weight against the lean.
        for(const s of SIDES)rig.turn('shoulder.'+s,0,0,SIDE[s]*free*.34*way.swing*max(0,SIDE[s]*heave.at))
      }
      if(abs(fling.at)+abs(over.at)>1e-4){
        rig.turn('waist',0,FLING*fling.at,.5*WADDLE*over.at);rig.move('base',.3*size*over.at,0,0)
        rig.turn('chest',.05*abs(fling.at),-.75*FLING*fling.at,-1.3*WADDLE*over.at);rig.turn('neck',0,-.2*FLING*fling.at,.7*WADDLE*over.at)
      }
      if(wade.at>1e-4){const w=wade.at;rig.move('base',0,-size*w,-.1*size*w);rig.turn('chest',.5*w,0,0);rig.turn('neck',-.42*w,0,0)}
      // Held there all the time, and not only when the hips are down: an arm this heavy does not flap.
      const w=max(now.sore.L,now.sore.R);if(w)for(const [n,row] of guard){const k=w*(firm.includes(n)?1-drive.stand.eased:1);rig.turn(n,...row.map(a=>a*k))}
      const g=max(felt(now.gyro),.9*abs(now.jet))
      if(g>1e-4){
        const list=LIST*felt(now.gyro)*(1-boost)+HANG*now.jet,roll=list+FALL*g*now.x,pitch=.7*FALL*g*now.z
        rig.move('base',size*(2.4*roll*(1-boost)),-.7*size*abs(now.jet),size*2.2*pitch*(1-boost));rig.turn('base',pitch,1.1*felt(now.gyro)*swirl.at+.6*boost*(roll-.4*now.jet),-.6*roll)
        rig.turn('chest',.5*pitch,.5*felt(now.gyro)*swirl.at,-.6*roll);rig.turn('neck',-.5*pitch,0,.5*roll)
        for(const s of SIDES)rig.turn('shoulder.'+s,-.15*g*free,0,SIDE[s]*g*free*(.16+.2*max(0,-SIDE[s]*now.x)))
      }
      // Without power the chest folds over the hips and the arms hang.
      const re=felt(now.reactor),out=power.at,breath=re*sin(now.breath),low=SLUMP[0]*re+SLUMP[1]*out
      if(re>1e-4||abs(out)>1e-4){
        rig.move('base',0,-size*(.5*out+.12*re)+.05*size*breath,0)
        rig.turn('chest',.75*low-.045*breath,0,.05*re*n(54,.1));rig.turn('neck',.55*low+.03*breath,0,0)
        for(const s of SIDES){rig.turn('shoulder.'+s,-.5*low*(1-aiming)+.35*out,0,SIDE[s]*.03*breath);rig.turn('elbow.'+s,.35*out)}
      }
      if(nod.at||glance.at)rig.turn('neck',DROOP[0]*nod.at,DROOP[1]*glance.at,nod.at*side.at+.1*glance.at)
      // Near its end it hangs over, and it leans to where an arm is gone.
      const spent=smoothstep(now.worn,.45,.95)*way.hurt
      if(spent){rig.move('base',0,-.22*size*spent,0);rig.turn('chest',.13*spent,0,0);rig.turn('neck',.08*spent,0,0)}
      const {gone}=drive.stand,arm=(gone.has('armR')?1:0)-(gone.has('armL')?1:0)
      if(arm){rig.turn('chest',0,0,-.07*arm);rig.turn('neck',0,0,.05*arm)}
      // Only this deep does anything but the feet come near the floor.
      const deep=sum+wade.at+.22*spent+.5*max(0,out)+.12*re+.7*abs(now.jet)-.08
      if(deep>0)rig.floor(.12*size*min(1,2*deep))
    }
  })
}
