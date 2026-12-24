// What the machines on the back do to the body: the crouch, the flight and the knee of a leap, the lean against a
// sideways kick, and a mech that runs too hot. The rules of each item (src/armory/items/) say when, through cues such
// as `dip.leapjets`. A mech without one of them has no layer.
import {Quaternion, MathUtils} from 'three'
import {turned} from './drive.js'
import {Spring} from './spring.js'
import {Motion, SIDES, vector} from './motion.js'
import {measure, kneeling, standUp} from './rise.js'
import {poiseOf} from './poise.js'
import {hull} from './hull.js'

const {clamp,damp,smoothstep}=MathUtils,{min,max,abs,sin,hypot,sqrt}=Math
const LEGS=SIDES.flatMap(s=>['hip.'+s,'knee.'+s,'ankle.'+s]),ARMS=SIDES.flatMap(s=>['shoulder.'+s,'elbow.'+s]),smooth=u=>smoothstep(u,0,1)
// A level that moves to its goal at a steady pace: `up` seconds for the whole way there, `down` for the way back.
export const hasty=(at=0,goal,dt,up,down)=>goal>at?min(goal,at+dt/up):max(goal,at-dt/down)

const STEEP=.26        // rad that it leans along its way when it goes up
const REACH=.55        // seconds before the floor in which the feet get ready for it
const HARD=11          // m/s of a landing that takes it down on a knee
const HOLD=.1,RISE=.85 // seconds on the knee and for getting up, for a mech of mass 1
const FADE=.5,LEGS_FADE=.14 // seconds in which the walk takes over, from the moment both feet stand: it has the feet first
// Both legs on the way up, over the top and on the way down: how high the ankle is over its place on the floor, how far
// ahead of the hips, and how far the toes point down. The leg that will take the knee stays behind.
const FLIGHT={up:[[.1,-.7,.75],[1.75,.95,.2],[.7,.95,-.1]],down:[[-.15,-1.6,1],[.75,-1.05,.9],[.55,-.8,.7]]}
function leap(drive){
  const {mech,size,tempo}=drive,hip=mech.joints['hip.L'].at[1],down=poiseOf(mech).knee.down??'R',up=down==='L'?'R':'L'
  const way={x:new Spring({hz:1.3/tempo,damp:.7}),z:new Spring({hz:1.3/tempo,damp:.7})},bow=new Spring({hz:1.9/tempo,damp:.75}),spot=vector(),speed=vector(),ahead=vector(),turn=new Quaternion()
  const arms=SIDES.map(s=>[s,Object.values(hull(mech)).filter(p=>drive.rig.groups['arm'+s].includes(p.joint))]),clear={L:0,R:0}
  let low=0,air=0,near=0,rising=0,fall=0,was=0,sunk=0,grip=0,soft=false,act=null,feet=null,m
  // Where the feet stand once the knee is down, in the model frame.
  function learn(){
    const {figure,stand}=drive.reactions
    m=measure(figure,stand)
    const {foot}=new Motion(figure,{at:vector(),yaw:0}).at(0,kneeling(m,{down})).sample(0)
    feet=Object.fromEntries(SIDES.map(s=>[s,{at:foot[s].at.toArray(),turn:foot[s].turn.clone(),knee:foot[s].knee.clone()}]))
  }
  function touch(){
    const {figure,stand}=drive.reactions,motion=new Motion(figure,{at:drive.pos,yaw:drive.yaw}).from(drive.reactions.pose0(),0,'soft')
    const from=motion.tracks.hips.keys[0].v,keys=kneeling(m,{down}),t=max(.08,2.2*(from.y-m.kneel)/fall)
    motion.key('hips',0,from,'go').at(t,keys,'soft').at(t+HOLD*tempo,keys,'soft')
    standUp(motion,m,stand,t+HOLD*tempo,{down,long:RISE*tempo})
    const both=motion.marks.find(k=>k.name==='plant'&&k.t>t).t
    // The legs hang from the waist and the chest does not. While it kneels the waist stays as it was turned, so the guns keep their aim.
    const {base,waist}=drive.joints,twist=base.q.clone().invert().multiply(waist.q)
    act={motion,t:0,hit:t,both,w:1,legs:1,twist,back:twist.clone().invert()};spot.copy(drive.pos)
    drive.mark('knee',{speed:fall})
  }
  function kneel(rig){
    const {motion,w,legs,twist,back}=act,{figure}=drive.reactions,{at,turn:lean}=motion.pose.hips
    rig.take(['chest','neck'],w*smooth(act.t/act.hit))
    // The landing below throws the arms up for a body that folds in half, which this one does not.
    rig.take(ARMS,.6*w*smooth(act.t/act.hit))
    rig.take(['base','waist'],w);rig.take(LEGS,legs);rig.root({at,turn:turn.copy(lean).multiply(back)},w);rig.hold('waist',twist,w)
    for(const n of LEGS)rig.hold(n,figure.local(n),legs)
    for(const s of SIDES)rig.hang(s,legs)
    if(w<1)rig.floor()
  }
  return {
    reset(){low=air=near=rising=fall=was=sunk=grip=clear.L=clear.R=0;act=null;for(const s of [way.x,way.z,bow])s.reset()},
    // Whoever is put down somewhere has not landed there.
    settle(){this.reset()},
    step(dt){
      if(!feet)learn()
      const g=mech.chassis.gravity,h=drive.altitude,{cues}=drive,flying=cues['leap.leapjets']>0,dip=cues['dip.leapjets']||0
      // What is left of the crouch stretches out while the engines take over.
      low=dip?.3*hip*smooth(min(1,dip/.72)):damp(low,0,9/tempo,dt)
      const {vy}=drive,pull=max(g,(sunk-vy)/dt),end=sqrt(vy**2+2*pull*h),left=h>0?(vy+end)/pull:0
      air=hasty(air,flying&&h>.6?1:0,dt,.5,.3)
      // After a short flight there is less time for it.
      if(h>0)soft=end<HARD
      near=hasty(near,flying&&vy<0&&left<REACH?1:0,dt,min(.42,max(dt,left)/max(1e-3,1-near)),.12);sunk=vy
      // How much of the legs is its own. On the floor they go from the feet of the landing straight to the walk.
      grip=h>0?1-(1-smooth(air))*(1-smooth(near)):max(0,grip-dt/.3)
      const local=turned(speed.copy(drive.vel),-drive.yaw),lean=flying?1:0
      rising=damp(rising,flying?clamp(drive.vy/12,-1,1):0,4/tempo,dt)
      way.x.step(lean*clamp(local.x/14,-1,1),dt);way.z.step(lean*clamp(local.z/14,-1,1),dt)
      if(was>0&&h===0&&!soft&&!drive.fallen&&!drive.staggered&&cues['leap.leapjets'])touch()
      fall=h>0?max(0,-drive.vy):0;was=h
      if(act&&(drive.staggered||drive.fallen))act=null
      bow.step(act&&act.t<act.hit+HOLD*tempo?1:0,dt)
      // What an arm carries may brush the floor and not go through it.
      for(const [s,parts] of arms){
        const deep=act?.03-min(...parts.map(p=>drive.rig.lowest(p))):-1
        clear[s]=clamp(clear[s]+max(deep/(1.6*size),-1.2*dt),0,1)
      }
      if(!act)return
      act.t+=dt
      const {motion}=act,rest=act.both+FADE-act.t
      motion.origin.x+=drive.pos.x-spot.x;motion.origin.z+=drive.pos.z-spot.z;spot.copy(drive.pos)
      motion.sample(act.t);act.w=smooth(rest/FADE);act.legs=smooth((rest-FADE)/LEGS_FADE+1)
      if(rest<=FADE&&!act.set){act.set=true;for(const s of SIDES){const {at}=motion.pose.foot[s];drive.walker.plant(s,{at:[at.x,at.z]})}}
      if(rest<=0)act=null
    },
    pose(rig){
      const crouch=low/(.3*hip)
      if(low>.004){rig.move('base',0,-low,-.14*low);rig.turn('waist',.16*crouch);rig.turn('chest',.3*crouch);rig.turn('neck',-.34*crouch);rig.floor()}
      if(air>.002||grip>.002){
        // Up: stretched along its way, both legs behind it. Over the top one knee comes up. Down: the feet go first.
        const w=smooth(air),b=was?smooth(near):1,climb=max(0,rising),sink=max(0,-rising),z=way.z.at,x=way.x.at,over=1-abs(rising)
        rig.turn('chest',(-.24*climb-.1*over+.12*sink)*w);rig.turn('neck',(.1*climb+.05*over+.2*sink)*w)
        if(!act)rig.turn('base',(STEEP*climb-.2*sink)*z*w,0,-(STEEP*climb-.2*sink)*x*w)
        if(!act)for(const s of SIDES){
          // Without a knee both soles come down flat.
          const {at:own,turn,knee}=feet[s],flat=feet[up],at=soft?[own[0],flat.at[1],own[2]]:own,[lift,far,toes]=FLIGHT[s===up?'up':'down'].reduce((sum,row,i)=>sum.map((n,k)=>n+row[k]*[climb,over,sink][i]),[0,0,0])
          // A knee of its own only for the landing, or it would jump there from where the walk had it.
          const near=b&&{knee:ahead.set(0,0,1).applyQuaternion(drive.joints.waist.q).lerp(knee,b)}
          if(b<1)rig.foot(s,{at:[at[0]*.9,feet[up].at[1]+lift*size,far*size],turn:[toes,0,0],space:'body',...near},w)
          if(b)rig.foot(s,{at,turn:soft?flat.turn:turn,space:'body',...near},was?b:grip)
        }
      }
      if(act)kneel(rig)
      for(const s of SIDES)if(clear[s])rig.kick('elbow.'+s,-clear[s])
      const b=bow.at
      // The chest folds over the knee, and the arms come up, or what they carry would hit the floor.
      if(abs(b)>.002){rig.turn('chest',.5*b);rig.turn('neck',-.16*b);for(const s of SIDES)if(rig.has('shoulder.'+s)){rig.turn('shoulder.'+s,-.3*b);rig.turn('elbow.'+s,-.45*b)}}
    }
  }
}

// It is thrown to one side under its own head: the hips go, the body hangs back, and the feet skid behind it.
function kick(drive){
  const {size,tempo}=drive,lean=new Spring({hz:2.4/tempo,damp:.5}),dip=new Spring({hz:2.8/tempo,damp:.6})
  return {
    reset(){lean.reset();dip.reset()},
    step(dt){
      const way=drive.cues['kick.sidejets']||0
      lean.step(way,dt);dip.step(abs(way),dt)
    },
    pose(rig){
      const a=lean.at,d=max(0,dip.at)
      if(abs(a)+d<.003)return
      rig.move('base',-.4*a*size,-.8*d*size,0);rig.turn('base',.05*d,0,.32*a)
      rig.turn('waist',0,0,.1*a);rig.turn('chest',.1*d,0,.14*a);rig.turn('neck',-.05*d,0,-.36*a);rig.floor()
      for(const [s,k] of [['L',1],['R',-1]])rig.kick('shoulder.'+s,-.1*d,0,k*.16*d-.12*a)
    }
  }
}

// Everything in it turns too fast: a jolt when the rods go, a hunch over the guns, and a shiver in the steel that
// grows with the heat. When it is over the whole body lets go once.
function wild(drive){
  const {size,tempo}=drive,jolt=new Spring({hz:2.1/tempo,damp:.35}),slump=new Spring({hz:.8/tempo,damp:.8})
  let on=0,last=0
  return {
    reset(){jolt.reset();slump.reset();on=last=0},
    step(dt){
      const now=drive.cues['wild.overdrive']||0,runs=drive.cues['rods.overdrive']>.5?1:0
      if(runs>last)jolt.kick(6.5)
      if(runs<last){jolt.kick(-3);slump.kick(5.5)}
      last=runs;on=now;jolt.step(0,dt);slump.step(0,dt)
    },
    pose(rig){
      const j=jolt.at,s=slump.at
      if(on<.002&&abs(j)+abs(s)<.002)return
      const t=drive.time,hot=on*(.35+.65*(drive.heat||0)),shake=(a,b)=>hot*(sin(t*a)+.6*sin(t*b+1))
      rig.move('base',.012*size*shake(97,61),(-.16*on+.1*j-.22*s)*size+.01*size*shake(113,71),0)
      rig.turn('waist',.05*on);rig.turn('chest',.1*on-.1*j+.2*s,0,.004*shake(89,53));rig.turn('neck',-.1*on+.05*j+.06*s,0,0)
      for(const [side,k] of [['L',1],['R',-1]])rig.kick('shoulder.'+side,.03*j+.004*shake(83+k*9,57),0,k*(.05*on+.05*j))
      rig.floor()
    }
  }
}

const MAKE={leapjets:leap,sidejets:kick,overdrive:wild}
export function jets(drive){
  const item=drive.mech.items?.find(i=>MAKE[i.id])
  return item&&['base','waist','chest','neck'].every(n=>drive.rig.has(n))?MAKE[item.id](drive):{}
}
